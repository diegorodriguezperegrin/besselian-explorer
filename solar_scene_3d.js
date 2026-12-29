/* =========================================================================
   COSMOS MATARÓ - MOTOR ESCENA 3D THREE.JS (solar_scene_3d.js)
   Renderizador WebGL, cámara, iluminación física, órbitas y mallas
   celestes (Sol, Tierra, Luna, atmósfera, conos de sombra y marcadores).
   ========================================================================= */

function _getDOM(id) {
    return (typeof getDOM === 'function') ? getDOM(id) : document.getElementById(id);
}

var needsRender = true;
function requestRender() {
    needsRender = true;
    if (typeof window !== 'undefined') window.needsRender = true;
}

var observerMarkerGroup3D = null;
var celestialSphereGroup3D = null;
var constellationsGroup3D = null;
var celestialGraticuleGroup3D = null;
var starLabelsGroup3D = null;
var cloudsMesh = null;

        // -------------------------------------------------------------
        // 1. CONFIGURACIÓN THREE.JS
        // -------------------------------------------------------------
        var container = getDOM('webgl-container');
        var scene = new THREE.Scene();

        var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1.0, 5000000);
        // Orientar inicialmente la cámara hacia la cara diurna iluminada del eclipse por defecto (2 Ago 2027: 25.5°N, 33.2°E)
        camera.position.copy(latLngToVector3(25.52, 33.24, 210));

        var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.domElement.style.opacity = '0';
        renderer.domElement.style.transition = 'opacity 0.18s ease-out';
        container.appendChild(renderer.domElement);

        var focusedBody = null; // 'moon' | 'node' | 'earth' | 'sun' | null
        var lastNodePos3D = null;
        var cameraTransition = null;
        var isPlaybackCentered = false;
        var playbackCenteredPref = true;
        var lastShadowEclipseCat = null;
        var currentNormEcliptic = new THREE.Vector3(0, 1, 0);
        var isEclipticOrientation = true;

        function transitionCamera(targetLookAt, targetCamPos, durationMs = 700, targetUp = null) {
            const startTarget = controls ? controls.target.clone() : new THREE.Vector3(0, 0, 0);
            const startCamPos = camera.position.clone();
            const startOffset = startCamPos.clone().sub(startTarget);
            const endOffset = targetCamPos.clone().sub(targetLookAt);
            const startDist = startOffset.length() || 210;
            const endDist = endOffset.length() || startDist;
            const startDir = startOffset.clone().normalize();
            const endDir = endOffset.clone().normalize();
            const startUp = camera.up.clone();
            const endUp = targetUp ? targetUp.clone().normalize() : startUp.clone();
            const startTime = performance.now();

            cameraTransition = {
                startTarget: startTarget,
                endTarget: targetLookAt.clone(),
                startCamPos: startCamPos,
                endCamPos: targetCamPos.clone(),
                startDir: startDir,
                endDir: endDir,
                startDist: startDist,
                endDist: endDist,
                startUp: startUp,
                endUp: endUp,
                startTime: startTime,
                duration: durationMs
            };
        }

        function setScene3DOrientation(isEcliptic, animate = true) {
            isEclipticOrientation = !!isEcliptic;
            if (!camera || !controls) return;

            const targetLookAt = controls.target ? controls.target.clone() : new THREE.Vector3(0, 0, 0);
            const curCamPos = camera.position.clone();
            const offset = curCamPos.clone().sub(targetLookAt);
            const dist = offset.length() || 210;

            const equatorialUp = new THREE.Vector3(0, 1, 0);
            const eclipticUp = (currentNormEcliptic && currentNormEcliptic.lengthSq() > 0.5)
                ? currentNormEcliptic.clone().normalize()
                : new THREE.Vector3(0, 1, 0);

            const targetUp = isEcliptic ? eclipticUp : equatorialUp;
            const sourceUp = isEcliptic ? equatorialUp : eclipticUp;

            // Calcular rotación entre la orientación de origen y la de destino
            const rotQ = new THREE.Quaternion().setFromUnitVectors(sourceUp, targetUp);
            const targetOffset = offset.clone().applyQuaternion(rotQ).normalize().multiplyScalar(dist);
            const targetCamPos = targetLookAt.clone().add(targetOffset);

            if (animate) {
                transitionCamera(targetLookAt, targetCamPos, 800, targetUp);
            } else {
                camera.up.copy(targetUp);
                camera.position.copy(targetCamPos);
                camera.lookAt(targetLookAt);
                controls.target.copy(targetLookAt);
                controls.update();
                needsRender = true;
            }
        }

        const OrbitControlsClass = THREE.OrbitControls || window.OrbitControls;
        const BASE_ROTATE_SPEED = 0.8;
        const BASE_PAN_SPEED = 1.2;
        const BASE_VIEW_ALTITUDE = 160.0; // Distancia típica de vista global (~210) menos radio terrestre (50)

        function updateDynamicControlsSensitivity() {
            if (!controls || !camera) return;
            const earthPos = (typeof earthGroup !== 'undefined' && earthGroup && earthGroup.position)
                ? earthGroup.position
                : new THREE.Vector3(0, 0, 0);

            let altitude = BASE_VIEW_ALTITUDE;
            if (focusedBody === 'moon' && typeof moonMesh3D !== 'undefined' && moonMesh3D) {
                const camDistMoon = camera.position.distanceTo(moonMesh3D.position);
                const radiusMoon = typeof MOON_RADIUS !== 'undefined' ? MOON_RADIUS : 13.62;
                altitude = Math.max(0.05, camDistMoon - radiusMoon);
                const zoomFactor = Math.min(1.0, Math.max(0.03, altitude / (radiusMoon * 3.5)));
                controls.rotateSpeed = BASE_ROTATE_SPEED * zoomFactor;
                return;
            }

            const camDist = camera.position.distanceTo(earthPos);
            const radius = typeof EARTH_RADIUS !== 'undefined' ? EARTH_RADIUS : 50.0;
            altitude = Math.max(0.05, camDist - radius);
            // Escala proporcional a la distancia a la superficie (con un suelo mínimo para no bloquearse)
            const zoomFactor = Math.min(1.0, Math.max(0.03, altitude / BASE_VIEW_ALTITUDE));
            controls.rotateSpeed = BASE_ROTATE_SPEED * zoomFactor;
        }

        var controls;
        if (OrbitControlsClass) {
            controls = new OrbitControlsClass(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.dampingFactor = 0.05;
            controls.rotateSpeed = BASE_ROTATE_SPEED;
            controls.minDistance = 2.0;
            controls.maxDistance = 2500000;
            controls.enablePan = true;
            controls.screenSpacePanning = true;
            controls.panSpeed = BASE_PAN_SPEED;
            controls.zoomSpeed = 1.2;

            controls.mouseButtons = {
                LEFT: THREE.MOUSE.ROTATE,
                MIDDLE: THREE.MOUSE.PAN,
                RIGHT: THREE.MOUSE.PAN
            };

            const origControlsUpdate = controls.update.bind(controls);
            controls.update = function() {
                updateDynamicControlsSensitivity();
                return origControlsUpdate();
            };

            renderer.domElement.addEventListener('pointerdown', (e) => {
                updateDynamicControlsSensitivity();
                if (e.altKey && e.button === 0) {
                    try {
                        Object.defineProperty(e, 'shiftKey', { get: () => true });
                    } catch (_) {}
                }
            }, { capture: true });

            renderer.domElement.addEventListener('wheel', () => {
                updateDynamicControlsSensitivity();
            }, { passive: true });

            renderer.domElement.style.touchAction = 'none';
            renderer.domElement.style.userSelect = 'none';

            controls.addEventListener('start', () => {
                updateDynamicControlsSensitivity();
                cameraTransition = null;
                if (typeof isRouteActive !== 'undefined' && isRouteActive) {
                    if (typeof window.isRouteUserInteracting !== 'undefined') {
                        window.isRouteUserInteracting = true;
                    }
                }
            });
            controls.addEventListener('change', () => {
                updateDynamicControlsSensitivity();
                needsRender = true;
            });
        } else {
            controls = { update: () => false, target: new THREE.Vector3(0, 0, 0) };
        }

        // Navegación con flechas del teclado y teclas WASD
        window.addEventListener('keydown', (e) => {
            if (!controls || !camera) return;
            if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;

            const panDist = Math.max(0.01, (camera.position.distanceTo(controls.target) || 200) * 0.04);
            let moved = false;
            const vRight = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
            const vUp = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);

            if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
                controls.target.addScaledVector(vRight, -panDist);
                camera.position.addScaledVector(vRight, -panDist);
                moved = true;
            } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
                controls.target.addScaledVector(vRight, panDist);
                camera.position.addScaledVector(vRight, panDist);
                moved = true;
            } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
                controls.target.addScaledVector(vUp, panDist);
                camera.position.addScaledVector(vUp, panDist);
                moved = true;
            } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
                controls.target.addScaledVector(vUp, -panDist);
                camera.position.addScaledVector(vUp, -panDist);
                moved = true;
            }

            if (moved) {
                e.preventDefault();
                cameraTransition = null;
                focusedBody = null;
                controls.update();
            }
        });

        function handle3DSpaceClick(clientX, clientY, isDoubleClick) {
            if (!camera || !controls || currentActiveView !== '3d') return;

            const rect = renderer.domElement.getBoundingClientRect();
            const mouse = new THREE.Vector2(
                ((clientX - rect.left) / rect.width) * 2 - 1,
                -((clientY - rect.top) / rect.height) * 2 + 1
            );

            const raycaster = new THREE.Raycaster();
            raycaster.setFromCamera(mouse, camera);

            const rayOrigin = raycaster.ray.origin;
            const rayDir = raycaster.ray.direction.clone().normalize();

            // 1. Distancia del rayo a la Luna
            let distToMoonRay = Infinity;
            let projMoon = 0;
            if (moonMesh3D && moonMesh3D.visible) {
                const vMoon = moonMesh3D.position.clone().sub(rayOrigin);
                projMoon = vMoon.dot(rayDir);
                if (projMoon > 0) {
                    const closestMoon = rayOrigin.clone().addScaledVector(rayDir, projMoon);
                    distToMoonRay = closestMoon.distanceTo(moonMesh3D.position);
                }
            }

            // 1b. Distancia del rayo al Nodo orbital
            let distToNodeRay = Infinity;
            let projNode = 0;
            if (lastNodePos3D) {
                const vNode = lastNodePos3D.clone().sub(rayOrigin);
                projNode = vNode.dot(rayDir);
                if (projNode > 0) {
                    const closestNode = rayOrigin.clone().addScaledVector(rayDir, projNode);
                    distToNodeRay = closestNode.distanceTo(lastNodePos3D);
                }
            }

            // 2. Distancia del rayo a la Tierra (0,0,0)
            let distToEarthRay = Infinity;
            let projEarth = 0;
            const vEarth = new THREE.Vector3(0, 0, 0).sub(rayOrigin);
            projEarth = vEarth.dot(rayDir);
            if (projEarth > 0) {
                const closestEarth = rayOrigin.clone().addScaledVector(rayDir, projEarth);
                distToEarthRay = closestEarth.distanceTo(new THREE.Vector3(0, 0, 0));
            }

            // 3. Distancia del rayo al Sol
            let distToSunRay = Infinity;
            if (sunGroup3D && sunGroup3D.visible) {
                const vSun = sunGroup3D.position.clone().sub(rayOrigin);
                const projSun = vSun.dot(rayDir);
                if (projSun > 0) {
                    const closestSun = rayOrigin.clone().addScaledVector(rayDir, projSun);
                    distToSunRay = closestSun.distanceTo(sunGroup3D.position);
                }
            }

            const moonTolerance = Math.max(MOON_RADIUS * 6.0, 120.0);
            const nodeTolerance = Math.max(MOON_RADIUS * 6.0, 120.0);
            const earthTolerance = Math.max(EARTH_RADIUS * 2.0, 60.0);
            const sunTolerance = Math.max(SUN_RADIUS * 3.0, 20000.0);

            // Test de oclusión por profundidad: si la Luna o el Nodo están detrás de la Tierra respecto a la cámara
            const isMoonOccludedByEarth = (distToEarthRay < EARTH_RADIUS * 1.05 && distToMoonRay < moonTolerance && projMoon > projEarth);
            const isNodeOccludedByEarth = (distToEarthRay < EARTH_RADIUS * 1.05 && distToNodeRay < nodeTolerance && projNode > projEarth);

            const hitMoon = (distToMoonRay < moonTolerance && !isMoonOccludedByEarth && distToMoonRay <= distToEarthRay && distToMoonRay <= distToSunRay && moonMesh3D);
            const hitNode = (distToNodeRay < nodeTolerance && !isNodeOccludedByEarth && distToNodeRay <= distToEarthRay && distToNodeRay <= distToSunRay && lastNodePos3D);

            if (hitMoon) {
                // Clic sobre la Luna -> Aproximación a la Luna y centro de rotación en torno a la Luna
                focusedBody = 'moon';
                const moonPos = moonMesh3D.position.clone();
                let viewDir = camera.position.clone().sub(moonPos);
                if (viewDir.lengthSq() < 0.001) viewDir = new THREE.Vector3(0, 20, 60);
                viewDir.normalize();
                const targetCamPos = moonPos.clone().addScaledVector(viewDir, MOON_RADIUS * 3.8);
                transitionCamera(moonPos, targetCamPos, 700);
            } else if (hitNode) {
                // Clic sobre el Nodo orbital -> Enfoque sobre el Nodo
                focusedBody = 'node';
                const nodePos = lastNodePos3D.clone();
                let viewDir = camera.position.clone().sub(nodePos);
                if (viewDir.lengthSq() < 0.001) viewDir = new THREE.Vector3(0, 20, 60);
                viewDir.normalize();
                const targetCamPos = nodePos.clone().addScaledVector(viewDir, MOON_RADIUS * 4.5);
                transitionCamera(nodePos, targetCamPos, 700);
            } else if (isDoubleClick) {
                if (distToSunRay < sunTolerance && distToSunRay < distToEarthRay && distToSunRay < distToMoonRay) {
                    // Doble clic sobre el Sol -> Enfoque sobre el Sol
                    focusedBody = 'sun';
                    const sunPos = sunGroup3D.position.clone();
                    let viewDir = camera.position.clone().sub(sunPos);
                    if (viewDir.lengthSq() < 0.001) viewDir = new THREE.Vector3(0, 5000, 25000);
                    viewDir.normalize();
                    const targetCamPos = sunPos.clone().addScaledVector(viewDir, SUN_RADIUS * 4.0);
                    transitionCamera(sunPos, targetCamPos, 800);
                } else if (distToEarthRay < earthTolerance) {
                    // Doble clic sobre la Tierra -> Enfoque sobre la Tierra
                    focusedBody = 'earth';
                    const earthPos = new THREE.Vector3(0, 0, 0);
                    let viewDir = camera.position.clone().sub(earthPos);
                    if (viewDir.lengthSq() < 0.001) viewDir = new THREE.Vector3(0, 50, 180);
                    viewDir.normalize();
                    const targetCamPos = earthPos.clone().addScaledVector(viewDir, EARTH_RADIUS * 4.0);
                    transitionCamera(earthPos, targetCamPos, 700);
                } else {
                    // Doble clic en espacio vacío -> Vista global del sistema
                    focusedBody = null;
                    const globalTarget = new THREE.Vector3(0, 0, MOON_DIST * 0.4);
                    const globalCamPos = new THREE.Vector3(0, MOON_DIST * 0.7, MOON_DIST * 1.5);
                    transitionCamera(globalTarget, globalCamPos, 750);
                }
            }
        }

        // Navegación por doble clic / doble tap
        renderer.domElement.addEventListener('dblclick', (e) => {
            handle3DSpaceClick(e.clientX, e.clientY, true);
        });

        // Iluminación Física Realista del Terminador (Día vs Noche)
        var ambientLight = new THREE.AmbientLight(0x101a26, 0.35);
        scene.add(ambientLight);

        var sunLight = new THREE.DirectionalLight(0xfff5ea, 1.80);
        sunLight.position.set(150, 100, 250);
        scene.add(sunLight);

        // Constantes Físicas de Escala 3D Real (1 R_Tierra = 50 unidades)
        var EARTH_RADIUS = 50.0;     // Radio Terrestre: 6.371 km
        var MOON_RADIUS = 13.635;    // Radio Lunar: 1.737,4 km (0,2727 R_Tierra)
        var MOON_DIST = 3016.5;      // Distancia Media Tierra-Luna: 384.400 km (60,33 R_Tierra)
        var SUN_RADIUS = 5465.0;     // Radio Solar Real: 696.340 km (109,3 R_Tierra)
        var SUN_DIST = 1174050.0;    // Distancia Media Tierra-Sol (1 UA): 149.598.000 km (23.481 R_Tierra)

        // ☀️ Sol 3D con Corona Radiante Óptica (Additive Blending)
        function createSunCoronaTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');
            const grad = ctx.createRadialGradient(256, 256, 110, 256, 256, 256);
            grad.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
            grad.addColorStop(0.2, 'rgba(254, 240, 138, 0.80)');
            grad.addColorStop(0.45, 'rgba(245, 158, 11, 0.40)');
            grad.addColorStop(0.75, 'rgba(217, 119, 6, 0.12)');
            grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 512, 512);
            const tex = new THREE.CanvasTexture(canvas);
            tex.needsUpdate = true;
            return tex;
        }

        var sunGroup3D, sunMesh3D, sunCoronaMesh3D;
        const sunGeo = new THREE.SphereGeometry(SUN_RADIUS, 48, 48);
        const sunMat = new THREE.MeshBasicMaterial({ color: 0xfffaed });
        sunMesh3D = new THREE.Mesh(sunGeo, sunMat);

        const coronaMat = new THREE.SpriteMaterial({
            map: createSunCoronaTexture(),
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        sunCoronaMesh3D = new THREE.Sprite(coronaMat);
        sunCoronaMesh3D.scale.set(SUN_RADIUS * 4.2, SUN_RADIUS * 4.2, 1);

        sunGroup3D = new THREE.Group();
        sunGroup3D.add(sunMesh3D);
        sunGroup3D.add(sunCoronaMesh3D);
        scene.add(sunGroup3D);

        // 🌑 Luna 3D con Textura Equirrectangular NASA LRO
        var moonMesh3D;
        const moonGeo = new THREE.SphereGeometry(MOON_RADIUS, 64, 64);
        const moonMat = new THREE.MeshLambertMaterial({
            color: 0xffffff,
            emissive: new THREE.Color(0x707884), // Luz cenicienta física reflejada por la Tierra para revelar cráteres y mares
            emissiveIntensity: 0.90
        });

        const moonTexLoader = new THREE.TextureLoader();
        const MOON_TEX_LOCAL = 'moon_topo_2048.jpg';
        const MOON_TEX_CDN = 'https://cdn.jsdelivr.net/gh/diegorodriguezperegrin/besselian-explorer@main/moon_topo_2048.jpg';

        function applyMoonTexture(texture) {
            if (renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') {
                texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
            }
            texture.needsUpdate = true;
            moonMat.map = texture;
            moonMat.emissiveMap = texture;
            moonMat.needsUpdate = true;
        }

        moonTexLoader.load(MOON_TEX_LOCAL, applyMoonTexture, undefined, function() {
            moonTexLoader.load(MOON_TEX_CDN, applyMoonTexture);
        });

        moonMesh3D = new THREE.Mesh(moonGeo, moonMat);
        scene.add(moonMesh3D);

        // 🔦 Conos Volumétricos de Sombra 3D (Umbra y Penumbra)
        var umbraConeMesh3D, penumbraConeMesh3D;

        // Shaders de Difuminado Volumétrico Suave estilo Lunar Eclipse Explorer
        const coneVertexShader = `
            precision highp float;
            varying vec3 vWorldPos;
            varying vec3 vNormal;
            varying vec2 vUv;
            void main() {
                vUv = uv;
                vNormal = normalize(normalMatrix * normal);
                vec4 worldPos = modelMatrix * vec4(position, 1.0);
                vWorldPos = worldPos.xyz;
                gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
        `;

        const umbraConeFragmentShader = `
            precision highp float;
            uniform vec3 uColor;
            uniform float uMaxOpacity;
            varying vec3 vWorldPos;
            varying vec3 vNormal;
            varying vec2 vUv;

            void main() {
                // Difuminado suave solo en los extremos de contacto (Luna y Tierra)
                float topFade = smoothstep(0.0, 0.05, vUv.y);
                float bottomFade = smoothstep(1.0, 0.94, vUv.y);
                
                // Resalte de silueta tangencial (Fresnel) para delinear el borde del cono
                vec3 viewDir = normalize(cameraPosition - vWorldPos);
                float fresnel = 1.0 - abs(dot(vNormal, viewDir));
                float edgeGlow = smoothstep(0.05, 0.85, fresnel);

                float alpha = uMaxOpacity * topFade * bottomFade * (0.60 + 0.40 * edgeGlow);
                if (alpha <= 0.005) discard;
                gl_FragColor = vec4(uColor, alpha);
            }
        `;

        const penumbraConeFragmentShader = `
            precision highp float;
            uniform vec3 uColor;
            uniform float uMaxOpacity;
            varying vec3 vWorldPos;
            varying vec3 vNormal;
            varying vec2 vUv;

            void main() {
                // Difuminado suave solo en los extremos de contacto
                float topFade = smoothstep(0.0, 0.06, vUv.y);
                float bottomFade = smoothstep(1.0, 0.94, vUv.y);
                
                // Efecto Fresnel: la envolvente cónica externa resalta en los bordes de la silueta
                vec3 viewDir = normalize(cameraPosition - vWorldPos);
                float fresnel = 1.0 - abs(dot(vNormal, viewDir));
                float edgeGlow = smoothstep(0.05, 0.85, fresnel);

                float alpha = uMaxOpacity * topFade * bottomFade * (0.35 + 0.65 * edgeGlow);
                if (alpha <= 0.005) discard;
                gl_FragColor = vec4(uColor, alpha);
            }
        `;

        const CONE_RADIAL_SEGMENTS = 32;
        const _coneSin = new Float32Array(CONE_RADIAL_SEGMENTS + 1);
        const _coneCos = new Float32Array(CONE_RADIAL_SEGMENTS + 1);
        for (let i = 0; i <= CONE_RADIAL_SEGMENTS; i++) {
            const theta = (i / CONE_RADIAL_SEGMENTS) * Math.PI * 2;
            _coneSin[i] = Math.sin(theta);
            _coneCos[i] = Math.cos(theta);
        }

        function updateOpenCylinderGeometry(geo, radiusTop, radiusBottom, height) {
            if (!geo || !geo.attributes || !geo.attributes.position || !geo.attributes.normal) return;
            const posAttr = geo.attributes.position;
            const normAttr = geo.attributes.normal;
            const posArr = posAttr.array;
            const normArr = normAttr.array;
            const halfHeight = height * 0.5;
            const slope = (radiusBottom - radiusTop) / height;
            const invLen = 1 / Math.hypot(1, slope);
            const ny = slope * invLen;
            const ringStride = CONE_RADIAL_SEGMENTS + 1;

            for (let i = 0; i <= CONE_RADIAL_SEGMENTS; i++) {
                const s = _coneSin[i];
                const c = _coneCos[i];
                const nx = s * invLen;
                const nz = c * invLen;

                const topIdx = i * 3;
                posArr[topIdx] = radiusTop * s;
                posArr[topIdx + 1] = halfHeight;
                posArr[topIdx + 2] = radiusTop * c;
                normArr[topIdx] = nx;
                normArr[topIdx + 1] = ny;
                normArr[topIdx + 2] = nz;

                const botIdx = (ringStride + i) * 3;
                posArr[botIdx] = radiusBottom * s;
                posArr[botIdx + 1] = -halfHeight;
                posArr[botIdx + 2] = radiusBottom * c;
                normArr[botIdx] = nx;
                normArr[botIdx + 1] = ny;
                normArr[botIdx + 2] = nz;
            }

            posAttr.needsUpdate = true;
            normAttr.needsUpdate = true;
            geo.computeBoundingSphere();
        }

        const umbraConeGeo = new THREE.CylinderGeometry(MOON_RADIUS, 0.75, MOON_DIST, CONE_RADIAL_SEGMENTS, 1, true);
        umbraConeGeo.attributes.position.setUsage(THREE.DynamicDrawUsage);
        umbraConeGeo.attributes.normal.setUsage(THREE.DynamicDrawUsage);
        const umbraConeMat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            uniforms: {
                uColor: { value: new THREE.Color(0x0a101d) },
                uMaxOpacity: { value: 0.65 }
            },
            vertexShader: coneVertexShader,
            fragmentShader: umbraConeFragmentShader
        });
        umbraConeMesh3D = new THREE.Mesh(umbraConeGeo, umbraConeMat);
        umbraConeMesh3D.renderOrder = 2;
        umbraConeMesh3D.visible = false;
        scene.add(umbraConeMesh3D);

        const penumbraConeGeo = new THREE.CylinderGeometry(MOON_RADIUS, 26.0, MOON_DIST, CONE_RADIAL_SEGMENTS, 1, true);
        penumbraConeGeo.attributes.position.setUsage(THREE.DynamicDrawUsage);
        penumbraConeGeo.attributes.normal.setUsage(THREE.DynamicDrawUsage);
        const penumbraConeMat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            uniforms: {
                uColor: { value: new THREE.Color(0x60a5fa) }, // Azul celeste translúcido visible contra el fondo espacial negro
                uMaxOpacity: { value: 0.28 }
            },
            vertexShader: coneVertexShader,
            fragmentShader: penumbraConeFragmentShader
        });
        penumbraConeMesh3D = new THREE.Mesh(penumbraConeGeo, penumbraConeMat);
        penumbraConeMesh3D.renderOrder = 1;
        penumbraConeMesh3D.visible = false;
        scene.add(penumbraConeMesh3D);

        function updateSpaceConesIntensity(factor) {
            const k = (factor != null) ? factor : (typeof getDOM === 'function' ? parseFloat(getDOM('slider-space-cones-intensity')?.value || 1.0) : 1.0);
            if (umbraConeMesh3D && umbraConeMesh3D.material && umbraConeMesh3D.material.uniforms && umbraConeMesh3D.material.uniforms.uMaxOpacity) {
                umbraConeMesh3D.material.uniforms.uMaxOpacity.value = 0.65 * k;
            }
            if (penumbraConeMesh3D && penumbraConeMesh3D.material && penumbraConeMesh3D.material.uniforms && penumbraConeMesh3D.material.uniforms.uMaxOpacity) {
                penumbraConeMesh3D.material.uniforms.uMaxOpacity.value = 0.28 * k;
            }
        }
        window.updateSpaceConesIntensity = updateSpaceConesIntensity;

        // 궤 Órbita Lunar 3D en el Espacio
        var moonOrbitLine3D;
        const orbitGeo = new THREE.BufferGeometry();
        const orbitMat = new THREE.LineBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.60,
            depthWrite: false
        });
        moonOrbitLine3D = new THREE.Line(orbitGeo, orbitMat);
        moonOrbitLine3D.frustumCulled = false;
        moonOrbitLine3D.renderOrder = 5;
        scene.add(moonOrbitLine3D);

        const moonOrbitArrowGeo = new THREE.ConeGeometry(5.5, 18.0, 16);
        const moonOrbitArrowMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.90,
            depthWrite: false
        });
        var moonOrbitArrow3D = new THREE.Mesh(moonOrbitArrowGeo, moonOrbitArrowMat);
        moonOrbitArrow3D.frustumCulled = false;
        moonOrbitArrow3D.renderOrder = 6;
        moonOrbitLine3D.add(moonOrbitArrow3D);

        // 🌍 Órbita Terrestre 3D en el Espacio (curva inercial en el plano eclíptico alrededor del Sol)
        var earthOrbitLine3D;
        const earthOrbitGeo = new THREE.BufferGeometry();
        earthOrbitGeo.setAttribute('alpha', new THREE.Float32BufferAttribute([1.0], 1));
        const earthOrbitMat = new THREE.LineBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.85,
            depthWrite: false
        });
        earthOrbitMat.onBeforeCompile = (shader) => {
            shader.vertexShader = `
                attribute float alpha;
                varying float vAlpha;
                ${shader.vertexShader}
            `.replace(
                '#include <begin_vertex>',
                `
                #include <begin_vertex>
                vAlpha = alpha;
                `
            );
            shader.fragmentShader = `
                varying float vAlpha;
                ${shader.fragmentShader}
            `.replace(
                '#include <dithering_fragment>',
                `
                #include <dithering_fragment>
                gl_FragColor.a *= vAlpha;
                `
            );
        };
        earthOrbitLine3D = new THREE.Line(earthOrbitGeo, earthOrbitMat);
        earthOrbitLine3D.frustumCulled = false;
        earthOrbitLine3D.renderOrder = 5;
        scene.add(earthOrbitLine3D);

        const earthOrbitArrowGeo = new THREE.ConeGeometry(3.4, 12.0, 16);
        const earthOrbitArrowMat = new THREE.MeshBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.92,
            depthWrite: false
        });
        var earthOrbitArrow3D = new THREE.Mesh(earthOrbitArrowGeo, earthOrbitArrowMat);
        earthOrbitArrow3D.frustumCulled = false;
        earthOrbitArrow3D.renderOrder = 6;
        earthOrbitLine3D.add(earthOrbitArrow3D);

        // 🌐 Malla y Plano Eclíptico 3D de Referencia
        var eclipticPlaneGroup3D;

        function updateEclipticIntensity(factor) {
            const k = (factor != null) ? factor : (typeof getDOM === 'function' ? parseFloat(getDOM('slider-ecliptic-intensity')?.value || 0.35) : 0.35);
            if (eclipticPlaneGroup3D) {
                eclipticPlaneGroup3D.traverse((child) => {
                    if (child.material) {
                        child.material.opacity = k;
                    }
                });
            }
        }
        window.updateEclipticIntensity = updateEclipticIntensity;

        function createEclipticPlane3D() {
            const group = new THREE.Group();

            // GridHelper 3D vectorial en el plano de la Eclíptica
            // Escala Unificada: 100 Diámetros Terrestres (1.274.200 km = 10.000 unidades)
            // 100 divisiones -> Cada celda mide exactamente 1 Diámetro Terrestre (2 R_E = 100u = 12.742 km)
            // Ejes orientadores en Amarillo dorado (0xfacc15) y líneas secundarias en ámbar cálido (0xa16207)
            const gridHelper = new THREE.GridHelper(10000, 100, 0xfacc15, 0xa16207);
            gridHelper.material.transparent = true;
            const initOpacity = typeof getDOM === 'function' ? parseFloat(getDOM('slider-ecliptic-intensity')?.value || 0.35) : 0.35;
            gridHelper.material.opacity = initOpacity;
            gridHelper.material.depthWrite = false;

            // Shader de difuminado radial suave más allá de la órbita lunar (446.000 - 637.000 km = 3500 - 5000 unidades)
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
                    float dist = length(vWorldPos);
                    float fade = 1.0 - smoothstep(3500.0, 5000.0, dist);
                    gl_FragColor.a *= fade;
                    `
                );
            };

            group.add(gridHelper);
            return group;
        }

        eclipticPlaneGroup3D = createEclipticPlane3D();
        const chkEcliptic = (typeof getDOM === 'function' ? getDOM('chk-show-ecliptic') : document.getElementById('chk-show-ecliptic'));
        if (chkEcliptic) eclipticPlaneGroup3D.visible = chkEcliptic.checked;
        scene.add(eclipticPlaneGroup3D);

        // =============================================================
        // 📐 ESQUEMA VECTORIAL DE PIZARRA BESSELIANO (besselElementsGroup3D)
        // =============================================================
        var besselElementsGroup3D = null;
        var besselPlaneGroup = null;
        var besselAxesGroup = null;
        var besselShadowGroup = null;
        var besselTrajectoryLine = null;
        var _lastBesselEclipseCat = null;

        function createChalkTextSprite(text, fontSize = 24) {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const fontStr = `bold ${fontSize}px 'Courier New', 'Consolas', monospace`;
            ctx.font = fontStr;
            const textMetrics = ctx.measureText(text);
            const textWidth = Math.ceil(textMetrics.width);

            const padX = 24;
            const padY = 14;
            const cWidth = Math.max(96, textWidth + padX * 2);
            const cHeight = Math.max(40, fontSize + padY * 2);

            // Supersampling 2x para máxima nitidez sin pixelado en Three.js
            const dpr = 2;
            canvas.width = cWidth * dpr;
            canvas.height = cHeight * dpr;

            ctx.scale(dpr, dpr);
            ctx.font = fontStr;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
            ctx.shadowBlur = 8;
            ctx.fillStyle = '#ffffff';
            ctx.fillText(text, cWidth / 2, cHeight / 2);

            const texture = new THREE.CanvasTexture(canvas);
            const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false });
            const sprite = new THREE.Sprite(mat);

            const worldHeight = fontSize * 0.30;
            const aspect = cWidth / cHeight;
            sprite.scale.set(worldHeight * aspect, worldHeight, 1);
            sprite.renderOrder = 20;
            sprite.frustumCulled = false;
            return sprite;
        }

        function createBesselElementsGroup() {
            const group = new THREE.Group();
            group.renderOrder = 8;
            group.visible = false;

            // 1. PLANO FUNDAMENTAL DE BESSEL (z = 0)
            besselPlaneGroup = new THREE.Group();
            besselPlaneGroup.name = 'besselPlaneGroup';

            const R_FUND = EARTH_RADIUS * 1.65; // ~82.5 unidades
            const planeGeo = new THREE.CircleGeometry(R_FUND, 64);
            const planeMat = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.05,
                side: THREE.DoubleSide,
                depthWrite: false
            });
            const planeMesh = new THREE.Mesh(planeGeo, planeMat);
            besselPlaneGroup.add(planeMesh);

            // Borde exterior del plano fundamental
            const outerCirclePts = [];
            for (let i = 0; i <= 64; i++) {
                const a = (i / 64) * Math.PI * 2;
                outerCirclePts.push(new THREE.Vector3(Math.cos(a) * R_FUND, Math.sin(a) * R_FUND, 0));
            }
            const outerCircleGeo = new THREE.BufferGeometry().setFromPoints(outerCirclePts);
            const outerCircleMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 });
            besselPlaneGroup.add(new THREE.Line(outerCircleGeo, outerCircleMat));

            // Círculo de corte de la Tierra (Radio = 1.0 = EARTH_RADIUS)
            const earthCirclePts = [];
            for (let i = 0; i <= 64; i++) {
                const a = (i / 64) * Math.PI * 2;
                earthCirclePts.push(new THREE.Vector3(Math.cos(a) * EARTH_RADIUS, Math.sin(a) * EARTH_RADIUS, 0));
            }
            const earthCircleGeo = new THREE.BufferGeometry().setFromPoints(earthCirclePts);
            const earthCircleMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
            besselPlaneGroup.add(new THREE.Line(earthCircleGeo, earthCircleMat));

            // Ejes cartesianos cruzados en el plano fundamental
            const axesGridPts = [
                new THREE.Vector3(-R_FUND, 0, 0), new THREE.Vector3(R_FUND, 0, 0),
                new THREE.Vector3(0, -R_FUND, 0), new THREE.Vector3(0, R_FUND, 0)
            ];
            const axesGridGeo = new THREE.BufferGeometry().setFromPoints(axesGridPts);
            const axesGridMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 });
            besselPlaneGroup.add(new THREE.LineSegments(axesGridGeo, axesGridMat));

            // Rótulo del Plano Fundamental
            const planeLabelSprite = createChalkTextSprite('Plano Fundamental (z = 0)', 18);
            planeLabelSprite.position.set(0, -R_FUND - 6.0, 0);
            besselPlaneGroup.add(planeLabelSprite);

            group.add(besselPlaneGroup);

            // 2. TRIEDRO ORTONORMAL DE BESSEL (u, v, w)
            besselAxesGroup = new THREE.Group();
            besselAxesGroup.name = 'besselAxesGroup';

            const arrowLenUV = R_FUND * 1.1; // ~90 unidades
            const arrowLenW = EARTH_RADIUS * 2.3; // ~115 unidades
            const headLen = 6.0;
            const headRad = 2.2;

            function makeAxis(dir, len, labelText) {
                const axGrp = new THREE.Group();
                const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), dir.clone().multiplyScalar(len)]);
                const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
                axGrp.add(new THREE.Line(lineGeo, lineMat));

                const coneGeo = new THREE.ConeGeometry(headRad, headLen, 16);
                const coneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
                const cone = new THREE.Mesh(coneGeo, coneMat);
                cone.position.copy(dir.clone().multiplyScalar(len - headLen * 0.5));
                cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
                axGrp.add(cone);

                const sprite = createChalkTextSprite(labelText, 24);
                sprite.position.copy(dir.clone().multiplyScalar(len + 7.5));
                axGrp.add(sprite);

                return axGrp;
            }

            besselAxesGroup.add(makeAxis(new THREE.Vector3(1, 0, 0), arrowLenUV, 'u (X)'));
            besselAxesGroup.add(makeAxis(new THREE.Vector3(0, 1, 0), arrowLenUV, 'v (Y)'));
            besselAxesGroup.add(makeAxis(new THREE.Vector3(0, 0, 1), arrowLenW, 'w (Z)'));
            group.add(besselAxesGroup);

            // 3. TRAYECTORIA DE LA SOMBRA EN EL PLANO FUNDAMENTAL
            const BESSEL_TRAJ_SEGMENTS = 100;
            const trajGeo = new THREE.BufferGeometry();
            const trajPosAttr = new THREE.BufferAttribute(new Float32Array((BESSEL_TRAJ_SEGMENTS + 1) * 3), 3);
            trajPosAttr.setUsage(THREE.DynamicDrawUsage);
            trajGeo.setAttribute('position', trajPosAttr);
            const trajMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 });
            besselTrajectoryLine = new THREE.Line(trajGeo, trajMat);
            besselTrajectoryLine.frustumCulled = false;
            group.add(besselTrajectoryLine);

            // 4. VECTOR DE POSICIÓN DE LA SOMBRA r(x, y), CÍRCULOS l1, l2 Y EJE DE LA SOMBRA
            besselShadowGroup = new THREE.Group();
            besselShadowGroup.name = 'besselShadowGroup';

            const sVecGeo = new THREE.BufferGeometry();
            const sVecPosAttr = new THREE.BufferAttribute(new Float32Array(2 * 3), 3);
            sVecPosAttr.setUsage(THREE.DynamicDrawUsage);
            sVecGeo.setAttribute('position', sVecPosAttr);
            const sVecMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
            const sVecLine = new THREE.Line(sVecGeo, sVecMat);
            sVecLine.name = 'sVecLine';
            sVecLine.frustumCulled = false;
            besselShadowGroup.add(sVecLine);
            _besselSVecLine = sVecLine;

            const sConeGeo = new THREE.ConeGeometry(headRad * 0.85, headLen * 0.85, 16);
            const sConeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
            const sConeMesh = new THREE.Mesh(sConeGeo, sConeMat);
            sConeMesh.name = 'sConeMesh';
            besselShadowGroup.add(sConeMesh);
            _besselSConeMesh = sConeMesh;

            const sPointGeo = new THREE.SphereGeometry(1.2, 16, 16);
            const sPointMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
            const sPointMesh = new THREE.Mesh(sPointGeo, sPointMat);
            sPointMesh.name = 'sPointMesh';
            besselShadowGroup.add(sPointMesh);
            _besselSPointMesh = sPointMesh;

            const sTextSprite = createChalkTextSprite('r (x, y)', 22);
            sTextSprite.name = 'sTextSprite';
            besselShadowGroup.add(sTextSprite);
            _besselSTextSprite = sTextSprite;

            const unitCirclePts = [];
            for (let i = 0; i <= 64; i++) {
                const a = (i / 64) * Math.PI * 2;
                unitCirclePts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
            }
            const l1Geo = new THREE.BufferGeometry().setFromPoints(unitCirclePts);
            const l1Mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 });
            const l1Line = new THREE.LineLoop(l1Geo, l1Mat);
            l1Line.name = 'l1Line';
            besselShadowGroup.add(l1Line);
            _besselL1Line = l1Line;

            const l2Geo = new THREE.BufferGeometry().setFromPoints(unitCirclePts);
            const l2Mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
            const l2Line = new THREE.LineLoop(l2Geo, l2Mat);
            l2Line.name = 'l2Line';
            besselShadowGroup.add(l2Line);
            _besselL2Line = l2Line;

            const axisLineGeo = new THREE.BufferGeometry();
            const axisPosAttr = new THREE.BufferAttribute(new Float32Array(3 * 3), 3);
            axisPosAttr.setUsage(THREE.DynamicDrawUsage);
            axisLineGeo.setAttribute('position', axisPosAttr);
            const axisLineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 });
            const axisLine = new THREE.Line(axisLineGeo, axisLineMat);
            axisLine.name = 'shadowAxisLine';
            axisLine.frustumCulled = false;
            besselShadowGroup.add(axisLine);
            _besselShadowAxisLine = axisLine;

            group.add(besselShadowGroup);

            return group;
        }

        let _besselSVecLine = null;
        let _besselSConeMesh = null;
        let _besselSPointMesh = null;
        let _besselSTextSprite = null;
        let _besselL1Line = null;
        let _besselL2Line = null;
        let _besselShadowAxisLine = null;
        const _besselBasisMat = new THREE.Matrix4();
        const _besselPShadow = new THREE.Vector3();
        const _besselSDir = new THREE.Vector3();
        const _besselTmp = new THREE.Vector3();
        const _besselPBeyond = new THREE.Vector3();
        const _besselAxisY = new THREE.Vector3(0, 1, 0);

        function updateBesselElements3D(e, t, uCanon, vCanon, wCanon, x, y, l1, l2, moonPos) {
            if (!besselElementsGroup3D || !e) return;

            _besselBasisMat.makeBasis(uCanon, vCanon, wCanon);

            if (besselPlaneGroup) {
                besselPlaneGroup.quaternion.setFromRotationMatrix(_besselBasisMat);
            }
            if (besselAxesGroup) {
                besselAxesGroup.quaternion.setFromRotationMatrix(_besselBasisMat);
            }

            if (besselTrajectoryLine && (_lastBesselEclipseCat !== e.cat_no || !besselTrajectoryLine.geometry.attributes.position)) {
                _lastBesselEclipseCat = e.cat_no;
                const bounds = (typeof getEclipseTimeBounds === 'function')
                    ? getEclipseTimeBounds(e)
                    : (typeof BesselianEngine !== 'undefined' && typeof BesselianEngine.getEclipseTimeBounds === 'function')
                        ? BesselianEngine.getEclipseTimeBounds(e)
                        : null;
                const t0 = bounds ? (bounds.tClosest - bounds.deltaT) : -3.0;
                const t1 = bounds ? (bounds.tClosest + bounds.deltaT) : 3.0;
                const segs = 100;
                const trajPosAttr = besselTrajectoryLine.geometry.attributes.position;
                for (let i = 0; i <= segs; i++) {
                    const ti = t0 + (t1 - t0) * (i / segs);
                    const xi = (e.x0 || 0) + (e.x1 || 0) * ti + (e.x2 || 0) * ti * ti + (e.x3 || 0) * ti * ti * ti;
                    const yi = (e.y0 || 0) + (e.y1 || 0) * ti + (e.y2 || 0) * ti * ti + (e.y3 || 0) * ti * ti * ti;
                    const sx = xi * EARTH_RADIUS;
                    const sy = yi * EARTH_RADIUS;
                    trajPosAttr.setXYZ(
                        i,
                        uCanon.x * sx + vCanon.x * sy,
                        uCanon.y * sx + vCanon.y * sy,
                        uCanon.z * sx + vCanon.z * sy
                    );
                }
                trajPosAttr.needsUpdate = true;
                besselTrajectoryLine.geometry.computeBoundingSphere();
            }

            _besselPShadow
                .set(0, 0, 0)
                .addScaledVector(uCanon, x * EARTH_RADIUS)
                .addScaledVector(vCanon, y * EARTH_RADIUS);

            if (besselShadowGroup) {
                const sVecLine = _besselSVecLine || besselShadowGroup.getObjectByName('sVecLine');
                if (sVecLine && sVecLine.geometry.attributes.position) {
                    const sVecAttr = sVecLine.geometry.attributes.position;
                    sVecAttr.setXYZ(0, 0, 0, 0);
                    sVecAttr.setXYZ(1, _besselPShadow.x, _besselPShadow.y, _besselPShadow.z);
                    sVecAttr.needsUpdate = true;
                }

                const sConeMesh = _besselSConeMesh || besselShadowGroup.getObjectByName('sConeMesh');
                const sDist = _besselPShadow.length();
                if (sConeMesh) {
                    if (sDist > 2.0) {
                        sConeMesh.visible = true;
                        _besselSDir.copy(_besselPShadow).normalize();
                        _besselTmp.copy(_besselPShadow).addScaledVector(_besselSDir, -2.0);
                        sConeMesh.position.copy(_besselTmp);
                        sConeMesh.quaternion.setFromUnitVectors(_besselAxisY, _besselSDir);
                    } else {
                        sConeMesh.visible = false;
                    }
                }

                const sPointMesh = _besselSPointMesh || besselShadowGroup.getObjectByName('sPointMesh');
                if (sPointMesh) {
                    sPointMesh.position.copy(_besselPShadow);
                }

                const sTextSprite = _besselSTextSprite || besselShadowGroup.getObjectByName('sTextSprite');
                if (sTextSprite) {
                    sTextSprite.position.copy(_besselPShadow).addScaledVector(uCanon, 5.0).addScaledVector(vCanon, 5.0);
                }

                const l1Line = _besselL1Line || besselShadowGroup.getObjectByName('l1Line');
                if (l1Line) {
                    l1Line.position.copy(_besselPShadow);
                    l1Line.quaternion.setFromRotationMatrix(_besselBasisMat);
                    const l1R = Math.max(0.1, l1 * EARTH_RADIUS);
                    l1Line.scale.set(l1R, l1R, 1.0);
                }

                const l2Line = _besselL2Line || besselShadowGroup.getObjectByName('l2Line');
                if (l2Line) {
                    l2Line.position.copy(_besselPShadow);
                    l2Line.quaternion.setFromRotationMatrix(_besselBasisMat);
                    const l2R = Math.max(0.1, l2 * EARTH_RADIUS);
                    l2Line.scale.set(l2R, l2R, 1.0);
                }

                const shadowAxisLine = _besselShadowAxisLine || besselShadowGroup.getObjectByName('shadowAxisLine');
                if (shadowAxisLine && moonPos && shadowAxisLine.geometry.attributes.position) {
                    _besselPBeyond.copy(_besselPShadow).addScaledVector(wCanon, -EARTH_RADIUS * 1.5);
                    const axisAttr = shadowAxisLine.geometry.attributes.position;
                    axisAttr.setXYZ(0, moonPos.x, moonPos.y, moonPos.z);
                    axisAttr.setXYZ(1, _besselPShadow.x, _besselPShadow.y, _besselPShadow.z);
                    axisAttr.setXYZ(2, _besselPBeyond.x, _besselPBeyond.y, _besselPBeyond.z);
                    axisAttr.needsUpdate = true;
                }
            }
        }

        besselElementsGroup3D = createBesselElementsGroup();
        const chkBessel = (typeof getDOM === 'function' ? getDOM('chk-show-bessel') : document.getElementById('chk-show-bessel'));
        if (chkBessel) besselElementsGroup3D.visible = chkBessel.checked;
        scene.add(besselElementsGroup3D);

        // Esfera Celeste 3D: Estrellas de referencia J2000, fondo cósmico, red astronómica y constelaciones
        try {
            if (typeof createCelestialSphere3D === 'function') {
                celestialSphereGroup3D = createCelestialSphere3D(3000000);
                constellationsGroup3D = celestialSphereGroup3D ? (celestialSphereGroup3D.constellationsGroup || null) : null;
                celestialGraticuleGroup3D = celestialSphereGroup3D ? (celestialSphereGroup3D.graticuleGroup || null) : null;
                starLabelsGroup3D = celestialSphereGroup3D ? (celestialSphereGroup3D.starLabelsGroup || null) : null;

                const chkStars = (typeof getDOM === 'function' ? getDOM('chk-show-stars') : document.getElementById('chk-show-stars'));
                const chkGraticule = (typeof getDOM === 'function' ? getDOM('chk-show-celestial-graticule') : document.getElementById('chk-show-celestial-graticule'));
                const chkConst = (typeof getDOM === 'function' ? getDOM('chk-show-constellations') : document.getElementById('chk-show-constellations'));
                const chkStarLabels = (typeof getDOM === 'function' ? getDOM('chk-show-star-labels') : document.getElementById('chk-show-star-labels'));

                if (celestialSphereGroup3D) {
                    const starsOn = chkStars ? chkStars.checked : true;
                    celestialSphereGroup3D.visible = starsOn;
                    if (celestialSphereGroup3D.starfieldGroup) celestialSphereGroup3D.starfieldGroup.visible = starsOn;
                    if (celestialSphereGroup3D.refStarsGroup) celestialSphereGroup3D.refStarsGroup.visible = starsOn;
                    if (celestialGraticuleGroup3D) celestialGraticuleGroup3D.visible = starsOn && (chkGraticule ? chkGraticule.checked : true);
                    if (constellationsGroup3D) constellationsGroup3D.visible = starsOn && (chkConst ? chkConst.checked : true);
                    if (starLabelsGroup3D) starLabelsGroup3D.visible = starsOn && (chkStarLabels ? chkStarLabels.checked : false);
                    scene.add(celestialSphereGroup3D);
                }
            }
        } catch (err) {
            console.error("Error al inicializar esfera celeste 3D:", err);
        }

        // Línea de los Nodos 3D (Eje de intersección entre el plano orbital lunar y el plano eclíptico) en Azul celeste luminoso
        const nodeLineMat = new THREE.LineBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.95,
            depthWrite: false
        });
        var nodeLine3D = new THREE.Line(new THREE.BufferGeometry(), nodeLineMat);
        nodeLine3D.frustumCulled = false;
        nodeLine3D.renderOrder = 8;
        nodeLine3D.visible = getDOM('chk-show-nodes')?.checked ?? true;
        scene.add(nodeLine3D);

        // Grupo 3D de Rótulos y Marcadores de Nodos y Límites de Eclipse
        var nodesGroup3D = new THREE.Group();
        nodesGroup3D.renderOrder = 10;
        nodesGroup3D.visible = getDOM('chk-show-limits')?.checked ?? true;
        scene.add(nodesGroup3D);

        function createNodeSprite(text, colorHex = '#38bdf8', fontSize = 28) {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 100;
            const ctx = canvas.getContext('2d');
            ctx.font = `bold ${fontSize}px 'Plus Jakarta Sans', system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
            ctx.shadowBlur = 10;
            ctx.fillStyle = colorHex;
            ctx.fillText(text, 256, 50);

            const texture = new THREE.CanvasTexture(canvas);
            const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: true, depthWrite: false });
            const sprite = new THREE.Sprite(mat);
            sprite.scale.set(340, 68, 1);
            sprite.renderOrder = 10;
            sprite.frustumCulled = false;
            return sprite;
        }

        var orbitalLimitMarkers = null;
        function initOrbitalLimitMarkers() {
            if (orbitalLimitMarkers) return orbitalLimitMarkers;
            orbitalLimitMarkers = {
                ticks: [],
                sprites: [],
                lastNodeLabel: ''
            };

            const MARKER_DEFS = [
                { id: 'node', deg: 0.0, color: 0x38bdf8, colorHex: '#38bdf8', tickLen: 60.0, defaultText: 'Nodo (0°)' },
                { id: 'cen_minus', deg: -10.6, color: 0xef4444, colorHex: '#ef4444', tickLen: 45.0, defaultText: '-Total / Anular (10.6°)' },
                { id: 'cen_plus', deg: 10.6, color: 0xef4444, colorHex: '#ef4444', tickLen: 45.0, defaultText: '+Total / Anular (10.6°)' },
                { id: 'par_minus', deg: -16.5, color: 0xf59e0b, colorHex: '#f59e0b', tickLen: 45.0, defaultText: '-Parcial (16.5°)' },
                { id: 'par_plus', deg: 16.5, color: 0xf59e0b, colorHex: '#f59e0b', tickLen: 45.0, defaultText: '+Parcial (16.5°)' }
            ];

            MARKER_DEFS.forEach(def => {
                const geo = new THREE.BufferGeometry();
                const mat = new THREE.LineBasicMaterial({
                    color: def.color,
                    transparent: true,
                    opacity: 0.95,
                    depthWrite: false
                });
                const line = new THREE.Line(geo, mat);
                line.frustumCulled = false;
                line.renderOrder = 9;
                nodesGroup3D.add(line);

                const sprite = createNodeSprite(def.defaultText, def.colorHex);
                const showLimitLabels = (getDOM('chk-show-limits')?.checked ?? true) && (getDOM('chk-show-limits-labels')?.checked ?? false);
                sprite.visible = showLimitLabels;
                nodesGroup3D.add(sprite);

                orbitalLimitMarkers.ticks.push({ line, def });
                orbitalLimitMarkers.sprites.push({ sprite, def });
            });

            return orbitalLimitMarkers;
        }

        // Crear Esfera de la Tierra
        var earthGeometry = new THREE.SphereGeometry(EARTH_RADIUS, 128, 128);

        var earthMaterial = new THREE.MeshPhongMaterial({
            color: 0xffffff,
            specular: new THREE.Color(0x222222),
            shininess: 12
        });

        var earthGroup = new THREE.Group();
        var earthMesh = new THREE.Mesh(earthGeometry, earthMaterial);
        earthMesh.visible = false;
        earthGroup.add(earthMesh);
        scene.add(earthGroup);

        const EARTH_TEX_LOCAL = 'earth_topo_2048.jpg';
        const EARTH_TEX_CDN = 'https://cdn.jsdelivr.net/gh/diegorodriguezperegrin/besselian-explorer@main/earth_topo_2048.jpg';

        const earthTexLoader = new THREE.TextureLoader();
        var isEarthTexLoaded = false;

        function revealScene() {
            if (renderer && renderer.domElement) {
                renderer.domElement.style.opacity = '1';
            }
            requestRender();
        }

        function applyEarthTexture(texture) {
            if (!texture || isEarthTexLoaded) return;
            isEarthTexLoaded = true;
            if (renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') {
                texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
            }
            texture.needsUpdate = true;
            if (earthMaterial.map && earthMaterial.map !== texture && earthMaterial.map.dispose) {
                earthMaterial.map.dispose();
            }
            earthMaterial.map = texture;
            earthMaterial.needsUpdate = true;
            earthMesh.visible = true;
            if (atmosphereMesh) atmosphereMesh.visible = true;
            revealScene();
        }

        const isLocalFile = window.location.protocol === 'file:';
        const preloadEarthImg = document.getElementById('preload-earth-topo');

        // En protocolo HTTP/HTTPS el archivo local precargado es same-origin y no produce SecurityError en WebGL
        if (!isLocalFile && preloadEarthImg && preloadEarthImg.complete && preloadEarthImg.naturalWidth > 0) {
            const initialTexture = new THREE.Texture(preloadEarthImg);
            applyEarthTexture(initialTexture);
        } else if (!isLocalFile && preloadEarthImg) {
            if (preloadEarthImg.decode) {
                preloadEarthImg.decode().then(() => {
                    applyEarthTexture(new THREE.Texture(preloadEarthImg));
                }).catch(() => {
                    earthTexLoader.load(EARTH_TEX_LOCAL, applyEarthTexture, undefined, () => {
                        earthTexLoader.load(EARTH_TEX_CDN, applyEarthTexture);
                    });
                });
            } else {
                preloadEarthImg.onload = function() {
                    applyEarthTexture(new THREE.Texture(preloadEarthImg));
                };
            }
        } else {
            // En protocolo file:/// Chromium bloquea imágenes locales en texImage2D; usamos CDN con CORS anónimo
            earthTexLoader.setCrossOrigin('anonymous');
            earthTexLoader.load(isLocalFile ? EARTH_TEX_CDN : EARTH_TEX_LOCAL, applyEarthTexture, undefined, () => {
                earthTexLoader.load(EARTH_TEX_CDN, applyEarthTexture);
            });
        }

        // Failsafe: asegurar visibilidad de la escena tras 350ms en cualquier circunstancia de red
        setTimeout(revealScene, 350);

        // Marcador 3D del Observador sobre la superficie terrestre
        function createObserverMarker3D() {
            const group = new THREE.Group();

            const pinGeo = new THREE.SphereGeometry(0.12, 16, 16);
            const pinMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
            const pinMesh = new THREE.Mesh(pinGeo, pinMat);
            pinMesh.position.y = 0.45;
            group.add(pinMesh);

            const stemGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.45, 8);
            const stemMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
            const stemMesh = new THREE.Mesh(stemGeo, stemMat);
            stemMesh.position.y = 0.225;
            group.add(stemMesh);

            const ringGeo = new THREE.RingGeometry(0.05, 0.16, 24);
            ringGeo.rotateX(Math.PI / 2);
            const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
            const ringMesh = new THREE.Mesh(ringGeo, ringMat);
            ringMesh.position.y = 0.01;
            group.add(ringMesh);

            group.visible = true;
            return group;
        }

        observerMarkerGroup3D = createObserverMarker3D();
        earthMesh.add(observerMarkerGroup3D);

        // Atmósfera Rayleigh física con Fresnel en el limbo y modulación día/noche
        var atmosphereGeometry = new THREE.SphereGeometry(EARTH_RADIUS * 1.024, 96, 96);
        var atmosphereMaterial = new THREE.ShaderMaterial({
            uniforms: {
                uSunDir: { value: new THREE.Vector3(150, 100, 250).normalize() }
            },
            vertexShader: `
                varying vec3 vNormalView;
                varying vec3 vViewDir;
                varying vec3 vWorldNormal;
                void main() {
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    vNormalView = normalize(normalMatrix * normal);
                    vViewDir = normalize(-mvPosition.xyz);
                    vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                precision highp float;
                uniform vec3 uSunDir;
                varying vec3 vNormalView;
                varying vec3 vViewDir;
                varying vec3 vWorldNormal;
                void main() {
                    float ndotv = clamp(-dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
                    float limb = clamp(ndotv / 0.2152, 0.0, 1.0);
                    float glow = pow(limb, 2.3);
                    float sunDot = dot(normalize(vWorldNormal), normalize(uSunDir));
                    float dayFactor = smoothstep(-0.28, 0.22, sunDot);
                    float lightMod = 0.08 + 0.92 * dayFactor;
                    vec3 outerBlue = vec3(0.16, 0.40, 0.98);
                    vec3 innerBlue = vec3(0.36, 0.62, 1.00);
                    vec3 col = mix(outerBlue, innerBlue, limb * dayFactor);
                    float alpha = glow * 0.56 * lightMod;
                    gl_FragColor = vec4(col, alpha);
                }
            `,
            transparent: true,
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide
        });
        var atmosphereMesh = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
        atmosphereMesh.renderOrder = 26;
        atmosphereMesh.visible = !!(earthMesh && earthMesh.visible);
        earthGroup.add(atmosphereMesh);

        // Capa de nubes 3D opcional (Three.js Earth Clouds)
        const CLOUDS_RADIUS = EARTH_RADIUS * 1.008; // 50.40 (sobre las sombras/franjas a 50.05-50.09 y bajo la atmósfera a 50.90)
        var cloudsGeometry = new THREE.SphereGeometry(CLOUDS_RADIUS, 96, 96);
        var cloudsMaterial = new THREE.MeshPhongMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.82,
            depthWrite: false,
            side: THREE.FrontSide
        });
        cloudsMesh = new THREE.Mesh(cloudsGeometry, cloudsMaterial);
        cloudsMesh.renderOrder = 25; // Por encima de la sombra penumbral (18), pero bajo el corredor/línea central (32-35)
        cloudsMesh.visible = false;
        earthGroup.add(cloudsMesh);

        const CLOUDS_TEX_LOCAL = 'earth_clouds_1024.png';
        const CLOUDS_TEX_THREEJS = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@master/examples/textures/planets/earth_clouds_1024.png';
        const CLOUDS_TEX_REPO = 'https://cdn.jsdelivr.net/gh/diegorodriguezperegrin/besselian-explorer@main/earth_clouds_1024.png';
        let isCloudsTexLoaded = false;

        function applyCloudsTexture(texture) {
            if (!texture || isCloudsTexLoaded) return;
            isCloudsTexLoaded = true;
            if (renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') {
                texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
            }
            texture.needsUpdate = true;
            if (cloudsMaterial.map && cloudsMaterial.map !== texture && cloudsMaterial.map.dispose) {
                cloudsMaterial.map.dispose();
            }
            cloudsMaterial.map = texture;
            cloudsMaterial.needsUpdate = true;
            const chkClouds = _getDOM('chk-show-clouds');
            if (chkClouds && chkClouds.checked) {
                cloudsMesh.visible = true;
            }
            requestRender();
        }

        const preloadCloudsImg = document.getElementById('preload-earth-clouds');
        const cloudsTexLoader = new THREE.TextureLoader();
        cloudsTexLoader.setCrossOrigin('anonymous');

        function loadCloudsTextureFallback() {
            // Cargar desde Three.js CDN garantizado, y fallback a repo o local
            cloudsTexLoader.load(CLOUDS_TEX_THREEJS, applyCloudsTexture, undefined, () => {
                cloudsTexLoader.load(CLOUDS_TEX_REPO, applyCloudsTexture, undefined, () => {
                    cloudsTexLoader.load(CLOUDS_TEX_LOCAL, applyCloudsTexture);
                });
            });
        }

        if (isLocalFile) {
            // En protocolo file:/// Chromium bloquea imágenes locales en texImage2D; usamos CDN anónimo con CORS
            loadCloudsTextureFallback();
        } else if (preloadCloudsImg && preloadCloudsImg.complete && preloadCloudsImg.naturalWidth > 0) {
            applyCloudsTexture(new THREE.Texture(preloadCloudsImg));
        } else if (preloadCloudsImg) {
            if (preloadCloudsImg.decode) {
                preloadCloudsImg.decode().then(() => {
                    applyCloudsTexture(new THREE.Texture(preloadCloudsImg));
                }).catch(() => {
                    cloudsTexLoader.load(CLOUDS_TEX_LOCAL, applyCloudsTexture, undefined, loadCloudsTextureFallback);
                });
            } else {
                preloadCloudsImg.onload = function() {
                    applyCloudsTexture(new THREE.Texture(preloadCloudsImg));
                };
                preloadCloudsImg.onerror = loadCloudsTextureFallback;
            }
        } else {
            cloudsTexLoader.load(CLOUDS_TEX_LOCAL, applyCloudsTexture, undefined, loadCloudsTextureFallback);
        }

        function toggleCloudsVisibility(visible) {
            if (!cloudsMesh) return;
            const shouldShow = !!visible;
            if (shouldShow) {
                // Solo mostrar si la textura ya está realmente cargada en el mapa
                if (isCloudsTexLoaded && cloudsMaterial.map) {
                    cloudsMesh.visible = true;
                } else {
                    // Evitar mostrar una esfera blanca sólida sin textura; esperar a que se cargue
                    cloudsMesh.visible = false;
                    loadCloudsTextureFallback();
                }
            } else {
                cloudsMesh.visible = false;
            }
            requestRender();
        }
        window.toggleCloudsVisibility = toggleCloudsVisibility;

        // Generador de Rótulos de Texto Flotantes 3D estilo NASA / Espenak (Fondo blanco, texto negro, sin borde)
        function createTextSprite(text, color = '#000000', bgColor = '#ffffff', scaleFactor = 1.0) {
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 64;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            ctx.font = '600 24px "Outfit", "Plus Jakarta Sans", -apple-system, sans-serif';
            const textWidth = ctx.measureText(text).width;
            const padX = 14;
            const boxW = Math.min(250, textWidth + padX * 2);
            const boxH = 46;
            const boxX = (256 - boxW) / 2;
            const boxY = (64 - boxH) / 2;
            const r = 8;

            if (bgColor) {
                ctx.fillStyle = bgColor;
                ctx.beginPath();
                ctx.moveTo(boxX + r, boxY);
                ctx.lineTo(boxX + boxW - r, boxY);
                ctx.quadraticCurveTo(boxX + boxW, boxY, boxX + boxW, boxY + r);
                ctx.lineTo(boxX + boxW, boxY + boxH - r);
                ctx.quadraticCurveTo(boxX + boxW, boxY + boxH, boxX + boxW - r, boxY + boxH);
                ctx.lineTo(boxX + r, boxY + boxH);
                ctx.quadraticCurveTo(boxX, boxY + boxH, boxX, boxY + boxH - r);
                ctx.lineTo(boxX, boxY + r);
                ctx.quadraticCurveTo(boxX, boxY, boxX + r, boxY);
                ctx.closePath();
                ctx.fill();
            }

            ctx.fillStyle = color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, 128, 32);

            const texture = new THREE.CanvasTexture(canvas);
            texture.needsUpdate = true;
            const material = new THREE.SpriteMaterial({ 
                map: texture, 
                transparent: true, 
                depthTest: false,
                depthWrite: false
            });
            const sprite = new THREE.Sprite(material);
            sprite.scale.set(6.0 * scaleFactor, 1.5 * scaleFactor, 1);
            sprite.renderOrder = 35;
            sprite._isEarthLabel = true;
            return sprite;
        }

        // Detección exacta de oclusión de etiquetas por el horizonte esférico del globo terrestre
        const _labelWorldPos = new THREE.Vector3();
        const R_EARTH_OCCLUSION_SQ = EARTH_RADIUS * EARTH_RADIUS * 0.998;

        function isPointOccludedByEarth(worldPos, camPos) {
            const dx = worldPos.x - camPos.x;
            const dy = worldPos.y - camPos.y;
            const dz = worldPos.z - camPos.z;
            const dLenSq = dx * dx + dy * dy + dz * dz;
            if (dLenSq < 1e-6) return false;

            // Parámetro t del punto más cercano al centro de la Tierra (0,0,0) a lo largo del segmento camPos -> worldPos
            const t = -(camPos.x * dx + camPos.y * dy + camPos.z * dz) / dLenSq;
            if (t <= 0.001 || t >= 0.999) return false;

            const qx = camPos.x + t * dx;
            const qy = camPos.y + t * dy;
            const qz = camPos.z + t * dz;
            return (qx * qx + qy * qy + qz * qz) < R_EARTH_OCCLUSION_SQ;
        }

        function updateEarthLabelsVisibility(cam) {
            if (!cam) return;
            const camPos = cam.position;
            const updateGroup = (grp) => {
                if (!grp || !grp.visible) return;
                for (let i = 0; i < grp.children.length; i++) {
                    const child = grp.children[i];
                    if (child.isSprite && child._isEarthLabel) {
                        child.getWorldPosition(_labelWorldPos);
                        child.visible = !isPointOccludedByEarth(_labelWorldPos, camPos);
                    }
                }
            };
            updateGroup(isomagnitudesGroup);
            updateGroup(utLinesGroup);
        }
        window.updateEarthLabelsVisibility = updateEarthLabelsVisibility;

        if (scene) {
            scene.onBeforeRender = function(renderer, scn, cam) {
                updateEarthLabelsVisibility(cam);
            };
        }

        // Marcador 3D del Punto Subsolar (☀️ Cenit Solar)
        function createSubsolarMarker() {
            const group = new THREE.Group();

            // 1. Núcleo solar esférico dorado brillante
            const coreGeo = new THREE.SphereGeometry(1.3, 24, 24);
            const coreMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });
            const coreMesh = new THREE.Mesh(coreGeo, coreMat);
            group.add(coreMesh);

            // 2. Rayo cenital vertical hacia el Sol (apuntando al cenit)
            const rayGeo = new THREE.CylinderGeometry(0.12, 0.12, 5.0, 8);
            const rayMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
            const rayMesh = new THREE.Mesh(rayGeo, rayMat);
            rayMesh.position.y = 2.5;
            group.add(rayMesh);

            group.visible = true;
            return group;
        }

        var subsolarMarkerGroup = createSubsolarMarker();
        scene.add(subsolarMarkerGroup);

        // Marcador 3D del Punto Sublunar (🌕 Cenit Lunar / Centro de Sombra)
        function createSublunarMarker() {
            const group = new THREE.Group();

            // 1. Núcleo lunar esférico plateado
            const coreGeo = new THREE.SphereGeometry(1.3, 24, 24);
            const coreMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
            const coreMesh = new THREE.Mesh(coreGeo, coreMat);
            group.add(coreMesh);

            // 2. Halo lunar cian
            const haloGeo = new THREE.SphereGeometry(2.0, 24, 24);
            const haloMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 });
            const haloMesh = new THREE.Mesh(haloGeo, haloMat);
            group.add(haloMesh);

            // 3. Rayo cenital hacia la Luna
            const rayGeo = new THREE.CylinderGeometry(0.12, 0.12, 5.0, 8);
            const rayMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
            const rayMesh = new THREE.Mesh(rayGeo, rayMat);
            rayMesh.position.y = 2.5;
            group.add(rayMesh);

            group.visible = false;
            return group;
        }

        var sublunarMarkerGroup = createSublunarMarker();
        scene.add(sublunarMarkerGroup);

        // -------------------------------------------------------------
        // SHADER GPU DE SOMBRA SOBRE LA CARA DIURNA
        // -------------------------------------------------------------
        var shadowShaderMaterial = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -2,
            extensions: { derivatives: true },
            uniforms: {
                uSunDir: { value: new THREE.Vector3(0, 0, 1) },
                uVx: { value: new THREE.Vector3(1, 0, 0) },
                uVy: { value: new THREE.Vector3(0, 1, 0) },
                uShadowCenter: { value: new THREE.Vector2(0, 0) },
                uRho1: { value: 1.0 },
                uL1: { value: 0.53 },
                uL2: { value: 0.008 },
                uTanF1: { value: 0.0046 },
                uTanF2: { value: 0.00457 },
                uShowPenumbra: { value: 0.0 },
                uShowPenumbraRings: { value: 0.0 },
                uEclipseMask: { value: null },
                uUseMask: { value: 0.0 }
            },
            vertexShader: `
                precision highp float;
                varying vec3 vEarthLocal;
                varying vec2 vMaskUv;
                void main() {
                    vEarthLocal = normalize(position);
                    // Coordenadas UV equirectangulares en el marco solidario de la Tierra (earthGroup)
                    // Coincide con latLngToVector3: x = cos(lat)*cos(lng), y = sin(lat), z = -cos(lat)*sin(lng)
                    float lng = atan(-vEarthLocal.z, vEarthLocal.x);
                    float lat = asin(clamp(vEarthLocal.y, -1.0, 1.0));
                    vMaskUv = vec2(lng / 6.283185307179586 + 0.5, lat / 3.141592653589793 + 0.5);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                precision highp float;
                uniform vec3 uSunDir;
                uniform vec3 uVx;
                uniform vec3 uVy;
                uniform vec2 uShadowCenter;
                uniform float uRho1;
                uniform float uL1;
                uniform float uL2;
                uniform float uTanF1;
                uniform float uTanF2;
                uniform float uShowPenumbra;
                uniform float uShowPenumbraRings;
                uniform sampler2D uEclipseMask;
                uniform float uUseMask;

                varying vec3 vEarthLocal;
                varying vec2 vMaskUv;

                void main() {
                    // 1. Descarte astronómico estricto en el horizonte / terminador de la cara nocturna
                    // zeta = seno de la altura del Sol sobre el horizonte en el punto de la superficie terrestre
                    float zeta = dot(vEarthLocal, uSunDir);
                    if (zeta <= 0.0) {
                        discard;
                    }

                    // 2. Máscara de delimitación del eclipse:
                    // Prohíbe terminantemente que los anillos o el gradiente sobrepasen las líneas cian
                    // de salida y puesta de sol (curva de máximo en horizonte de Espenak) o los límites 0%.
                    float maskFactor = 1.0;
                    if (uUseMask > 0.5) {
                        float maskVal = texture2D(uEclipseMask, vMaskUv).r;
                        if (maskVal <= 0.5) {
                            discard;
                        }
                    }

                    // 3. Coordenadas exactas en el plano fundamental Besseliano con compresión WGS84 por declinación
                    float xi = dot(vEarthLocal, uVx);
                    float eta = dot(vEarthLocal, uVy) * uRho1;

                    // Distancia topocéntrica Besseliana al eje de la sombra en el plano fundamental
                    float dx = xi - uShadowCenter.x;
                    float dy = eta - uShadowCenter.y;
                    float dist = sqrt(dx * dx + dy * dy);

                    // Conicidad de Bessel corregida por la elevación topocéntrica zeta del observador
                    float L1_z = max(0.001, uL1 - zeta * uTanF1);
                    float L2_z = max(0.0001, abs(uL2 - zeta * uTanF2));

                    // Permitir margen exterior para que el contorno del 0% se dibuje con su grosor completo y antialiasing
                    float maxPenDist = (uShowPenumbraRings > 0.5) ? (L1_z * 1.05) : L1_z;
                    if (dist > maxPenDist) {
                        discard; // Fuera de la penumbra
                    }

                    // Fracción de magnitud coincidente exactamente con besselian_engine.js: dist = L1_z * (1.0 - frac)
                    float factor = 1.0 - (dist / L1_z);
                    float f = clamp(factor, 0.0, 1.0);

                    // 4. Cálculo de anillos de contorno de penumbra (0%, 20%, 40%, 60%, 80%)
                    float ringAlpha = 0.0;
                    if (uShowPenumbraRings > 0.5) {
                        float df = max(fwidth(factor), 0.0003);
                        float w = 1.35 * df; // Garantiza trazo nítido continuo sin poros
                        float r0  = smoothstep(w, 0.0, abs(factor - 0.00));
                        float r20 = smoothstep(w, 0.0, abs(factor - 0.20));
                        float r40 = smoothstep(w, 0.0, abs(factor - 0.40));
                        float r60 = smoothstep(w, 0.0, abs(factor - 0.60));
                        float r80 = smoothstep(w, 0.0, abs(factor - 0.80));
                        ringAlpha = clamp(r0 + r20 + r40 + r60 + r80, 0.0, 1.0);
                    }

                    // Gradiente penumbral suave: se desvanece por completo al llegar a la isolínea 0% (f = 0.0)
                    // y alcanza una opacidad translúcida moderada (~0.38) cerca del centro,
                    // permitiendo ver claramente los continentes y contrastar con la umbra central negra pura.
                    float penAlpha = (uShowPenumbra > 0.01) ? pow(f, 1.8) * 0.38 * uShowPenumbra : 0.0;

                    // Si ni el gradiente ni los anillos están activos en este punto, descartar
                    if (penAlpha < 0.003 && ringAlpha < 0.01) {
                        discard;
                    }

                    // 5. Composición de color: gradiente penumbral y/o anillos dorados
                    vec3 penCol = vec3(0.02, 0.04, 0.09);
                    vec3 ringCol = vec3(0.98, 0.78, 0.12); // Ámbar / dorado coincidente con isomagnitudes

                    vec3 finalCol = mix(penCol, ringCol, ringAlpha * 0.94);
                    float finalAlpha = max(penAlpha, ringAlpha * 0.92) * maskFactor;
                    if (finalAlpha <= 0.003) {
                        discard;
                    }

                    gl_FragColor = vec4(finalCol, finalAlpha);
                }
            `,
            side: THREE.FrontSide
        });

        // Cotas microscópicas rasantes: la sombra pegada al globo y las líneas trazadas por encima
        const SHADOW_OVERLAY_RADIUS = EARTH_RADIUS * 1.0010;
        const GROUND_OVERLAY_RADIUS = EARTH_RADIUS * 1.0018;

        // Esfera superpuesta del shader de sombra (renderizada en earthGroup pegada a la superficie por debajo de las líneas de la trayectoria)
        var shadowOverlayGeometry = new THREE.SphereGeometry(SHADOW_OVERLAY_RADIUS, 128, 128);
        var shadowOverlayMesh = new THREE.Mesh(shadowOverlayGeometry, shadowShaderMaterial);
        shadowOverlayMesh.renderOrder = 18;
        earthGroup.add(shadowOverlayMesh);

        // Resiliencia ante pérdida transitoria de contexto WebGL en móviles / cambio de pestaña
        renderer.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            console.warn('[WebGL] Contexto GPU suspendido/perdido temporalmente.');
        }, false);

        renderer.domElement.addEventListener('webglcontextrestored', () => {
            console.log('[WebGL] Contexto GPU restaurado.');
            if (currentEclipse) {
                drawShadowPath(currentEclipse);
                updateShadowAtTime(parseFloat(getDOM('time-slider')?.value) || 0);
            }
        }, false);

        // -------------------------------------------------------------
        // 2. TRANSFORMACIÓN MATEMÁTICA Y POSICIONAMIENTO DEL SOL
        // -------------------------------------------------------------
        function latLngToVector3(lat, lng, radius = EARTH_RADIUS, target = null) {
            const latRad = lat * (Math.PI / 180);
            const lngRad = lng * (Math.PI / 180);

            const x =  radius * Math.cos(latRad) * Math.cos(lngRad);
            const y =  radius * Math.sin(latRad);
            const z = -radius * Math.cos(latRad) * Math.sin(lngRad);

            if (target) {
                return target.set(x, y, z);
            }
            return new THREE.Vector3(x, y, z);
        }

        // [getEarthRotationAngleDeg, getJulianDay, getEclipseMeeusAngles] Extraído a besselian_engine.js

        function vector3ToLatLng(v) {
            const r = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
            if (r === 0) return { lat: 0, lon: 0, lng: 0 };
            const lat = Math.asin(Math.max(-1, Math.min(1, v.y / r))) * (180 / Math.PI);
            let lon = Math.atan2(-v.z, v.x) * (180 / Math.PI);
            return { lat, lon, lng: lon };
        }


        // -------------------------------------------------------------
        // GESTIÓN DE MEMORIA Y LIBERACIÓN VRAM (DISPOSE)
        // -------------------------------------------------------------
        function disposeMaterial(mat) {
            if (!mat) return;
            const textureKeys = ['map', 'lightMap', 'bumpMap', 'normalMap', 'specularMap', 'envMap', 'alphaMap', 'aoMap', 'displacementMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'];
            textureKeys.forEach(key => {
                if (mat[key] && typeof mat[key].dispose === 'function') {
                    mat[key].dispose();
                }
            });
            if (typeof mat.dispose === 'function') {
                mat.dispose();
            }
        }

        function dispose3DObject(obj) {
            if (!obj) return;
            
            // Recorrer recursivamente todos los hijos en orden inverso
            if (obj.children && obj.children.length > 0) {
                for (let i = obj.children.length - 1; i >= 0; i--) {
                    dispose3DObject(obj.children[i]);
                }
            }
            
            // Liberar geometría GPU
            if (obj.geometry && typeof obj.geometry.dispose === 'function') {
                obj.geometry.dispose();
            }
            
            // Liberar materiales y texturas
            if (obj.material) {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach(mat => disposeMaterial(mat));
                } else {
                    disposeMaterial(obj.material);
                }
            }
            
            // Desvincular de su contenedor padre
            if (obj.parent) {
                obj.parent.remove(obj);
            }
        }

        var pathLine = null;
        var totalityNorthLine = null;
        var totalitySouthLine = null;
        var totalitySunsetLine = null;
        var totalitySunriseLine = null;
        var totalityCorridorMesh = null;
        var umbraMesh3D = null;
        var isomagnitudesGroup = null;
        var graticuleGroup = null;
        var moonPolarAxisGroup = null;
        var utLinesGroup = null;

        function createGraticule() {
            const group = new THREE.Group();
            const material = new THREE.LineBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.15,
                depthWrite: false
            });
            const axisMaterial = new THREE.LineBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.45,
                depthWrite: false
            });
            const radius = GROUND_OVERLAY_RADIUS;

            // Paralelos (Latitud) cada 15°
            for (let lat = -75; lat <= 75; lat += 15) {
                const points = [];
                for (let lng = -180; lng <= 180; lng += 3) {
                    points.push(latLngToVector3(lat, lng, radius));
                }
                const geometry = new THREE.BufferGeometry().setFromPoints(points);
                const line = new THREE.LineLoop(geometry, material);
                line.renderOrder = 15;
                group.add(line);
            }

            // Meridianos (Longitud) cada 15°
            for (let lng = -180; lng < 180; lng += 15) {
                const points = [];
                for (let lat = -87; lat <= 87; lat += 3) {
                    points.push(latLngToVector3(lat, lng, radius));
                }
                const geometry = new THREE.BufferGeometry().setFromPoints(points);
                const line = new THREE.Line(geometry, material);
                line.renderOrder = 15;
                group.add(line);
            }

            // Eje polar terrestre: marcas en polo norte y polo sur (segmento axial y cruceta de polo)
            const earthAxisPoints = [
                // Polo norte: segmento axial que sobresale del globo
                new THREE.Vector3(0, EARTH_RADIUS * 0.98, 0),
                new THREE.Vector3(0, EARTH_RADIUS * 1.14, 0),
                // Polo norte: cruceta superficial
                new THREE.Vector3(-1.8, GROUND_OVERLAY_RADIUS, 0),
                new THREE.Vector3(1.8, GROUND_OVERLAY_RADIUS, 0),
                new THREE.Vector3(0, GROUND_OVERLAY_RADIUS, -1.8),
                new THREE.Vector3(0, GROUND_OVERLAY_RADIUS, 1.8),

                // Polo sur: segmento axial que sobresale del globo
                new THREE.Vector3(0, -EARTH_RADIUS * 0.98, 0),
                new THREE.Vector3(0, -EARTH_RADIUS * 1.14, 0),
                // Polo sur: cruceta superficial
                new THREE.Vector3(-1.8, -GROUND_OVERLAY_RADIUS, 0),
                new THREE.Vector3(1.8, -GROUND_OVERLAY_RADIUS, 0),
                new THREE.Vector3(0, -GROUND_OVERLAY_RADIUS, -1.8),
                new THREE.Vector3(0, -GROUND_OVERLAY_RADIUS, 1.8)
            ];
            const earthAxisGeo = new THREE.BufferGeometry().setFromPoints(earthAxisPoints);
            const earthAxisLines = new THREE.LineSegments(earthAxisGeo, axisMaterial);
            earthAxisLines.renderOrder = 15;
            group.add(earthAxisLines);

            return group;
        }

        function createMoonPolarAxis() {
            const group = new THREE.Group();
            const axisMaterial = new THREE.LineBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.45,
                depthWrite: false
            });

            // Eje polar lunar: marcas en polo norte y polo sur (segmento axial y cruceta de polo)
            const moonAxisPoints = [
                // Polo norte lunar: segmento axial que sobresale del limbo lunar
                new THREE.Vector3(0, MOON_RADIUS * 0.98, 0),
                new THREE.Vector3(0, MOON_RADIUS * 1.18, 0),
                // Polo norte lunar: cruceta superficial
                new THREE.Vector3(-0.6, MOON_RADIUS * 1.002, 0),
                new THREE.Vector3(0.6, MOON_RADIUS * 1.002, 0),
                new THREE.Vector3(0, MOON_RADIUS * 1.002, -0.6),
                new THREE.Vector3(0, MOON_RADIUS * 1.002, 0.6),

                // Polo sur lunar: segmento axial que sobresale del limbo lunar
                new THREE.Vector3(0, -MOON_RADIUS * 0.98, 0),
                new THREE.Vector3(0, -MOON_RADIUS * 1.18, 0),
                // Polo sur lunar: cruceta superficial
                new THREE.Vector3(-0.6, -MOON_RADIUS * 1.002, 0),
                new THREE.Vector3(0.6, -MOON_RADIUS * 1.002, 0),
                new THREE.Vector3(0, -MOON_RADIUS * 1.002, -0.6),
                new THREE.Vector3(0, -MOON_RADIUS * 1.002, 0.6)
            ];
            const moonAxisGeo = new THREE.BufferGeometry().setFromPoints(moonAxisPoints);
            const moonAxisLines = new THREE.LineSegments(moonAxisGeo, axisMaterial);
            group.add(moonAxisLines);

            return group;
        }

        function updateGraticule() {
            if (graticuleGroup) {
                dispose3DObject(graticuleGroup);
                graticuleGroup = null;
            }
            if (moonPolarAxisGroup) {
                dispose3DObject(moonPolarAxisGroup);
                moonPolarAxisGroup = null;
            }
            const showGraticule = getDOM('chk-show-graticule')?.checked;
            if (showGraticule) {
                graticuleGroup = createGraticule();
                if (graticuleGroup) earthGroup.add(graticuleGroup);

                if (typeof moonMesh3D !== 'undefined' && moonMesh3D) {
                    moonPolarAxisGroup = createMoonPolarAxis();
                    if (moonPolarAxisGroup) moonMesh3D.add(moonPolarAxisGroup);
                }
            }
        }

        function createSegmentedLine(coordList, colorHex, radius = GROUND_OVERLAY_RADIUS, linewidth = 1, opacity = 1.0) {
            const segmentPoints = [];
            const maxSegmentDist3D = 35.0; // Distancia máxima en unidades 3D (~4400 km) para descartar saltos artificiales espurios garantizando trazo continuo

            for (let i = 1; i < coordList.length; i++) {
                const prev = coordList[i - 1];
                const curr = coordList[i];
                if (!prev || !curr) continue;

                const prevLng = prev.lng != null ? prev.lng : prev.lon;
                const currLng = curr.lng != null ? curr.lng : curr.lon;
                if (prev.lat == null || prevLng == null || curr.lat == null || currLng == null) continue;

                const p1 = latLngToVector3(prev.lat, prevLng, radius);
                const p2 = latLngToVector3(curr.lat, currLng, radius);

                // Comprobación geométrica 3D continua (funciona en polos, antimeridiano ±180° y latitudes árticas)
                const d = p1.distanceTo(p2);
                if (d < maxSegmentDist3D) {
                    // Si el segmento es largo (en el limbo/horizonte d > 1.5), la cuerda recta se hundiría bajo la superficie de la Tierra (R=50).
                    // Subdividimos y proyectamos a la esfera para que la curva abrace la superficie sin ser ocultada por el globo.
                    if (d > 1.5) {
                        const steps = Math.ceil(d / 1.0);
                        let prevSub = p1;
                        for (let s = 1; s <= steps; s++) {
                            const frac = s / steps;
                            const currSub = new THREE.Vector3().lerpVectors(p1, p2, frac).normalize().multiplyScalar(radius);
                            segmentPoints.push(prevSub);
                            segmentPoints.push(currSub);
                            prevSub = currSub;
                        }
                    } else {
                        segmentPoints.push(p1);
                        segmentPoints.push(p2);
                    }
                }
            }

            if (segmentPoints.length > 0) {
                const geometry = new THREE.BufferGeometry().setFromPoints(segmentPoints);
                const material = new THREE.LineBasicMaterial({ 
                    color: colorHex, 
                    linewidth: linewidth,
                    transparent: true,
                    opacity: opacity,
                    depthWrite: false,
                    depthTest: true,
                    polygonOffset: true,
                    polygonOffsetFactor: -2,
                    polygonOffsetUnits: -4
                });
                const lineSegs = new THREE.LineSegments(geometry, material);
                lineSegs.renderOrder = 30;
                return lineSegs;
            }
            return null;
        }

        function createCorridorRibbonMesh(northCoords, southCoords, colorHex, radius = GROUND_OVERLAY_RADIUS, opacity = 0.18, sunsetArc = null, sunriseArc = null) {
            if (!northCoords || !southCoords || northCoords.length < 2 || southCoords.length < 2) return null;

            const positions = [];

            // 1. Sello 3D del extremo de amanecer (Sunrise Terminator Arc)
            if (sunriseArc && sunriseArc.length >= 2) {
                const vSouthStart = latLngToVector3(southCoords[0].lat, southCoords[0].lng != null ? southCoords[0].lng : southCoords[0].lon, radius);
                const vNorthStart = latLngToVector3(northCoords[0].lat, northCoords[0].lng != null ? northCoords[0].lng : northCoords[0].lon, radius);
                const vMidStart = new THREE.Vector3().addVectors(vSouthStart, vNorthStart).multiplyScalar(0.5).normalize().multiplyScalar(radius);

                for (let i = 0; i < sunriseArc.length - 1; i++) {
                    const vA = latLngToVector3(sunriseArc[i].lat, sunriseArc[i].lng != null ? sunriseArc[i].lng : sunriseArc[i].lon, radius);
                    const vB = latLngToVector3(sunriseArc[i + 1].lat, sunriseArc[i + 1].lng != null ? sunriseArc[i + 1].lng : sunriseArc[i + 1].lon, radius);
                    positions.push(vMidStart.x, vMidStart.y, vMidStart.z);
                    positions.push(vA.x, vA.y, vA.z);
                    positions.push(vB.x, vB.y, vB.z);
                }
            }

            // 2. Malla del pasillo con subdivisión transversal y proyección a la superficie esférica
            function sampleByFrac(coords, frac) {
                const idxF = frac * (coords.length - 1);
                const i = Math.min(Math.floor(idxF), coords.length - 2);
                const f = idxF - i;
                const p0 = coords[i];
                const p1 = coords[i + 1];
                let lng0 = p0.lng != null ? p0.lng : p0.lon;
                let lng1 = p1.lng != null ? p1.lng : p1.lon;
                let dLng = lng1 - lng0;
                if (dLng > 180) dLng -= 360;
                if (dLng < -180) dLng += 360;
                let lng = lng0 + f * dLng;
                if (lng > 180) lng -= 360;
                if (lng < -180) lng += 360;
                const lat = p0.lat + f * (p1.lat - p0.lat);
                return { lat, lng };
            }

            const steps = Math.max(northCoords.length, southCoords.length, 300);
            const widthBands = 8; // Subdivisión transversal para adaptarse a la curvatura esférica
            let prevRow = null;

            for (let step = 0; step <= steps; step++) {
                const frac = step / steps;
                const pN = sampleByFrac(northCoords, frac);
                const pS = sampleByFrac(southCoords, frac);

                const vN = latLngToVector3(pN.lat, pN.lng, radius);
                const vS = latLngToVector3(pS.lat, pS.lng, radius);

                // Generar fila de vértices interpolados sobre la esfera
                const currentRow = [];
                for (let b = 0; b <= widthBands; b++) {
                    const wFrac = b / widthBands;
                    // Interpolación esférica (Slerp) o lerp normalizado para abrazar la esfera
                    const vInterp = new THREE.Vector3().lerpVectors(vN, vS, wFrac).normalize().multiplyScalar(radius);
                    currentRow.push(vInterp);
                }

                if (prevRow) {
                    const dStep = prevRow[0].distanceTo(currentRow[0]);
                    // Evitar saltos espurios de antimeridiano
                    if (dStep < 45.0) {
                        for (let b = 0; b < widthBands; b++) {
                            const pA = prevRow[b];
                            const pB = prevRow[b + 1];
                            const pC = currentRow[b];
                            const pD = currentRow[b + 1];

                            // Triángulo 1: pA -> pC -> pB
                            positions.push(pA.x, pA.y, pA.z);
                            positions.push(pC.x, pC.y, pC.z);
                            positions.push(pB.x, pB.y, pB.z);

                            // Triángulo 2: pB -> pC -> pD
                            positions.push(pB.x, pB.y, pB.z);
                            positions.push(pC.x, pC.y, pC.z);
                            positions.push(pD.x, pD.y, pD.z);
                        }
                    }
                }
                prevRow = currentRow;
            }

            // 3. Sello 3D del extremo de atardecer (Sunset Terminator Arc)
            if (sunsetArc && sunsetArc.length >= 2) {
                const lastN = northCoords[northCoords.length - 1];
                const lastS = southCoords[southCoords.length - 1];
                const vNorthEnd = latLngToVector3(lastN.lat, lastN.lng != null ? lastN.lng : lastN.lon, radius);
                const vSouthEnd = latLngToVector3(lastS.lat, lastS.lng != null ? lastS.lng : lastS.lon, radius);
                const vMidEnd = new THREE.Vector3().addVectors(vNorthEnd, vSouthEnd).multiplyScalar(0.5).normalize().multiplyScalar(radius);

                for (let i = 0; i < sunsetArc.length - 1; i++) {
                    const vA = latLngToVector3(sunsetArc[i].lat, sunsetArc[i].lng != null ? sunsetArc[i].lng : sunsetArc[i].lon, radius);
                    const vB = latLngToVector3(sunsetArc[i + 1].lat, sunsetArc[i + 1].lng != null ? sunsetArc[i + 1].lng : sunsetArc[i + 1].lon, radius);
                    positions.push(vMidEnd.x, vMidEnd.y, vMidEnd.z);
                    positions.push(vB.x, vB.y, vB.z);
                    positions.push(vA.x, vA.y, vA.z);
                }
            }

            if (positions.length > 0) {
                const geometry = new THREE.BufferGeometry();
                geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
                geometry.computeVertexNormals();

                const material = new THREE.MeshBasicMaterial({
                    color: colorHex,
                    transparent: true,
                    opacity: opacity,
                    side: THREE.DoubleSide,
                    depthWrite: false,
                    depthTest: true,
                    polygonOffset: true,
                    polygonOffsetFactor: -1,
                    polygonOffsetUnits: -2
                });

                const mesh = new THREE.Mesh(geometry, material);
                mesh.renderOrder = 32;
                return mesh;
            }
            return null;
        }

        // [getEdgeIntersection, cachedEclipseGeometry, precomputeEclipseGeometry] Extraído a besselian_engine.js

        function updateMoonOrbit(eclipse) {
            if (!moonOrbitLine3D || !eclipse) return;

            // Coordenadas besselianas y orientación en el centro del eclipse (t = 0)
            const x0 = (eclipse.x0 || 0);
            const y0 = (eclipse.y0 || 0);
            const x1 = (eclipse.x1 || 0.54);
            const y1 = (eclipse.y1 || -0.20);
            const dDeg = (eclipse.d0 || 0);
            let muDeg = (eclipse.mu0 || 0);
            if (eclipse.dt) {
                muDeg -= getEarthRotationAngleDeg(eclipse.dt);
            }

            const wLocal = latLngToVector3(dDeg, -muDeg, 1.0).normalize();
            const muRad = -muDeg * Math.PI / 180;
            const uLocal = new THREE.Vector3(-Math.sin(muRad), 0, -Math.cos(muRad)).normalize();
            const vLocal = new THREE.Vector3().crossVectors(wLocal, uLocal).normalize();

            // Posición geocéntrica de la Luna en el máximo eclipse
            const rMoonCenter = new THREE.Vector3()
                .addScaledVector(uLocal, x0 * EARTH_RADIUS)
                .addScaledVector(vLocal, y0 * EARTH_RADIUS)
                .addScaledVector(wLocal, MOON_DIST);

            // Vector de velocidad orbital transversal (hacia el este)
            const vOrb = new THREE.Vector3()
                .addScaledVector(uLocal, x1 * EARTH_RADIUS)
                .addScaledVector(vLocal, y1 * EARTH_RADIUS);

            // Base ortonormal estricta del plano orbital lunar 3D
            const e1 = rMoonCenter.clone().normalize();
            let normOrbit = new THREE.Vector3().crossVectors(e1, vOrb).normalize();
            if (normOrbit.lengthSq() < 0.001) {
                normOrbit = new THREE.Vector3(0, 1, 0);
            }
            const e2 = new THREE.Vector3().crossVectors(normOrbit, e1).normalize();

            // Generar la órbita completa cerrada de 360° alrededor de la Tierra
            const pts = [];
            const segments = 180;
            const orbitRadius = rMoonCenter.length();
            for (let i = 0; i <= segments; i++) {
                const theta = (i / segments) * Math.PI * 2;
                const pos = new THREE.Vector3()
                    .addScaledVector(e1, orbitRadius * Math.cos(theta))
                    .addScaledVector(e2, orbitRadius * Math.sin(theta));
                pts.push(pos);
            }

            moonOrbitLine3D.geometry.dispose();
            moonOrbitLine3D.geometry = new THREE.BufferGeometry().setFromPoints(pts);
            moonOrbitLine3D.geometry.computeBoundingSphere();
        }

        function createEclipseMaskTexture(data) {
            if (!data || !data.fullEspenakLoop || !data.isoLines) return null;
            const iso0 = data.isoLines.find(x => x.frac === 0);
            if (!iso0) return null;

            const hasNorth = iso0.isoNorthCoords && iso0.isoNorthCoords.length >= 2;
            const hasSouth = iso0.isoSouthCoords && iso0.isoSouthCoords.length >= 2;
            if (!hasNorth && !hasSouth) return null;

            const srPts = (data.espenakSunrisePart && data.espenakSunrisePart.length > 0)
                ? data.espenakSunrisePart
                : (data.fullEspenakLoop ? data.fullEspenakLoop.filter(p => p.t < 0) : []);
            const ssPts = (data.espenakSunsetPart && data.espenakSunsetPart.length > 0)
                ? data.espenakSunsetPart
                : (data.fullEspenakLoop ? data.fullEspenakLoop.filter(p => p.t >= 0) : []);

            if (srPts.length === 0 || ssPts.length === 0) return null;

            let rawPoly = [];
            let poleLat = null;
            if (hasNorth && hasSouth) {
                // Eclipse no polar: límites norte y sur existentes en la superficie terrestre
                rawPoly = [
                    ...srPts,
                    ...iso0.isoNorthCoords,
                    ...ssPts,
                    ...iso0.isoSouthCoords.slice().reverse()
                ];
            } else if (hasSouth && !hasNorth) {
                // Eclipse polar norte (ej. 12 de agosto de 2026):
                // El límite norte pasa fuera de la Tierra en el espacio, cubriendo el Polo Norte.
                // El contorno cierra rigurosamente por srPts -> ssPts -> isoSouthCoords invertido.
                rawPoly = [
                    ...srPts,
                    ...ssPts,
                    ...iso0.isoSouthCoords.slice().reverse()
                ];
                poleLat = 90;
            } else if (hasNorth && !hasSouth) {
                // Eclipse polar sur (ej. 17 de febrero de 2026):
                // El límite sur pasa fuera de la Tierra en el espacio, cubriendo el Polo Sur.
                rawPoly = [
                    ...srPts,
                    ...ssPts,
                    ...iso0.isoNorthCoords.slice().reverse()
                ];
                poleLat = -90;
            }

            const maxTexSize = (renderer.capabilities && renderer.capabilities.maxTextureSize) ? renderer.capabilities.maxTextureSize : 2048;
            const useHiResOverlay = maxTexSize >= 4096;
            const canvas = document.createElement('canvas');
            canvas.width = useHiResOverlay ? 4096 : 2048;
            canvas.height = useHiResOverlay ? 2048 : 1024;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Desenvolver longitudes para polígono continuo
            const unwrapped = [];
            let prevLng = null;
            let offset = 0;
            let minLng = Infinity, maxLng = -Infinity;
            for (const pt of rawPoly) {
                let lng = pt.lng != null ? pt.lng : (pt.lon != null ? pt.lon : 0);
                if (prevLng !== null) {
                    const diff = lng - prevLng;
                    if (diff > 180) offset -= 360;
                    else if (diff < -180) offset += 360;
                }
                prevLng = lng;
                const finalLng = lng + offset;
                if (finalLng < minLng) minLng = finalLng;
                if (finalLng > maxLng) maxLng = finalLng;
                unwrapped.push({ lat: pt.lat, lng: finalLng });
            }

            if (unwrapped.length < 3) return null;

            // Cierre riguroso por el polo si el contorno envuelve el eje de la Tierra (eclipses polares)
            const firstPt = unwrapped[0];
            const lastPt = unwrapped[unwrapped.length - 1];
            const netOffset = Math.round((lastPt.lng - firstPt.lng) / 360) * 360;
            if (netOffset !== 0 && poleLat !== null) {
                unwrapped.push({ lat: poleLat, lng: lastPt.lng });
                unwrapped.push({ lat: poleLat, lng: firstPt.lng });
            }

            const avgLng = (minLng + maxLng) / 2;
            const baseShift = -Math.round(avgLng / 360) * 360;

            ctx.fillStyle = '#ffffff';
            // Dibujar copias desplazadas ±360° para envolver el antimeridiano
            [-720, -360, 0, 360, 720].forEach(shift => {
                ctx.beginPath();
                unwrapped.forEach((pt, i) => {
                    const x = ((pt.lng + baseShift + shift + 180) / 360) * canvas.width;
                    const y = ((90 - pt.lat) / 180) * canvas.height;
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                });
                ctx.closePath();
                ctx.fill();
            });

            const texture = new THREE.CanvasTexture(canvas);
            if (renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') {
                texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
            }
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.ClampToEdgeWrapping;
            texture.minFilter = THREE.LinearFilter;
            texture.magFilter = THREE.LinearFilter;
            return texture;
        }

        var horizonLobesGroup = null;
        var isomagnitudesGroup = null;
        var utLinesGroup = null;

        function drawShadowPath(eclipse) {
            if (pathLine) { dispose3DObject(pathLine); pathLine = null; }
            if (totalityNorthLine) { dispose3DObject(totalityNorthLine); totalityNorthLine = null; }
            if (totalitySouthLine) { dispose3DObject(totalitySouthLine); totalitySouthLine = null; }
            if (totalitySunsetLine) { dispose3DObject(totalitySunsetLine); totalitySunsetLine = null; }
            if (totalitySunriseLine) { dispose3DObject(totalitySunriseLine); totalitySunriseLine = null; }
            if (totalityCorridorMesh) { dispose3DObject(totalityCorridorMesh); totalityCorridorMesh = null; }
            if (horizonLobesGroup) { dispose3DObject(horizonLobesGroup); horizonLobesGroup = null; }
            if (isomagnitudesGroup) { dispose3DObject(isomagnitudesGroup); isomagnitudesGroup = null; }
            if (utLinesGroup) { dispose3DObject(utLinesGroup); utLinesGroup = null; }

            updateMoonOrbit(eclipse);

            const data = precomputeEclipseGeometry(eclipse);

            if (shadowShaderMaterial) {
                const maskTex = createEclipseMaskTexture(data);
                if (maskTex) {
                    if (shadowShaderMaterial.uniforms.uEclipseMask.value) {
                        shadowShaderMaterial.uniforms.uEclipseMask.value.dispose();
                    }
                    shadowShaderMaterial.uniforms.uEclipseMask.value = maskTex;
                    shadowShaderMaterial.uniforms.uUseMask.value = 1.0;
                } else {
                    shadowShaderMaterial.uniforms.uUseMask.value = 0.0;
                }
                shadowShaderMaterial.uniformsNeedUpdate = true;
            }

            const typeCode = (eclipse.eclipse_type || '').toUpperCase();
            const isAnnular = typeCode.startsWith('A');
            const isCentral = !typeCode.startsWith('P');

            // Colores unificados con el modo Mapa 2D (eclipse_map_2d.js):
            // Línea central: rojo #dc2626 para total, naranja #ea580c para anular
            const centerLineColor = isAnnular ? 0xea580c : 0xdc2626;
            // Límites de totalidad/anularidad: azul real #2563eb para total, ámbar #f59e0b para anular
            const limitColor = isAnnular ? 0xf59e0b : 0x2563eb;
            // Relleno de pasillo de totalidad/anularidad: naranja translúcido para anular, rojo para total
            const corridorColor = isAnnular ? 0xea580c : 0xdc2626;

            // 1. Trayectoria / Línea Central
            const showCenterLine = getDOM('chk-show-center-line')?.checked !== false;
            if (data.centerCoords && data.centerCoords.length > 1 && showCenterLine) {
                pathLine = createSegmentedLine(data.centerCoords, centerLineColor, GROUND_OVERLAY_RADIUS, 3);
                if (pathLine) {
                    pathLine.renderOrder = 35;
                    earthGroup.add(pathLine);
                }
            }

            // 2. Límites Extremos Norte y Sur de Totalidad / Anularidad
            const showTotalityBand = getDOM('chk-show-totality')?.checked;

            if (isCentral && showTotalityBand !== false) {
                if (data.totNorthCoords && data.totNorthCoords.length > 1) {
                    totalityNorthLine = createSegmentedLine(data.totNorthCoords, limitColor, GROUND_OVERLAY_RADIUS, 2);
                    if (totalityNorthLine) earthGroup.add(totalityNorthLine);
                }

                if (data.totSouthCoords && data.totSouthCoords.length > 1) {
                    totalitySouthLine = createSegmentedLine(data.totSouthCoords, limitColor, GROUND_OVERLAY_RADIUS, 2);
                    if (totalitySouthLine) earthGroup.add(totalitySouthLine);
                }

                // Arcos del terminador para cerrar la franja de totalidad contra el horizonte
                if (data.sunsetArc && data.sunsetArc.length > 1) {
                    totalitySunsetLine = createSegmentedLine(data.sunsetArc, limitColor, GROUND_OVERLAY_RADIUS, 2);
                    if (totalitySunsetLine) earthGroup.add(totalitySunsetLine);
                }

                if (data.sunriseArc && data.sunriseArc.length > 1) {
                    totalitySunriseLine = createSegmentedLine(data.sunriseArc, limitColor, GROUND_OVERLAY_RADIUS, 2);
                    if (totalitySunriseLine) earthGroup.add(totalitySunriseLine);
                }
            }

            // 3. Franja Sombreada de Totalidad / Anularidad
            const showCorridorShade = getDOM('chk-show-corridor-shade')?.checked !== false;
            if (isCentral && showCorridorShade) {
                if (data.totNorthCoords && data.totNorthCoords.length > 1 &&
                    data.totSouthCoords && data.totSouthCoords.length > 1) {
                    totalityCorridorMesh = createCorridorRibbonMesh(
                        data.totNorthCoords,
                        data.totSouthCoords,
                        corridorColor,
                        GROUND_OVERLAY_RADIUS,
                        0.18,
                        data.sunsetArc,
                        data.sunriseArc
                    );
                    if (totalityCorridorMesh) {
                        earthGroup.add(totalityCorridorMesh);
                    }
                }
            }

            // 3. LÓBULOS DE OCULTACIÓN Y LÍNEA DE HORIZONTE
            const showHorizonLobes = getDOM('chk-show-horizon-lobes')?.checked !== false;
            if (showHorizonLobes) {
                horizonLobesGroup = new THREE.Group();

                // Renderizar Lóbulo de Amanecer (Naranja #f97316)
                if (data.sunriseLoop && data.sunriseLoop.length > 1) {
                    const lineSunriseTerm = createSegmentedLine(data.sunriseLoop, 0xf97316, GROUND_OVERLAY_RADIUS, 2);
                    if (lineSunriseTerm) horizonLobesGroup.add(lineSunriseTerm);
                }

                // Renderizar Lóbulo de Atardecer (Naranja #f97316)
                if (data.sunsetLoop && data.sunsetLoop.length > 1) {
                    const lineSunsetTerm = createSegmentedLine(data.sunsetLoop, 0xf97316, GROUND_OVERLAY_RADIUS, 2);
                    if (lineSunsetTerm) horizonLobesGroup.add(lineSunsetTerm);
                }

                // Curva de Máximo Eclipse en Horizonte (Espenak analítica Cian #38bdf8 extendida hasta los extremos)
                if (data.fullEspenakLoop && data.fullEspenakLoop.length > 1) {
                    const lineEspenakMax = createSegmentedLine(data.fullEspenakLoop, 0x38bdf8, GROUND_OVERLAY_RADIUS, 3);
                    if (lineEspenakMax) horizonLobesGroup.add(lineEspenakMax);
                } else {
                    if (data.espenakSunrisePart && data.espenakSunrisePart.length > 1) {
                        const lineEspenakSr = createSegmentedLine(data.espenakSunrisePart, 0x38bdf8, GROUND_OVERLAY_RADIUS, 3);
                        if (lineEspenakSr) horizonLobesGroup.add(lineEspenakSr);
                    }
                    if (data.espenakSunsetPart && data.espenakSunsetPart.length > 1) {
                        const lineEspenakSs = createSegmentedLine(data.espenakSunsetPart, 0x38bdf8, GROUND_OVERLAY_RADIUS, 3);
                        if (lineEspenakSs) horizonLobesGroup.add(lineEspenakSs);
                    }
                }

                earthGroup.add(horizonLobesGroup);
            }

            // 4. LÍNEAS DE ISOMAGNITUD Y SUS RÓTULOS
            const showIsomagnitudes = getDOM('chk-show-isomagnitudes')?.checked !== false;
            const showIsoLabels = showIsomagnitudes && (
                (getDOM('chk-show-isomagnitudes-labels') || getDOM('chk-show-labels'))?.checked ?? true
            );

            if (showIsomagnitudes) {
                isomagnitudesGroup = new THREE.Group();

                data.isoLines.forEach(iso => {
                    if (iso.isoNorthCoords && iso.isoNorthCoords.length > 1) {
                        const lineN = createSegmentedLine(iso.isoNorthCoords, 0xeab308, GROUND_OVERLAY_RADIUS, 1, 0.70);
                        if (lineN) isomagnitudesGroup.add(lineN);
                    }
                    if (iso.isoSouthCoords && iso.isoSouthCoords.length > 1) {
                        const lineS = createSegmentedLine(iso.isoSouthCoords, 0xeab308, GROUND_OVERLAY_RADIUS, 1, 0.70);
                        if (lineS) isomagnitudesGroup.add(lineS);
                    }

                    if (showIsoLabels && iso.magText) {
                        if (iso.midPtN) {
                            const spriteN = createTextSprite(iso.magText, '#000000', '#ffffff', 0.65);
                            if (spriteN) {
                                const posN = latLngToVector3(iso.midPtN.lat, iso.midPtN.lng, EARTH_RADIUS * 1.0030);
                                spriteN.position.copy(posN);
                                isomagnitudesGroup.add(spriteN);
                            }
                        }
                        if (iso.midPtS) {
                            const spriteS = createTextSprite(iso.magText, '#000000', '#ffffff', 0.65);
                            if (spriteS) {
                                const posS = latLngToVector3(iso.midPtS.lat, iso.midPtS.lng, EARTH_RADIUS * 1.0030);
                                spriteS.position.copy(posS);
                                isomagnitudesGroup.add(spriteS);
                            }
                        }
                    }
                });

                earthGroup.add(isomagnitudesGroup);
            }

            // 5. LÍNEAS DE TIEMPO UNIVERSAL (HORAS UT) Y SUS RÓTULOS
            const showUtLines = getDOM('chk-show-ut-lines')?.checked !== false;
            const showUtLabels = showUtLines && (getDOM('chk-show-ut-labels')?.checked ?? true);

            if (showUtLines) {
                utLinesGroup = new THREE.Group();

                data.utLines.forEach(utLine => {
                    if (utLine.pts && utLine.pts.length > 1) {
                        const utLineMesh = createSegmentedLine(utLine.pts, 0x10b981, GROUND_OVERLAY_RADIUS, 1, 0.70);
                        if (utLineMesh) utLinesGroup.add(utLineMesh);

                        if (showUtLabels && utLine.labelPt) {
                            const textSprite = createTextSprite(utLine.labelText, '#000000', '#ffffff', 0.75);
                            if (textSprite) {
                                const spritePos = latLngToVector3(utLine.labelPt.lat, utLine.labelPt.lng, EARTH_RADIUS * 1.0030);
                                textSprite.position.copy(spritePos);
                                utLinesGroup.add(textSprite);
                            }
                        }
                    }
                });

                earthGroup.add(utLinesGroup);
            }

            if (typeof updateEarthLabelsVisibility === 'function' && typeof camera !== 'undefined' && camera) {
                updateEarthLabelsVisibility(camera);
            }
        }

        let currentTValEl = null;
        let _elPlayerTimeLocalLabel = null;
        let _elPlayerTimeUtcLabel = null;
        let _elTimeUtcText = null;
        let _elTimeLocalText = null;
        let _elPhaseLabel = null;
        let _elCurrentSlider = null;
        let _lastUmbRadBottom = -1;
        let _lastPenRadBottom = -1;
        let _lastConeHeight = -1;
        let _lastUtTotalSec = null;
        let _lastActiveExtremeMode = null;
        let _lastObserverTz = null;
        let _lastPhaseHtml = null;
        let _lastSliderVal = -999999;
        let _lastOrbitEclipseCat = null;
        window._sceneActiveContactRowId = undefined;
        let _sceneActiveLimbRowId = null;

        const _MAX_UMBRA_FAN_VERTICES = 512 * 3; // Hasta 512 triángulos subdivididos esféricamente
        const _umbraPosArray = new Float32Array(_MAX_UMBRA_FAN_VERTICES * 3);
        const _umbraPt3DPool = Array.from({ length: 128 }, () => new THREE.Vector3());
        const _umbraMidPt3DPool = Array.from({ length: 128 }, () => new THREE.Vector3());
        const _umbraCentroid = new THREE.Vector3();

        function updateUmbraMesh3D(eclipse, t, isAnnular) {
            let poly = null;
            if (typeof computeUmbraPolygon === 'function') {
                poly = computeUmbraPolygon(eclipse, t);
            } else if (typeof window !== 'undefined' && typeof window.computeUmbraPolygon === 'function') {
                poly = window.computeUmbraPolygon(eclipse, t);
            } else if (typeof BesselianEngine !== 'undefined' && typeof BesselianEngine.computeUmbraPolygon === 'function') {
                poly = BesselianEngine.computeUmbraPolygon(eclipse, t);
            } else if (typeof window !== 'undefined' && window.BesselianEngine && typeof window.BesselianEngine.computeUmbraPolygon === 'function') {
                poly = window.BesselianEngine.computeUmbraPolygon(eclipse, t);
            }

            if (!poly || poly.length < 3) {
                if (umbraMesh3D) umbraMesh3D.visible = false;
                return;
            }

            const n = poly.length;
            while (_umbraPt3DPool.length < n) {
                _umbraPt3DPool.push(new THREE.Vector3());
                _umbraMidPt3DPool.push(new THREE.Vector3());
            }

            // Mapear los vértices al espacio tridimensional del cuerpo de la Tierra (local a earthGroup)
            let sumX = 0, sumY = 0, sumZ = 0;
            for (let i = 0; i < n; i++) {
                const pt = poly[i];
                const lat = pt.lat;
                const lon = pt.lng != null ? pt.lng : pt.lon;
                const v = latLngToVector3(lat, lon, GROUND_OVERLAY_RADIUS);
                _umbraPt3DPool[i].copy(v);
                sumX += v.x;
                sumY += v.y;
                sumZ += v.z;
            }

            // Centroide esférico normalizado y proyectado sobre la cota rasante
            const cLen = Math.sqrt(sumX * sumX + sumY * sumY + sumZ * sumZ) || 1.0;
            _umbraCentroid.set(
                (sumX / cLen) * GROUND_OVERLAY_RADIUS,
                (sumY / cLen) * GROUND_OVERLAY_RADIUS,
                (sumZ / cLen) * GROUND_OVERLAY_RADIUS
            );

            // Anillo intermedio de puntos proyectados sobre la esfera para eliminar el pandeo de cuerda (sagitta)
            for (let i = 0; i < n; i++) {
                const bnd = _umbraPt3DPool[i];
                const mx = (_umbraCentroid.x + bnd.x) * 0.5;
                const my = (_umbraCentroid.y + bnd.y) * 0.5;
                const mz = (_umbraCentroid.z + bnd.z) * 0.5;
                const mLen = Math.sqrt(mx * mx + my * my + mz * mz) || 1.0;
                _umbraMidPt3DPool[i].set(
                    (mx / mLen) * GROUND_OVERLAY_RADIUS,
                    (my / mLen) * GROUND_OVERLAY_RADIUS,
                    (mz / mLen) * GROUND_OVERLAY_RADIUS
                );
            }

            // Triangulación esférica concéntrica (3 triángulos por sector: 1 interior + 2 exteriores)
            let idx = 0;
            const maxFloatIdx = _MAX_UMBRA_FAN_VERTICES * 3;
            for (let i = 0; i < n; i++) {
                if (idx + 27 > maxFloatIdx) break;
                const next = (i + 1) % n;
                const pA = _umbraPt3DPool[i];
                const pB = _umbraPt3DPool[next];
                const mA = _umbraMidPt3DPool[i];
                const mB = _umbraMidPt3DPool[next];

                // 1. Triángulo interior: centroid -> mA -> mB
                _umbraPosArray[idx++] = _umbraCentroid.x;
                _umbraPosArray[idx++] = _umbraCentroid.y;
                _umbraPosArray[idx++] = _umbraCentroid.z;
                _umbraPosArray[idx++] = mA.x;
                _umbraPosArray[idx++] = mA.y;
                _umbraPosArray[idx++] = mA.z;
                _umbraPosArray[idx++] = mB.x;
                _umbraPosArray[idx++] = mB.y;
                _umbraPosArray[idx++] = mB.z;

                // 2. Triángulo exterior 1: mA -> pA -> pB
                _umbraPosArray[idx++] = mA.x;
                _umbraPosArray[idx++] = mA.y;
                _umbraPosArray[idx++] = mA.z;
                _umbraPosArray[idx++] = pA.x;
                _umbraPosArray[idx++] = pA.y;
                _umbraPosArray[idx++] = pA.z;
                _umbraPosArray[idx++] = pB.x;
                _umbraPosArray[idx++] = pB.y;
                _umbraPosArray[idx++] = pB.z;

                // 3. Triángulo exterior 2: mA -> pB -> mB
                _umbraPosArray[idx++] = mA.x;
                _umbraPosArray[idx++] = mA.y;
                _umbraPosArray[idx++] = mA.z;
                _umbraPosArray[idx++] = pB.x;
                _umbraPosArray[idx++] = pB.y;
                _umbraPosArray[idx++] = pB.z;
                _umbraPosArray[idx++] = mB.x;
                _umbraPosArray[idx++] = mB.y;
                _umbraPosArray[idx++] = mB.z;
            }

            const umbraColor = isAnnular ? 0x261a0d : 0x000000;
            const umbraOpacity = isAnnular ? 0.85 : 0.94;

            if (!umbraMesh3D) {
                const geometry = new THREE.BufferGeometry();
                const posAttr = new THREE.BufferAttribute(_umbraPosArray, 3);
                posAttr.setUsage(THREE.DynamicDrawUsage);
                geometry.setAttribute('position', posAttr);
                posAttr.needsUpdate = true;
                geometry.setDrawRange(0, idx / 3);
                geometry.computeVertexNormals();
                geometry.computeBoundingSphere();

                const material = new THREE.MeshBasicMaterial({
                    color: umbraColor,
                    transparent: true,
                    opacity: umbraOpacity,
                    side: THREE.DoubleSide,
                    depthWrite: false,
                    depthTest: true,
                    polygonOffset: true,
                    polygonOffsetFactor: -1,
                    polygonOffsetUnits: -2
                });

                umbraMesh3D = new THREE.Mesh(geometry, material);
                umbraMesh3D.renderOrder = 34; // Renderizado por encima de la franja estática (32) y por debajo de la línea central (35)
                earthGroup.add(umbraMesh3D);
            } else {
                umbraMesh3D.visible = true;
                const geometry = umbraMesh3D.geometry;
                const posAttr = geometry.getAttribute('position');
                posAttr.needsUpdate = true;
                geometry.setDrawRange(0, idx / 3);
                geometry.computeVertexNormals();
                geometry.computeBoundingSphere();

                umbraMesh3D.material.color.setHex(umbraColor);
                umbraMesh3D.material.opacity = umbraOpacity;
                if (umbraMesh3D.parent !== earthGroup) {
                    earthGroup.add(umbraMesh3D);
                }
            }
        }

        // Scratchpad pool estático preasignado para el bucle updateShadowAtTime(t) a 60 FPS
        const _sAxisY = new THREE.Vector3(0, 1, 0);
        const _sWCanon = new THREE.Vector3();
        const _sUCanon = new THREE.Vector3();
        const _sVCanon = new THREE.Vector3();
        const _sSunVecWorld = new THREE.Vector3();
        const _sSubsolarPos = new THREE.Vector3();
        const _sMoonVecGeo = new THREE.Vector3();
        const _sSublunarPos = new THREE.Vector3();
        const _sSunPos = new THREE.Vector3();
        const _sNormEcliptic = new THREE.Vector3();
        const _sULambda = new THREE.Vector3();
        const _sUNode = new THREE.Vector3();
        const _sVEcl = new THREE.Vector3();
        const _sNormOrbit = new THREE.Vector3();
        const _sMoonSpinAxis = new THREE.Vector3();
        const _sMoonPos = new THREE.Vector3();
        const _sVToEarth = new THREE.Vector3();
        const _sAxisX = new THREE.Vector3();
        const _sAxisYMoon = new THREE.Vector3();
        const _sAxisZ = new THREE.Vector3();
        const _sUTangent = new THREE.Vector3();
        const _sPCenterWorld = new THREE.Vector3();
        const _sCenterSurfacePos = new THREE.Vector3();
        const _sSurfacePos = new THREE.Vector3();
        const _sMidPos = new THREE.Vector3();
        const _sConeDir = new THREE.Vector3();
        const _sUSunLocal = new THREE.Vector3();
        const _sUVxLocal = new THREE.Vector3();
        const _sUVyLocal = new THREE.Vector3();
        const _sConeQuat = new THREE.Quaternion();
        const _sMoonRotMat = new THREE.Matrix4();

        function updateShadowAtTime(t) {
            if (!currentEclipse) return;

            const e = currentEclipse;
            const x = (e.x0 || 0) + (e.x1 || 0)*t + (e.x2 || 0)*t*t + (e.x3 || 0)*t*t*t;
            const y = (e.y0 || 0) + (e.y1 || 0)*t + (e.y2 || 0)*t*t + (e.y3 || 0)*t*t*t;
            
            let muDeg = (e.mu0 || 0) + (e.mu1 || 0)*t;
            if (e.dt) {
                // Orientación astronómica exacta del Sol y el punto subsolar en UT mediante Delta T
                muDeg -= getEarthRotationAngleDeg(e.dt);
            }

            const l1 = (e.l10 || 0.54) + (e.l11 || 0)*t; 
            const l2 = Math.abs((e.l20 || 0.01) + (e.l21 || 0)*t + (e.l22 || 0)*t*t);

            // Marco Inercial Canónico del Eclipse (fijado en el instante de referencia t0 = 0)
            const d0Deg = e.d0 || 0;
            let mu0Deg = e.mu0 || 0;
            if (e.dt) {
                mu0Deg -= getEarthRotationAngleDeg(e.dt);
            }

            // Vectores ortonormales canónicos fijos del Plano Fundamental Besseliano (wCanon, uCanon, vCanon)
            const wCanon = latLngToVector3(d0Deg, -mu0Deg, 1.0, _sWCanon).normalize();
            const mu0Rad = -mu0Deg * Math.PI / 180;
            const uCanon = _sUCanon.set(-Math.sin(mu0Rad), 0, -Math.cos(mu0Rad)).normalize();
            const vCanon = _sVCanon.crossVectors(wCanon, uCanon).normalize();

            // Rotación física de la Tierra en torno a su eje polar Y (15°/hora en tiempo real)
            const deltaMuRad = (muDeg - mu0Deg) * (Math.PI / 180);
            const prevRotY = earthGroup.rotation.y;
            earthGroup.rotation.y = deltaMuRad;

            if (cloudsMesh) {
                // Deriva atmosférica suave de oeste a este (~2°/hora simulada) sincronizada con el tiempo t
                cloudsMesh.rotation.y = t * (2.0 * Math.PI / 180);
            }

            // En PLAY con Centrado activo: la cámara corota con la Tierra de forma que la superficie permanece quieta
            if (isPlaying && isPlaybackCentered && focusedBody !== 'moon' && !cameraTransition && lastShadowEclipseCat === e.cat_no) {
                const diffRotY = deltaMuRad - prevRotY;
                if (Math.abs(diffRotY) < Math.PI) {
                    camera.position.applyAxisAngle(_sAxisY, diffRotY);
                    if (controls && controls.target && controls.target.lengthSq() > 0.001) {
                        controls.target.applyAxisAngle(_sAxisY, diffRotY);
                    }
                    if (controls) controls.update();
                }
            }
            lastShadowEclipseCat = e.cat_no;

            // Posicionar Luz Solar fija en el espacio en dirección wCanon
            _sSunVecWorld.copy(wCanon).multiplyScalar(400);
            sunLight.position.copy(_sSunVecWorld);
            if (atmosphereMaterial && atmosphereMaterial.uniforms && atmosphereMaterial.uniforms.uSunDir) {
                atmosphereMaterial.uniforms.uSunDir.value.copy(wCanon);
            }

            // 1. Actualizar Marcador 3D del Punto Subsolar (☀️ Sol en el Cenit: vector wCanon fijo en espacio)
            if (subsolarMarkerGroup) {
                const showSubsolar = getDOM('chk-show-subsolar')?.checked ?? true;
                subsolarMarkerGroup.visible = showSubsolar;
                if (showSubsolar) {
                    _sSubsolarPos.copy(wCanon).multiplyScalar(GROUND_OVERLAY_RADIUS);
                    subsolarMarkerGroup.position.copy(_sSubsolarPos);
                    subsolarMarkerGroup.quaternion.setFromUnitVectors(_sAxisY, wCanon);
                }
            }

            // 2. Actualizar Marcador 3D del Punto Sublunar Real (🌕 Luna en el Cenit en el espacio canónico)
            if (sublunarMarkerGroup) {
                const showSublunar = getDOM('chk-show-sublunar')?.checked ?? false;
                sublunarMarkerGroup.visible = showSublunar;
                if (showSublunar) {
                    // Distancia media Tierra-Luna en radios terrestres
                    const MOON_DIST_RADII = 60.27;
                    _sMoonVecGeo
                        .set(0, 0, 0)
                        .addScaledVector(uCanon, x)
                        .addScaledVector(vCanon, y)
                        .addScaledVector(wCanon, MOON_DIST_RADII)
                        .normalize();

                    _sSublunarPos.copy(_sMoonVecGeo).multiplyScalar(GROUND_OVERLAY_RADIUS);
                    sublunarMarkerGroup.position.copy(_sSublunarPos);
                    sublunarMarkerGroup.quaternion.setFromUnitVectors(_sAxisY, _sMoonVecGeo);
                }
            }

            // 3. Posicionar Sol 3D fijo con Corona Radiante en la dirección canónica wCanon
            if (sunGroup3D) {
                _sSunPos.copy(wCanon).multiplyScalar(SUN_DIST);
                sunGroup3D.position.copy(_sSunPos);
                sunGroup3D.lookAt(0, 0, 0);
            }

            // 3b. Orientar Plano Eclíptico Físico 3D y Nodos Reales en el Marco Canónico Fijo
            const showEcliptic = getDOM('chk-show-ecliptic')?.checked ?? true;
            const showNodes = getDOM('chk-show-nodes')?.checked ?? true;
            const showMoonOrbit = getDOM('chk-show-moon-orbit')?.checked ?? true;
            const showLimits = (getDOM('chk-show-limits')?.checked ?? true) && showMoonOrbit;
            if (eclipticPlaneGroup3D) eclipticPlaneGroup3D.visible = showEcliptic;
            if (nodeLine3D) nodeLine3D.visible = showNodes;
            if (nodesGroup3D) nodesGroup3D.visible = showLimits;

            // Algoritmos astronómicos de Meeus: calcular ángulos en t=0 canónico para orientación inercial fija
            const meeus = getEclipseMeeusAngles(currentEclipse, 0);
            const epsRad = meeus.epsRad;
            const epsDeg = meeus.epsDeg;
            const deltaNodeDeg = meeus.deltaNodeDeg;
            const isDescending = meeus.isDescending;

            // Orientación física exacta del Polo Norte Eclíptico en el marco inercial canónico:
            const alphaSunRad = Math.atan2(Math.cos(epsRad) * Math.sin(meeus.sunLonDeg * Math.PI / 180), Math.cos(meeus.sunLonDeg * Math.PI / 180));
            const alphaSunDeg = ((alphaSunRad * 180 / Math.PI) % 360 + 360) % 360;

            const muAries = mu0Deg + alphaSunDeg;
            if (celestialSphereGroup3D) {
                celestialSphereGroup3D.rotation.y = -muAries * (Math.PI / 180);
            }
            const muEclPole = (muAries - 270) % 360;
            const latEclPole = 90 - epsDeg;

            // Vector unitario normal a la Eclíptica (N_ecl):
            const normEcliptic = latLngToVector3(latEclPole, -muEclPole, 1.0, _sNormEcliptic).normalize();
            currentNormEcliptic.copy(normEcliptic);

            if (isEclipticOrientation && !cameraTransition) {
                if (camera && camera.up.distanceTo(currentNormEcliptic) > 0.001) {
                    camera.up.copy(currentNormEcliptic);
                    if (controls) controls.update();
                }
            }

            if (eclipticPlaneGroup3D && showEcliptic) {
                eclipticPlaneGroup3D.quaternion.setFromUnitVectors(_sAxisY, normEcliptic);
            }

            // 4b. Geometría inercial eclíptica y orbital según las leyes de Cassini
            // Vector unitario tangente a la Eclíptica hacia el Este (crecimiento de longitud eclíptica)
            const uLambda = _sULambda.crossVectors(normEcliptic, wCanon).normalize();

            // Vector unitario de la Línea de Nodos (uNode) en el plano de la Eclíptica:
            const angleSunToNodeRad = -deltaNodeDeg * Math.PI / 180;
            const uNode = _sUNode
                .set(0, 0, 0)
                .addScaledVector(wCanon, Math.cos(angleSunToNodeRad))
                .addScaledVector(uLambda, Math.sin(angleSunToNodeRad))
                .normalize();

            // Asegurar ortogonalidad matemática estricta con la normal de la Eclíptica
            uNode.addScaledVector(normEcliptic, -uNode.dot(normEcliptic)).normalize();
            if (!lastNodePos3D) lastNodePos3D = new THREE.Vector3();
            lastNodePos3D.copy(uNode).multiplyScalar(MOON_DIST);

            // Plano orbital lunar inclinado i = 5.145° respecto a la Eclíptica alrededor de la Línea de Nodos (uNode):
            const incRad = 5.145 * Math.PI / 180;
            const vEcl = _sVEcl.crossVectors(normEcliptic, uNode).normalize();
            const slope = isDescending ? 1.0 : -1.0;
            const normOrbit = _sNormOrbit
                .set(0, 0, 0)
                .addScaledVector(normEcliptic, Math.cos(incRad))
                .addScaledVector(vEcl, slope * Math.sin(incRad))
                .normalize();

            // Tercera ley de Cassini: el eje de rotación lunar (moonSpinAxis), la normal a la Eclíptica (normEcliptic)
            // y la normal a la órbita (normOrbit) son coplanarios, con normEcliptic situado entre ambos.
            // Inclinación del eje de rotación lunar respecto a la normal eclíptica: I = 1.543° (en sentido opuesto a la órbita)
            const incMoonSpinRad = 1.543 * Math.PI / 180;
            const moonSpinAxis = _sMoonSpinAxis
                .set(0, 0, 0)
                .addScaledVector(normEcliptic, Math.cos(incMoonSpinRad))
                .addScaledVector(vEcl, -slope * Math.sin(incMoonSpinRad))
                .normalize();

            // 4. Posicionar y orientar la Luna 3D con rigor astronómico (leyes de Cassini y anclaje sincrónico)
            const xVal = x * EARTH_RADIUS;
            const yVal = y * EARTH_RADIUS;
            const zVal = Math.sqrt(Math.max(0, MOON_DIST * MOON_DIST - xVal * xVal - yVal * yVal));

            const moonPos = _sMoonPos
                .set(0, 0, 0)
                .addScaledVector(uCanon, xVal)
                .addScaledVector(vCanon, yVal)
                .addScaledVector(wCanon, zVal);

            if (moonMesh3D) {
                moonMesh3D.position.copy(moonPos);

                // Orientación de la Luna según el estado de Cassini:
                // Eje +Y local: Eje polar físico de rotación lunar (inclinado exactamente 1.543° respecto a la Eclíptica)
                // Eje +X local: Meridiano central selenográfico de la cara visible (apuntando hacia la Tierra)
                // Eje +Z local: Completa el triedro ortonormal hacia el limbo orbital lunar
                _sVToEarth.copy(moonPos).negate().normalize();
                _sAxisYMoon.copy(moonSpinAxis).normalize();
                _sAxisX.copy(_sVToEarth).addScaledVector(_sAxisYMoon, -_sVToEarth.dot(_sAxisYMoon)).normalize();
                _sAxisZ.crossVectors(_sAxisX, _sAxisYMoon).normalize();

                _sMoonRotMat.makeBasis(_sAxisX, _sAxisYMoon, _sAxisZ);
                moonMesh3D.quaternion.setFromRotationMatrix(_sMoonRotMat);
            }

            // Vector unitario tangente orbital en el sentido de traslación lunar (Oeste a Este)
            const uTangent = _sUTangent.crossVectors(normOrbit, uNode).normalize();

            const isEclipseGeometryDirty = (_lastOrbitEclipseCat !== e.cat_no);
            if (isEclipseGeometryDirty) {
                _lastOrbitEclipseCat = e.cat_no;
            }

            // Actualizar Órbita Lunar 3D inercial fija atravesando físicamente el plano eclíptico en el nodo uNode
            if (moonOrbitLine3D) {
                const showOrbit = getDOM('chk-show-moon-orbit')?.checked ?? true;
                moonOrbitLine3D.visible = showOrbit;
                const hasMoonOrbitPoints = moonOrbitLine3D.geometry.attributes.position && moonOrbitLine3D.geometry.attributes.position.count > 0;
                if (showOrbit && (isEclipseGeometryDirty || !hasMoonOrbitPoints)) {
                    const pts = [];
                    const segments = 360;
                    for (let i = 0; i <= segments; i++) {
                        const a = (i / segments) * Math.PI * 2;
                        const p = new THREE.Vector3()
                            .addScaledVector(uNode, MOON_DIST * Math.cos(a))
                            .addScaledVector(uTangent, MOON_DIST * Math.sin(a));
                        pts.push(p);
                    }
                    moonOrbitLine3D.geometry.setFromPoints(pts);
                    moonOrbitLine3D.geometry.computeBoundingSphere();

                    if (moonOrbitArrow3D) {
                        const a0 = Math.atan2(wCanon.dot(uTangent), wCanon.dot(uNode));
                        const aArrow = a0 + (120.0 / MOON_DIST);
                        const mArrowPos = new THREE.Vector3()
                            .addScaledVector(uNode, MOON_DIST * Math.cos(aArrow))
                            .addScaledVector(uTangent, MOON_DIST * Math.sin(aArrow));
                        const mArrowDir = new THREE.Vector3()
                            .addScaledVector(uNode, -Math.sin(aArrow))
                            .addScaledVector(uTangent, Math.cos(aArrow))
                            .normalize();
                        moonOrbitArrow3D.position.copy(mArrowPos);
                        moonOrbitArrow3D.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mArrowDir);
                    }
                }
            }

            // Actualizar Órbita Terrestre 3D curva inercial alrededor del Sol en el plano eclíptico
            if (earthOrbitLine3D) {
                const showEarthOrbit = getDOM('chk-show-earth-orbit')?.checked ?? true;
                earthOrbitLine3D.visible = showEarthOrbit;
                if (earthOrbitArrow3D) earthOrbitArrow3D.visible = showEarthOrbit;
                const hasEarthOrbitPoints = earthOrbitLine3D.geometry.attributes.position && earthOrbitLine3D.geometry.attributes.position.count > 0;
                if (isEclipseGeometryDirty || !hasEarthOrbitPoints) {
                    const pts = [];
                    const alphas = [];
                    const segments = 300;
                    // Arco de órbita terrestre alrededor del Sol: +/- 20 grados (~40 días de trayectoria heliocéntrica)
                    const maxAngleRad = 20.0 * Math.PI / 180;
                    for (let i = 0; i <= segments; i++) {
                        const u = i / segments;
                        const phi = -maxAngleRad + (2 * maxAngleRad * u);
                        // Vector desde el Sol hacia la posición orbital terrestre a ángulo phi:
                        // C_sol = wCanon * SUN_DIST
                        // P(phi) = C_sol + SUN_DIST * (-wCanon * cos(phi) - uLambda * sin(phi))
                        // P(phi) = SUN_DIST * ( (1 - cos(phi)) * wCanon - sin(phi) * uLambda )
                        const p = new THREE.Vector3()
                            .addScaledVector(wCanon, SUN_DIST * (1.0 - Math.cos(phi)))
                            .addScaledVector(uLambda, -SUN_DIST * Math.sin(phi));
                        pts.push(p);

                        // Difuminar suavemente los extremos del segmento orbital (fade in / fade out con smoothstep)
                        const edgeNorm = Math.min(u, 1.0 - u);
                        const tFade = Math.min(1.0, edgeNorm / 0.22);
                        const alphaVal = tFade * tFade * (3.0 - 2.0 * tFade);
                        alphas.push(alphaVal);
                    }
                    earthOrbitLine3D.geometry.setFromPoints(pts);
                    earthOrbitLine3D.geometry.setAttribute('alpha', new THREE.Float32BufferAttribute(alphas, 1));
                    earthOrbitLine3D.geometry.computeBoundingSphere();

                    if (earthOrbitArrow3D) {
                        const phiArrow = 105.0 / SUN_DIST;
                        const arrowPos = new THREE.Vector3()
                            .addScaledVector(wCanon, SUN_DIST * (1.0 - Math.cos(phiArrow)))
                            .addScaledVector(uLambda, -SUN_DIST * Math.sin(phiArrow));
                        const arrowDir = new THREE.Vector3()
                            .addScaledVector(wCanon, Math.sin(phiArrow))
                            .addScaledVector(uLambda, -Math.cos(phiArrow))
                            .normalize();
                        earthOrbitArrow3D.position.copy(arrowPos);
                        earthOrbitArrow3D.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), arrowDir);
                    }
                }
            }

            // 4c. Línea de los Nodos 3D inercial fija
            if (nodeLine3D) {
                nodeLine3D.visible = showNodes;
                if (showNodes && isEclipseGeometryDirty) {
                    const NODE_R = 4500.0;
                    const nodePts = [
                        uNode.clone().multiplyScalar(-NODE_R),
                        uNode.clone().multiplyScalar(NODE_R)
                    ];
                    nodeLine3D.geometry.setFromPoints(nodePts);
                    nodeLine3D.geometry.computeBoundingSphere();
                }
            }

            // 4d. Marcas de Límites de Eclipse y Rótulos Nodales en la Órbita Lunar
            if (nodesGroup3D) {
                nodesGroup3D.visible = showLimits;
                if (showLimits) {
                    const markers = initOrbitalLimitMarkers();
                    const currentNodeText = isDescending ? 'Nodo Descendente (☋) (0°)' : 'Nodo Ascendente (☊) (0°)';

                    // Actualizar textura del sprite del nodo si cambia entre ascendente y descendente
                    if (markers.lastNodeLabel !== currentNodeText) {
                        markers.lastNodeLabel = currentNodeText;
                        const nodeSpriteObj = markers.sprites.find(s => s.def.id === 'node');
                        if (nodeSpriteObj) {
                            const newSprite = createNodeSprite(currentNodeText, '#38bdf8');
                            if (nodeSpriteObj.sprite && nodeSpriteObj.sprite.material) {
                                if (nodeSpriteObj.sprite.material.map) nodeSpriteObj.sprite.material.map.dispose();
                                nodeSpriteObj.sprite.material.map = newSprite.material.map;
                                nodeSpriteObj.sprite.material.needsUpdate = true;
                            }
                        }
                    }

                    const showLimitLabels = showLimits && (getDOM('chk-show-limits-labels')?.checked ?? false);

                    if (isEclipseGeometryDirty) {
                        markers.ticks.forEach((item, idx) => {
                            const angleRad = item.def.deg * Math.PI / 180;
                            const pos = new THREE.Vector3()
                                .addScaledVector(uNode, MOON_DIST * Math.cos(angleRad))
                                .addScaledVector(uTangent, MOON_DIST * Math.sin(angleRad));

                            // Línea corta perpendicular al plano orbital
                            const tickPts = [
                                pos.clone().addScaledVector(normOrbit, -item.def.tickLen),
                                pos.clone().addScaledVector(normOrbit, item.def.tickLen)
                            ];
                            item.line.geometry.setFromPoints(tickPts);
                            item.line.geometry.computeBoundingSphere();

                            // Posicionar rótulo flotante legible
                            const spriteObj = markers.sprites[idx];
                            spriteObj.sprite.position.copy(pos).addScaledVector(normOrbit, item.def.tickLen + 35.0);
                        });
                    }

                    markers.sprites.forEach(spriteObj => {
                        spriteObj.sprite.visible = showLimitLabels;
                    });
                }
            }

            // Sincronización exacta con la línea central cartográfica (corrección elipsoidal geodésica WGS84 sobre esfera 3D)
            let shadowCenterX = x;
            let shadowCenterY = y;
            let hasCenterSurfacePos = false;

            const centerLL = besselianToLatLng(e, t);
            if (centerLL) {
                const pCenterWorld = latLngToVector3(centerLL.lat, centerLL.lng, 1.0, _sPCenterWorld)
                    .applyAxisAngle(_sAxisY, deltaMuRad);
                shadowCenterX = pCenterWorld.dot(uCanon);
                shadowCenterY = pCenterWorld.dot(vCanon);
                _sCenterSurfacePos.copy(pCenterWorld).multiplyScalar(EARTH_RADIUS);
                hasCenterSurfacePos = true;
            }

            // 5. Conos Volumétricos de Umbra y Penumbra 3D
            const showSpaceCones = getDOM('chk-show-space-cones')?.checked ?? true;
            if (umbraConeMesh3D && penumbraConeMesh3D) {
                umbraConeMesh3D.visible = showSpaceCones;
                penumbraConeMesh3D.visible = showSpaceCones;

                if (showSpaceCones || _lastConeHeight < 0) {
                    // Posición exacta del centro de la sombra sobre la superficie esférica de la Tierra (z = zeta * R_E)
                    const r2 = x * x + y * y;
                    const zeta = r2 < 1.0 ? Math.sqrt(1.0 - r2) : 0.0;
                    const surfacePos = hasCenterSurfacePos
                        ? _sCenterSurfacePos
                        : _sSurfacePos
                            .set(0, 0, 0)
                            .addScaledVector(uCanon, x * EARTH_RADIUS)
                            .addScaledVector(vCanon, y * EARTH_RADIUS)
                            .addScaledVector(wCanon, zeta * EARTH_RADIUS);
                    
                    const coneHeight = Math.max(10.0, hasCenterSurfacePos ? moonPos.distanceTo(surfacePos) : (MOON_DIST - (zeta * EARTH_RADIUS)));
                    const midPos = _sMidPos.copy(moonPos).add(surfacePos).multiplyScalar(0.5);
                    const coneDir = hasCenterSurfacePos
                        ? _sConeDir.copy(moonPos).sub(surfacePos).normalize()
                        : _sConeDir.copy(wCanon);
                    _sConeQuat.setFromUnitVectors(_sAxisY, coneDir);

                    // 1. Cono de Umbra (Totalidad / Anularidad): converge desde la Luna hasta la sección cónica exacta en la superficie
                    const umbRadBottom = Math.max(0.25, l2 * EARTH_RADIUS);
                    // 2. Cono de Penumbra: haz exterior de semisombra hacia L1(zeta)
                    const penRadBottom = Math.max(1.0, Math.max(0.001, l1 - zeta * (e.tan_f1 || 0.0046)) * EARTH_RADIUS);

                    const needsGeometryUpdate = (
                        Math.abs(umbRadBottom - _lastUmbRadBottom) > 0.1 ||
                        Math.abs(penRadBottom - _lastPenRadBottom) > 0.1 ||
                        Math.abs(coneHeight - _lastConeHeight) > 0.1
                    );

                    if (needsGeometryUpdate) {
                        updateOpenCylinderGeometry(umbraConeMesh3D.geometry, MOON_RADIUS, umbRadBottom, coneHeight);
                        updateOpenCylinderGeometry(penumbraConeMesh3D.geometry, MOON_RADIUS, penRadBottom, coneHeight);

                        _lastUmbRadBottom = umbRadBottom;
                        _lastPenRadBottom = penRadBottom;
                        _lastConeHeight = coneHeight;
                    }

                    umbraConeMesh3D.position.copy(midPos);
                    umbraConeMesh3D.quaternion.copy(_sConeQuat);

                    penumbraConeMesh3D.position.copy(midPos);
                    penumbraConeMesh3D.quaternion.copy(_sConeQuat);
                }
            }

            // 5b. Esquema Vectorial de Pizarra Besseliano 3D (triedro ortonormal, plano fundamental y vector sombra)
            const showBessel = getDOM('chk-show-bessel')?.checked ?? false;
            if (besselElementsGroup3D) {
                besselElementsGroup3D.visible = showBessel;
                if (showBessel) {
                    updateBesselElements3D(e, t, uCanon, vCanon, wCanon, x, y, l1, l2, moonPos);
                }
            }

            // 6. Órbita Lunar sincronizada arriba

            // Evaluación astronómica de contacto penumbral con la superficie terrestre
            const bounds = (typeof getEclipseTimeBounds === 'function')
                ? getEclipseTimeBounds(e)
                : (typeof BesselianEngine !== 'undefined' && typeof BesselianEngine.getEclipseTimeBounds === 'function')
                    ? BesselianEngine.getEclipseTimeBounds(e)
                    : null;
            const tMinEclipse = bounds ? bounds.tClosest - bounds.deltaT : -4.0;
            const tMaxEclipse = bounds ? bounds.tClosest + bounds.deltaT : 4.0;
            const R_center_sq = x * x + y * y;
            const maxPenR = 1.0 + l1;
            const isPenumbraTouching = (t >= tMinEclipse - 0.01 && t <= tMaxEclipse + 0.01 && R_center_sq <= maxPenR * maxPenR);

            // Declinación y ángulo horario en el instante t para el triedro local en earthGroup
            const dRadAtT = ((e.d0 || 0) + (e.d1 || 0)*t + (e.d2 || 0)*t*t) * Math.PI / 180;
            const muRadAtT = muDeg * Math.PI / 180;
            const sinMu = Math.sin(muRadAtT), cosMu = Math.cos(muRadAtT);
            const sinD = Math.sin(dRadAtT), cosD = Math.cos(dRadAtT);

            // Triedro ortonormal Besseliano en el marco local de rotación terrestre (earthGroup):
            const uSunLocal = _sUSunLocal.set(cosD * cosMu, sinD, cosD * sinMu).normalize();
            const uVxLocal = _sUVxLocal.set(sinMu, 0, -cosMu).normalize();
            const uVyLocal = _sUVyLocal.crossVectors(uSunLocal, uVxLocal).normalize();

            // Compresión de radio por declinación del elipsoide WGS84 (rho1 = sqrt(1 - e^2 cos^2 d))
            const e2 = 0.006694385;
            const rho1 = Math.sqrt(1.0 - e2 * cosD * cosD);

            shadowShaderMaterial.uniforms.uSunDir.value.copy(uSunLocal);
            shadowShaderMaterial.uniforms.uVx.value.copy(uVxLocal);
            shadowShaderMaterial.uniforms.uVy.value.copy(uVyLocal);
            shadowShaderMaterial.uniforms.uShadowCenter.value.set(x, y);
            shadowShaderMaterial.uniforms.uRho1.value = rho1;
            shadowShaderMaterial.uniforms.uL1.value = l1;
            shadowShaderMaterial.uniforms.uL2.value = l2;
            shadowShaderMaterial.uniforms.uTanF1.value = e.tan_f1 || 0.0046;
            shadowShaderMaterial.uniforms.uTanF2.value = e.tan_f2 || 0.00457;
            shadowShaderMaterial.uniformsNeedUpdate = true;

            // Etiquetas de tiempo en el dock del reproductor (optimizado con dirty checking de segundo)
            const dtHours = (e.dt || 0) / 3600;
            const utDecHour = (e.t0 || 12) + t - dtHours;
            const utTotalSec = Math.round(utDecHour * 3600);
            const isExtreme = (typeof activeExtremeMode !== 'undefined' && Boolean(activeExtremeMode));
            const curTz = isExtreme ? 'UT1' : ((currentObserver && currentObserver.tz) || (currentObserver ? getTimeZoneFromLon(currentObserver.lon || 0) : "Europe/Madrid"));

            if (_lastUtTotalSec !== utTotalSec || _lastActiveExtremeMode !== isExtreme || _lastObserverTz !== curTz) {
                _lastUtTotalSec = utTotalSec;
                _lastActiveExtremeMode = isExtreme;
                _lastObserverTz = curTz;

                const year = e.year || 2026;
                const month = (e.month || 8) - 1;
                const day = e.day || 12;
                const baseMidnightUtc = Date.UTC(year, month, day, 0, 0, 0);
                const utDateObj = new Date(baseMidnightUtc + utTotalSec * 1000);

                const utH = utDateObj.getUTCHours();
                const utM = utDateObj.getUTCMinutes();
                const utS = utDateObj.getUTCSeconds();
                const utTimeStr = `${String(utH).padStart(2,'0')}:${String(utM).padStart(2,'0')}:${String(utS).padStart(2,'0')}`;

                if (!_elPlayerTimeLocalLabel) _elPlayerTimeLocalLabel = getDOM('player-time-local-label');
                if (!_elPlayerTimeUtcLabel) _elPlayerTimeUtcLabel = getDOM('player-time-utc-label');
                if (!_elTimeUtcText) _elTimeUtcText = getDOM('time-utc-text');
                if (!_elTimeLocalText) _elTimeLocalText = getDOM('time-local-text');

                if (isExtreme) {
                    if (_elPlayerTimeLocalLabel && _elPlayerTimeLocalLabel.textContent !== 'UT1') _elPlayerTimeLocalLabel.textContent = 'UT1';
                    if (_elTimeLocalText && _elTimeLocalText.textContent !== utTimeStr) _elTimeLocalText.textContent = utTimeStr;

                    if (_elTimeUtcText) {
                        const ttDecHour = (e.t0 || 12) + t;
                        const ttDateObj = new Date(baseMidnightUtc + Math.round(ttDecHour * 3600 * 1000));
                        const ttH = ttDateObj.getUTCHours();
                        const ttM = ttDateObj.getUTCMinutes();
                        const ttS = ttDateObj.getUTCSeconds();
                        const ttTimeStr = `${String(ttH).padStart(2,'0')}:${String(ttM).padStart(2,'0')}:${String(ttS).padStart(2,'0')}`;
                        if (_elTimeUtcText.textContent !== ttTimeStr) {
                            _elTimeUtcText.textContent = ttTimeStr;
                        }
                    }
                } else {
                    const tz = curTz;
                    const tzStr = (typeof getUtcOffsetString === 'function') ? getUtcOffsetString(tz, utDateObj) : 'UTC';
                    if (_elPlayerTimeLocalLabel && _elPlayerTimeLocalLabel.textContent !== tzStr) {
                        _elPlayerTimeLocalLabel.textContent = tzStr;
                    }
                    if (_elTimeUtcText && _elTimeUtcText.textContent !== utTimeStr) {
                        _elTimeUtcText.textContent = utTimeStr;
                    }

                    if (_elTimeLocalText && currentObserver) {
                        try {
                            const localTimeStr = getCachedTimeFormatter(tz).format(utDateObj);
                            if (_elTimeLocalText.textContent !== localTimeStr) {
                                _elTimeLocalText.textContent = localTimeStr;
                            }
                        } catch(err) {
                            if (_elTimeLocalText.textContent !== utTimeStr) {
                                _elTimeLocalText.textContent = utTimeStr;
                            }
                        }
                    }
                }
            }

            // Actualizar etiqueta de fase dinámica en la cabecera del reproductor con dirty checking
            if (!_elPhaseLabel) _elPhaseLabel = getDOM('player-phase-label');
            if (_elPhaseLabel) {
                const circ = localCircumstancesCache || (currentObserver && calculateLocalSolarCircumstances(e, currentObserver.lat, currentObserver.lon, currentObserver.elev || 0));
                let targetPhaseHtml = '';

                if (window.isLiveMode) {
                    const now = Date.now();
                    const timeRange = (typeof getEclipseTimeRangeMs === 'function') ? getEclipseTimeRangeMs(e) : null;
                    if (timeRange && now < timeRange.startMs) {
                        targetPhaseHtml = '<span style="color: var(--accent-blue);">⏳ En espera del inicio</span>';
                    } else if (timeRange && now > timeRange.endMs) {
                        targetPhaseHtml = '<span style="color: var(--text-dim);">⏹️ Eclipse finalizado</span>';
                    }
                }

                if (!targetPhaseHtml && circ && circ.c1 && circ.c4) {
                    const t1 = circ.c1.t;
                    const t4 = circ.c4.t;
                    const t2 = circ.c2 ? circ.c2.t : null;
                    const t3 = circ.c3 ? circ.c3.t : null;

                    const pNow = circ.getParamsAtT ? circ.getParamsAtT(t) : null;
                    const isSunAbove = pNow ? (pNow.alt > -0.5) : true;

                    if (t >= t1 && t <= t4) {
                        if (!isSunAbove) {
                            targetPhaseHtml = '<span style="color: #94a3b8;"><span class="phase-dot" style="background:#64748b;"></span>Bajo horizonte</span>';
                        } else if (t2 != null && t3 != null && t >= t2 && t <= t3) {
                            if (circ.isTotal) {
                                targetPhaseHtml = '<span style="color: #fca5a5;"><span class="phase-dot total"></span>Totalidad</span>';
                            } else if (circ.isAnnular) {
                                targetPhaseHtml = '<span style="color: #fde047;"><span class="phase-dot" style="background:#eab308; box-shadow:0 0 6px rgba(234,179,8,0.6);"></span>Anularidad</span>';
                            } else {
                                targetPhaseHtml = '<span style="color: #93c5fd;"><span class="phase-dot" style="background:#38bdf8; box-shadow:0 0 5px rgba(56,189,248,0.5);"></span>Parcialidad</span>';
                            }
                        } else if ((t2 != null && t3 != null && ((t >= t1 && t < t2) || (t > t3 && t <= t4))) || (t2 == null && t >= t1 && t <= t4)) {
                            targetPhaseHtml = '<span style="color: #93c5fd;"><span class="phase-dot" style="background:#38bdf8; box-shadow:0 0 5px rgba(56,189,248,0.5);"></span>Parcialidad</span>';
                        }
                    }
                }

                if (_lastPhaseHtml !== targetPhaseHtml) {
                    _lastPhaseHtml = targetPhaseHtml;
                    _elPhaseLabel.innerHTML = targetPhaseHtml;
                }
            }

            // Iluminar fila activa en la tabla horaria de contactos locales (solo si cambia de estado)
            if (localCircumstancesCache) {
                const circ = localCircumstancesCache;
                const matchThresholdHours = 100 / 3600; // Margen dinámico de ±100 segundos
                const contactTimes = [
                    { key: 'C1', t: circ.c1?.t },
                    { key: 'C2', t: circ.c2?.t },
                    { key: 'MÁX', t: circ.tMax },
                    { key: 'C3', t: circ.c3?.t },
                    { key: 'C4', t: circ.c4?.t }
                ];
                let closestKey = null;
                let minDiff = Infinity;
                for (const c of contactTimes) {
                    if (c.t != null) {
                        const diff = Math.abs(t - c.t);
                        if (diff <= matchThresholdHours && diff < minDiff) {
                            minDiff = diff;
                            closestKey = c.key;
                        }
                    }
                }
                const targetRowId = closestKey ? `row-contact-${closestKey}` : null;
                if (targetRowId !== window._sceneActiveContactRowId) {
                    const tbody = getDOM('observer-contacts-tbody');
                    if (tbody) {
                        tbody.querySelectorAll('tr.active').forEach(r => r.classList.remove('active'));
                    } else if (window._sceneActiveContactRowId) {
                        const prevRow = getDOM(window._sceneActiveContactRowId);
                        if (prevRow) prevRow.classList.remove('active');
                    }
                    if (targetRowId) {
                        const newRow = getDOM(targetRowId);
                        if (newRow) newRow.classList.add('active');
                    }
                    window._sceneActiveContactRowId = targetRowId;
                }
            } else if (window._sceneActiveContactRowId !== null) {
                const tbody = getDOM('observer-contacts-tbody');
                if (tbody) {
                    tbody.querySelectorAll('tr.active').forEach(r => r.classList.remove('active'));
                } else if (window._sceneActiveContactRowId) {
                    const prevRow = getDOM(window._sceneActiveContactRowId);
                    if (prevRow) prevRow.classList.remove('active');
                }
                window._sceneActiveContactRowId = null;
            }

        // Iluminar fila activa en la tabla del perfil del limbo lunar (C2', C3')
        if (localCircumstancesCache) {
            const limbTimes = (typeof getLimbContactTimes === 'function')
                ? getLimbContactTimes(localCircumstancesCache)
                : null;
            const matchThresholdHours = 100 / 3600; // Margen dinámico de ±100 segundos
            let closestLimbKey = null;
            let minLimbDiff = Infinity;
            if (limbTimes) {
                if (limbTimes.c2 != null) {
                    const diff2 = Math.abs(t - limbTimes.c2);
                    if (diff2 <= matchThresholdHours && diff2 < minLimbDiff) {
                        minLimbDiff = diff2;
                        closestLimbKey = 'c2';
                    }
                }
                if (limbTimes.c3 != null) {
                    const diff3 = Math.abs(t - limbTimes.c3);
                    if (diff3 <= matchThresholdHours && diff3 < minLimbDiff) {
                        minLimbDiff = diff3;
                        closestLimbKey = 'c3';
                    }
                }
            }
            const targetLimbRowId = closestLimbKey ? `row-limb-${closestLimbKey}` : null;
            if (targetLimbRowId !== _sceneActiveLimbRowId) {
                if (_sceneActiveLimbRowId) {
                    const prevLimbRow = getDOM(_sceneActiveLimbRowId);
                    if (prevLimbRow) prevLimbRow.classList.remove('active');
                }
                if (targetLimbRowId) {
                    const newLimbRow = getDOM(targetLimbRowId);
                    if (newLimbRow) newLimbRow.classList.add('active');
                }
                _sceneActiveLimbRowId = targetLimbRowId;
            }
        } else if (_sceneActiveLimbRowId) {
            const prevLimbRow = getDOM(_sceneActiveLimbRowId);
            if (prevLimbRow) prevLimbRow.classList.remove('active');
            _sceneActiveLimbRowId = null;
        }

            if (!_elCurrentSlider) _elCurrentSlider = getDOM('time-slider');
            const isInteracting = (typeof isSliderInteracting !== 'undefined' && isSliderInteracting);
            if (_elCurrentSlider && !isInteracting && document.activeElement !== _elCurrentSlider) {
                if (Math.abs(_lastSliderVal - t) > 0.0002) {
                    _lastSliderVal = t;
                    _elCurrentSlider.value = t;
                }
            }

            if (currentActiveView === 'telescopic') {
                renderTelescopicView();
            }
            if (typeof renderFloatingTelescopeView === 'function') {
                renderFloatingTelescopeView();
            }
            if (typeof renderObserverPipView === 'function' && window.isObserverPipActive) {
                renderObserverPipView(t);
            }

            // Sincronizar uniforms de sombra penumbral y anillos con el shader 3D
            const showPen = getDOM('chk-show-shadow')?.checked ?? false;
            const showPenRings = getDOM('chk-show-penumbra-rings')?.checked ?? false;
            const shouldShowPen = isPenumbraTouching && showPen;
            const shouldShowRings = isPenumbraTouching && showPenRings;

            if (shadowShaderMaterial) {
                if (!shadowShaderMaterial.uniforms.uEclipseMask.value && currentEclipse) {
                    const geomData = precomputeEclipseGeometry(currentEclipse);
                    const maskTex = createEclipseMaskTexture(geomData);
                    if (maskTex) {
                        shadowShaderMaterial.uniforms.uEclipseMask.value = maskTex;
                    }
                }
                const hasMask = !!shadowShaderMaterial.uniforms.uEclipseMask.value;
                shadowShaderMaterial.uniforms.uUseMask.value = (hasMask && (shouldShowPen || shouldShowRings)) ? 1.0 : 0.0;
                const penIntensity = typeof getDOM === 'function' ? parseFloat(getDOM('slider-shadow-intensity')?.value || 1.0) : 1.0;
                shadowShaderMaterial.uniforms.uShowPenumbra.value = shouldShowPen ? penIntensity : 0.0;
                shadowShaderMaterial.uniforms.uShowPenumbraRings.value = shouldShowRings ? 1.0 : 0.0;
                if (shadowOverlayMesh) {
                    shadowOverlayMesh.visible = (shouldShowPen || shouldShowRings);
                }
                shadowShaderMaterial.uniformsNeedUpdate = true;
            }

            // Sincronizar sombra con el mapa 2D cuando está activo
            // En modo 2D se proyecta únicamente la umbra/antumbra sobre el terreno
            if (currentActiveView === 'map' &&
                typeof EclipseMap2D !== 'undefined' && EclipseMap2D.isLoaded &&
                typeof EclipseMap2D.updateShadow === 'function') {
                EclipseMap2D.updateShadow({
                    t: t,
                    eclipse: e
                });
            }

            // Actualizar malla vectorial de umbra 3D unificada sobre la superficie terrestre (earthGroup)
            const typeCode = (e.eclipse_type || '').toUpperCase();
            const isAnnular = typeCode.startsWith('A');
            const isCentral = !typeCode.startsWith('P');
            if (isCentral) {
                updateUmbraMesh3D(e, t, isAnnular);
            } else if (umbraMesh3D) {
                umbraMesh3D.visible = false;
            }

            needsRender = true;
        }

        function recenterEarth(lat, lng) {
            focusedBody = 'earth';
            const center = controls ? controls.target : new THREE.Vector3(0, 0, 0);
            const currentDist = camera.position.distanceTo(center) || 210;
            const targetPosLocal = latLngToVector3(lat, lng, currentDist);
            const rotY = (earthGroup && earthGroup.rotation) ? earthGroup.rotation.y : 0;
            const targetPos = targetPosLocal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
            transitionCamera(new THREE.Vector3(0, 0, 0), targetPos, 700);
        }

        function recenterEclipseGE() {
            if (currentEclipse) {
                const maxLat = currentEclipse.lat_dd_ge || 0;
                const maxLng = currentEclipse.lng_dd_ge || 0;
                recenterEarth(maxLat, maxLng);
            }
        }


