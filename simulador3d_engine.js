/* =========================================================================
   COSMOS MATARÓ - MOTOR 3D Y FÍSICA ORBITAL (simulador3d_engine.js)
   Shaders PCSS de sombras suaves, texturas procedimentales (Sol, Tierra, Luna),
   renderizador WebGL Three.js, mallas planetarias, constelaciones zodiacales,
   sectores de estaciones de eclipses, precesión axial/nodal y cinemática orbital.
   ========================================================================= */

// --- LOCALIZED MESSAGES ---
        const MESSAGES = {
            yearDay: (year, day) => `Año ${year}, Día ${day}`,
            newYear: (year) => `🎉 Comienza el Año ${year}`,
            newMoon: "🌑 Luna Nueva",
            fullMoon: "🌕 Luna Llena",
            seasonStartSpring: "🌿 Inicio primavera boreal",
            seasonStartSummer: "☀️ Inicio verano boreal",
            seasonStartAutumn: "🍂 Inicio otoño boreal",
            seasonStartWinter: "❄️ Inicio invierno boreal",
            solarEclipse: "☀️ Eclipse Solar",
            lunarEclipse: "🌔 Eclipse Lunar",
            dayLogPrefix: (day) => `Día ${day}:`
        };

        // --- 0. PCSS (Percentage-Closer Soft Shadows) OVERRIDE ---
        const PCSS = `
        #define LIGHT_WORLD_SIZE 1.2
        #define LIGHT_FRUSTUM_WIDTH 70.0
        #define LIGHT_SIZE_UV (LIGHT_WORLD_SIZE / LIGHT_FRUSTUM_WIDTH)
        
        #define BLOCKER_SEARCH_RADIUS (2.0 / 70.0)
        
        #define NUM_SAMPLES 17
        #define NUM_RINGS 11
        #define BLOCKER_SEARCH_NUM_SAMPLES 17
        #define PCF_NUM_SAMPLES 17
        
        vec2 poissonDisk[NUM_SAMPLES];
        
        void initPoissonSamples( const in vec2 randomSeed ) {
            float ANGLE_STEP = PI2 * float( NUM_RINGS ) / float( NUM_SAMPLES );
            float INV_NUM_SAMPLES = 1.0 / float( NUM_SAMPLES );
            float angle = rand( randomSeed ) * PI2;
            float radius = INV_NUM_SAMPLES;
            float radiusStep = radius;
            for( int i = 0; i < NUM_SAMPLES; i ++ ) {
                poissonDisk[i] = vec2( cos( angle ), sin( angle ) ) * pow( radius, 0.75 );
                radius += radiusStep;
                angle += ANGLE_STEP;
            }
        }
        
        float findBlocker( sampler2D shadowMap, const in vec2 uv, const in float zReceiver ) {
            float searchRadius = BLOCKER_SEARCH_RADIUS;
            float blockerDepthSum = 0.0;
            float blockers = 0.0;
            for( int i = 0; i < BLOCKER_SEARCH_NUM_SAMPLES; i ++ ) {
                float shadowMapDepth = unpackRGBAToDepth( texture2D( shadowMap, uv + poissonDisk[i] * searchRadius ) );
                if ( shadowMapDepth < zReceiver ) {
                    blockerDepthSum += shadowMapDepth;
                    blockers += 1.0;
                }
            }
            if( blockers > 0.0 ) return blockerDepthSum / blockers;
            return -1.0;
        }
        
        float PCF_Filter(sampler2D shadowMap, vec2 uv, float zReceiver, float filterRadius) {
            float sum = 0.0;
            for( int i = 0; i < PCF_NUM_SAMPLES; i ++ ) {
                float depth = unpackRGBAToDepth( texture2D( shadowMap, uv + poissonDisk[i] * filterRadius ) );
                if ( zReceiver <= depth ) sum += 1.0;
            }
            return sum / float(PCF_NUM_SAMPLES);
        }
        
        float PCSS ( sampler2D shadowMap, vec4 shadowCoord ) {
            vec2 uv = shadowCoord.xy;
            float zReceiver = shadowCoord.z;
            initPoissonSamples( uv );
            float avgBlockerDepth = findBlocker( shadowMap, uv, zReceiver );
            if( avgBlockerDepth == -1.0 ) return 1.0;
            float filterRadius = ( zReceiver - avgBlockerDepth ) * LIGHT_SIZE_UV / zReceiver;
            return PCF_Filter( shadowMap, uv, zReceiver, filterRadius );
        }
        `;

        let _shader = THREE.ShaderChunk.shadowmap_pars_fragment;
        _shader = _shader.replace(
            '#ifdef USE_SHADOWMAP',
            '#ifdef USE_SHADOWMAP\n' + PCSS
        );
        _shader = _shader.replace(
            'return shadow;',
            '#if defined( SHADOWMAP_TYPE_PCF_SOFT )\n\t\t\treturn PCSS( shadowMap, shadowCoord );\n\t\t#else\n\t\t\treturn shadow;\n\t\t#endif'
        );
        THREE.ShaderChunk.shadowmap_pars_fragment = _shader;


        // --- 1. CONFIGURACIÓN Y CONSTANTES ---
        const VISUAL_SCALE = {
            sunRadius: 12,
            earthRadius: 3.5,
            moonRadius: 1.0,
            earthOrbitRadius: 200,
            moonOrbitRadius: 12
        };

        var currentScale = { ...VISUAL_SCALE };

        // Base Speeds (radians per frame / multiplier)
        const BASE_SPEEDS = {
            rotSun: 0.002,
            rotEarth: 0.03,
            rotMoon: 0.005,
            orbitEarth: 0.001,
            orbitMoon: 0.013368268,      // 365.25 / 27.321661 = 13.368268x (Revoluciones sidéreas de la Luna por año)
            precessionEarth: 0.002,      // Precesión axial visible (~52s ciclo completo a 1x, 10s a 5x)
            precessionMoon: 0.003,       // Precesión nodal lunar regresiva y nutación
            apsidesMoon: 0.001           // Precesión del perigeo/apsidial progresiva
        };

        // Current Speeds Multipliers
        var multipliers = {
            rotSun: 1.0,
            rotEarth: 1.0,
            rotMoon: 1.0,
            orbitEarth: 1.0,
            orbitMoon: 1.0,
            precessionEarth: 1.0,
            precessionMoon: 1.0,
            apsidesMoon: 1.0,
            timeScale: 1.0
        };

        // Angles (degrees)
        var angles = {
            obliqEarth: 23.4,
            incMoon: 5.1,
            eccentricityMoon: 0.055
        };

        var isPlaying = true;
        var isTidalLocked = true;
        var showHelpers = {
            constellations: true,
            orbits: true,
            axes: true,
            celestialGrid: true,
            geoGrids: true,
            eclipticPlane: true,
            eclipseSectors: false,
            shadowFootprint: false,
            precessionEarth: false,
            precessionMoon: false,
            axisProjectionLine: false,
            subsolarPoint: false,
            trajectoryTrails: false
        };

        const INITIAL_EARTH_ORBIT = 0; // Starts at geometric 0° (Summer Solstice alignment)

        // Animation States (Angles in radians)
        var states = {
            rotSun: 0,
            rotEarth: 0,
            rotMoon: 0,
            orbitEarth: INITIAL_EARTH_ORBIT,
            orbitMoon: 0,
            precessionEarth: 0,
            precessionMoon: 0,
            apsidesMoon: 0,
            days: 0
        };

        // Event log state tracking
        var lastLoggedYear = 1;
        var lastSeason = ""; // Starts empty to log the initial season on Day 1
        var lastMoonPhase = "";
        var lastEclipseState = "Ninguno";

        // Three.js Core Variables
        var scene, camera, renderer, controls;
        var sunMesh, earthMesh, moonMesh;
        var sunGroup, earthGroup, earthPrecessionGroup, earthTiltGroup, moonPrecessionGroup, moonOrbitGroup, moonGroup, moonTiltGroup;
        var ambientLight, pointLight, shadowLight;
        var earthOrbitLine, moonOrbitLine;
        var earthOrbitArrow, moonOrbitArrow;
        var earthAxisLine, eclipticAxisLine, moonOrbitAxisLine, moonAxisLine;
        var moonDepthLine; // Vertical depth vector for Moon
        var sunCoronaSprite;
        var starsMaterial; // Global stars material for brightness control
        var starfield;     // Global starfield Points object (centered on Sun)
        var celestialGrid;  // Global celestial coordinates grid
        var celestialPrecessionCircle; // Global line object for Earth's precession circle on the celestial sphere
        var celestialPrecessionCross;  // Global cross object for current axis projection on the celestial sphere
        var axisProjectionLine;        // Global guide line from Earth to the precession cross
        var constellationLines; // Global constellation lines mesh
        var eclipticPlaneMesh; // Global infinite fading ecliptic plane mesh
        var eclipseSectorsMesh; // Global 3D mesh for the two Eclipse Season sectors
        var earthMaterial;       // Global Earth material
        var earthGeoGrid, moonGeoGrid; // Global geographical grids for Earth and Moon
        var earthPrecessionTrail, moonPrecessionTrail; // Trail line meshes for axis precessions
        var barycenterMarker, barycenterAxisLine, earthBaryOrbitLine, earthMoonBarLine;
        var barycenterRadiusEarth = 0.73; // Real Earth-Moon barycenter distance (~0.73 R_earth inside Earth)
        var precessionEarthDegPerYear = 0.014; // Axial precession rate in deg/year (real = 0.014 deg/yr = 50.3"/yr)
        var earthTrail, moonTrail, barycenterTrail;
        const MAX_TRAJ_POINTS = 900;
        let subsolarMarker, sublunarMarker, terminatorRing, lineOfApsides;

        const _vSunToMoonDir = new THREE.Vector3();
        const _vMoonWorldPos = new THREE.Vector3();
        var earthPrecessionHistory = []; // Array of THREE.Vector3 (positions on celestial sphere)
        var moonPrecessionHistory  = []; // Array of THREE.Vector3
        const MAX_TRAIL_POINTS = 3000;  // Max retained positions — enough to show long-term precession + nutation pattern
        var nutationEnabled   = false;  // Whether nutation perturbation is active
        var nutationAmplitude = 2.0;    // Visual amplitude in degrees (Δε); Δψ = amplitude * 1.87

        // Reusable static vectors to eliminate GC memory allocations in 60 FPS animation loop
        const _vEarthPos = new THREE.Vector3();
        const _vMoonPos = new THREE.Vector3();
        const _vEarthToSun = new THREE.Vector3();
        const _vEarthToMoon = new THREE.Vector3();
        const _vCross = new THREE.Vector3();
        const _vEM = new THREE.Vector3();
        const _vSE_dir = new THREE.Vector3();
        const _vPerp = new THREE.Vector3();
        const _vDelta = new THREE.Vector3();
        const _vDesiredPos = new THREE.Vector3();
        const _vSunToEarthDir = new THREE.Vector3();
        const _vTipWorld = new THREE.Vector3();
        const _vTipLocal = new THREE.Vector3();
        const _vBaryOffset = new THREE.Vector3();
        const _vTmp = new THREE.Vector3();
        const _vYAxis = new THREE.Vector3(0, 1, 0);
        const _vZAxis = new THREE.Vector3(0, 0, 1);
        const _vOrbitArrowDir = new THREE.Vector3();

        class TrajectoryTrail {
            constructor(hexColor, maxPoints) {
                this.maxPoints = maxPoints;
                this.color = new THREE.Color(hexColor);
                this.positions = new Float32Array(maxPoints * 3);
                this.colors = new Float32Array(maxPoints * 3);
                this.count = 0;
                this.dirty = false;
                this.lastPoint = new THREE.Vector3(NaN, NaN, NaN);

                this.geometry = new THREE.BufferGeometry();
                const posAttr = new THREE.BufferAttribute(this.positions, 3);
                posAttr.setUsage(THREE.DynamicDrawUsage);
                const colAttr = new THREE.BufferAttribute(this.colors, 3);
                colAttr.setUsage(THREE.DynamicDrawUsage);
                this.geometry.setAttribute('position', posAttr);
                this.geometry.setAttribute('color', colAttr);
                this.geometry.setDrawRange(0, 0);

                this.material = new THREE.LineBasicMaterial({
                    vertexColors: true,
                    transparent: true,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                });

                this.line = new THREE.Line(this.geometry, this.material);
                this.line.frustumCulled = false;
            }

            addPoint(vec3, minDist) {
                if (!Number.isNaN(this.lastPoint.x) && this.lastPoint.distanceToSquared(vec3) < minDist * minDist) {
                    return;
                }
                this.lastPoint.copy(vec3);

                if (this.count < this.maxPoints) {
                    this.positions[this.count * 3]     = vec3.x;
                    this.positions[this.count * 3 + 1] = vec3.y;
                    this.positions[this.count * 3 + 2] = vec3.z;
                    this.count++;
                } else {
                    this.positions.copyWithin(0, 3, this.maxPoints * 3);
                    this.positions[(this.maxPoints - 1) * 3]     = vec3.x;
                    this.positions[(this.maxPoints - 1) * 3 + 1] = vec3.y;
                    this.positions[(this.maxPoints - 1) * 3 + 2] = vec3.z;
                }
                this.dirty = true;
            }

            flush() {
                if (!this.dirty || this.count < 2) return;
                const r = this.color.r, g = this.color.g, b = this.color.b;
                for (let i = 0; i < this.count; i++) {
                    const alpha = Math.pow((i + 1) / this.count, 1.5);
                    this.colors[i * 3]     = r * alpha;
                    this.colors[i * 3 + 1] = g * alpha;
                    this.colors[i * 3 + 2] = b * alpha;
                }
                this.geometry.setDrawRange(0, this.count);
                this.geometry.attributes.position.needsUpdate = true;
                this.geometry.attributes.color.needsUpdate = true;
                this.dirty = false;
            }

            reset() {
                this.count = 0;
                this.dirty = false;
                this.lastPoint.set(NaN, NaN, NaN);
                this.geometry.setDrawRange(0, 0);
                this.geometry.attributes.position.needsUpdate = true;
                this.geometry.attributes.color.needsUpdate = true;
            }

            setVisible(visible) {
                this.line.visible = visible;
            }
        }

        function getBarycenterRatio() {
            if (barycenterRadiusEarth <= 0) return 0;
            return Math.min(0.45, (barycenterRadiusEarth * currentScale.earthRadius) / currentScale.moonOrbitRadius);
        }

        function clearTrajectoryTrails() {
            if (earthTrail) earthTrail.reset();
            if (moonTrail) moonTrail.reset();
            if (barycenterTrail) barycenterTrail.reset();
        }

        // --- 2. GENERADORES DE TEXTURAS PROCEDIMENTALES ---
        function createSunTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 256;
            const ctx = canvas.getContext('2d');
            
            // Clean, uniform solar yellow-orange background with a very subtle vertical gradient
            const grad = ctx.createLinearGradient(0, 0, 0, 256);
            grad.addColorStop(0, '#ffbf00');
            grad.addColorStop(0.5, '#ffa300');
            grad.addColorStop(1, '#ffbf00');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 512, 256);
            
            // Draw just 1 small group of 2 to 3 sunspots (extremely simplified)
            ctx.fillStyle = 'rgba(40, 8, 0, 0.85)';
            let gx = 180 + Math.random() * 150;
            let gy = 100 + Math.random() * 56;
            let spotsInGroup = 2 + Math.floor(Math.random() * 2); // 2 or 3 spots total
            for (let s = 0; s < spotsInGroup; s++) {
                let sx = gx + (Math.random() - 0.5) * 20;
                let sy = gy + (Math.random() - 0.5) * 10;
                let r = 1.2 + Math.random() * 2.3;
                
                ctx.beginPath();
                ctx.arc(sx, sy, r, 0, Math.PI * 2);
                ctx.fill();
            }
            
            return new THREE.CanvasTexture(canvas);
        }

        function createSunGlowTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 128;
            canvas.height = 128;
            const ctx = canvas.getContext('2d');
            
            let grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
            grad.addColorStop(0, 'rgba(255, 230, 150, 1.0)');
            grad.addColorStop(0.15, 'rgba(255, 140, 0, 0.8)');
            grad.addColorStop(0.4, 'rgba(255, 50, 0, 0.3)');
            grad.addColorStop(0.7, 'rgba(255, 20, 0, 0.08)');
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(64, 64, 64, 0, Math.PI * 2);
            ctx.fill();
            
            return new THREE.CanvasTexture(canvas);
        }


        function loadPlanetaryTexture(localUrl, cdnUrl, getMaterial) {
            const loader = new THREE.TextureLoader();
            loader.setCrossOrigin('anonymous');

            function applyTex(tex) {
                const mat = getMaterial();
                if (!tex || !mat) return;
                tex.needsUpdate = true;
                if (mat.map && mat.map !== tex && mat.map.dispose) {
                    mat.map.dispose();
                }
                mat.map = tex;
                mat.needsUpdate = true;
            }

            loader.load(
                localUrl,
                applyTex,
                undefined,
                function () {
                    loader.load(cdnUrl, applyTex);
                }
            );
        }

        function createEarthFallbackTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 128;
            const ctx = canvas.getContext('2d');

            // Ocean base
            ctx.fillStyle = '#1b4f8c';
            ctx.fillRect(0, 0, 256, 128);

            // Schematic continents
            ctx.fillStyle = '#3b7a47';
            const lands = [
                {x: 68, y: 46, rx: 18, ry: 22},
                {x: 82, y: 84, rx: 12, ry: 20},
                {x: 134, y: 40, rx: 22, ry: 14},
                {x: 142, y: 74, rx: 15, ry: 22},
                {x: 182, y: 46, rx: 28, ry: 18},
                {x: 205, y: 90, rx: 14, ry: 10}
            ];
            lands.forEach(l => {
                ctx.beginPath();
                ctx.ellipse(l.x, l.y, l.rx, l.ry, 0.2, 0, Math.PI * 2);
                ctx.fill();
            });

            // Polar ice caps
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(0, 0, 256, 8);
            ctx.fillRect(0, 120, 256, 8);

            return new THREE.CanvasTexture(canvas);
        }

        function createEarthTexture() {
            loadPlanetaryTexture(
                'earth_topo_2048.jpg',
                'https://cdn.jsdelivr.net/gh/diegorodriguezperegrin/besselian-explorer@main/earth_topo_2048.jpg',
                () => earthMaterial
            );
            return createEarthFallbackTexture();
        }

        function loadMoonTexture(targetMaterial) {
            loadPlanetaryTexture(
                'moon_topo_2048.jpg',
                'https://cdn.jsdelivr.net/gh/diegorodriguezperegrin/besselian-explorer@main/moon_topo_2048.jpg',
                () => targetMaterial
            );
        }

        function createMoonTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 128;
            const ctx = canvas.getContext('2d');
            
            // Moon base gray
            ctx.fillStyle = '#9e9e9e';
            ctx.fillRect(0, 0, 256, 128);
            
            // Maria (dark flat plains)
            ctx.fillStyle = '#6e6e6e';
            const mariaSpots = [
                {x: 60, y: 50, rx: 25, ry: 15},
                {x: 100, y: 70, rx: 30, ry: 20},
                {x: 140, y: 40, rx: 20, ry: 12},
                {x: 190, y: 65, rx: 18, ry: 14},
                {x: 70, y: 90, rx: 15, ry: 10}
            ];
            
            mariaSpots.forEach(m => {
                ctx.beginPath();
                ctx.ellipse(m.x, m.y, m.rx, m.ry, Math.random() * Math.PI, 0, Math.PI * 2);
                ctx.fill();
            });
            
            // Lunar Highlands / Craters (Light gray rim, darker inside)
            for (let i = 0; i < 50; i++) {
                let cx = Math.random() * 256;
                let cy = Math.random() * 128;
                let r = 1.5 + Math.random() * 6;
                
                // Rim
                ctx.fillStyle = '#cccccc';
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.fill();
                
                // Shadow / Depth
                ctx.fillStyle = '#5c5c5c';
                ctx.beginPath();
                ctx.arc(cx - r * 0.12, cy - r * 0.12, r * 0.8, 0, Math.PI * 2);
                ctx.fill();
                
                // Center peak
                if (r > 4.5 && Math.random() > 0.4) {
                    ctx.fillStyle = '#dfdfdf';
                    ctx.beginPath();
                    ctx.arc(cx - r * 0.1, cy - r * 0.1, r * 0.15, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            
            return new THREE.CanvasTexture(canvas);
        }

        // --- 3. INICIALIZACIÓN DE LA ESCENA 3D ---
        function init() {
            // Container
            const container = document.getElementById('canvas-container');
            
            // Scene
            scene = new THREE.Scene();
            
            // Camera
            camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 2000);
            camera.position.set(0, 105, 340);
            
            // Renderer
            renderer = new THREE.WebGLRenderer({ antialias: true });
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.setPixelRatio(window.devicePixelRatio);
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            container.appendChild(renderer.domElement);
            
            // Controls
            controls = new THREE.OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.dampingFactor = 0.05;
            controls.maxDistance = 600;
            controls.minDistance = 5;
            controls.addEventListener('start', () => {
                if (currentCameraPreset === 'sol-tierra' || currentCameraPreset === 'tierra-sol') {
                    currentCameraPreset = 'free';
                    document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
                }
            });

            if (typeof window !== 'undefined') {
                window.scene = scene;
                window.camera = camera;
                window.renderer = renderer;
                window.controls = controls;
            }
            
            // Lights
            setupLights();
            
            // Planetary Bodies and Groups
            createUniverse();
            
            // Helpers and Guides (Orbits, Axis, Shadow Cones)
            createVisualHelpers();
            
            // Initialize camera preset and target explicitly on load
            setCameraPreset('sun');
            if (typeof updateGridBrightness === 'function') {
                updateGridBrightness(0.5);
            }
            
            // Event Listeners
            window.addEventListener('resize', onWindowResize);

            // Click / hover picking on Sun and Earth-Moon system
            const _raycaster = new THREE.Raycaster();
            const _pointerNDC = new THREE.Vector2();
            const _projVec = new THREE.Vector3();
            let _ptrDownX = 0;
            let _ptrDownY = 0;

            function pickCelestialTarget(clientX, clientY) {
                const rect = renderer.domElement.getBoundingClientRect();
                if (!rect.width || !rect.height) return null;

                _pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
                _pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
                _raycaster.setFromCamera(_pointerNDC, camera);

                const targets = [sunMesh, earthMesh, moonMesh].filter(Boolean);
                const hits = _raycaster.intersectObjects(targets, false);
                if (hits.length > 0) {
                    const obj = hits[0].object;
                    if (obj === sunMesh) return 'sun';
                    if (obj === earthMesh || obj === moonMesh) return 'earth';
                }

                // Fallback by screen-space proximity for distant views
                const clickX = clientX - rect.left;
                const clickY = clientY - rect.top;

                if (earthGroup) {
                    earthGroup.getWorldPosition(_projVec);
                    _projVec.project(camera);
                    if (_projVec.z < 1) {
                        const ex = (_projVec.x * 0.5 + 0.5) * rect.width;
                        const ey = (-_projVec.y * 0.5 + 0.5) * rect.height;
                        if (Math.hypot(clickX - ex, clickY - ey) <= 36) return 'earth';
                    }
                }
                if (sunGroup) {
                    sunGroup.getWorldPosition(_projVec);
                    _projVec.project(camera);
                    if (_projVec.z < 1) {
                        const sx = (_projVec.x * 0.5 + 0.5) * rect.width;
                        const sy = (-_projVec.y * 0.5 + 0.5) * rect.height;
                        if (Math.hypot(clickX - sx, clickY - sy) <= 32) return 'sun';
                    }
                }
                return null;
            }

            renderer.domElement.addEventListener('pointerdown', (e) => {
                _ptrDownX = e.clientX;
                _ptrDownY = e.clientY;
            });

            renderer.domElement.addEventListener('pointerup', (e) => {
                if (Math.hypot(e.clientX - _ptrDownX, e.clientY - _ptrDownY) >= 6) return;
                const target = pickCelestialTarget(e.clientX, e.clientY);
                if (target) setCameraPreset(target);
            });

            renderer.domElement.addEventListener('pointermove', (e) => {
                renderer.domElement.style.cursor = pickCelestialTarget(e.clientX, e.clientY) ? 'pointer' : '';
            });

            // WebGL context resilience handlers for iframe / mobile stability
            renderer.domElement.addEventListener('webglcontextlost', function(event) {
                event.preventDefault();
                console.warn('WebGL context lost. Rendering loop paused.');
            }, false);

            renderer.domElement.addEventListener('webglcontextrestored', function(event) {
                console.info('WebGL context restored. Reinitializing 3D scene...');
                if (typeof resetSimulation === 'function') {
                    resetSimulation();
                }
            }, false);
            
            // Hide Loader
            setTimeout(() => {
                const loader = document.getElementById('loader');
                if (loader) {
                    loader.style.opacity = '0';
                    setTimeout(() => loader.style.display = 'none', 500);
                }
            }, 800);
            
            // Start Loop via requestAnimationFrame to guarantee a valid timestamp from the browser
            requestAnimationFrame(animate);
        }

        // Fixed J2000 mean obliquity so stars & constellations remain fixed in ecliptic space
        // even when the user adjusts Earth's axial obliquity slider
        const ECLIPTIC_OBLIQUITY_J2000 = 23.439;

        function raDecToVector(raDeg, decDeg, R = 1200) {
            const theta = THREE.MathUtils.degToRad(raDeg);
            const phi = THREE.MathUtils.degToRad(decDeg);
            const vEq = new THREE.Vector3(
                -R * Math.cos(phi) * Math.sin(theta),
                R * Math.sin(phi),
                -R * Math.cos(phi) * Math.cos(theta)
            );
            vEq.applyAxisAngle(_vZAxis, THREE.MathUtils.degToRad(ECLIPTIC_OBLIQUITY_J2000));
            return vEq;
        }

        // Catálogo de estrellas reales principales que forman las constelaciones (Norte, Sur y Zodíaco)
        const REAL_STAR_CATALOG = [
            // Ursa Minor (Polaris y Osa Menor)
            [37.95, 89.26], [263.07, 86.59], [254.91, 82.04], [236.38, 77.79], [244.80, 75.76], [230.22, 71.83], [222.67, 74.16],
            // Ursa Major (Osa Mayor / El Carro)
            [166.01, 61.75], [165.46, 56.38], [178.45, 53.69], [184.00, 57.03], [193.51, 55.96], [201.00, 54.92], [206.88, 49.31], [137.64, 60.72], [148.91, 56.38], [140.54, 54.92],
            // Cassiopeia (Casiopea)
            [28.50, 63.67], [21.45, 60.23], [14.18, 60.72], [10.13, 56.54], [2.29, 59.15],
            // Orion, Canis Major (Sirius) y Canis Minor (Procyon)
            [88.79, 7.41], [81.28, 6.35], [83.84, 9.93], [85.19, -1.94], [84.05, -1.20], [83.00, -0.30], [86.94, -9.67], [78.63, -8.20],
            [101.29, -16.72], [114.83, 5.22],
            // Triángulo de Verano (Cygnus, Lyra, Aquila)
            [310.36, 45.28], [305.56, 40.26], [292.68, 27.96], [296.38, 45.13], [311.60, 33.97],
            [279.23, 38.78], [282.52, 33.36], [284.73, 32.69], [283.60, 36.90], [281.10, 39.70],
            [297.70, 8.87], [296.56, 10.61], [297.73, 6.40], [286.35, 13.86], [302.93, -0.77], [298.14, 1.01],
            // Pegasus y Andromeda
            [2.10, 29.09], [345.82, 28.08], [346.19, 15.21], [3.31, 15.18], [17.43, 35.62], [10.98, 41.27],
            // Boötes (Arcturus), Virgo (Spica), Leo (Regulus)
            [213.91, 19.18], [198.86, -11.16], [152.09, 11.97], [177.26, 14.57], [155.30, 19.84], [168.50, 20.53],
            // Las 12 Constelaciones del Zodíaco
            // Aries
            [31.80, 23.46], [28.70, 20.81], [28.00, 19.29],
            // Taurus (Aldebarán y Pléyades)
            [68.98, 16.51], [81.57, 28.61], [56.87, 24.11], [67.15, 19.18], [84.41, 21.14], [56.45, 24.37], [57.29, 24.14],
            // Gemini (Cástor y Pólux)
            [113.65, 31.89], [116.33, 28.03], [99.43, 16.39], [96.44, 22.51], [108.02, 21.98], [106.03, 20.57],
            // Cancer
            [132.85, 11.86], [128.53, 18.15], [128.66, 18.00], [122.36, 18.16],
            // Leo
            [152.09, 11.97], [177.26, 14.57], [155.30, 19.84], [168.50, 20.53], [147.20, 23.77], [149.00, 26.00],
            // Virgo
            [198.86, -11.16], [190.92, -1.45], [195.54, 10.96], [198.55, -0.67], [200.98, -1.45],
            // Libra
            [222.67, -9.38], [226.62, -16.04], [233.17, -14.79],
            // Scorpius (Antares)
            [247.35, -26.43], [263.40, -37.03], [265.63, -42.99], [240.48, -22.62], [241.36, -19.80], [252.17, -34.29],
            // Sagittarius
            [276.99, -34.38], [282.52, -26.30], [287.68, -29.88], [274.63, -29.83], [276.43, -21.02],
            // Capricornus
            [325.88, -16.13], [304.41, -14.78], [304.35, -12.54],
            // Aquarius
            [324.74, -5.57], [331.44, -0.32], [344.41, -20.90],
            // Pisces
            [22.88, 7.58], [349.33, 3.28], [20.70, 9.16],
            // Auriga (Capella) y Perseus (Mirfak, Algol)
            [79.17, 45.99], [74.74, 41.23], [89.74, 37.21], [74.88, 33.17],
            [51.08, 49.86], [47.04, 40.96], [48.31, 53.50], [58.88, 40.01],
            // Estrellas del hemisferio Sur (Fomalhaut, Canopus, Cruz del Sur, Alpha Centauri)
            [344.41, -29.62], [95.99, -52.70], [186.65, -63.10], [191.93, -59.69], [219.90, -60.83], [210.95, -60.37]
        ];

        // --- 4. CREACIÓN DE ELEMENTOS ---
        function createStarfield(parentGroup) {
            const starsGeometry = new THREE.BufferGeometry();
            const positions = [];

            // Convertir las coordenadas astronómicas reales (RA, Dec en grados) a vectores 3D en la esfera celeste R=1200
            REAL_STAR_CATALOG.forEach(star => {
                const raDeg = star[0];
                const decDeg = star[1];
                const v = raDecToVector(raDeg, decDeg, 1200);
                positions.push(v.x, v.y, v.z);
            });

            starsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

            starsMaterial = new THREE.PointsMaterial({
                color: 0xffffff,
                size: 3.5,
                sizeAttenuation: true,
                transparent: true,
                opacity: 0.95,
                fog: false
            });

            starfield = new THREE.Points(starsGeometry, starsMaterial);
            parentGroup.add(starfield); // Centrado en el Sol (origen)
        }

        function setupLights() {
            ambientLight = new THREE.AmbientLight(0xffffff, 0.08);
            scene.add(ambientLight);
            
            // Point Light at origin (inside the Sun) to illuminate scene in all directions (without casting shadows)
            pointLight = new THREE.PointLight(0xffffff, 0.3, 600);
            scene.add(pointLight);
            
            // Directional Light positioned at the Sun (0,0,0) to cast shadows outwards along Sun-Earth vector
            shadowLight = new THREE.DirectionalLight(0xffffff, 2.8);
            shadowLight.position.set(0, 0, 0);
            shadowLight.castShadow = true;
            
            // Configure shadow mapping parameters for maximum sharpness around Earth-Moon
            shadowLight.shadow.mapSize.width = 2048;
            shadowLight.shadow.mapSize.height = 2048;
            shadowLight.shadow.bias = -0.0003;
            updateShadowFrustum();
            
            scene.add(shadowLight);
        }

        function updateShadowFrustum() {
            if (!shadowLight) return;

            const apogee = currentScale.moonOrbitRadius * (1 + angles.eccentricityMoon);
            const frSize = Math.max(15, apogee + currentScale.earthRadius + currentScale.moonRadius + 6);

            shadowLight.shadow.camera.left   = -frSize;
            shadowLight.shadow.camera.right  =  frSize;
            shadowLight.shadow.camera.top    =  frSize;
            shadowLight.shadow.camera.bottom = -frSize;
            shadowLight.shadow.camera.near   = Math.max(1, currentScale.earthOrbitRadius - frSize - 10);
            shadowLight.shadow.camera.far    = currentScale.earthOrbitRadius + frSize + 10;
            shadowLight.shadow.camera.updateProjectionMatrix();
        }

        // --- GESTIÓN ROBUSTA DE MEMORIA VRAM (GPU DISPOSAL) ---
        function dispose3DObject(obj) {
            if (!obj) return;
            if (obj.children && obj.children.length > 0) {
                for (let i = obj.children.length - 1; i >= 0; i--) {
                    dispose3DObject(obj.children[i]);
                }
            }
            if (obj.geometry && typeof obj.geometry.dispose === 'function') {
                obj.geometry.dispose();
            }
            if (obj.material) {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach(m => disposeMaterial(m));
                } else {
                    disposeMaterial(obj.material);
                }
            }
            if (obj.parent) {
                obj.parent.remove(obj);
            }
        }

        function disposeMaterial(mat) {
            if (!mat) return;
            if (mat.map && mat.map.dispose) mat.map.dispose();
            if (mat.lightMap && mat.lightMap.dispose) mat.lightMap.dispose();
            if (mat.bumpMap && mat.bumpMap.dispose) mat.bumpMap.dispose();
            if (mat.normalMap && mat.normalMap.dispose) mat.normalMap.dispose();
            if (mat.specularMap && mat.specularMap.dispose) mat.specularMap.dispose();
            if (mat.envMap && mat.envMap.dispose) mat.envMap.dispose();
            mat.dispose();
        }

        function createUniverse() {
            // Materials
            const sunMaterial = new THREE.MeshBasicMaterial({
                map: createSunTexture(),
                fog: false
            });
            
            earthMaterial = new THREE.MeshStandardMaterial({
                map: createEarthTexture(),
                roughness: 0.8,
                metalness: 0.1
            });
            
            const moonMaterial = new THREE.MeshStandardMaterial({
                map: createMoonTexture(),
                roughness: 0.9,
                metalness: 0.0
            });
            loadMoonTexture(moonMaterial);
            
            // 1. SUN
            sunGroup = new THREE.Group();
            scene.add(sunGroup);
            
            const sunGeom = new THREE.SphereGeometry(currentScale.sunRadius, 32, 32);
            sunMesh = new THREE.Mesh(sunGeom, sunMaterial);
            sunGroup.add(sunMesh);
            
            // Sun Corona Flare
            const coronaMat = new THREE.SpriteMaterial({
                map: createSunGlowTexture(),
                color: 0xffa31a,
                transparent: true,
                opacity: 0.65,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                fog: false
            });
            sunCoronaSprite = new THREE.Sprite(coronaMat);
            sunCoronaSprite.scale.set(currentScale.sunRadius * 2.8, currentScale.sunRadius * 2.8, 1);
            sunGroup.add(sunCoronaSprite);

            // 2. EARTH GROUP (Handles translation orbit of the Earth-Moon barycenter around Sun)
            earthGroup = new THREE.Group();
            scene.add(earthGroup);
            shadowLight.target = earthGroup;
            
            // Earth Precession Group (Handles slow axial precession rotation around Y axis & barycenter offset)
            earthPrecessionGroup = new THREE.Group();
            earthGroup.add(earthPrecessionGroup);
            
            // 3. EARTH TILT GROUP (Handles Earth's axial obliquity tilt)
            earthTiltGroup = new THREE.Group();
            earthPrecessionGroup.add(earthTiltGroup);
            
            // Earth Mesh
            const earthGeom = new THREE.SphereGeometry(currentScale.earthRadius, 32, 32);
            earthMesh = new THREE.Mesh(earthGeom, earthMaterial);
            earthMesh.castShadow = true;
            earthMesh.receiveShadow = true;
            earthTiltGroup.add(earthMesh);
            
            // Moon Precession Group (Handles slow nodal precession rotation around Y axis)
            moonPrecessionGroup = new THREE.Group();
            earthGroup.add(moonPrecessionGroup);
            
            // 4. MOON ORBIT GROUP (Handles Moon's inclined orbital plane around Earth)
            moonOrbitGroup = new THREE.Group();
            moonPrecessionGroup.add(moonOrbitGroup);
            
            // Moon Group (Handles orbital positioning in the inclined plane)
            moonGroup = new THREE.Group();
            moonOrbitGroup.add(moonGroup);
            
            // Moon Tilt Group (Cassini 3rd Law: Moon's spin axis is tilted 1.54° from Ecliptic normal,
            // opposite to the orbital plane inclination → -(incMoon + 1.54°) relative to orbital normal)
            moonTiltGroup = new THREE.Group();
            moonTiltGroup.rotation.z = -THREE.MathUtils.degToRad(angles.incMoon + 1.54);
            moonGroup.add(moonTiltGroup);
            
            // Moon Mesh
            const moonGeom = new THREE.SphereGeometry(currentScale.moonRadius, 32, 32);
            moonMesh = new THREE.Mesh(moonGeom, moonMaterial);
            moonMesh.castShadow = true;
            moonMesh.receiveShadow = true;
            moonTiltGroup.add(moonMesh);
            
            // Set Earth and Moon positions
            updatePositionsAndTilts();
        }

        function createVisualHelpers() {
            // Dispose previous helpers cleanly to prevent GPU VRAM leaks on scale/reset
            dispose3DObject(starfield);
            dispose3DObject(earthOrbitLine);
            dispose3DObject(moonOrbitLine);
            dispose3DObject(lineOfApsides);
            dispose3DObject(earthAxisLine);
            dispose3DObject(eclipticAxisLine);
            dispose3DObject(moonOrbitAxisLine);
            dispose3DObject(moonAxisLine);
            dispose3DObject(moonDepthLine);
            dispose3DObject(barycenterMarker);
            dispose3DObject(barycenterAxisLine);
            dispose3DObject(earthBaryOrbitLine);
            dispose3DObject(earthMoonBarLine);
            if (earthTrail) dispose3DObject(earthTrail.line);
            if (moonTrail) dispose3DObject(moonTrail.line);
            if (barycenterTrail) dispose3DObject(barycenterTrail.line);
            dispose3DObject(constellationLines);
            dispose3DObject(celestialGrid);
            dispose3DObject(eclipticPlaneMesh);
            dispose3DObject(eclipseSectorsMesh);
            dispose3DObject(earthGeoGrid);
            dispose3DObject(moonGeoGrid);
            dispose3DObject(earthPrecessionTrail);
            dispose3DObject(moonPrecessionTrail);
            dispose3DObject(subsolarMarker);
            dispose3DObject(sublunarMarker);
            dispose3DObject(terminatorRing);
            dispose3DObject(celestialPrecessionCircle);
            dispose3DObject(celestialPrecessionCross);
            dispose3DObject(axisProjectionLine);

            // Starfield — centered on Sun (origin)
            createStarfield(scene);

            // Orbit lines (circular paths)
            const materialOrbit = new THREE.LineBasicMaterial({
                color: 0x34d399,
                transparent: true,
                opacity: 0.85,
                linewidth: 2
            });
            
            // Earth Orbit Line
            const earthOrbitGeom = new THREE.BufferGeometry();
            const earthOrbitPoints = [];
            const earthSegments = 360;
            for (let i = 0; i <= earthSegments; i++) {
                const theta = (i / earthSegments) * Math.PI * 2;
                earthOrbitPoints.push(new THREE.Vector3(Math.cos(theta) * currentScale.earthOrbitRadius, 0, -Math.sin(theta) * currentScale.earthOrbitRadius));
            }
            earthOrbitGeom.setFromPoints(earthOrbitPoints);
            earthOrbitLine = new THREE.Line(earthOrbitGeom, materialOrbit);
            earthOrbitArrow = new THREE.Mesh(
                new THREE.ConeGeometry(0.18, 0.65, 16),
                new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.92, depthWrite: false })
            );
            earthOrbitArrow.frustumCulled = false;
            earthOrbitLine.add(earthOrbitArrow);
            scene.add(earthOrbitLine);
            
            // Moon Orbit Line
            const segments = 128;
            const moonOrbitGeom = new THREE.BufferGeometry();
            const moonOrbitPosArray = new Float32Array((segments + 1) * 3);
            for (let i = 0; i <= segments; i++) {
                const theta = (i / segments) * Math.PI * 2;
                moonOrbitPosArray[i * 3]     = Math.cos(theta) * currentScale.moonOrbitRadius;
                moonOrbitPosArray[i * 3 + 1] = 0;
                moonOrbitPosArray[i * 3 + 2] = -Math.sin(theta) * currentScale.moonOrbitRadius;
            }
            moonOrbitGeom.setAttribute('position', new THREE.BufferAttribute(moonOrbitPosArray, 3));
            const materialMoonOrbit = new THREE.LineBasicMaterial({
                color: 0x38bdf8,
                transparent: true,
                opacity: 0.70
            });
            moonOrbitLine = new THREE.Line(moonOrbitGeom, materialMoonOrbit);
            moonOrbitLine.frustumCulled = false;
            moonOrbitArrow = new THREE.Mesh(
                new THREE.ConeGeometry(0.12, 0.44, 16),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92, depthWrite: false })
            );
            moonOrbitArrow.frustumCulled = false;
            moonOrbitLine.add(moonOrbitArrow);
            moonOrbitGroup.add(moonOrbitLine);
            
            // Re-create Tour 3D Markers
            createTourMarkers();
            
            // Line of Apsides (Perigee-Apogee Line)
            const apsidesGeom = new THREE.BufferGeometry();
            const apsidesPosArray = new Float32Array([
                -currentScale.moonOrbitRadius, 0, 0,
                 currentScale.moonOrbitRadius, 0, 0
            ]);
            apsidesGeom.setAttribute('position', new THREE.BufferAttribute(apsidesPosArray, 3));
            const materialApsides = new THREE.LineDashedMaterial({
                color: 0xffa500,
                dashSize: 0.4,
                gapSize: 0.2,
                transparent: true,
                opacity: 0.65
            });
            lineOfApsides = new THREE.Line(apsidesGeom, materialApsides);
            lineOfApsides.frustumCulled = false;
            lineOfApsides.computeLineDistances();
            lineOfApsides.visible = showHelpers.orbits;
            moonOrbitGroup.add(lineOfApsides);
            
            // Axis Indicators
            // Earth axial pole arrow
            const axisMat = new THREE.LineBasicMaterial({ color: 0x39e69e, transparent: true, opacity: 0.8 });
            const axisPoints = [
                new THREE.Vector3(0, -currentScale.earthRadius * 1.6, 0),
                new THREE.Vector3(0, currentScale.earthRadius * 1.6, 0)
            ];
            const axisGeom = new THREE.BufferGeometry().setFromPoints(axisPoints);
            earthAxisLine = new THREE.Line(axisGeom, axisMat);
            earthTiltGroup.add(earthAxisLine);
            
            // Ecliptic Normal (perpendicular to Earth's orbital plane, placed at Earth's position)
            const normalMat = new THREE.LineBasicMaterial({
                color: 0xff0000,
                transparent: true,
                opacity: 0.8,
                linewidth: 3
            });
            const normalPoints = [
                new THREE.Vector3(0, -currentScale.earthRadius * 1.6, 0),
                new THREE.Vector3(0, currentScale.earthRadius * 1.6, 0)
            ];
            const normalGeom = new THREE.BufferGeometry().setFromPoints(normalPoints);
            eclipticAxisLine = new THREE.Line(normalGeom, normalMat);
            earthGroup.add(eclipticAxisLine);

            // Moon Orbit Normal Axis (perpendicular to Moon's orbit plane)
            const moonNormalMat = new THREE.LineBasicMaterial({ color: 0x9d4edd, transparent: true, opacity: 0.5 });
            const moonNormalGeom = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(0, -currentScale.earthRadius * 1.4, 0),
                new THREE.Vector3(0, currentScale.earthRadius * 1.4, 0)
            ]);
            moonOrbitAxisLine = new THREE.Line(moonNormalGeom, moonNormalMat);
            moonOrbitGroup.add(moonOrbitAxisLine);

            // Moon Axial Pole Arrow (shows Cassini 1.54° tilt)
            const moonAxisMat = new THREE.LineBasicMaterial({ color: 0x39e69e, transparent: true, opacity: 0.8 });
            const moonAxisPoints = [
                new THREE.Vector3(0, -currentScale.moonRadius * 1.5, 0),
                new THREE.Vector3(0, currentScale.moonRadius * 1.5, 0)
            ];
            const moonAxisGeom = new THREE.BufferGeometry().setFromPoints(moonAxisPoints);
            moonAxisLine = new THREE.Line(moonAxisGeom, moonAxisMat);
            moonMesh.add(moonAxisLine);

            // Moon Ecliptic Depth Vector (Clean vertical projection down to Ecliptic Y=0)
            const depthLineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, linewidth: 1 });
            const depthLineGeom = new THREE.BufferGeometry();
            depthLineGeom.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
            moonDepthLine = new THREE.Line(depthLineGeom, depthLineMat);
            moonDepthLine.frustumCulled = false;
            scene.add(moonDepthLine);

            // Earth-Moon Barycenter (Common Rotation Axis) Helpers
            const baryVisible = barycenterRadiusEarth > 0;
            barycenterMarker = new THREE.Mesh(
                new THREE.SphereGeometry(Math.max(0.22, currentScale.earthRadius * 0.12), 16, 16),
                new THREE.MeshBasicMaterial({ color: 0xf59e0b })
            );
            barycenterMarker.visible = baryVisible;
            earthGroup.add(barycenterMarker);
            if (typeof window !== 'undefined') {
                window.barycenterMarker = barycenterMarker;
            }

            const baryAxisGeom = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(0, -currentScale.earthRadius * 1.9, 0),
                new THREE.Vector3(0, currentScale.earthRadius * 1.9, 0)
            ]);
            barycenterAxisLine = new THREE.Line(
                baryAxisGeom,
                new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 })
            );
            barycenterAxisLine.visible = baryVisible;
            moonOrbitGroup.add(barycenterAxisLine);

            const earthBaryOrbitGeom = new THREE.BufferGeometry();
            earthBaryOrbitGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segments + 1) * 3), 3));
            earthBaryOrbitLine = new THREE.Line(
                earthBaryOrbitGeom,
                new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.75 })
            );
            earthBaryOrbitLine.visible = baryVisible;
            moonOrbitGroup.add(earthBaryOrbitLine);

            const barLineGeom = new THREE.BufferGeometry();
            barLineGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
            earthMoonBarLine = new THREE.Line(
                barLineGeom,
                new THREE.LineDashedMaterial({ color: 0xfbbf24, dashSize: 0.35, gapSize: 0.2, transparent: true, opacity: 0.7 })
            );
            earthMoonBarLine.visible = baryVisible;
            moonOrbitGroup.add(earthMoonBarLine);

            // Trajectory Trails
            earthTrail = new TrajectoryTrail(0x34d399, MAX_TRAJ_POINTS);
            moonTrail = new TrajectoryTrail(0x38bdf8, MAX_TRAJ_POINTS);
            barycenterTrail = new TrajectoryTrail(0xf59e0b, MAX_TRAJ_POINTS);

            earthTrail.setVisible(showHelpers.trajectoryTrails);
            moonTrail.setVisible(showHelpers.trajectoryTrails);
            barycenterTrail.setVisible(showHelpers.trajectoryTrails && baryVisible);

            scene.add(earthTrail.line);
            scene.add(moonTrail.line);
            scene.add(barycenterTrail.line);
            
            if (typeof toggleHelper === 'function') {
                toggleHelper('orbits', showHelpers.orbits);
                toggleHelper('axes', showHelpers.axes);
            }
            
            // Constellation Lines — centered on Sun (origin)
            constellationLines = createConstellationLines();
            constellationLines.visible = showHelpers.constellations;
            scene.add(constellationLines);
            
            // Celestial Coordinate Grid — centered on Sun (origin), latitude 0 = Ecliptic
            celestialGrid = createCelestialGrid();
            celestialGrid.visible = showHelpers.celestialGrid;
            celestialGrid.material.opacity = parseFloat(document.getElementById('slider-grid-brightness')?.value || 0.15);
            scene.add(celestialGrid);
            
            // Ecliptic Plane Mesh (Soft infinite fading gradient glow)
            eclipticPlaneMesh = createEclipticPlaneMesh();
            eclipticPlaneMesh.visible = showHelpers.eclipticPlane;
            scene.add(eclipticPlaneMesh);
            
            // Eclipse Season Sectors (alineados con la Línea de Nodos)
            eclipseSectorsMesh = createEclipseSectorsMesh();
            eclipseSectorsMesh.visible = showHelpers.eclipseSectors;
            scene.add(eclipseSectorsMesh);
            
            // Earth and Moon Geographical Grids
            earthGeoGrid = createGeoGrid(currentScale.earthRadius + 0.015, 0x000000);
            earthGeoGrid.visible = showHelpers.geoGrids;
            earthMesh.add(earthGeoGrid);
            
            moonGeoGrid = createGeoGrid(currentScale.moonRadius + 0.015, 0x000000);
            moonGeoGrid.visible = showHelpers.geoGrids;
            moonMesh.add(moonGeoGrid);
            
            // Precession Trails (Fading circles in the sky)
            const earthTrailGeom = new THREE.BufferGeometry();
            const earthTrailMat = new THREE.LineBasicMaterial({
                vertexColors: true,
                transparent: true,
                linewidth: 2
            });
            earthPrecessionTrail = new THREE.Line(earthTrailGeom, earthTrailMat);
            scene.add(earthPrecessionTrail);
            
            const moonTrailGeom = new THREE.BufferGeometry();
            const moonTrailMat = new THREE.LineBasicMaterial({
                vertexColors: true,
                transparent: true,
                linewidth: 2
            });
            moonPrecessionTrail = new THREE.Line(moonTrailGeom, moonTrailMat);
            earthGroup.add(moonPrecessionTrail);

            // Subsolar and Sublunar Point Markers and Day/Night Terminator Line
            const subsolarGeom = new THREE.SphereGeometry(0.35, 16, 16);
            const subsolarMat = new THREE.MeshBasicMaterial({ color: 0xffea00, fog: false });
            subsolarMarker = new THREE.Mesh(subsolarGeom, subsolarMat);
            subsolarMarker.visible = showHelpers.subsolarPoint;
            earthGroup.add(subsolarMarker);

            const sublunarGeom = new THREE.SphereGeometry(0.3, 16, 16);
            const sublunarMat = new THREE.MeshBasicMaterial({ color: 0xcc99ff, fog: false });
            sublunarMarker = new THREE.Mesh(sublunarGeom, sublunarMat);
            sublunarMarker.visible = showHelpers.subsolarPoint;
            earthGroup.add(sublunarMarker);

            const terminatorPoints = [];
            for (let i = 0; i <= 64; i++) {
                const theta = (i / 64) * Math.PI * 2;
                const r = currentScale.earthRadius + 0.04;
                terminatorPoints.push(new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r, 0));
            }
            const terminatorGeom = new THREE.BufferGeometry().setFromPoints(terminatorPoints);
            const terminatorMat = new THREE.LineBasicMaterial({ color: 0xffea00, transparent: true, opacity: 0.8, linewidth: 2 });
            terminatorRing = new THREE.Line(terminatorGeom, terminatorMat);
            terminatorRing.visible = showHelpers.subsolarPoint;
            earthGroup.add(terminatorRing);

            // Celestial Precession Circle and Cross — centered on Sun (origin) at R=1200
            const precessionCircleGeom = new THREE.BufferGeometry();
            precessionCircleGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(129 * 3), 3));
            const precessionCircleMat = new THREE.LineBasicMaterial({
                color: 0x39e69e,
                transparent: true,
                opacity: 0.4,
                linewidth: 2
            });
            celestialPrecessionCircle = new THREE.LineLoop(precessionCircleGeom, precessionCircleMat);
            celestialPrecessionCircle.visible = showHelpers.celestialGrid;
            scene.add(celestialPrecessionCircle);

            const precessionCrossGeom = new THREE.BufferGeometry();
            precessionCrossGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
            const precessionCrossMat = new THREE.LineBasicMaterial({
                color: 0x39e69e,
                transparent: true,
                opacity: 0.8,
                linewidth: 2.5
            });
            celestialPrecessionCross = new THREE.LineSegments(precessionCrossGeom, precessionCrossMat);
            celestialPrecessionCross.visible = showHelpers.celestialGrid;
            scene.add(celestialPrecessionCross);

            // Axis Projection Line (connecting Earth to precession cross on celestial sphere)
            const projGeom = new THREE.BufferGeometry();
            projGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 3), 3));
            const projMat = new THREE.LineBasicMaterial({
                color: 0x39e69e,
                transparent: true,
                opacity: 0.6,
                linewidth: 1.5
            });
            axisProjectionLine = new THREE.Line(projGeom, projMat);
            axisProjectionLine.visible = showHelpers.axisProjectionLine;
            scene.add(axisProjectionLine);

            const gridOpacity = parseFloat(document.getElementById('slider-grid-brightness')?.value || 0.15);
            celestialPrecessionCircle.material.opacity = Math.min(1.0, gridOpacity * 2.5);
            celestialPrecessionCross.material.opacity = Math.min(1.0, gridOpacity * 5.0);

            // Populate initial values
            updateCelestialPrecessionCircle(true);
            updateCelestialPrecessionCross();
            updateShadowFrustum();
        }

        // --- ECLIPSE SEASON GEOMETRY (computed from actual 3D scale) ---
        // Formula: sin(Δλ) = (r_Earth + r_Moon) / (D_EM × sin(i))
        // Returns half-angle in radians, or Math.PI if eclipses always occur (sin >= 1).
        function calcEclipseSectorHalfAngle() {
            const i = THREE.MathUtils.degToRad(angles.incMoon);
            if (Math.abs(Math.sin(i)) < 1e-6) return Math.PI; // 0° inclination → always eclipse
            const sinDelta = (currentScale.earthRadius + currentScale.moonRadius) /
                             (currentScale.moonOrbitRadius * Math.sin(i));
            return sinDelta >= 1.0 ? Math.PI : Math.asin(sinDelta);
        }

        // --- CREACIÓN DE SECTORES DE ESTACIÓN DE ECLIPSES ---
        function createEclipseSectorsMesh() {
            const group = new THREE.Group();
            const R = currentScale.earthOrbitRadius * 1.30;
            const halfAngle = calcEclipseSectorHalfAngle();
            
            const mat = new THREE.MeshBasicMaterial({
                color: 0xff3366,
                transparent: true,
                opacity: 0.25,
                side: THREE.DoubleSide,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });

            // Si los dos sectores se solapan (≥ 90° de semiángulo), dibujar un único disco completo
            if (halfAngle >= Math.PI / 2) {
                const diskGeom = new THREE.CircleGeometry(R, 64);
                const diskMesh = new THREE.Mesh(diskGeom, mat);
                diskMesh.rotation.x = Math.PI / 2;
                group.add(diskMesh);
                return group;
            }

            function createSectorShape(startA, endA) {
                const shape = new THREE.Shape();
                shape.moveTo(0, 0);
                const steps = 32;
                for (let i = 0; i <= steps; i++) {
                    const a = startA + (i / steps) * (endA - startA);
                    shape.lineTo(Math.cos(a) * R, Math.sin(a) * R);
                }
                shape.closePath();
                return shape;
            }
            
            // Sector 1: Alineado con el eje Z (nodos reales)
            const geom1 = new THREE.ShapeGeometry(createSectorShape(Math.PI / 2 - halfAngle, Math.PI / 2 + halfAngle));
            const mesh1 = new THREE.Mesh(geom1, mat);
            mesh1.rotation.x = Math.PI / 2; // Acostar en el plano eclíptico Y = 0
            group.add(mesh1);
            
            // Sector 2: Alineado con el eje -Z
            const geom2 = new THREE.ShapeGeometry(createSectorShape(-Math.PI / 2 - halfAngle, -Math.PI / 2 + halfAngle));
            const mesh2 = new THREE.Mesh(geom2, mat);
            mesh2.rotation.x = Math.PI / 2;
            group.add(mesh2);
            
            return group;
        }

        function createEclipticPlaneMesh() {
            const gridGroup = new THREE.Group();
            
            // GridHelper 3D vectorial en el plano horizontal Y = 0 (Eclíptica)
            const gridHelper = new THREE.GridHelper(3600, 600, 0xfacc15, 0xa16207);
            gridHelper.material.transparent = true;
            gridHelper.material.opacity = 0.35;
            gridHelper.material.depthWrite = false;

            // Inyección GLSL: Difumina la opacidad de las líneas con la distancia radial desde el centro (0,0,0)
            gridHelper.material.onBeforeCompile = (shader) => {
                shader.vertexShader = `
                    varying vec3 vWorldPos;
                    ${shader.vertexShader}
                `.replace(
                    '#include <begin_vertex>',
                    `
                    #include <begin_vertex>
                    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
                    `
                );
                
                shader.fragmentShader = `
                    varying vec3 vWorldPos;
                    ${shader.fragmentShader}
                `.replace(
                    '#include <dithering_fragment>',
                    `
                    #include <dithering_fragment>
                    float dist = length(vWorldPos.xz);
                    float fade = 1.0 - smoothstep(300.0, 1500.0, dist);
                    gl_FragColor.a *= fade;
                    `
                );
            };

            gridGroup.add(gridHelper);
            return gridGroup;
        }

        function createCelestialGrid() {
            const points = [];
            const radius = 1200; // Large radius centered on Sun that surrounds full universe
            
            // Parallels (Latitude lines: -60, -30, 0, 30, 60 degrees)
            const lats = [-60, -30, 0, 30, 60];
            lats.forEach(lat => {
                const latRad = THREE.MathUtils.degToRad(lat);
                const r = radius * Math.cos(latRad);
                const y = radius * Math.sin(latRad);
                
                for (let i = 0; i < 72; i++) {
                    const theta1 = (i / 72) * Math.PI * 2;
                    const theta2 = ((i + 1) / 72) * Math.PI * 2;
                    points.push(
                        new THREE.Vector3(Math.cos(theta1) * r, y, -Math.sin(theta1) * r),
                        new THREE.Vector3(Math.cos(theta2) * r, y, -Math.sin(theta2) * r)
                    );
                }
            });
            
            // Meridians (Longitude lines: 12 vertical circles)
            for (let j = 0; j < 12; j++) {
                const phi = (j / 12) * Math.PI;
                for (let i = 0; i < 72; i++) {
                    const theta1 = (i / 72) * Math.PI * 2;
                    const theta2 = ((i + 1) / 72) * Math.PI * 2;
                    
                    points.push(
                        new THREE.Vector3(
                            radius * Math.sin(theta1) * Math.cos(phi),
                            radius * Math.cos(theta1),
                            radius * Math.sin(theta1) * Math.sin(phi)
                        ),
                        new THREE.Vector3(
                            radius * Math.sin(theta2) * Math.cos(phi),
                            radius * Math.cos(theta2),
                            radius * Math.sin(theta2) * Math.sin(phi)
                        )
                    );
                }
            }
            
            const geom = new THREE.BufferGeometry().setFromPoints(points);
            const mat = new THREE.LineBasicMaterial({
                color: 0x556688,
                transparent: true,
                opacity: 0.15
            });
            return new THREE.LineSegments(geom, mat);
        }

        // Shared: compute the exact world-space direction of Earth's rotation axis
        // purely from angles, states, and nutation — no matrixWorld needed.
        function _getEarthAxisDir() {
            const obliq = THREE.MathUtils.degToRad(angles.obliqEarth);
            const prec  = states.precessionEarth;
            // Nutation: small sinusoidal perturbation driven by lunar nodal precession (same 18.6-yr period)
            let dPsi = 0, dEps = 0;
            if (nutationEnabled) {
                const A_eps = THREE.MathUtils.degToRad(nutationAmplitude);  // obliquity component
                const A_psi = A_eps * 1.87;                                 // longitude component (real ratio 17.2"/9.2")
                dPsi = A_psi * Math.sin(states.precessionMoon);
                dEps = A_eps * Math.cos(states.precessionMoon);
            }
            const totalObliq = obliq + dEps;
            const totalPrec  = prec  + dPsi;
            return new THREE.Vector3(
                -Math.sin(totalObliq) * Math.cos(totalPrec),
                 Math.cos(totalObliq),
                 Math.sin(totalObliq) * Math.sin(totalPrec)
            );
        }

        var _lastCircleObliq = null;
        function updateCelestialPrecessionCircle(force = false) {
            if (!celestialPrecessionCircle || !celestialPrecessionCircle.visible) return;
            const obliq = THREE.MathUtils.degToRad(angles.obliqEarth);
            if (!force && _lastCircleObliq === obliq) return;
            _lastCircleObliq = obliq;
            const R = 1200;
            const posAttr = celestialPrecessionCircle.geometry.attributes.position;
            if (posAttr && posAttr.count >= 129) {
                for (let i = 0; i <= 128; i++) {
                    const psi = (i / 128) * Math.PI * 2;
                    posAttr.setXYZ(i,
                        -Math.sin(obliq) * Math.cos(psi) * R,
                         Math.cos(obliq)                 * R,
                         Math.sin(obliq) * Math.sin(psi) * R
                    );
                }
                posAttr.needsUpdate = true;
                celestialPrecessionCircle.geometry.computeBoundingSphere();
            }
        }

        function updateCelestialPrecessionCross() {
            if (!celestialPrecessionCross || !celestialPrecessionCross.visible) return;
            const axisDir = _getEarthAxisDir();
            const R = 1200;
            const cx = axisDir.x * R, cy = axisDir.y * R, cz = axisDir.z * R;

            // Two tangent vectors on the sphere surface at center
            let ux, uy, uz;
            if (Math.abs(axisDir.y) > 0.999) {
                ux = 1; uy = 0; uz = 0;
            } else {
                ux = axisDir.z;
                uy = 0;
                uz = -axisDir.x;
                const uLen = Math.sqrt(ux * ux + uz * uz) || 1;
                ux /= uLen; uz /= uLen;
            }
            let vx = axisDir.y * uz - axisDir.z * uy;
            let vy = axisDir.z * ux - axisDir.x * uz;
            let vz = axisDir.x * uy - axisDir.y * ux;
            const vLen = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
            vx /= vLen; vy /= vLen; vz /= vLen;

            const size = 25;
            const posAttr = celestialPrecessionCross.geometry.attributes.position;
            if (posAttr && posAttr.count >= 4) {
                posAttr.setXYZ(0, cx - ux * size, cy - uy * size, cz - uz * size);
                posAttr.setXYZ(1, cx + ux * size, cy + uy * size, cz + uz * size);
                posAttr.setXYZ(2, cx - vx * size, cy - vy * size, cz - vz * size);
                posAttr.setXYZ(3, cx + vx * size, cy + vy * size, cz + vz * size);
                posAttr.needsUpdate = true;
                celestialPrecessionCross.geometry.computeBoundingSphere();
            }
        }

        function updateAxisProjectionLine() {
            if (!axisProjectionLine || !axisProjectionLine.visible) return;
            const earthWorldPos = earthPrecessionGroup
                ? earthPrecessionGroup.getWorldPosition(_vTmp)
                : earthGroup.position;
            const axisDir = _getEarthAxisDir();
            const posAttr = axisProjectionLine.geometry.attributes.position;
            if (posAttr && posAttr.count >= 2) {
                posAttr.setXYZ(0, earthWorldPos.x, earthWorldPos.y, earthWorldPos.z);
                posAttr.setXYZ(1, axisDir.x * 1200, axisDir.y * 1200, axisDir.z * 1200);
                posAttr.needsUpdate = true;
                axisProjectionLine.geometry.computeBoundingSphere();
            }
        }

        // Create major constellation lines projected onto the celestial sphere (Zodiac + Major North/South)
        function createConstellationLines() {
            const points = [];

            function addPolyline(coords) {
                for (let i = 0; i < coords.length - 1; i++) {
                    points.push(
                        raDecToVector(coords[i][0], coords[i][1]),
                        raDecToVector(coords[i + 1][0], coords[i + 1][1])
                    );
                }
            }

            // --- CONSTELACIONES NORTE Y CIRCUMPOLARES ---
            // 1. Ursa Major (Osa Mayor / Big Dipper)
            const dubhe = [166, 61.8], merak = [165.5, 56.4], phecda = [178.5, 53.7], megrez = [184, 57];
            const alioth = [193.5, 55.9], mizar = [201, 54.9], alkaid = [207, 49.3];
            addPolyline([dubhe, merak, phecda, megrez, dubhe]);
            addPolyline([megrez, alioth, mizar, alkaid]);

            // 2. Ursa Minor (Osa Menor / Little Dipper - contiene Polaris)
            const polaris = [37.9, 89.26], yildun = [263.1, 86.59], epsilonUMi = [254.9, 82.04];
            const zetaUMi = [236.4, 77.79], etaUMi = [244.8, 75.76], pherkad = [230.2, 71.83], kochab = [222.7, 74.16];
            addPolyline([polaris, yildun, epsilonUMi, zetaUMi]);
            addPolyline([zetaUMi, etaUMi, pherkad, kochab, zetaUMi]);

            // 3. Cassiopeia (Casiopea - W)
            const segin = [28.5, 63.7], ruchbah = [21.4, 60.2], gammaCas = [14.2, 60.7], schedar = [10.1, 56.5], caph = [2.3, 59.1];
            addPolyline([segin, ruchbah, gammaCas, schedar, caph]);

            // 4. Orion (Orión)
            const betelgeuse = [88.8, 7.4], bellatrix = [81.3, 6.3], meissa = [83.8, 9.9];
            const alnitak = [85.2, -1.9], alnilam = [84, -1.2], mintaka = [83, -0.3];
            const saiph = [86.8, -9.7], rigel = [78.5, -8.2];
            addPolyline([alnitak, alnilam, mintaka]);
            addPolyline([betelgeuse, bellatrix, mintaka, rigel, saiph, alnitak, betelgeuse]);
            addPolyline([betelgeuse, meissa, bellatrix]);

            // 5. Pegasus (Pegaso)
            const alpheratz = [2, 29.1], scheat = [345.8, 28.1], markab = [346.2, 15.2], algenib = [3.3, 15.2];
            addPolyline([alpheratz, scheat, markab, algenib, alpheratz]);

            // --- TRIÁNGULO DE VERANO (Cygnus, Lyra, Aquila) ---
            // 6. Cygnus (El Cisne / Cruz del Norte)
            const deneb = [310.3, 45.3], sadr = [305.5, 40.3], albireo = [292.5, 27.9];
            const fawaris = [296.3, 45.1], gienah = [311.5, 33.9];
            addPolyline([deneb, sadr, albireo]);
            addPolyline([fawaris, sadr, gienah]);

            // 7. Lyra (La Lira - Vega)
            const vega = [279.2, 38.8], sheliak = [282.5, 33.4], sulafat = [284.7, 32.7], dLyr = [283.6, 36.9], eLyr = [281.1, 39.7];
            addPolyline([vega, eLyr, dLyr, sulafat, sheliak, vega]);

            // 8. Aquila (El Águila - Altair)
            const altair = [297.7, 8.9], tarazed = [296.6, 10.6], alshain = [297.7, 6.4];
            const dOkab = [286.3, 13.9], thAql = [302.9, -0.8], etAql = [298.1, 1.0];
            addPolyline([tarazed, altair, alshain]);
            addPolyline([dOkab, tarazed, etAql, thAql]);

            // --- CONSTELACIONES ZODIACALES (Las 12 del Zodíaco) ---
            // 9. Aries (El Carnero)
            const hamal = [31.8, 23.5], sheratan = [28.7, 20.8], mesarthim = [28.0, 19.3];
            addPolyline([hamal, sheratan, mesarthim]);

            // 10. Taurus (El Toro - Aldebarán)
            const aldebaran = [69.0, 16.5], elnath = [81.6, 28.6], alcyone = [56.9, 24.1], ain = [67.2, 19.2], tianguan = [84.4, 21.1];
            addPolyline([elnath, aldebaran, ain, alcyone]);
            addPolyline([aldebaran, tianguan]);

            // 11. Gemini (Los Gemelos - Cástor y Pólux)
            const castor = [113.7, 31.9], pollux = [116.3, 28.0], alhena = [99.4, 16.4], tejat = [96.4, 22.5], wasat = [108.0, 22.0], mekbuda = [106.0, 20.6];
            addPolyline([castor, pollux, wasat, mekbuda, alhena]);
            addPolyline([castor, tejat]);

            // 12. Cancer (El Cangrejo)
            const asellusB = [127.0, 21.5], asellusA = [127.1, 18.2], acubens = [134.6, 11.9], tegmine = [123.0, 17.6];
            addPolyline([asellusB, asellusA, acubens]);
            addPolyline([asellusA, tegmine]);

            // 13. Leo (El León - Régulo)
            const regulus = [152, 11.9], algieba = [155, 19.8], adhafera = [154, 23.4], rasalas = [148, 26], alterf = [142.8, 23.8];
            const denebola = [177.3, 14.6], zosma = [168.5, 20.5], chertan = [168.5, 15.4];
            addPolyline([regulus, algieba, adhafera, rasalas, alterf]);
            addPolyline([algieba, zosma, denebola, chertan, regulus]);

            // 14. Virgo (La Virgen - Espica)
            const spica = [201.3, -11.2], porrima = [190.4, -1.5], vindemiatrix = [195.5, 11.0], heze = [203.7, -0.7], zaniah = [185.0, -0.7];
            addPolyline([zaniah, porrima, vindemiatrix]);
            addPolyline([porrima, heze, spica]);

            // 15. Libra (La Balanza)
            const zubenesch = [229.3, -9.4], zubenelgen = [222.7, -16.0], zubenelhak = [233.9, -14.8], brachium = [225.0, -25.3];
            addPolyline([zubenelgen, zubenesch, zubenelhak, zubenelgen, brachium]);

            // 16. Scorpius (El Escorpión - Antares)
            const antares = [247.3, -26.4], graffias = [241.3, -19.8], dschubba = [240, -22.6], piSco = [239.5, -26.1];
            const wei = [252.5, -34.3], sargas = [264.3, -43], shaula = [263.3, -37.1];
            addPolyline([graffias, dschubba, piSco]);
            addPolyline([dschubba, antares, wei, sargas, shaula]);

            // 17. Sagittarius (El Sagitario / Tetera)
            const kausAust = [276.0, -34.4], nunki = [283.8, -26.3], ascella = [286.0, -29.9];
            const kausMed = [275.2, -29.8], kausBor = [277.0, -25.4], alnasl = [271.4, -30.4];
            addPolyline([alnasl, kausMed, kausBor, nunki, ascella, kausAust, kausMed]);
            addPolyline([kausBor, kausAust]);

            // 18. Capricornus (El Capricornio)
            const denebAlg = [325.5, -16.1], dabih = [305.3, -14.8], algedi = [304.4, -12.5], nashira = [324.2, -16.7], secCap = [312.0, -22.4];
            addPolyline([algedi, dabih, secCap, nashira, denebAlg, algedi]);

            // 19. Aquarius (El Aguador)
            const sadalsuud = [323.0, -5.6], sadalmelik = [331.4, -0.3], skat = [343.7, -15.8], sadachbia = [335.4, -1.4];
            addPolyline([sadalsuud, sadalmelik, sadachbia, skat]);

            // 20. Pisces (Los Peces)
            const alrescha = [30.5, 2.8], fumSam = [345.9, 3.8], linteum = [353.7, 5.6], etaPsc = [22.9, 15.4];
            addPolyline([fumSam, linteum, alrescha, etaPsc]);

            // --- CONSTELACIONES HEMISFERIO SUR ---
            // 21. Crux (Cruz del Sur)
            const acrux = [186.5, -63.1], mimosa = [191.8, -59.7], gacrux = [187.8, -57.1], imai = [183.8, -58.7];
            addPolyline([acrux, gacrux]);
            addPolyline([mimosa, imai]);

            // 22. Centaurus (Centauro - Alfa y Beta Centauri)
            const alphaCen = [219.9, -60.8], betaCen = [211.0, -60.4], menkent = [211.6, -36.4], muhlifain = [193.9, -49.0];
            addPolyline([alphaCen, betaCen, muhlifain, menkent]);

            // 23. Carina (La Quilla - Canopo)
            const canopus = [96.0, -52.7], avior = [125.6, -59.5], miaplacidus = [139.3, -69.7], aspidiske = [139.3, -59.2];
            addPolyline([canopus, avior, miaplacidus, aspidiske, canopus]);

            // 24. Canis Major (Can Mayor - Sirio)
            const sirius = [101.3, -16.7], adhara = [104.7, -29.0], wezen = [107.1, -26.4], aludra = [111.0, -29.3], murzim = [95.7, -18.0];
            addPolyline([murzim, sirius, wezen, adhara]);
            addPolyline([wezen, aludra]);

            const geom = new THREE.BufferGeometry().setFromPoints(points);
            const mat = new THREE.LineBasicMaterial({
                color: 0x38bdf8,
                transparent: true,
                opacity: 0.45,
                linewidth: 1.5
            });
            return new THREE.LineSegments(geom, mat);
        }

        // Create geographical latitude/longitude lines for a planetary sphere (black lines, with a darker Prime Meridian)
        function createGeoGrid(radius, color) {
            const regularPoints = [];
            const primePoints = [];
            
            // Parallels (Latitude lines: -60, -30, 0, 30, 60 degrees)
            const lats = [-60, -30, 0, 30, 60];
            lats.forEach(lat => {
                const latRad = THREE.MathUtils.degToRad(lat);
                const r = radius * Math.cos(latRad);
                const y = radius * Math.sin(latRad);
                
                for (let i = 0; i < 72; i++) {
                    const theta1 = (i / 72) * Math.PI * 2;
                    const theta2 = ((i + 1) / 72) * Math.PI * 2;
                    regularPoints.push(
                        new THREE.Vector3(Math.cos(theta1) * r, y, -Math.sin(theta1) * r),
                        new THREE.Vector3(Math.cos(theta2) * r, y, -Math.sin(theta2) * r)
                    );
                }
            });
            
            // Meridians (Longitude lines: 8 vertical circles)
            for (let j = 0; j < 8; j++) {
                const phi = (j / 8) * Math.PI;
                const isPrime = (j === 0); // The 0°/180° meridian (Prime Meridian)
                
                for (let i = 0; i < 72; i++) {
                    const theta1 = (i / 72) * Math.PI * 2;
                    const theta2 = ((i + 1) / 72) * Math.PI * 2;
                    
                    const p1 = new THREE.Vector3(
                        radius * Math.sin(theta1) * Math.cos(phi),
                        radius * Math.cos(theta1),
                        radius * Math.sin(theta1) * Math.sin(phi)
                    );
                    const p2 = new THREE.Vector3(
                        radius * Math.sin(theta2) * Math.cos(phi),
                        radius * Math.cos(theta2),
                        radius * Math.sin(theta2) * Math.sin(phi)
                    );
                    
                    if (isPrime) {
                        primePoints.push(p1, p2);
                    } else {
                        regularPoints.push(p1, p2);
                    }
                }
            }
            
            const group = new THREE.Group();
            
            // Regular Grid (Subtle black lines)
            const geomReg = new THREE.BufferGeometry().setFromPoints(regularPoints);
            const matReg = new THREE.LineBasicMaterial({
                color: color,
                transparent: true,
                opacity: 0.3,
                linewidth: 1
            });
            const regLines = new THREE.LineSegments(geomReg, matReg);
            group.add(regLines);
            
            // Prime Meridian (Bright red and thicker line for maximum contrast)
            const geomPrime = new THREE.BufferGeometry().setFromPoints(primePoints);
            const matPrime = new THREE.LineBasicMaterial({
                color: 0xff3333,
                transparent: true,
                opacity: 1.0,
                linewidth: 3.0
            });
            const primeLines = new THREE.LineSegments(geomPrime, matPrime);
            group.add(primeLines);
            
            return group;
        }

        // --- 5. ACTUALIZAR POSICIONES Y ÁNGULOS ---
        function updatePositionsAndTilts() {
            // Nutation perturbation (same phase as lunar nodal precession, 18.6-yr period)
            let dPsi = 0, dEps = 0;
            if (nutationEnabled) {
                const A_eps = THREE.MathUtils.degToRad(nutationAmplitude);
                const A_psi = A_eps * 1.87;
                dPsi = A_psi * Math.sin(states.precessionMoon);
                dEps = A_eps * Math.cos(states.precessionMoon);
            }

            // Apply Earth Obliquity Tilt + nutation Δε (about Z-axis in local space)
            earthTiltGroup.rotation.z = THREE.MathUtils.degToRad(angles.obliqEarth) + dEps;
            
            // Apply Earth Precession + nutation Δψ (about local Y-axis of the Earth Group)
            if (earthPrecessionGroup) {
                earthPrecessionGroup.rotation.y = states.precessionEarth + dPsi;
            }
            
            // Apply Moon Orbit Plane Inclination (about Z-axis relative to Ecliptic)
            moonOrbitGroup.rotation.z = THREE.MathUtils.degToRad(angles.incMoon);

            // Keep Moon's axial tilt consistent with Cassini's 3rd Law when inclination changes
            if (moonTiltGroup) {
                moonTiltGroup.rotation.z = -THREE.MathUtils.degToRad(angles.incMoon + 1.54);
            }
            
            // Apply Moon Nodal Precession (about local Y-axis of the Earth Group)
            if (moonPrecessionGroup) {
                moonPrecessionGroup.rotation.y = states.precessionMoon;
            }
            
            // Rotate Eclipse Season Sectors with the Moon Node Line precession
            if (eclipseSectorsMesh) {
                eclipseSectorsMesh.rotation.y = states.precessionMoon;
            }
            
            // Translate Earth-Moon Barycenter (Z is negative for counter-clockwise / direct orbit)
            earthGroup.position.set(
                Math.cos(states.orbitEarth) * currentScale.earthOrbitRadius,
                0,
                -Math.sin(states.orbitEarth) * currentScale.earthOrbitRadius
            );

            if (earthOrbitArrow && earthOrbitLine && earthOrbitLine.visible) {
                const thetaArrow = states.orbitEarth + (currentScale.earthRadius * 1.9) / currentScale.earthOrbitRadius;
                earthOrbitArrow.position.set(
                    Math.cos(thetaArrow) * currentScale.earthOrbitRadius,
                    0,
                    -Math.sin(thetaArrow) * currentScale.earthOrbitRadius
                );
                _vOrbitArrowDir.set(-Math.sin(thetaArrow), 0, -Math.cos(thetaArrow)).normalize();
                earthOrbitArrow.quaternion.setFromUnitVectors(_vYAxis, _vOrbitArrowDir);
            }
            
            // Translate Moon inside the tilted orbit group (Keplerian elliptic orbit)
            const M = states.orbitMoon;
            const e = angles.eccentricityMoon;
            const a = currentScale.moonOrbitRadius;
            const omega = states.apsidesMoon || 0;
            const cosOmega = Math.cos(omega);
            const sinOmega = Math.sin(omega);
            
            // Solve Kepler's Equation: E - e*sin(E) = M
            let E = M;
            for (let i = 0; i < 5; i++) {
                E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
            }
            
            // Coordinates in the local orbit plane (counter-clockwise direct motion)
            const xPrime = a * (Math.cos(E) - e);
            const zPrime = -a * Math.sqrt(1 - e * e) * Math.sin(E);
            
            // Rotate by argument of perigee (omega) in direct (counter-clockwise, +X -> -Z) sense
            const moonX =  xPrime * cosOmega + zPrime * sinOmega;
            const moonZ = -xPrime * sinOmega + zPrime * cosOmega;

            // Earth-Moon Barycenter (common rotation axis)
            const ratio = getBarycenterRatio();
            const moonScale = 1 - ratio;
            const earthScale = -ratio;

            _vMoonPos.set(moonX * moonScale, 0, moonZ * moonScale);
            moonGroup.position.copy(_vMoonPos);

            if (earthPrecessionGroup) {
                if (ratio > 0) {
                    _vBaryOffset.set(moonX * earthScale, 0, moonZ * earthScale);
                    _vBaryOffset.applyEuler(moonOrbitGroup.rotation);
                    _vBaryOffset.applyAxisAngle(_vYAxis, states.precessionMoon);
                    earthPrecessionGroup.position.copy(_vBaryOffset);
                } else {
                    earthPrecessionGroup.position.set(0, 0, 0);
                }
                if (eclipticAxisLine) {
                    eclipticAxisLine.position.copy(earthPrecessionGroup.position);
                }
            }

            // Update dynamic orbit ellipse line geometry with zero-allocation buffer update
            if (moonOrbitLine && moonOrbitLine.visible) {
                const b = a * Math.sqrt(1 - e * e);
                const segments = 128;
                const posAttr = moonOrbitLine.geometry.attributes.position;
                if (posAttr && posAttr.count >= segments + 1) {
                    for (let i = 0; i <= segments; i++) {
                        const theta = (i / segments) * Math.PI * 2;
                        const xp = a * (Math.cos(theta) - e);
                        const zp = -b * Math.sin(theta);
                        const rx = ( xp * cosOmega + zp * sinOmega) * moonScale;
                        const rz = (-xp * sinOmega + zp * cosOmega) * moonScale;
                        posAttr.setXYZ(i, rx, 0, rz);
                    }
                    posAttr.needsUpdate = true;
                }
                if (moonOrbitArrow) {
                    const dsDe = Math.max(1.0, Math.hypot(a * Math.sin(E), b * Math.cos(E)) * moonScale);
                    const eArrow = E + 2.0 / dsDe;
                    const xpA = a * (Math.cos(eArrow) - e);
                    const zpA = -b * Math.sin(eArrow);
                    const rxA = ( xpA * cosOmega + zpA * sinOmega) * moonScale;
                    const rzA = (-xpA * sinOmega + zpA * cosOmega) * moonScale;
                    moonOrbitArrow.position.set(rxA, 0, rzA);
                    const dxpA = -a * Math.sin(eArrow);
                    const dzpA = -b * Math.cos(eArrow);
                    const txA = dxpA * cosOmega + dzpA * sinOmega;
                    const tzA = -dxpA * sinOmega + dzpA * cosOmega;
                    _vOrbitArrowDir.set(txA, 0, tzA).normalize();
                    moonOrbitArrow.quaternion.setFromUnitVectors(_vYAxis, _vOrbitArrowDir);
                }
            }

            if (earthBaryOrbitLine && earthBaryOrbitLine.visible && ratio > 0) {
                const b = a * Math.sqrt(1 - e * e);
                const segments = 128;
                const posAttr = earthBaryOrbitLine.geometry.attributes.position;
                if (posAttr && posAttr.count >= segments + 1) {
                    for (let i = 0; i <= segments; i++) {
                        const theta = (i / segments) * Math.PI * 2;
                        const xp = a * (Math.cos(theta) - e);
                        const zp = -b * Math.sin(theta);
                        const rx = ( xp * cosOmega + zp * sinOmega) * earthScale;
                        const rz = (-xp * sinOmega + zp * cosOmega) * earthScale;
                        posAttr.setXYZ(i, rx, 0, rz);
                    }
                    posAttr.needsUpdate = true;
                }
            }

            if (earthMoonBarLine && earthMoonBarLine.visible && ratio > 0) {
                const posAttr = earthMoonBarLine.geometry.attributes.position;
                if (posAttr && posAttr.count >= 2) {
                    posAttr.setXYZ(0, moonX * earthScale, 0, moonZ * earthScale);
                    posAttr.setXYZ(1, moonX * moonScale, 0, moonZ * moonScale);
                    posAttr.needsUpdate = true;
                    earthMoonBarLine.computeLineDistances();
                }
            }

            // Update line of apsides with zero-allocation buffer update (Apogee -> Perigee)
            if (lineOfApsides && lineOfApsides.visible) {
                const posAttr = lineOfApsides.geometry.attributes.position;
                if (posAttr && posAttr.count >= 2) {
                    posAttr.setXYZ(0, -a * (1 + e) * cosOmega * moonScale, 0,  a * (1 + e) * sinOmega * moonScale);
                    posAttr.setXYZ(1,  a * (1 - e) * cosOmega * moonScale, 0, -a * (1 - e) * sinOmega * moonScale);
                    posAttr.needsUpdate = true;
                    lineOfApsides.computeLineDistances();
                }
            }
            
            // Ensure world matrices are updated in this frame before reading them in helpers
            if (earthGroup) earthGroup.updateMatrixWorld(true);

            // Update precession circle and cross on the celestial sphere
            updateCelestialPrecessionCircle();
            updateCelestialPrecessionCross();
            updateAxisProjectionLine();
            updateMoonDepthVector();
            updateTourMarkers();
            if (typeof updateSarosWidget === 'function') {
                updateSarosWidget();
            }
        }

        // ═════════════════════════════════════════════════════════════════════════════
        // MARCADORES 3D DE INICIO/FIN DE CICLO PARA EL ITINERARIO EDUCATIVO
        // ═════════════════════════════════════════════════════════════════════════════
        var tourMarkersGroup = null;
        var tourMarkerSynodic = null;
        var tourMarkerDraconic = null;
        var tourMarkerAnomalistic = null;
        const _mInvOrbitGroup = new THREE.Matrix4();
        const _vLocalSunDir = new THREE.Vector3();

        function updateMarkerSpriteText(markerObj, text, colorStr) {
            if (!markerObj || !markerObj.userData || !markerObj.userData.ctx) return;
            const { ctx, texture } = markerObj.userData;
            
            ctx.clearRect(0, 0, 220, 38);
            
            // Dark solid background
            ctx.fillStyle = 'rgba(8, 12, 20, 0.92)';
            
            // Outer sharp edge
            ctx.strokeStyle = colorStr || '#38bdf8';
            ctx.lineWidth = 2.5;
            
            ctx.beginPath();
            ctx.roundRect(2, 2, 216, 34, 5);
            ctx.fill();
            ctx.stroke();

            // Inner subtle border highlight
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(4, 4, 212, 30, 4);
            ctx.stroke();

            // Text
            ctx.fillStyle = colorStr || '#38bdf8';
            ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, 110, 19);

            texture.needsUpdate = true;
        }

        function buildSingleTourMarker(colorHex, initialText, colorStr) {
            const group = new THREE.Group();
            
            // 3D diamond (Octahedron) marker
            const diamondGeom = new THREE.OctahedronGeometry(0.45, 0);
            const diamondMat = new THREE.MeshBasicMaterial({ color: colorHex, depthTest: true, transparent: true, opacity: 0.85 });
            const diamond = new THREE.Mesh(diamondGeom, diamondMat);
            group.add(diamond);

            // Visible sharp edges
            const edgesGeom = new THREE.EdgesGeometry(diamondGeom);
            const edgesMat = new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 2, depthTest: true });
            const edges = new THREE.LineSegments(edgesGeom, edgesMat);
            group.add(edges);

            // Short vertical pin line
            const lineGeom = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(0, -0.4, 0),
                new THREE.Vector3(0, 1.6, 0)
            ]);
            const lineMat = new THREE.LineBasicMaterial({ color: colorHex, linewidth: 1.5, depthTest: true });
            const line = new THREE.Line(lineGeom, lineMat);
            group.add(line);

            // Create Canvas & Sprite for live text update (only percentage)
            const canvas = document.createElement('canvas');
            canvas.width = 220;
            canvas.height = 38;
            const ctx = canvas.getContext('2d');
            const texture = new THREE.CanvasTexture(canvas);

            const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: true, depthWrite: false });
            const sprite = new THREE.Sprite(spriteMat);
            sprite.scale.set(4.8, 0.85, 1);
            sprite.position.set(0, 2.1, 0);
            group.add(sprite);

            group.userData = { canvas, ctx, texture, colorStr, lastText: "" };
            updateMarkerSpriteText(group, initialText, colorStr);

            return group;
        }

        function createTourMarkers() {
            if (!moonOrbitGroup) return;
            if (tourMarkersGroup) dispose3DObject(tourMarkersGroup);

            tourMarkersGroup = new THREE.Group();
            
            // 1. Synodic Marker (New Moon)
            tourMarkerSynodic = buildSingleTourMarker(0x38bdf8, "Sinódico: 0%", "#38bdf8");
            tourMarkersGroup.add(tourMarkerSynodic);

            // 2. Draconic Marker (Ascending Node ☊)
            tourMarkerDraconic = buildSingleTourMarker(0x34d399, "Draconítico ☊: 0%", "#34d399");
            tourMarkersGroup.add(tourMarkerDraconic);

            // 3. Anomalistic Marker (Perigee)
            tourMarkerAnomalistic = buildSingleTourMarker(0xfef08a, "Anomalístico: 0%", "#fef08a");
            tourMarkersGroup.add(tourMarkerAnomalistic);

            moonOrbitGroup.add(tourMarkersGroup);
        }

        function updateTourMarkers() {
            if (!tourMarkersGroup || !moonOrbitGroup || !sunMesh || !earthGroup || !moonGroup) return;
            
            const tourActive = (typeof isTourActive !== 'undefined') ? isTourActive : false;
            const tourOpen = (typeof isTourPanelOpen !== 'undefined') ? isTourPanelOpen : false;
            const tourStep = (typeof currentTourStep !== 'undefined') ? currentTourStep : -1;

            if (!tourActive || !tourOpen) {
                tourMarkersGroup.visible = false;
                return;
            }
            tourMarkersGroup.visible = true;

            const showSynodic = (tourStep === 0 || tourStep === 3);
            const showDraconic = (tourStep === 1 || tourStep === 3);
            const showAnomalistic = (tourStep === 2 || tourStep === 3);

            if (tourMarkerSynodic) tourMarkerSynodic.visible = showSynodic;
            if (tourMarkerDraconic) tourMarkerDraconic.visible = showDraconic;
            if (tourMarkerAnomalistic) tourMarkerAnomalistic.visible = showAnomalistic;

            const a = currentScale.moonOrbitRadius;
            const e = angles.eccentricityMoon;
            const omega = states.apsidesMoon || 0;
            const moonScale = 1 - getBarycenterRatio();

            // 1. Draconic Marker (Ascending Node ☊ at local +Z axis, θ = -π/2 where Moon crosses Y=0 from South to North)
            if (tourMarkerDraconic && showDraconic) {
                const rNode = moonScale * a * (1 - e * e) / (1 - e * Math.sin(omega));
                tourMarkerDraconic.position.set(0, 0, rNode);
            }

            // 2. Anomalistic Marker (Perigee at counter-clockwise angle omega)
            if (tourMarkerAnomalistic && showAnomalistic) {
                const rPerigee = moonScale * a * (1 - e);
                tourMarkerAnomalistic.position.set(rPerigee * Math.cos(omega), 0, -rPerigee * Math.sin(omega));
            }

            // 3. Synodic Marker (New Moon - point on Moon orbit aligned towards Sun)
            _vEarthToSun.copy(sunMesh.position).sub(earthGroup.position).normalize();
            _mInvOrbitGroup.copy(moonOrbitGroup.matrixWorld).invert();
            _vLocalSunDir.copy(_vEarthToSun).transformDirection(_mInvOrbitGroup);
            _vLocalSunDir.y = 0;
            _vLocalSunDir.normalize();

            const angleSun = Math.atan2(-_vLocalSunDir.z, _vLocalSunDir.x);

            if (tourMarkerSynodic && showSynodic) {
                const rSyn = moonScale * a * (1 - e * e) / (1 + e * Math.cos(angleSun - omega));
                tourMarkerSynodic.position.copy(_vLocalSunDir).multiplyScalar(rSyn);
            }

            // 4. Update Live Telemetry Timers (Percentage in direct counter-clockwise sense: 0% -> 99%)
            const angleMoon = Math.atan2(-moonGroup.position.z, moonGroup.position.x);
            const TWO_PI = Math.PI * 2;

            // 4.1 Synodic % (relative to New Moon alignment)
            const dAngleSyn = (((angleMoon - angleSun) % TWO_PI) + TWO_PI) % TWO_PI;
            const pctSyn = Math.floor((dAngleSyn / TWO_PI) * 100);

            // 4.2 Draconic % (relative to Ascending Node ☊ at θ = -π/2)
            const dAngleDrac = (((angleMoon + Math.PI / 2) % TWO_PI) + TWO_PI) % TWO_PI;
            const pctDrac = Math.floor((dAngleDrac / TWO_PI) * 100);

            // 4.3 Anomalistic % (relative to Perigee at θ = omega)
            const dAngleAnom = (((angleMoon - omega) % TWO_PI) + TWO_PI) % TWO_PI;
            const pctAnom = Math.floor((dAngleAnom / TWO_PI) * 100);

            if (tourMarkerSynodic && showSynodic) {
                const text = `Sinódico: ${pctSyn}%`;
                if (tourMarkerSynodic.userData.lastText !== text) {
                    tourMarkerSynodic.userData.lastText = text;
                    updateMarkerSpriteText(tourMarkerSynodic, text, "#38bdf8");
                }
            }
            if (tourMarkerDraconic && showDraconic) {
                const text = `Draconítico ☊: ${pctDrac}%`;
                if (tourMarkerDraconic.userData.lastText !== text) {
                    tourMarkerDraconic.userData.lastText = text;
                    updateMarkerSpriteText(tourMarkerDraconic, text, "#34d399");
                }
            }
            if (tourMarkerAnomalistic && showAnomalistic) {
                const text = `Anomalístico: ${pctAnom}%`;
                if (tourMarkerAnomalistic.userData.lastText !== text) {
                    tourMarkerAnomalistic.userData.lastText = text;
                    updateMarkerSpriteText(tourMarkerAnomalistic, text, "#fef08a");
                }
            }
        }

        function updateMoonDepthVector() {
            if (!moonMesh || !moonDepthLine) return;
            
            moonMesh.getWorldPosition(_vMoonWorldPos);
            
            const posAttr = moonDepthLine.geometry.attributes.position;
            // Draw directly from Moon center to the Ecliptic plane (Y=0)
            posAttr.setXYZ(0, _vMoonWorldPos.x, _vMoonWorldPos.y, _vMoonWorldPos.z);
            posAttr.setXYZ(1, _vMoonWorldPos.x, 0, _vMoonWorldPos.z);
            posAttr.needsUpdate = true;
        }

        // --- 6. EVENTOS DE RESIZE ---
        function onWindowResize() {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        }

        // --- 7. BUCLE DE ANIMACIÓN ---
        var lastTime = 0;
        var smoothDt = 1.0;

        function stepPhysics(fixedDt) {
            // Equivalent to dt = 1.0 at 60 FPS
            const dt = fixedDt * 60;
            const tf = multipliers.timeScale;
            
            states.orbitEarth += BASE_SPEEDS.orbitEarth * multipliers.orbitEarth * tf * dt;
            states.orbitMoon += BASE_SPEEDS.orbitMoon * multipliers.orbitMoon * tf * dt;
            
            states.rotSun += BASE_SPEEDS.rotSun * multipliers.rotSun * tf * dt;
            states.rotEarth += BASE_SPEEDS.rotEarth * multipliers.rotEarth * tf * dt;
            
            if (precessionEarthDegPerYear > 0) {
                // ψ̇ ∝ cos(ε): larger obliquity → slower precession; calibrated so at ε = 23.4° it matches deg/year
                const cosObliq = Math.cos(THREE.MathUtils.degToRad(angles.obliqEarth));
                const cosRef = Math.cos(THREE.MathUtils.degToRad(23.4));
                const radPerStep = (precessionEarthDegPerYear / 360) * BASE_SPEEDS.orbitEarth * multipliers.orbitEarth * (cosObliq / cosRef);
                states.precessionEarth -= radPerStep * tf * dt;
            } // else: keep current value — 0°/yr pauses without resetting
            
            // Lunar precessions (Nodal & Apsidal) only advance when activated
            if (showHelpers.precessionMoon) {
                states.precessionMoon -= BASE_SPEEDS.precessionMoon * multipliers.precessionMoon * tf * dt;
                states.apsidesMoon += BASE_SPEEDS.apsidesMoon * multipliers.apsidesMoon * tf * dt;
            }
            
            if (isTidalLocked) {
                // Synchronous rotation: matches mean orbital longitude (M + ω) to always face Earth
                states.rotMoon = states.orbitMoon + states.apsidesMoon + Math.PI;
            } else {
                states.rotMoon += BASE_SPEEDS.rotMoon * multipliers.rotMoon * tf * dt;
            }
            
            // Track simulated days starting from INITIAL_EARTH_ORBIT (Solsticio de verano boreal)
            const elapsedAngle = states.orbitEarth - INITIAL_EARTH_ORBIT;
            const progressYear = elapsedAngle / (Math.PI * 2);
            states.days = Math.floor(progressYear * 365.25);
            
            // Update 3D coordinates based on animation steps
            updatePositionsAndTilts();
            
            // Rotate meshes about their local Y axes
            if (sunMesh) sunMesh.rotation.y = states.rotSun;
            if (earthMesh) earthMesh.rotation.y = states.rotEarth;
            if (moonMesh) moonMesh.rotation.y = states.rotMoon;
        }

        function animate(timestamp) {
            requestAnimationFrame(animate);
            
            if (timestamp === undefined) timestamp = performance.now();
            
            if (!lastTime) lastTime = timestamp;
            const rawDelta = (timestamp - lastTime) / 1000; // in seconds
            lastTime = timestamp;
            
            // Clamp lag spikes (e.g. tab switching)
            const clampedDelta = Math.max(0.001, Math.min(rawDelta, 0.1));
            // Exponential moving average filter for liquid-smooth movement without judder
            smoothDt = smoothDt * 0.7 + (clampedDelta * 60) * 0.3;
            
            if (isPlaying) {
                stepPhysics(smoothDt / 60);
            }
            
            // --- ACTUALIZAR DIRECCIÓN DE LUCES Y TELEMETRÍA ---
            if (earthGroup) {
                if (earthPrecessionGroup) {
                    earthPrecessionGroup.getWorldPosition(_vEarthPos);
                } else {
                    earthGroup.getWorldPosition(_vEarthPos);
                }
                
                // Perform Telemetry Measurements
                runTelemetry(_vEarthPos);

                // Update Subsolar, Sublunar Markers, and Terminator Ring anchored to real Earth center
                const earthLocalOffset = earthPrecessionGroup ? earthPrecessionGroup.position : null;

                if (subsolarMarker && subsolarMarker.visible) {
                    _vDesiredPos.copy(_vEarthToSun).multiplyScalar(currentScale.earthRadius + 0.05);
                    if (earthLocalOffset) _vDesiredPos.add(earthLocalOffset);
                    subsolarMarker.position.copy(_vDesiredPos);
                }
                if (sublunarMarker && sublunarMarker.visible) {
                    _vDesiredPos.copy(_vEarthToMoon).multiplyScalar(currentScale.earthRadius + 0.05);
                    if (earthLocalOffset) _vDesiredPos.add(earthLocalOffset);
                    sublunarMarker.position.copy(_vDesiredPos);
                }
                if (terminatorRing && terminatorRing.visible) {
                    if (earthLocalOffset) {
                        terminatorRing.position.copy(earthLocalOffset);
                    } else {
                        terminatorRing.position.set(0, 0, 0);
                    }
                    terminatorRing.quaternion.setFromUnitVectors(_vZAxis, _vEarthToSun);
                }
            }
            
            // --- SEGUIMIENTO DE CÁMARA LOCK ---
            handleCameraFollow();
            
            // Orbit controls update
            controls.update();
            
            // --- UPDATE PRECESSION TRAILS (FADING TRAILS) ---
            if (isPlaying) {
                if (showHelpers.precessionEarth || nutationEnabled) {
                    const axisPos = _getEarthAxisDir().multiplyScalar(1200);
                    const lastPt = earthPrecessionHistory[earthPrecessionHistory.length - 1];
                    if (!lastPt || lastPt.distanceTo(axisPos) > 0.8) {
                        earthPrecessionHistory.push(axisPos.clone());
                        if (earthPrecessionHistory.length > MAX_TRAIL_POINTS) earthPrecessionHistory.shift();
                    }
                }

                if (showHelpers.precessionMoon) {
                    const inc = THREE.MathUtils.degToRad(angles.incMoon);
                    const precM = states.precessionMoon;
                    const rTip = currentScale.earthRadius * 1.4;
                    _vTipLocal.set(
                        -Math.sin(inc) * Math.cos(precM) * rTip,
                         Math.cos(inc) * rTip,
                         Math.sin(inc) * Math.sin(precM) * rTip
                    );
                    const lastMoonPt = moonPrecessionHistory[moonPrecessionHistory.length - 1];
                    if (!lastMoonPt || lastMoonPt.distanceTo(_vTipLocal) > 0.05) {
                        moonPrecessionHistory.push(_vTipLocal.clone());
                        if (moonPrecessionHistory.length > MAX_TRAIL_POINTS) moonPrecessionHistory.shift();
                    }
                }
            }

            // Re-render trails with zero-allocation buffer updates
            if (earthPrecessionTrail && earthPrecessionHistory.length >= 2) {
                const n = earthPrecessionHistory.length;
                const geom = earthPrecessionTrail.geometry;
                
                let posAttr = geom.getAttribute('position');
                let colAttr = geom.getAttribute('color');
                
                if (!posAttr || posAttr.array.length < n * 3) {
                    const posArray = new Float32Array(MAX_TRAIL_POINTS * 3);
                    const colArray = new Float32Array(MAX_TRAIL_POINTS * 3);
                    posAttr = new THREE.BufferAttribute(posArray, 3);
                    colAttr = new THREE.BufferAttribute(colArray, 3);
                    geom.setAttribute('position', posAttr);
                    geom.setAttribute('color', colAttr);
                }
                
                const posArr = posAttr.array;
                const colArr = colAttr.array;
                const baseR = 0.22, baseG = 0.90, baseB = 0.62; // 0x39e69e
                
                for (let i = 0; i < n; i++) {
                    const pt = earthPrecessionHistory[i];
                    const idx = i * 3;
                    posArr[idx]     = pt.x;
                    posArr[idx + 1] = pt.y;
                    posArr[idx + 2] = pt.z;
                    
                    const intensity = (i + 1) / n;
                    colArr[idx]     = baseR * intensity;
                    colArr[idx + 1] = baseG * intensity;
                    colArr[idx + 2] = baseB * intensity;
                }
                
                geom.setDrawRange(0, n);
                posAttr.needsUpdate = true;
                colAttr.needsUpdate = true;
                geom.computeBoundingSphere();
                earthPrecessionTrail.visible = true;
            } else if (earthPrecessionTrail) {
                earthPrecessionTrail.visible = false;
            }

            if (moonPrecessionTrail && moonPrecessionHistory.length >= 2) {
                const n = moonPrecessionHistory.length;
                const geom = moonPrecessionTrail.geometry;

                let posAttr = geom.getAttribute('position');
                let colAttr = geom.getAttribute('color');

                if (!posAttr || posAttr.array.length < n * 3) {
                    const posArray = new Float32Array(MAX_TRAIL_POINTS * 3);
                    const colArray = new Float32Array(MAX_TRAIL_POINTS * 3);
                    posAttr = new THREE.BufferAttribute(posArray, 3);
                    colAttr = new THREE.BufferAttribute(colArray, 3);
                    geom.setAttribute('position', posAttr);
                    geom.setAttribute('color', colAttr);
                }

                const posArr = posAttr.array;
                const colArr = colAttr.array;
                const baseR = 0.616, baseG = 0.306, baseB = 0.867; // 0x9d4edd

                for (let i = 0; i < n; i++) {
                    const pt = moonPrecessionHistory[i];
                    const idx = i * 3;
                    posArr[idx]     = pt.x;
                    posArr[idx + 1] = pt.y;
                    posArr[idx + 2] = pt.z;

                    const intensity = (i + 1) / n;
                    colArr[idx]     = baseR * intensity;
                    colArr[idx + 1] = baseG * intensity;
                    colArr[idx + 2] = baseB * intensity;
                }

                geom.setDrawRange(0, n);
                posAttr.needsUpdate = true;
                colAttr.needsUpdate = true;
                geom.computeBoundingSphere();
                moonPrecessionTrail.visible = true;
            } else if (moonPrecessionTrail) {
                moonPrecessionTrail.visible = false;
            }
            
            // --- UPDATE TRAJECTORY TRAILS (EARTH, MOON, BARYCENTER) ---
            if (showHelpers.trajectoryTrails && earthTrail && moonTrail) {
                if (isPlaying) {
                    earthTrail.addPoint(_vEarthPos, 0.08);
                    moonMesh.getWorldPosition(_vMoonWorldPos);
                    moonTrail.addPoint(_vMoonWorldPos, 0.08);
                    if (barycenterRadiusEarth > 0 && barycenterTrail && earthGroup) {
                        barycenterTrail.addPoint(earthGroup.position, 0.08);
                    }
                }
                earthTrail.flush();
                moonTrail.flush();
                if (barycenterRadiusEarth > 0 && barycenterTrail) barycenterTrail.flush();
            }

            // Render
            renderer.render(scene, camera);
        }

        // --- 8. TELEMETRÍA (FASES Y ECLIPSES) ---
        var _valYearDayEl = null;
        var _valShadowActiveEl = null;
        var _valShadowDiffEl = null;
        var _valShadowNodesEl = null;
        var _eventLogContainerEl = null;

        function _safeLogEntry(day, text) {
            if (typeof addLogEntry === 'function') {
                addLogEntry(day, text);
            }
        }

        function runTelemetry(earthPos) {
            // Get Moon world position into static vector
            moonMesh.getWorldPosition(_vMoonPos);
            
            // Calculate Day of Year and Year number (zero-drift Julian 365.25-day cycle)
            const DAYS_PER_YEAR = 365.25;
            const safeDays = Math.max(0, states.days);
            const currentYear = Math.floor(safeDays / DAYS_PER_YEAR) + 1;
            const dayOfYear = Math.floor(safeDays % DAYS_PER_YEAR) + 1;
            
            // Update Year/Day counter in the header (cached)
            if (!_valYearDayEl) _valYearDayEl = document.getElementById('val-year-day');
            if (_valYearDayEl) _valYearDayEl.innerText = MESSAGES.yearDay(currentYear, dayOfYear);
            
            // 1. Detect Year Change
            if (currentYear !== lastLoggedYear) {
                lastLoggedYear = currentYear;
                _safeLogEntry(dayOfYear, MESSAGES.newYear(currentYear));
            }
            
            // 2. Calculate Lunar Phase (New Moon and Full Moon)
            _vEarthToSun.set(0, 0, 0).sub(earthPos).normalize();
            _vEarthToMoon.copy(_vMoonPos).sub(earthPos).normalize();
            const dot = _vEarthToSun.dot(_vEarthToMoon);
            
            let mainPhase = "";
            let phaseLabel = "";
            
            if (dot > 0.92) {
                mainPhase = "new_moon";
                phaseLabel = MESSAGES.newMoon;
            } else if (dot < -0.92) {
                mainPhase = "full_moon";
                phaseLabel = MESSAGES.fullMoon;
            }
            
            if (mainPhase !== "" && mainPhase !== lastMoonPhase) {
                _safeLogEntry(dayOfYear, phaseLabel);
                lastMoonPhase = mainPhase;
            }
            
            // 3. Season calculation (coupled to axial precession: tropical longitude from Summer Solstice)
            let orbitAngleDeg = ((states.orbitEarth - states.precessionEarth) * 180 / Math.PI) % 360;
            if (orbitAngleDeg < 0) orbitAngleDeg += 360;

            let season = "";
            if (orbitAngleDeg >= 0 && orbitAngleDeg < 90) {
                season = "Summer";
            } else if (orbitAngleDeg >= 90 && orbitAngleDeg < 180) {
                season = "Autumn";
            } else if (orbitAngleDeg >= 180 && orbitAngleDeg < 270) {
                season = "Winter";
            } else {
                season = "Spring";
            }
            
            if (season !== lastSeason) {
                let logText = "";
                if (season === "Spring") logText = MESSAGES.seasonStartSpring;
                else if (season === "Summer") logText = MESSAGES.seasonStartSummer;
                else if (season === "Autumn") logText = MESSAGES.seasonStartAutumn;
                else if (season === "Winter") logText = MESSAGES.seasonStartWinter;
                
                _safeLogEntry(dayOfYear, logText);
                lastSeason = season;
            }
            
            // 4. Eclipse Detection (zero-allocation)
            const distSunEarth = earthPos.length();
            _vEM.copy(_vMoonPos).sub(earthPos);
            _vSE_dir.copy(earthPos).normalize();
            const p = _vEM.dot(_vSE_dir);
            _vTmp.copy(_vSE_dir).multiplyScalar(p);
            _vPerp.copy(_vEM).sub(_vTmp);
            const perpDist = _vPerp.length();
            
            const earthR = currentScale.earthRadius;
            const moonR = currentScale.moonRadius;
            
            // Distancia perpendicular de la Luna respecto al eje Sol-Tierra (para Eclipse Solar)
            const SM_proj = _vMoonPos.dot(_vSE_dir);
            _vTmp.copy(_vSE_dir).multiplyScalar(SM_proj);
            _vPerp.copy(_vMoonPos).sub(_vTmp);
            const perpDistSunLine = _vPerp.length();
            
            let currentEclipseType = "Ninguno";
            
            // Eclipse Solar: La Luna se encuentra entre el Sol y la Tierra (Luna Nueva)
            const isSolarNewMoon = SM_proj > 0 && SM_proj < distSunEarth;
            const isSolarGeometryIntersection = perpDistSunLine < (earthR + moonR);
            
            // Eclipse Lunar: La Luna se encuentra en la sombra de la Tierra (Luna Llena)
            const isLunarFullMoon = p > 0;
            const isLunarGeometryIntersection = perpDist < (earthR + moonR);
            
            if (isLunarFullMoon && isLunarGeometryIntersection) {
                currentEclipseType = "🌔 Eclipse Lunar";
            } else if (isSolarNewMoon && isSolarGeometryIntersection) {
                currentEclipseType = "☀️ Eclipse Solar";
            }
            
            // Restore natural shadow casting in Three.js
            if (moonMesh) moonMesh.castShadow = true;
            if (earthMesh) earthMesh.castShadow = true;
            
            // Update Telemetry Panel values in the sidebar (cached)
            if (!_valShadowActiveEl) _valShadowActiveEl = document.getElementById('val-shadow-active');
            if (_valShadowActiveEl) {
                if (currentEclipseType === "☀️ Eclipse Solar") {
                    _valShadowActiveEl.innerText = 'Sí (Solar)';
                    _valShadowActiveEl.style.color = 'var(--accent-green)';
                } else if (currentEclipseType === "🌔 Eclipse Lunar") {
                    _valShadowActiveEl.innerText = 'Sí (Lunar)';
                    _valShadowActiveEl.style.color = 'var(--accent-blue)';
                } else {
                    _valShadowActiveEl.innerText = 'No';
                    _valShadowActiveEl.style.color = 'var(--solar-orange)';
                }
            }
            
            if (!_valShadowDiffEl) _valShadowDiffEl = document.getElementById('val-shadow-diff');
            if (_valShadowDiffEl) {
                const currentDist = (p > 0) ? perpDist : perpDistSunLine;
                _valShadowDiffEl.innerText = `${currentDist.toFixed(2)} u (Máx: ${(earthR + moonR).toFixed(1)})`;
            }
            
            // Angular distance from Sun-Earth line to the Lunar Node Line (aligned with ±Z at precessionMoon = 0)
            if (!_valShadowNodesEl) _valShadowNodesEl = document.getElementById('val-shadow-nodes');
            if (_valShadowNodesEl) {
                let nodeDiff = Math.abs((states.orbitEarth - (states.precessionMoon + Math.PI / 2)) % Math.PI);
                if (nodeDiff > Math.PI / 2) nodeDiff = Math.PI - nodeDiff;
                _valShadowNodesEl.innerText = `${(nodeDiff * 180 / Math.PI).toFixed(1)}°`;
            }
            
            if (currentEclipseType !== lastEclipseState) {
                if (currentEclipseType !== "Ninguno") {
                    let logText = "";
                    if (currentEclipseType === "☀️ Eclipse Solar") logText = MESSAGES.solarEclipse;
                    else if (currentEclipseType === "🌔 Eclipse Lunar") logText = MESSAGES.lunarEclipse;
                    _safeLogEntry(dayOfYear, logText);
                }
                lastEclipseState = currentEclipseType;
            }
        }

        // [Registro de Eventos] Extraído a simulador3d_widgets.js

        var currentCameraPreset = 'sun';

        function setCameraPreset(preset) {
            if ((preset === 'sol-tierra' || preset === 'tierra-sol') && currentCameraPreset === preset) {
                currentCameraPreset = 'free';
                document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
                return;
            }
            currentCameraPreset = preset;
            
            // Toggle active class on preset buttons
            document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
            const activeBtn = document.getElementById(`cam-${preset}`);
            if (activeBtn) activeBtn.classList.add('active');
            
            if (preset === 'sun') {
                camera.position.set(0, 105, 340);
                controls.target.set(0, 0, 0);
            } else if (preset === 'earth' && earthGroup) {
                earthGroup.getWorldPosition(_vEarthPos);
                controls.target.copy(_vEarthPos);
                camera.position.set(_vEarthPos.x, _vEarthPos.y + 10, _vEarthPos.z + 30);
            } else if (preset === 'sol-tierra' && earthGroup) {
                earthGroup.getWorldPosition(_vEarthPos);
                _vSunToEarthDir.copy(_vEarthPos).normalize();
                
                _vDesiredPos.copy(_vSunToEarthDir).multiplyScalar(-12);
                _vDesiredPos.y += 20;
                camera.position.copy(_vDesiredPos);
                controls.target.copy(_vEarthPos);
            } else if (preset === 'tierra-sol' && earthGroup) {
                earthGroup.getWorldPosition(_vEarthPos);
                _vSunToEarthDir.copy(_vEarthPos).normalize();
                
                _vTmp.copy(_vSunToEarthDir).multiplyScalar(25);
                _vDesiredPos.copy(_vEarthPos).add(_vTmp);
                _vDesiredPos.y += 8;
                camera.position.copy(_vDesiredPos);
                controls.target.set(0, 0, 0);
            }
        }

        function handleCameraFollow() {
            if (currentCameraPreset === 'earth' && earthGroup) {
                earthGroup.getWorldPosition(_vEarthPos);
                _vDelta.copy(_vEarthPos).sub(controls.target);
                camera.position.add(_vDelta);
                controls.target.copy(_vEarthPos);
            } else if (currentCameraPreset === 'sol-tierra' && earthGroup) {
                earthGroup.getWorldPosition(_vEarthPos);
                _vSunToEarthDir.copy(_vEarthPos).normalize();
                
                _vDesiredPos.copy(_vSunToEarthDir).multiplyScalar(-12);
                _vDesiredPos.y += 20;
                camera.position.copy(_vDesiredPos);
                controls.target.copy(_vEarthPos);
            } else if (currentCameraPreset === 'tierra-sol' && earthGroup) {
                earthGroup.getWorldPosition(_vEarthPos);
                _vSunToEarthDir.copy(_vEarthPos).normalize();
                
                _vTmp.copy(_vSunToEarthDir).multiplyScalar(25);
                _vDesiredPos.copy(_vEarthPos).add(_vTmp);
                _vDesiredPos.y += 8;
                camera.position.copy(_vDesiredPos);
                controls.target.set(0, 0, 0);
            }
        }