// Exposición en el objeto global
if (typeof window !== 'undefined') {
    window.scene = scene;
    window.camera = camera;
    window.renderer = renderer;
    window.controls = controls;
    window.EARTH_RADIUS = EARTH_RADIUS;
    window.MOON_RADIUS = MOON_RADIUS;
    window.MOON_DIST = MOON_DIST;
    window.SUN_RADIUS = SUN_RADIUS;
    window.SUN_DIST = SUN_DIST;
    window.latLngToVector3 = latLngToVector3;
    window.vector3ToLatLng = vector3ToLatLng;
    window.transitionCamera = transitionCamera;
    window.handle3DSpaceClick = handle3DSpaceClick;
    window.drawShadowPath = drawShadowPath;
    window.updateShadowAtTime = updateShadowAtTime;
    window.updateMoonOrbit = updateMoonOrbit;
    window.updateGraticule = updateGraticule;
    window.recenterEarth = recenterEarth;
    window.recenterEclipseGE = recenterEclipseGE;
    window.disposeMaterial = disposeMaterial;
    window.dispose3DObject = dispose3DObject;
    window.earthGroup = earthGroup;
    window.earthMesh = earthMesh;
    window.shadowShaderMaterial = shadowShaderMaterial;
    window.cameraTransition = cameraTransition;
    window.focusedBody = focusedBody;
    window.isPlaybackCentered = isPlaybackCentered;
    window.playbackCenteredPref = playbackCenteredPref;
    window.lastShadowEclipseCat = lastShadowEclipseCat;
    window.sunGroup3D = sunGroup3D;
    window.sunMesh3D = sunMesh3D;
    window.moonMesh3D = moonMesh3D;
    window.umbraConeMesh3D = umbraConeMesh3D;
    window.penumbraConeMesh3D = penumbraConeMesh3D;
    window.moonOrbitLine3D = moonOrbitLine3D;
    window.earthOrbitLine3D = earthOrbitLine3D;
    window.eclipticPlaneGroup3D = eclipticPlaneGroup3D;
    window.celestialSphereGroup3D = celestialSphereGroup3D;
    window.constellationsGroup3D = constellationsGroup3D;
    window.celestialGraticuleGroup3D = celestialGraticuleGroup3D;
    window.starLabelsGroup3D = starLabelsGroup3D;
    window.observerMarkerGroup3D = observerMarkerGroup3D;
    window.subsolarMarkerGroup = subsolarMarkerGroup;
    window.sublunarMarkerGroup = sublunarMarkerGroup;
    window.currentNormEcliptic = currentNormEcliptic;
    window.setScene3DOrientation = setScene3DOrientation;
    window.pathLine = pathLine;
    window.totalityNorthLine = totalityNorthLine;
    window.totalitySouthLine = totalitySouthLine;
    window.totalitySunsetLine = totalitySunsetLine;
    window.totalitySunriseLine = totalitySunriseLine;
    window.umbraMesh3D = umbraMesh3D;
    window.horizonLobesGroup = horizonLobesGroup;
    window.isomagnitudesGroup = isomagnitudesGroup;
    window.graticuleGroup = graticuleGroup;
    window.moonPolarAxisGroup = moonPolarAxisGroup;
    window.utLinesGroup = utLinesGroup;
    window.requestRender = requestRender;
    window.needsRender = needsRender;
    window.updateDynamicControlsSensitivity = updateDynamicControlsSensitivity;
    window.Scene3D = {
        scene,
        camera,
        renderer,
        controls,
        updateDynamicControlsSensitivity,
        transitionCamera,
        setScene3DOrientation,
        currentNormEcliptic,
        handle3DSpaceClick,
        latLngToVector3,
        vector3ToLatLng,
        drawShadowPath,
        updateShadowAtTime,
        updateUmbraMesh3D,
        updateMoonOrbit,
        earthOrbitLine3D,
        moonOrbitLine3D,
        eclipticPlaneGroup3D,
        updateEclipticIntensity,
        besselElementsGroup3D,
        updateGraticule,
        recenterEarth,
        recenterEclipseGE,
        disposeMaterial,
        dispose3DObject,
        EARTH_RADIUS,
        MOON_RADIUS,
        MOON_DIST,
        SUN_RADIUS,
        SUN_DIST
    };
    window.besselElementsGroup3D = besselElementsGroup3D;
}