// Exposición en ámbito global window para compatibilidad file:/// y desacoplamiento
if (typeof window !== 'undefined') {
    window.scene = scene;
    window.camera = camera;
    window.renderer = renderer;
    window.controls = controls;
    window.states = states;
    window.multipliers = multipliers;
    window.angles = angles;
    window.showHelpers = showHelpers;
    window.isPlaying = isPlaying;
    window.isTidalLocked = isTidalLocked;
    window.nutationEnabled = nutationEnabled;
    window.nutationAmplitude = nutationAmplitude;
    window.barycenterRadiusEarth = barycenterRadiusEarth;
    window.precessionEarthDegPerYear = precessionEarthDegPerYear;
    window.clearTrajectoryTrails = clearTrajectoryTrails;
    window.barycenterMarker = barycenterMarker;
    window.init = init;
    window.createUniverse = createUniverse;
    window.createVisualHelpers = createVisualHelpers;
    window.updatePositionsAndTilts = updatePositionsAndTilts;
    window.updateShadowFrustum = updateShadowFrustum;
    window.setCameraPreset = setCameraPreset;
    window.handleCameraFollow = handleCameraFollow;
    window.dispose3DObject = dispose3DObject;
    window.VISUAL_SCALE = VISUAL_SCALE;
    window.BASE_SPEEDS = BASE_SPEEDS;
    window.MESSAGES = MESSAGES;
}