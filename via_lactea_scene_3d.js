const G_SCALE = {
  // Radio de la órbita del Sol alrededor de Sagitario A* (escala didáctica)
  galRadius: 400,
  // Velocidad angular galáctica del Sol calibrada para visualización fluida
  galOmega: 0.042,
  // Velocidad angular del patrón espiral de la galaxia (onda de densidad ~88% de la velocidad solar)
  galPatternOmega: 0.042 * 0.88,
  // Amplitud de oscilación vertical respecto al plano galáctico Y = 0
  vertAmp: 34,
  // Frecuencia vertical armónica entera (4.0 ciclos completos por órbita galáctica)
  vertFreq: 4.0,
  // Inclinación de la eclíptica respecto al plano galáctico (60.2 grados)
  eclipticTiltDeg: 60.2,
  // Velocidad real del Sol en km/s (para telemetría)
  sunRealSpeedKms: 220,
  // Distancia real al centro galáctico en años luz
  sunRealDistLy: 26670,
  // Duración de 1 Año Galáctico en años terrestres
  galacticYearInEarthYears: 230000000
};

// Datos orbitales de los 8 planetas: Órbitas elípticas no concéntricas con el Sol en un foco (1ª Ley de Kepler)
const PLANET_CONFIGS = [
  { name: "Mercurio", radius: 0.45, dist: 6.0,  realDistAu: 0.39,  speed: 3.8,  color: 0xa8a8a8, realPeriod: "88 d",   realV: 47.4, ecc: 0.206, realEcc: 0.206, periDeg: 77.4,  incDeg: 7.0,  nodeDeg: 48.3 },
  { name: "Venus",    radius: 0.72, dist: 9.0,  realDistAu: 0.72,  speed: 1.85, color: 0xe3bb7b, realPeriod: "225 d",  realV: 35.0, ecc: 0.035, realEcc: 0.007, periDeg: 131.5, incDeg: 3.4,  nodeDeg: 76.7 },
  { name: "Tierra",   radius: 0.78, dist: 12.5, realDistAu: 1.00,  speed: 1.05, color: 0x4ba3e3, realPeriod: "365 d",  realV: 29.8, ecc: 0.045, realEcc: 0.017, periDeg: 102.9, incDeg: 0.0,  nodeDeg: 0.0, hasMoon: true },
  { name: "Marte",    radius: 0.58, dist: 16.0, realDistAu: 1.52,  speed: 0.68, color: 0xe05338, realPeriod: "687 d",  realV: 24.1, ecc: 0.115, realEcc: 0.093, periDeg: 336.0, incDeg: 1.85, nodeDeg: 49.5 },
  { name: "Júpiter",  radius: 1.55, dist: 22.5, realDistAu: 5.20,  speed: 0.35, color: 0xd9a066, realPeriod: "11.9 a", realV: 13.1, ecc: 0.060, realEcc: 0.049, periDeg: 14.7,  incDeg: 1.3,  nodeDeg: 100.5 },
  { name: "Saturno",  radius: 1.25, dist: 28.5, realDistAu: 9.58,  speed: 0.22, color: 0xe2bf7d, realPeriod: "29.5 a", realV: 9.7,  ecc: 0.070, realEcc: 0.056, periDeg: 92.4,  incDeg: 2.5,  nodeDeg: 113.7, hasRings: true },
  { name: "Urano",    radius: 0.95, dist: 34.5, realDistAu: 19.20, speed: 0.14, color: 0x70d6d5, realPeriod: "84 a",   realV: 6.8,  ecc: 0.055, realEcc: 0.047, periDeg: 170.9, incDeg: 0.77, nodeDeg: 74.0 },
  { name: "Neptuno",  radius: 0.92, dist: 40.5, realDistAu: 30.05, speed: 0.09, color: 0x385ee0, realPeriod: "165 a",  realV: 5.4,  ecc: 0.038, realEcc: 0.009, periDeg: 44.9,  incDeg: 1.77, nodeDeg: 131.8 }
];

/* ==========================================================================
   ESTADO GLOBAL DE LA APLICACIÓN
   ========================================================================== */
const State = {
  isPlaying: true,
  simSpeed: 1.0,
  simTime: 0,
  earthYearsElapsed: 0,
  trailLength: 1200,
  cameraMode: 'sun_helical',
  selectedPlanet: null,
  layers: {
    planetTrails: true,
    sunTrail: true,
    galacticGrid: true,
    milkyWayArms: true,
    eclipticPlane: true,
    heliosphere: true,
    nearbyStars: true,
    vectorsGroup: true,
    velocityVector: true,
    earthVelocityVector: true,
    earthRotAxis: true,
    eclipticAxis: true,
    earthPrecessionCircles: true,
    labels: true,
    solarSystemLabels: true,
    armLabels: true,
    nearbyStarLabels: true,
    galaxyLabels: true
  }
};

/* ==========================================================================
   INICIALIZACIÓN DE THREE.JS (ESCENA, CÁMARA, RENDERIZADOR)
   ========================================================================== */
const container = document.getElementById('webgl-canvas');
const labelsContainer = document.getElementById('labels-container');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020306);
scene.fog = new THREE.FogExp2(0x020306, 0.00055);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.5, 4500);
camera.position.set(450, 65, 75);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
container.appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxDistance = 2200;
controls.minDistance = 2.5;

/* ==========================================================================
   ILUMINACIÓN DE LA ESCENA
   ========================================================================== */
const ambientLight = new THREE.AmbientLight(0x222a3a, 0.95);
scene.add(ambientLight);

const sunLight = new THREE.PointLight(0xfff5e6, 2.4, 300, 0.6);
scene.add(sunLight);

const sgrALight = new THREE.PointLight(0xff9922, 3.8, 350, 0.7);
sgrALight.position.set(0, 0, 0);
scene.add(sgrALight);

/* ==========================================================================
   GENERACIÓN PROCEDURAL DE TEXTURAS (SIN DEPENDENCIAS EXTERNAS NI CORS)
   ========================================================================== */
const Textures = {
  createStarParticle() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const cx = 32, cy = 32;

    const gradCore = ctx.createRadialGradient(cx, cy, 0, cx, cy, 28);
    gradCore.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    gradCore.addColorStop(0.15, 'rgba(255, 255, 255, 0.85)');
    gradCore.addColorStop(0.40, 'rgba(255, 255, 255, 0.25)');
    gradCore.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = gradCore;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  },

  createSunTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d');

    // 1. Fondo base de plasma fotosférico cálido (gradiente de latitud y limbo)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 512);
    bgGrad.addColorStop(0, '#c74900');     // Polo Norte
    bgGrad.addColorStop(0.18, '#f27814');
    bgGrad.addColorStop(0.50, '#ffc233');  // Ecuador brillante
    bgGrad.addColorStop(0.82, '#f27814');
    bgGrad.addColorStop(1, '#c74900');     // Polo Sur
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // 2. Granulación fotosférica fina (convección de plasma solar)
    const imgData = ctx.getImageData(0, 0, 1024, 512);
    const d = imgData.data;
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 1024; x++) {
        const idx = (y * 1024 + x) * 4;
        const n1 = Math.sin(x * 0.18 + Math.cos(y * 0.14)) * 0.5 + 0.5;
        const n2 = Math.cos(x * 0.35 - y * 0.28) * 0.5 + 0.5;
        const n3 = Math.sin(x * 0.72 + y * 0.65) * 0.5 + 0.5;
        const granule = (n1 * 0.5 + n2 * 0.35 + n3 * 0.15) * 34 - 17;

        d[idx]     = Math.min(255, Math.max(0, d[idx] + granule * 1.1));
        d[idx + 1] = Math.min(255, Math.max(0, d[idx + 1] + granule * 0.85));
        d[idx + 2] = Math.min(255, Math.max(0, d[idx + 2] + granule * 0.4));
      }
    }
    ctx.putImageData(imgData, 0, 0);

    // 3. Pintado de grupos realistas de manchas solares (Spörer: cinturones activos +/-10° a +/-30°)
    function drawSunspotGroup(cx, cy, scale, spotCount, angle) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // Fáculas / Playas fotosféricas hiperbrillantes
      const faculaGrad = ctx.createRadialGradient(0, 0, 8 * scale, 0, 0, 52 * scale);
      faculaGrad.addColorStop(0, 'rgba(255, 255, 220, 0.45)');
      faculaGrad.addColorStop(0.5, 'rgba(255, 240, 160, 0.22)');
      faculaGrad.addColorStop(1, 'rgba(255, 200, 50, 0)');
      ctx.fillStyle = faculaGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 52 * scale, 32 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mancha líder principal (grande, con umbra profunda y penumbra filamentosa)
      drawSingleSpot(0, 0, 18 * scale, 9 * scale);

      // Mancha seguidora (bipolar)
      if (spotCount >= 2) {
        drawSingleSpot(30 * scale, 5 * scale, 12 * scale, 6 * scale);
      }

      // Poros y manchas satélite
      for (let i = 0; i < spotCount - 2; i++) {
        const sx = (Math.random() * 45 - 8) * scale;
        const sy = (Math.random() * 20 - 10) * scale;
        const sR = (2.5 + Math.random() * 3.5) * scale;
        drawSingleSpot(sx, sy, sR, sR * 0.55);
      }

      ctx.restore();
    }

    function drawSingleSpot(x, y, rPenumbra, rUmbra) {
      // Penumbra filamentosa
      const penGrad = ctx.createRadialGradient(x, y, rUmbra * 0.8, x, y, rPenumbra);
      penGrad.addColorStop(0, 'rgba(68, 20, 5, 0.98)');
      penGrad.addColorStop(0.65, 'rgba(128, 46, 12, 0.88)');
      penGrad.addColorStop(0.9, 'rgba(180, 80, 18, 0.65)');
      penGrad.addColorStop(1, 'rgba(230, 120, 25, 0)');

      ctx.fillStyle = penGrad;
      ctx.beginPath();
      const pts = 24;
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const dist = rPenumbra * (1 + 0.12 * Math.sin(a * 5) + 0.08 * Math.cos(a * 7));
        const px = x + Math.cos(a) * dist;
        const py = y + Math.sin(a) * dist * 0.85;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Umbra profunda (núcleo oscuro casi negro)
      const umbGrad = ctx.createRadialGradient(x, y, 0, x, y, rUmbra);
      umbGrad.addColorStop(0, 'rgba(16, 2, 2, 1)');
      umbGrad.addColorStop(0.75, 'rgba(32, 6, 3, 0.98)');
      umbGrad.addColorStop(1, 'rgba(55, 14, 5, 0.9)');

      ctx.fillStyle = umbGrad;
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const dist = rUmbra * (1 + 0.10 * Math.sin(a * 4) + 0.07 * Math.cos(a * 6));
        const px = x + Math.cos(a) * dist;
        const py = y + Math.sin(a) * dist * 0.85;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Distribución de manchas en cinturones activos
    drawSunspotGroup(275, 180, 1.25, 7, 0.10);  // Grupo principal Norte (latitud ~+18°)
    drawSunspotGroup(650, 335, 1.15, 6, -0.12); // Grupo bipolar Sur (latitud ~-22°)
    drawSunspotGroup(865, 205, 0.90, 5, 0.08);  // Grupo emergente Norte (latitud ~+12°)
    drawSunspotGroup(125, 310, 0.85, 4, -0.09); // Grupo secundario Sur (latitud ~-15°)

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  },

  createSunGlow() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 120);
    grad.addColorStop(0, 'rgba(255, 255, 235, 1)');
    grad.addColorStop(0.18, 'rgba(255, 200, 50, 0.85)');
    grad.addColorStop(0.45, 'rgba(255, 100, 10, 0.30)');
    grad.addColorStop(0.75, 'rgba(230, 40, 5, 0.08)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  },

  createSaturnRings() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256, cy = 256;
    // Borde interior y exterior normalizados a la geometría de RingGeometry (1.5 / 2.8)
    const rIn = 256 * (1.5 / 2.8); // ~137 px
    const rOut = 256;

    const grad = ctx.createRadialGradient(cx, cy, rIn, cx, cy, rOut);
    grad.addColorStop(0.00, 'rgba(180, 160, 120, 0.0)');   // Límite interior
    grad.addColorStop(0.08, 'rgba(195, 175, 135, 0.45)');  // Anillo C (crepé sutil)
    grad.addColorStop(0.20, 'rgba(230, 210, 165, 0.92)');  // Inicio Anillo B (brillante y denso)
    grad.addColorStop(0.56, 'rgba(215, 195, 150, 0.95)');  // Fin Anillo B
    grad.addColorStop(0.60, 'rgba(20, 15, 10, 0.04)');     // División de Cassini (hueco circular concéntrico)
    grad.addColorStop(0.66, 'rgba(20, 15, 10, 0.04)');     // Fin División de Cassini
    grad.addColorStop(0.70, 'rgba(205, 185, 145, 0.82)');  // Anillo A
    grad.addColorStop(0.92, 'rgba(190, 170, 130, 0.75)');  // División de Encke y borde exterior
    grad.addColorStop(1.00, 'rgba(180, 160, 120, 0.0)');   // Difuminado exterior suave

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rOut, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  },

  createAndromedaTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    const cx = 256, cy = 128;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.36); // Inclinación característica de M31 (~22°)

    // Halo exterior elíptico difuso (población II, estrellas maduras)
    const haloGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, 240);
    haloGrad.addColorStop(0, 'rgba(255, 235, 205, 0.92)');
    haloGrad.addColorStop(0.14, 'rgba(230, 210, 180, 0.65)');
    haloGrad.addColorStop(0.38, 'rgba(145, 185, 245, 0.30)');
    haloGrad.addColorStop(0.68, 'rgba(85, 130, 220, 0.12)');
    haloGrad.addColorStop(1.0, 'rgba(30, 60, 140, 0.0)');

    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 235, 76, 0, 0, Math.PI * 2);
    ctx.fill();

    // Brazos espirales azulados con cúmulos OB
    for (let arm = 0; arm < 2; arm++) {
      ctx.strokeStyle = 'rgba(155, 210, 255, 0.26)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      for (let t = 0; t < 1.0; t += 0.02) {
        const a = t * Math.PI * 1.85 + (arm * Math.PI);
        const r = 35 + t * 170;
        const x = r * Math.cos(a);
        const y = r * Math.sin(a) * 0.32;
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Bandas oscuras de polvo interestelar (dust lanes)
    ctx.strokeStyle = 'rgba(12, 10, 18, 0.50)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(8, -12, 145, 42, 0.04, 0.4, Math.PI - 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(14, -20, 185, 54, 0.03, 0.3, Math.PI - 0.3);
    ctx.stroke();

    // Núcleo brillante y bulbo galáctico
    const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 44);
    coreGrad.addColorStop(0, 'rgba(255, 255, 245, 1.0)');
    coreGrad.addColorStop(0.25, 'rgba(255, 230, 175, 0.85)');
    coreGrad.addColorStop(0.60, 'rgba(240, 190, 120, 0.35)');
    coreGrad.addColorStop(1.0, 'rgba(220, 160, 80, 0.0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 44, 23, 0, 0, Math.PI * 2);
    ctx.fill();

    // Galaxia satélite enana elíptica M32
    const m32Grad = ctx.createRadialGradient(95, 45, 0, 95, 45, 15);
    m32Grad.addColorStop(0, 'rgba(255, 245, 220, 0.85)');
    m32Grad.addColorStop(0.4, 'rgba(240, 210, 160, 0.35)');
    m32Grad.addColorStop(1.0, 'rgba(200, 160, 100, 0.0)');
    ctx.fillStyle = m32Grad;
    ctx.beginPath();
    ctx.arc(95, 45, 15, 0, Math.PI * 2);
    ctx.fill();

    // Galaxia satélite enana elíptica NGC 205 (M110)
    const m110Grad = ctx.createRadialGradient(-110, -50, 0, -110, -50, 20);
    m110Grad.addColorStop(0, 'rgba(245, 235, 210, 0.65)');
    m110Grad.addColorStop(0.5, 'rgba(220, 195, 150, 0.25)');
    m110Grad.addColorStop(1.0, 'rgba(180, 140, 90, 0.0)');
    ctx.fillStyle = m110Grad;
    ctx.beginPath();
    ctx.ellipse(-110, -50, 22, 13, 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  },

  createMagellanicCloudTexture(isLarge) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const cx = 128, cy = 128;

    // Envoltura gaseosa y estelar irregular difusa (sin bordes elípticos recortados)
    const baseLobes = isLarge ? [
      { x: cx - 8,  y: cy + 4,  r: 108, col: 'rgba(130, 170, 235, 0.24)' },
      { x: cx + 22, y: cy - 12, r: 86,  col: 'rgba(160, 195, 250, 0.22)' },
      { x: cx - 34, y: cy + 16, r: 78,  col: 'rgba(115, 155, 220, 0.20)' },
      { x: cx + 8,  y: cy + 28, r: 68,  col: 'rgba(140, 175, 235, 0.16)' }
    ] : [
      { x: cx,      y: cy,      r: 86,  col: 'rgba(135, 175, 235, 0.22)' },
      { x: cx + 18, y: cy - 16, r: 62,  col: 'rgba(165, 200, 250, 0.20)' },
      { x: cx - 22, y: cy + 20, r: 58,  col: 'rgba(120, 155, 220, 0.16)' }
    ];

    baseLobes.forEach(l => {
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
      g.addColorStop(0.0, l.col);
      g.addColorStop(0.55, l.col.replace(/0\.[0-9]+\)/, '0.08)'));
      g.addColorStop(1.0, 'rgba(40, 70, 150, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    });

    if (isLarge) {
      // Barra estelar asimétrica orgánica (cadena de nubes estelares difusas, nunca un rectángulo)
      ctx.save();
      ctx.translate(cx - 4, cy + 4);
      ctx.rotate(0.28);
      for (let b = -48; b <= 48; b += 12) {
        const falloff = 1.0 - Math.abs(b) / 62;
        const rBlob = 22 + falloff * 14;
        const yJitter = Math.sin(b * 0.15) * 4;
        const bGrad = ctx.createRadialGradient(b, yJitter, 0, b, yJitter, rBlob);
        bGrad.addColorStop(0.0, `rgba(255, 246, 228, ${(0.34 * falloff).toFixed(2)})`);
        bGrad.addColorStop(0.45, `rgba(225, 232, 255, ${(0.16 * falloff).toFixed(2)})`);
        bGrad.addColorStop(1.0, 'rgba(160, 190, 245, 0.0)');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(b, yJitter, rBlob, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Nebulosa de la Tarántula (30 Doradus: región HII brillante)
      const tarantulaX = cx + 44, tarantulaY = cy - 22;
      const tarGrad = ctx.createRadialGradient(tarantulaX, tarantulaY, 0, tarantulaX, tarantulaY, 22);
      tarGrad.addColorStop(0.0, 'rgba(255, 245, 255, 0.90)');
      tarGrad.addColorStop(0.28, 'rgba(255, 115, 185, 0.58)');
      tarGrad.addColorStop(0.65, 'rgba(155, 110, 240, 0.22)');
      tarGrad.addColorStop(1.0, 'rgba(80, 90, 200, 0.0)');
      ctx.fillStyle = tarGrad;
      ctx.beginPath();
      ctx.arc(tarantulaX, tarantulaY, 22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Núcleo elongado irregular para SMC
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.45);
      for (let b = -26; b <= 26; b += 10) {
        const falloff = 1.0 - Math.abs(b) / 36;
        const rBlob = 16 + falloff * 10;
        const bGrad = ctx.createRadialGradient(b, 0, 0, b, 0, rBlob);
        bGrad.addColorStop(0.0, `rgba(245, 244, 235, ${(0.28 * falloff).toFixed(2)})`);
        bGrad.addColorStop(0.5, `rgba(195, 215, 250, ${(0.12 * falloff).toFixed(2)})`);
        bGrad.addColorStop(1.0, 'rgba(130, 165, 230, 0.0)');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(b, 0, rBlob, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Asociación estelar y pequeños cúmulos difusos (con degradado radial, sin círculos duros)
    const knotCount = isLarge ? 36 : 18;
    for (let i = 0; i < knotCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.pow(Math.random(), 0.75) * (isLarge ? 68 : 46);
      const kx = cx + Math.cos(angle) * dist * (isLarge ? 1.15 : 1.0);
      const ky = cy + Math.sin(angle) * dist * 0.82;
      const kr = 1.8 + Math.random() * 3.8;
      const isHII = Math.random() < 0.25;
      const kGrad = ctx.createRadialGradient(kx, ky, 0, kx, ky, kr);
      if (isHII) {
        kGrad.addColorStop(0, 'rgba(255, 175, 210, 0.65)');
        kGrad.addColorStop(1, 'rgba(255, 130, 180, 0.0)');
      } else {
        kGrad.addColorStop(0, 'rgba(235, 245, 255, 0.72)');
        kGrad.addColorStop(1, 'rgba(170, 205, 255, 0.0)');
      }
      ctx.fillStyle = kGrad;
      ctx.beginPath();
      ctx.arc(kx, ky, kr, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  },

  createTriangulumTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const cx = 128, cy = 128;

    const halo = ctx.createRadialGradient(cx, cy, 5, cx, cy, 115);
    halo.addColorStop(0, 'rgba(240, 235, 255, 0.85)');
    halo.addColorStop(0.25, 'rgba(160, 195, 245, 0.45)');
    halo.addColorStop(0.65, 'rgba(95, 140, 220, 0.16)');
    halo.addColorStop(1.0, 'rgba(30, 60, 150, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 115, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 9;
    for (let arm = 0; arm < 2; arm++) {
      ctx.strokeStyle = 'rgba(145, 205, 255, 0.35)';
      ctx.beginPath();
      for (let t = 0; t < 1.0; t += 0.03) {
        const a = t * Math.PI * 2.2 + arm * Math.PI;
        const r = 16 + t * 85;
        const x = cx + r * Math.cos(a);
        const y = cy + r * Math.sin(a);
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Región HII gigante NGC 604 en M33
    const n604X = cx - 35, n604Y = cy + 42;
    const ngcGrad = ctx.createRadialGradient(n604X, n604Y, 1, n604X, n604Y, 12);
    ngcGrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    ngcGrad.addColorStop(0.4, 'rgba(255, 120, 190, 0.7)');
    ngcGrad.addColorStop(1.0, 'rgba(200, 80, 140, 0.0)');
    ctx.fillStyle = ngcGrad;
    ctx.beginPath();
    ctx.arc(n604X, n604Y, 12, 0, Math.PI * 2);
    ctx.fill();

    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 18);
    core.addColorStop(0, 'rgba(255, 255, 245, 0.95)');
    core.addColorStop(0.4, 'rgba(255, 230, 190, 0.65)');
    core.addColorStop(1.0, 'rgba(220, 180, 120, 0.0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  },

  createSagittariusDwarfTexture() {
    // Textura astrofísica de la Galaxia Enana Esferoidal de Sagitario (Sgr dSph)
    // Perfil difuso exponencial sin bordes cortados, con halo de marea extendido
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    const cx = 128, cy = 64;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.25); // Inclinación orbital respecto al plano galáctico

    // 1. Colas y corrientes de marea difusas (Sagittarius Tidal Stream)
    // Decaimiento asintótico suave a lo largo del eje mayor sin saltos de opacidad
    for (let sign = -1; sign <= 1; sign += 2) {
      const streamGrad = ctx.createRadialGradient(sign * 72, sign * -4, 0, sign * 72, sign * -4, 56);
      streamGrad.addColorStop(0.0, 'rgba(235, 215, 185, 0.14)');
      streamGrad.addColorStop(0.35, 'rgba(205, 180, 150, 0.05)');
      streamGrad.addColorStop(0.75, 'rgba(170, 140, 110, 0.012)');
      streamGrad.addColorStop(1.0, 'rgba(140, 110, 80, 0.000)');
      ctx.fillStyle = streamGrad;
      ctx.beginPath();
      ctx.arc(sign * 72, sign * -4, 56, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Halo elíptico exterior difuso (perfil de baja densidad tipo dSph)
    ctx.save();
    ctx.scale(1.0, 0.46);
    const haloGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 118);
    haloGrad.addColorStop(0.0, 'rgba(255, 245, 225, 0.25)');
    haloGrad.addColorStop(0.25, 'rgba(240, 220, 190, 0.14)');
    haloGrad.addColorStop(0.55, 'rgba(215, 190, 155, 0.05)');
    haloGrad.addColorStop(0.82, 'rgba(180, 150, 120, 0.010)');
    haloGrad.addColorStop(1.0, 'rgba(140, 110, 80, 0.000)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.fill();

    // 3. Núcleo esferoidal suave y cálido (Población II estelar vieja)
    const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 68);
    coreGrad.addColorStop(0.0, 'rgba(255, 250, 240, 0.78)');
    coreGrad.addColorStop(0.18, 'rgba(255, 235, 205, 0.50)');
    coreGrad.addColorStop(0.40, 'rgba(240, 210, 170, 0.22)');
    coreGrad.addColorStop(0.68, 'rgba(215, 180, 135, 0.06)');
    coreGrad.addColorStop(1.0, 'rgba(175, 140, 95, 0.00)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Granulación sutil de gigantes rojas resueltas (RGB stars) con desvanecimiento radial
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.pow(Math.random(), 0.72) * 75;
      const kx = Math.cos(a) * r;
      const ky = Math.sin(a) * r * 0.46;
      const kr = 1.0 + Math.random() * 2.0;
      const kGrad = ctx.createRadialGradient(kx, ky, 0, kx, ky, kr);
      kGrad.addColorStop(0, 'rgba(255, 240, 215, 0.40)');
      kGrad.addColorStop(1, 'rgba(220, 190, 150, 0.0)');
      ctx.fillStyle = kGrad;
      ctx.beginPath();
      ctx.arc(kx, ky, kr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  },

  createDeepFieldGalaxyTexture(type) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const cx = 64, cy = 64;

    ctx.save();
    ctx.translate(cx, cy);

    if (type === 'spiral_tilt') {
      ctx.rotate(0.55);
      ctx.save();
      ctx.scale(1.0, 22 / 54);
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, 52);
      grad.addColorStop(0, 'rgba(255, 245, 230, 0.95)');
      grad.addColorStop(0.2, 'rgba(240, 215, 175, 0.65)');
      grad.addColorStop(0.55, 'rgba(135, 180, 245, 0.30)');
      grad.addColorStop(0.85, 'rgba(80, 120, 200, 0.06)');
      grad.addColorStop(1.0, 'rgba(50, 90, 180, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(20, 15, 25, 0.35)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(2, -3, 34, 10, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else if (type === 'barred_spiral') {
      ctx.rotate(0.85);
      ctx.save();
      ctx.scale(1.0, 28 / 52);
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, 50);
      grad.addColorStop(0, 'rgba(255, 255, 240, 0.95)');
      grad.addColorStop(0.18, 'rgba(255, 225, 160, 0.65)');
      grad.addColorStop(0.55, 'rgba(150, 190, 255, 0.25)');
      grad.addColorStop(0.85, 'rgba(90, 130, 210, 0.05)');
      grad.addColorStop(1.0, 'rgba(60, 100, 200, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 50, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const barG = ctx.createRadialGradient(0, 0, 1, 0, 0, 24);
      barG.addColorStop(0, 'rgba(255, 248, 225, 0.75)');
      barG.addColorStop(0.5, 'rgba(255, 230, 180, 0.30)');
      barG.addColorStop(1, 'rgba(255, 210, 150, 0.0)');
      ctx.fillStyle = barG;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'redshift') {
      ctx.save();
      ctx.scale(1.0, 24 / 36);
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, 36);
      grad.addColorStop(0, 'rgba(255, 200, 160, 0.85)');
      grad.addColorStop(0.3, 'rgba(235, 130, 90, 0.45)');
      grad.addColorStop(0.65, 'rgba(180, 70, 45, 0.14)');
      grad.addColorStop(0.9, 'rgba(130, 45, 25, 0.025)');
      grad.addColorStop(1.0, 'rgba(100, 30, 20, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Elíptica difusa tipo E1-E3 (Fornax dSph y elípticas de campo profundo)
      ctx.rotate(-0.35);
      ctx.save();
      ctx.scale(1.0, 32 / 48);
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, 48);
      grad.addColorStop(0, 'rgba(255, 250, 240, 0.90)');
      grad.addColorStop(0.20, 'rgba(255, 225, 175, 0.58)');
      grad.addColorStop(0.50, 'rgba(230, 185, 130, 0.18)');
      grad.addColorStop(0.80, 'rgba(195, 145, 90, 0.03)');
      grad.addColorStop(1.0, 'rgba(160, 110, 60, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }
};

/* ==========================================================================
   BRAZOS ESPIRALES DE LA VÍA LÁCTEA Y CAMPO ESTELAR REALISTA (83.800 ESTRELLAS:
   16.000 bulbo + 43.800 brazos + 10.000 interbrazos + 14.000 fondo;
   además de 450 regiones HII, 1.400 nubes de gas y 1.600 filamentos de polvo)
   CON SHADER FOTOMÉTRICO PSF, TAMAÑO VARIABLE (IMF) Y ESPECTRO OBAFGKM
   ========================================================================== */
const milkyWayGroup = new THREE.Group();
const celestialSphereGroup = new THREE.Group();
const bgStarsGroup = new THREE.Group();
celestialSphereGroup.add(bgStarsGroup);

function createRealisticMilkyWay() {
  // Paleta espectral astrofísica real (basada en temperatura efectiva e índice B-V)
  const SPECTRAL = {
    O:   new THREE.Color(0x3d94ff), // > 30,000 K (Azul zafiro eléctrico intenso)
    B:   new THREE.Color(0x76b8ff), // 10,000 - 30,000 K (Azul-cian celeste brillante)
    A:   new THREE.Color(0xc2deff), // 7,500 - 10,000 K (Blanco diamante con tinte azulado)
    F:   new THREE.Color(0xf2f7ff), // 6,000 - 7,500 K (Blanco estelar puro)
    G:   new THREE.Color(0xfff0db), // 5,200 - 6,000 K (Amarillo solar tipo G2V)
    K:   new THREE.Color(0xffc585), // 3,700 - 5,200 K (Ámbar cálido)
    M:   new THREE.Color(0xff8c5a), // 2,400 - 3,700 K (Rojo-anaranjado)
    R_G: new THREE.Color(0xff7744), // Gigantes rojas del bulbo y población II
    HII: new THREE.Color(0xd14d84)  // Emisión H-alfa tenue en regiones HII
  };

  // Función auxiliar para muestrear un color espectral con dispersión térmica natural
  function sampleStarSpectrum(typeWeights) {
    const r = Math.random();
    let acc = 0;
    let chosen = SPECTRAL.G;
    for (let i = 0; i < typeWeights.length; i++) {
      acc += typeWeights[i].w;
      if (r <= acc) {
        chosen = typeWeights[i].c;
        break;
      }
    }
    // Sutil variación continua de temperatura (+/- 4%)
    const c = chosen.clone();
    const shift = (Math.random() - 0.5) * 0.06;
    c.r = Math.min(1, Math.max(0, c.r + shift));
    c.b = Math.min(1, Math.max(0, c.b - shift));
    return c;
  }

  // Función de Magnitud/Tamaño aparente siguiendo una distribución ley de potencia (IMF)
  // La inmensa mayoría son estrellas finas y puntuales; unas pocas son supergigantes
  function sampleStarSize(minSize, maxSize, power = 3.6) {
    const u = Math.random();
    return minSize + (maxSize - minSize) * Math.pow(u, power);
  }

  // Shader GLSL Fotométrico para Estrellas (PSF Gaussiana + Halo Airy + Spikes selectivos)
  const starShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uAlphaScale: { value: 1.0 }
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aSpike;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSpike;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vSpike = aSpike;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = -mvPosition.z;

        // Atenuación con perspectiva realista
        float pointSize = aSize * (400.0 / max(dist, 25.0));

        if (aSpike > 0.5) {
          // Luceros destacados: tamaño contenido pero suficiente para rayos finos y nítidos (18 - 26 px)
          pointSize = clamp(pointSize * 1.5 + 14.0, 18.0, 26.0);
          gl_PointSize = pointSize * uPixelRatio;
        } else {
          // Estrellas normales: nunca desaparecen por distancia (mínimo 1.85 px para ser siempre visibles y nítidas)
          pointSize = max(pointSize, 1.85);
          gl_PointSize = clamp(pointSize * uPixelRatio, 1.85 * uPixelRatio, 12.0 * uPixelRatio);
        }

        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSpike;
      uniform float uAlphaScale;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv) * 2.0; // 0.0 en el centro, 1.0 en el borde
        if (d > 1.0) discard;

        // 1. Perfil PSF fotométrico: núcleo gaussiano brillante + halo Airy suave
        float core = exp(-d * d * 8.0);
        float halo = exp(-d * 2.8) * 0.35;
        float psf = core + halo;

        // 2. Espigas de difracción en cruz para el puñado selecto de luceros (vSpike > 0.5)
        float spikes = 0.0;
        if (vSpike > 0.5) {
          // Rayos principales en cruz (finos y nítidos)
          float sx = exp(-abs(uv.y) * 45.0) * max(0.0, 1.0 - abs(uv.x) * 2.0);
          float sy = exp(-abs(uv.x) * 45.0) * max(0.0, 1.0 - abs(uv.y) * 2.0);

          // Rayos secundarios diagonales sutiles (45°)
          vec2 dUv = vec2(uv.x + uv.y, uv.y - uv.x) * 0.7071;
          float sdx = exp(-abs(dUv.y) * 55.0) * max(0.0, 1.0 - abs(dUv.x) * 2.0) * 0.30;
          float sdy = exp(-abs(dUv.x) * 55.0) * max(0.0, 1.0 - abs(dUv.y) * 2.0) * 0.30;

          spikes = (sx + sy + sdx + sdy) * 0.85;
        }

        float intensity = clamp(psf + spikes, 0.0, 1.0);

        // 3. Fidelidad cromática: centro blanco puro saturado y halo vibrante con el color espectral de la estrella
        vec3 finalColor = mix(vColor, vec3(1.0, 1.0, 1.0), pow(core, 1.8) * 0.65);

        // Suavizado en el perímetro para evitar recortes cuadrados
        float edgeFade = 1.0 - smoothstep(0.78, 1.0, d);
        float alpha = clamp(intensity * vAlpha * uAlphaScale * edgeFade, 0.0, 1.0);

        if (alpha < 0.005) discard;
        // En AdditiveBlending (SrcAlpha, One), NO multiplicar rgb por alpha para evitar oscurecimiento cuadrático (alpha^2)
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true
  });

  // Shader separado para Nubes HII (nebulosas de emisión difusas, sin núcleo estelar duro)
  const hiiShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) }
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float pointSize = aSize * (300.0 / max(-mvPosition.z, 25.0)) * uPixelRatio;
        gl_PointSize = clamp(pointSize, 2.0 * uPixelRatio, 22.0 * uPixelRatio);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;

        // Nube gaseosa suave con ligero centro ionizado neutro
        float nebula = exp(-d * d * 3.8) * (1.0 - smoothstep(0.65, 1.0, d));
        vec3 col = mix(vColor, vec3(0.92, 0.96, 1.0), exp(-d * d * 10.0) * 0.25);
        float a = nebula * vAlpha;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true
  });

  // ========================================================================
  // 1. BULBO GALÁCTICO CENTRAL Y BARRA TRIAXIAL (Población II vieja: K, M, G, Gigantes Rojas)
  // ========================================================================
  const bulgeCount = 16000;
  const bulgeGeo = new THREE.BufferGeometry();
  const bulgePos = new Float32Array(bulgeCount * 3);
  const bulgeCol = new Float32Array(bulgeCount * 3);
  const bulgeSize = new Float32Array(bulgeCount);
  const bulgeAlpha = new Float32Array(bulgeCount);
  const bulgeSpike = new Float32Array(bulgeCount);

  const bulgeSpectrum = [
    { c: SPECTRAL.R_G, w: 0.25 },
    { c: SPECTRAL.K,   w: 0.36 },
    { c: SPECTRAL.G,   w: 0.27 },
    { c: SPECTRAL.M,   w: 0.08 },
    { c: SPECTRAL.F,   w: 0.04 }
  ];

  for (let i = 0; i < bulgeCount; i++) {
    const u = Math.random();
    // Exclusión limpia de la zona inmediata de Sgr A* y sus estrellas S (r < 11.0)
    // para que el bulbo luzca compacto en vista global sin quemar el anillo EHT de cerca.
    const distR = 11.0 + Math.pow(u, 1.85) * 129.0;
    const theta = Math.random() * Math.PI * 2;
    const barAngle = 0.48; // Inclinación de la barra galáctica (~27.5°)

    // Transición suave: en el borde interno el bulbo es esférico; hacia afuera se elonga en barra
    const barFactor = Math.min(1.0, Math.max(0.0, (distR - 18.0) / 48.0));
    const sx = 1.0 + 0.42 * barFactor;
    const sz = 1.0 - 0.28 * barFactor;

    const localX = distR * Math.cos(theta) * sx;
    const localZ = distR * Math.sin(theta) * sz;
    const bx = localX * Math.cos(barAngle) - localZ * Math.sin(barAngle);
    const bz = localX * Math.sin(barAngle) + localZ * Math.cos(barAngle);
    const by = (Math.random() - 0.5) * (Math.random() - 0.5) * (36 * Math.max(0.0, 1 - distR / 142) + 4.0);

    bulgePos[i * 3]     = bx;
    bulgePos[i * 3 + 1] = by;
    bulgePos[i * 3 + 2] = bz;

    const cMix = Math.min(1.0, (distR - 11.0) / 129.0);
    const baseCol = sampleStarSpectrum(bulgeSpectrum);
    // Hacia el núcleo galáctico las estrellas se vuelven más cálidas, doradas y luminosas
    const coreTint = new THREE.Color(0xffe0ad);
    baseCol.lerp(coreTint, Math.pow(1 - cMix, 1.35) * 0.62);

    bulgeCol[i * 3]     = baseCol.r;
    bulgeCol[i * 3 + 1] = baseCol.g;
    bulgeCol[i * 3 + 2] = baseCol.b;

    // Solo ~6-8 supergigantes destacadas en todo el bulbo tienen rayos
    const isSpike = Math.random() < 0.00045;
    bulgeSpike[i] = isSpike ? 1.0 : 0.0;
    if (isSpike) {
      bulgeSize[i] = 4.2 + Math.random() * 1.5;
      bulgeAlpha[i] = 1.0;
    } else {
      bulgeSize[i]  = sampleStarSize(1.1, 3.6, 3.2);
      bulgeAlpha[i] = (0.48 + 0.52 * Math.pow(Math.random(), 1.35)) * (1.15 - cMix * 0.28);
    }
  }

  bulgeGeo.setAttribute('position', new THREE.BufferAttribute(bulgePos, 3));
  bulgeGeo.setAttribute('color', new THREE.BufferAttribute(bulgeCol, 3));
  bulgeGeo.setAttribute('aSize', new THREE.BufferAttribute(bulgeSize, 1));
  bulgeGeo.setAttribute('aAlpha', new THREE.BufferAttribute(bulgeAlpha, 1));
  bulgeGeo.setAttribute('aSpike', new THREE.BufferAttribute(bulgeSpike, 1));
  const bulgeStarMat = starShaderMat.clone();
  milkyWayGroup.userData.bulgeStarMat = bulgeStarMat;
  milkyWayGroup.add(new THREE.Points(bulgeGeo, bulgeStarMat));

  // Resplandor difuso de luz estelar no resuelta del bulbo y barra central de la Vía Láctea
  // Se atenúa suavemente al acercarse a Sagitario A* para conservar el contraste del horizonte de sucesos
  const bulgeBarGlowMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 1.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uOpacity;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        // Perfil elíptico de la barra galáctica (más alargado en X)
        vec2 q = vec2(p.x * 0.85, p.y * 1.35);
        float r = length(q);
        if (r > 1.0) discard;
        float innerCore = exp(-r * r * 14.0) * 0.52;
        float midBulge  = exp(-r * r * 4.2) * 0.30;
        float outerBar  = exp(-r * 3.0) * 0.12 * (1.0 - smoothstep(0.65, 1.0, r));
        float intensity = innerCore + midBulge + outerBar;
        vec3 col = mix(vec3(1.0, 0.72, 0.36), vec3(1.0, 0.94, 0.80), exp(-r * r * 10.0));
        float alpha = clamp(intensity * uOpacity * 0.58, 0.0, 1.0);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  const bulgeBarGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(310, 310), bulgeBarGlowMat);
  bulgeBarGlowMesh.rotation.x = -Math.PI / 2;
  bulgeBarGlowMesh.rotation.z = -0.48;
  bulgeBarGlowMesh.renderOrder = 4;
  milkyWayGroup.add(bulgeBarGlowMesh);

  const bulgeHaloMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 1.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uOpacity;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        // Núcleo luminoso cálido y halo suave sin recortes
        float core = exp(-r * r * 18.0) * 0.58;
        float halo = exp(-r * r * 4.8) * 0.24;
        float fade = 1.0 - smoothstep(0.65, 1.0, r);
        float intensity = (core + halo) * fade;
        vec3 col = mix(vec3(1.0, 0.76, 0.42), vec3(1.0, 0.96, 0.86), exp(-r * r * 14.0));
        float alpha = clamp(intensity * uOpacity * 0.52, 0.0, 1.0);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const bulgeHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), bulgeHaloMat);
  bulgeHaloMesh.renderOrder = 5;
  milkyWayGroup.add(bulgeHaloMesh);

  milkyWayGroup.userData.bulgeHaloMesh = bulgeHaloMesh;
  milkyWayGroup.userData.bulgeGlowMats = [bulgeBarGlowMat, bulgeHaloMat];

  // ========================================================================
  // 2. ESTRUCTURA ESPIRAL (Población I joven en brazos + Nubes HII separadas)
  // ========================================================================
  const bArm = Math.tan(12.0 * Math.PI / 180);

  // Distribución normal (Box-Muller) con colas naturales para evitar bordes duros en los brazos
  function gaussianRandom() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  const armDefs = [
    {
      name: 'Perseo (Mayor)',
      type: 'major',
      r0: 135,
      s_cross: (1.0 / bArm) * Math.log(505 / 135),
      span: 2.65 * Math.PI,
      starCount: 12000,
      hiiCount: 110,
      armWidthBase: 21
    },
    {
      name: 'Escudo-Centauro (Mayor)',
      type: 'major',
      r0: 135,
      s_cross: (1.0 / bArm) * Math.log(220 / 135),
      span: 2.55 * Math.PI,
      starCount: 12000,
      hiiCount: 110,
      armWidthBase: 21
    },
    {
      name: 'Sagitario-Carina (Menor)',
      type: 'minor',
      r0: 100,
      s_cross: (1.0 / bArm) * Math.log(315 / 100),
      span: 2.45 * Math.PI,
      starCount: 6800,
      hiiCount: 90,
      armWidthBase: 18
    },
    {
      name: 'Norma-Exterior (Menor)',
      type: 'minor',
      r0: 100,
      s_cross: (1.0 / bArm) * Math.log(620 / 100),
      span: 2.50 * Math.PI,
      starCount: 6800,
      hiiCount: 80,
      armWidthBase: 18
    },
    {
      name: 'Brazo Local / Orión (Ubicación del Sol)',
      type: 'local',
      r0: 340,
      s_cross: (1.0 / bArm) * Math.log(400 / 340),
      span: 0.70 * Math.PI,
      starCount: 6200,
      hiiCount: 60,
      armWidthBase: 18
    }
  ];

  // Espectro para la espina dorsal del brazo (dominada por estrellas OB jóvenes ultraluminosas azules)
  const armRidgeSpectrum = [
    { c: SPECTRAL.O, w: 0.35 },
    { c: SPECTRAL.B, w: 0.42 },
    { c: SPECTRAL.A, w: 0.17 },
    { c: SPECTRAL.F, w: 0.04 },
    { c: SPECTRAL.G, w: 0.01 },
    { c: SPECTRAL.K, w: 0.01 }
  ];

  // Espectro para las afueras del brazo (alta proporción de estrellas azules y blanco-azuladas)
  const armOutskirtSpectrum = [
    { c: SPECTRAL.O, w: 0.12 },
    { c: SPECTRAL.B, w: 0.34 },
    { c: SPECTRAL.A, w: 0.30 },
    { c: SPECTRAL.F, w: 0.14 },
    { c: SPECTRAL.G, w: 0.06 },
    { c: SPECTRAL.K, w: 0.04 }
  ];

  let totalArmStars = 0;
  let totalHIIClouds = 0;
  armDefs.forEach(a => {
    totalArmStars += a.starCount;
    totalHIIClouds += a.hiiCount;
  });

  const armsGeo = new THREE.BufferGeometry();
  const armsPos = new Float32Array(totalArmStars * 3);
  const armsCol = new Float32Array(totalArmStars * 3);
  const armsSize = new Float32Array(totalArmStars);
  const armsAlpha = new Float32Array(totalArmStars);
  const armsSpike = new Float32Array(totalArmStars);

  const hiiGeo = new THREE.BufferGeometry();
  const hiiPos = new Float32Array(totalHIIClouds * 3);
  const hiiCol = new Float32Array(totalHIIClouds * 3);
  const hiiSize = new Float32Array(totalHIIClouds);
  const hiiAlpha = new Float32Array(totalHIIClouds);

  let pIdx = 0;
  let hIdx = 0;

  armDefs.forEach(arm => {
    const phiStart = arm.s_cross;

    // Generación de estrellas puntuales del brazo
    for (let i = 0; i < arm.starCount; i++) {
      let s;
      if (arm.type === 'local') {
        const u = Math.random() - 0.5;
        s = arm.s_cross + u * arm.span;
      } else {
        const t = Math.pow(Math.random(), 0.88);
        s = t * arm.span;
      }

      const rBase = arm.r0 * Math.exp(bArm * s);
      const thetaBase = phiStart - s;

      // Distribución gaussiana real equilibrada: núcleo del brazo nítido pero con bordes difusos y espolones
      const gauss = gaussianRandom();
      const width = arm.armWidthBase + rBase * 0.052;
      const spurScale = Math.random() < 0.16 ? 1.45 : 0.58;
      const radialOffset = gauss * width * spurScale;
      const rDispersed = Math.max(rBase + radialOffset, 35);

      const angularScatter = gaussianRandom() * (width / (rBase + 30)) * 0.55;
      const thetaDispersed = thetaBase + angularScatter;

      const x = rDispersed * Math.cos(thetaDispersed);
      const z = rDispersed * Math.sin(thetaDispersed);
      const y = (Math.random() - 0.5) * (Math.random() - 0.5) * (9 + rBase * 0.032);

      armsPos[pIdx * 3]     = x;
      armsPos[pIdx * 3 + 1] = y;
      armsPos[pIdx * 3 + 2] = z;

      // Las estrellas cercanas a la cresta del brazo tienden a ser más jóvenes y masivas (O/B/A)
      const isNearRidge = Math.abs(gauss * spurScale) < 0.45;
      const starColor = sampleStarSpectrum(isNearRidge ? armRidgeSpectrum : armOutskirtSpectrum);

      armsCol[pIdx * 3]     = starColor.r;
      armsCol[pIdx * 3 + 1] = starColor.g;
      armsCol[pIdx * 3 + 2] = starColor.b;

      // Solo unas pocas hipergigantes aisladas en toda la galaxia tienen rayos (~12 a 16 estrellas en total)
      const isSpike = isNearRidge && (Math.random() < 0.0009);
      armsSpike[pIdx] = isSpike ? 1.0 : 0.0;
      if (isSpike) {
        armsSize[pIdx] = 4.5 + Math.random() * 2.0;
        armsAlpha[pIdx] = 1.0;
      } else {
        const maxS = isNearRidge ? 3.6 : 2.6;
        armsSize[pIdx] = sampleStarSize(1.0, maxS, isNearRidge ? 2.8 : 3.6);
        const baseBright = arm.type === 'major' ? 0.52 : (arm.type === 'local' ? 0.58 : 0.44);
        armsAlpha[pIdx] = Math.min(1.0, baseBright + Math.pow(Math.random(), 1.5) * 0.48);
      }

      pIdx++;
    }

    // Generación de Regiones HII nebulares a lo largo de la espina dorsal del brazo
    for (let j = 0; j < arm.hiiCount; j++) {
      let s;
      if (arm.type === 'local') {
        s = arm.s_cross + (Math.random() - 0.5) * arm.span * 0.9;
      } else {
        s = Math.pow(Math.random(), 0.92) * arm.span * 0.95;
      }

      const rBase = arm.r0 * Math.exp(bArm * s);
      const thetaBase = phiStart - s;

      const width = (arm.armWidthBase + rBase * 0.03) * 0.45;
      const rDispersed = Math.max(rBase + (Math.random() - 0.5) * width, 45);
      const thetaDispersed = thetaBase + (Math.random() - 0.5) * (width / (rBase + 30)) * 0.5;

      hiiPos[hIdx * 3]     = rDispersed * Math.cos(thetaDispersed);
      hiiPos[hIdx * 3 + 1] = (Math.random() - 0.5) * 4.5;
      hiiPos[hIdx * 3 + 2] = rDispersed * Math.sin(thetaDispersed);

      // Variación entre rosa H-alfa suave, violeta y azul celeste de reflexión molecular
      const cHII = SPECTRAL.HII.clone();
      if (Math.random() < 0.45) {
        cHII.lerp(new THREE.Color(0x5aa8ff), 0.58); // nubes moleculares azuladas de reflexión
      } else if (Math.random() < 0.35) {
        cHII.lerp(new THREE.Color(0x9d66ff), 0.45); // ionización violeta-azulada
      }

      hiiCol[hIdx * 3]     = cHII.r;
      hiiCol[hIdx * 3 + 1] = cHII.g;
      hiiCol[hIdx * 3 + 2] = cHII.b;

      hiiSize[hIdx]  = 3.5 + Math.random() * 5.0;
      hiiAlpha[hIdx] = 0.06 + Math.random() * 0.10;

      hIdx++;
    }
  });

  armsGeo.setAttribute('position', new THREE.BufferAttribute(armsPos, 3));
  armsGeo.setAttribute('color', new THREE.BufferAttribute(armsCol, 3));
  armsGeo.setAttribute('aSize', new THREE.BufferAttribute(armsSize, 1));
  armsGeo.setAttribute('aAlpha', new THREE.BufferAttribute(armsAlpha, 1));
  armsGeo.setAttribute('aSpike', new THREE.BufferAttribute(armsSpike, 1));
  milkyWayGroup.add(new THREE.Points(armsGeo, starShaderMat));

  hiiGeo.setAttribute('position', new THREE.BufferAttribute(hiiPos, 3));
  hiiGeo.setAttribute('color', new THREE.BufferAttribute(hiiCol, 3));
  hiiGeo.setAttribute('aSize', new THREE.BufferAttribute(hiiSize, 1));
  hiiGeo.setAttribute('aAlpha', new THREE.BufferAttribute(hiiAlpha, 1));
  milkyWayGroup.add(new THREE.Points(hiiGeo, hiiShaderMat));

  // ========================================================================
  // 2B. GAS DIFUSO CONTINUO DE BRAZOS ESPIRALES (nebulosidad de reflexión y H-alfa)
  // ========================================================================
  const gasShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uAlphaScale: { value: 1.0 }
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aSeed;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSeed;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float pointSize = aSize * (520.0 / max(-mvPosition.z, 35.0));
        gl_PointSize = clamp(pointSize, 6.0, 110.0) * uPixelRatio;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSeed;
      uniform float uAlphaScale;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float ang = atan(uv.y, uv.x);
        float wisp = 1.0 + 0.18 * sin(ang * 2.0 + vSeed * 6.2831) + 0.10 * cos(ang * 3.0 - vSeed * 4.1);
        float d = (length(uv) * 2.0) / wisp;
        if (d > 1.0) discard;

        float cloud = exp(-d * d * 2.6) * (1.0 - smoothstep(0.45, 1.0, d));
        float a = cloud * vAlpha * uAlphaScale;
        if (a < 0.002) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true
  });

  const gasTotal = 1400;
  const gasGeo = new THREE.BufferGeometry();
  const gasPos = new Float32Array(gasTotal * 3);
  const gasCol = new Float32Array(gasTotal * 3);
  const gasSize = new Float32Array(gasTotal);
  const gasAlpha = new Float32Array(gasTotal);
  const gasSeed = new Float32Array(gasTotal);

  const totalArmWeight = armDefs.reduce((acc, a) => acc + a.starCount, 0);
  let gIdx = 0;
  armDefs.forEach((arm, armIdx) => {
    const countForArm = armIdx === armDefs.length - 1
      ? (gasTotal - gIdx)
      : Math.round((arm.starCount / totalArmWeight) * gasTotal);
    const phiStart = arm.s_cross;

    for (let j = 0; j < countForArm && gIdx < gasTotal; j++) {
      let s;
      if (arm.type === 'local') {
        s = arm.s_cross + (Math.random() - 0.5) * arm.span * 0.95;
      } else {
        s = Math.pow(Math.random(), 0.90) * arm.span * 0.96;
      }
      const rBase = arm.r0 * Math.exp(bArm * s);
      const thetaBase = phiStart - s;
      const gauss = gaussianRandom();
      const width = arm.armWidthBase + rBase * 0.056;
      const spurScale = Math.random() < 0.16 ? 1.40 : 0.65;
      const rDispersed = Math.max(rBase + gauss * width * spurScale, 42);
      const thetaDispersed = thetaBase + gaussianRandom() * (width / (rBase + 30)) * 0.45;

      gasPos[gIdx * 3]     = rDispersed * Math.cos(thetaDispersed);
      gasPos[gIdx * 3 + 1] = (Math.random() - 0.5) * (5.5 + rBase * 0.015);
      gasPos[gIdx * 3 + 2] = rDispersed * Math.sin(thetaDispersed);

      // Mezcla realista: gas azulado de reflexión en brazos, cálido cerca del bulbo y trazas H-alfa
      const cGas = new THREE.Color(0x4b8dff);
      if (rDispersed < 200) {
        cGas.lerp(new THREE.Color(0xffbe7a), Math.max(0, 1 - (rDispersed - 50) / 150) * 0.65);
      } else if (Math.random() < 0.24) {
        cGas.lerp(SPECTRAL.HII, 0.55);
      } else if (Math.random() < 0.35) {
        cGas.lerp(new THREE.Color(0x7cc4ff), 0.45);
      }

      gasCol[gIdx * 3]     = cGas.r;
      gasCol[gIdx * 3 + 1] = cGas.g;
      gasCol[gIdx * 3 + 2] = cGas.b;

      gasSize[gIdx]  = 20.0 + Math.random() * 30.0;
      gasAlpha[gIdx] = 0.018 + Math.random() * 0.025;
      gasSeed[gIdx]  = Math.random();
      gIdx++;
    }
  });

  gasGeo.setAttribute('position', new THREE.BufferAttribute(gasPos, 3));
  gasGeo.setAttribute('color', new THREE.BufferAttribute(gasCol, 3));
  gasGeo.setAttribute('aSize', new THREE.BufferAttribute(gasSize, 1));
  gasGeo.setAttribute('aAlpha', new THREE.BufferAttribute(gasAlpha, 1));
  gasGeo.setAttribute('aSeed', new THREE.BufferAttribute(gasSeed, 1));
  const gasPoints = new THREE.Points(gasGeo, gasShaderMat);
  gasPoints.renderOrder = 2;
  milkyWayGroup.userData.gasShaderMat = gasShaderMat;
  milkyWayGroup.add(gasPoints);

  // ========================================================================
  // 2C. BANDAS DE POLVO OSCURO INTERESTELAR (bordes internos de brazos y plano galáctico)
  // ========================================================================
  const dustShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uAlphaScale: { value: 1.0 }
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aSeed;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSeed;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float pointSize = aSize * (500.0 / max(-mvPosition.z, 35.0));
        gl_PointSize = clamp(pointSize, 4.0, 85.0) * uPixelRatio;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSeed;
      uniform float uAlphaScale;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float ang = atan(uv.y, uv.x);
        float filament = 1.0 + 0.24 * sin(ang * 2.0 + vSeed * 9.42) + 0.14 * cos(ang * 3.0 - vSeed * 5.7);
        float d = (length(uv) * 2.0) / filament;
        if (d > 1.0) discard;

        float density = exp(-d * d * 2.8) * (1.0 - smoothstep(0.42, 1.0, d));
        float a = density * vAlpha * uAlphaScale;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexColors: true
  });

  const dustArmTotal = 1250;
  const dustDiskTotal = 350;
  const dustTotal = dustArmTotal + dustDiskTotal;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustTotal * 3);
  const dustCol = new Float32Array(dustTotal * 3);
  const dustSize = new Float32Array(dustTotal);
  const dustAlpha = new Float32Array(dustTotal);
  const dustSeed = new Float32Array(dustTotal);

  let dIdx = 0;
  armDefs.forEach((arm, armIdx) => {
    const countForArm = armIdx === armDefs.length - 1
      ? (dustArmTotal - dIdx)
      : Math.round((arm.starCount / totalArmWeight) * dustArmTotal);
    const phiStart = arm.s_cross;

    for (let j = 0; j < countForArm && dIdx < dustArmTotal; j++) {
      let s;
      if (arm.type === 'local') {
        s = arm.s_cross + (Math.random() - 0.5) * arm.span * 0.90;
      } else {
        s = Math.pow(Math.random(), 0.92) * arm.span * 0.94;
      }
      const rBase = arm.r0 * Math.exp(bArm * s);
      const thetaBase = phiStart - s;
      const width = arm.armWidthBase + rBase * 0.048;
      // El polvo oscuro se concentra preferentemente en el borde interno (cóncavo), pero de forma difusa
      const innerShift = -(width * (0.14 + Math.random() * 0.42));
      const jitter = gaussianRandom() * width * 0.42;
      const rDispersed = Math.max(rBase + innerShift + jitter, 38);
      const thetaDispersed = thetaBase + gaussianRandom() * (width / (rBase + 30)) * 0.42;

      dustPos[dIdx * 3]     = rDispersed * Math.cos(thetaDispersed);
      dustPos[dIdx * 3 + 1] = (Math.random() - 0.5) * 3.8;
      dustPos[dIdx * 3 + 2] = rDispersed * Math.sin(thetaDispersed);

      const shade = 0.018 + Math.random() * 0.025;
      dustCol[dIdx * 3]     = shade * 1.35; // ligero tinte pardo-rojizo de extinción
      dustCol[dIdx * 3 + 1] = shade * 0.95;
      dustCol[dIdx * 3 + 2] = shade * 1.15;

      dustSize[dIdx]  = 15.0 + Math.random() * 23.0;
      dustAlpha[dIdx] = 0.11 + Math.random() * 0.16;
      dustSeed[dIdx]  = Math.random();
      dIdx++;
    }
  });

  // Polvo ecuatorial del plano galáctico (banda oscura visible de perfil)
  for (let j = 0; j < dustDiskTotal && dIdx < dustTotal; j++) {
    const rad = 45 + Math.pow(Math.random(), 1.1) * 320;
    const ang = Math.random() * Math.PI * 2;
    dustPos[dIdx * 3]     = rad * Math.cos(ang);
    dustPos[dIdx * 3 + 1] = (Math.random() - 0.5) * 4.5;
    dustPos[dIdx * 3 + 2] = rad * Math.sin(ang);

    const shade = 0.015 + Math.random() * 0.022;
    dustCol[dIdx * 3]     = shade * 1.3;
    dustCol[dIdx * 3 + 1] = shade * 0.95;
    dustCol[dIdx * 3 + 2] = shade * 1.1;

    dustSize[dIdx]  = 16.0 + Math.random() * 20.0;
    dustAlpha[dIdx] = 0.12 + Math.random() * 0.16;
    dustSeed[dIdx]  = Math.random();
    dIdx++;
  }

  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
  dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dustAlpha, 1));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
  const dustPoints = new THREE.Points(dustGeo, dustShaderMat);
  dustPoints.renderOrder = 6;
  milkyWayGroup.userData.dustShaderMat = dustShaderMat;
  milkyWayGroup.add(dustPoints);

  // ========================================================================
  // 3. DISCO DIFUSO INTERBRAZOS (10.000 estrellas de disco maduras: F, G, K, M)
  // ========================================================================
  const interCount = 10000;
  const interGeo = new THREE.BufferGeometry();
  const interPos = new Float32Array(interCount * 3);
  const interCol = new Float32Array(interCount * 3);
  const interSize = new Float32Array(interCount);
  const interAlpha = new Float32Array(interCount);
  const interSpike = new Float32Array(interCount);

  const diskSpectrum = [
    { c: SPECTRAL.B, w: 0.15 },
    { c: SPECTRAL.A, w: 0.28 },
    { c: SPECTRAL.F, w: 0.28 },
    { c: SPECTRAL.G, w: 0.16 },
    { c: SPECTRAL.K, w: 0.09 },
    { c: SPECTRAL.M, w: 0.04 }
  ];

  for (let i = 0; i < interCount; i++) {
    // Distribución exponencial radial del disco galáctico
    const rad = 65 + Math.pow(Math.random(), 1.15) * 580;
    const ang = Math.random() * Math.PI * 2;
    const y = (Math.random() - 0.5) * (Math.random() - 0.5) * (16 + rad * 0.038);

    interPos[i * 3]     = rad * Math.cos(ang);
    interPos[i * 3 + 1] = y;
    interPos[i * 3 + 2] = rad * Math.sin(ang);

    const col = sampleStarSpectrum(diskSpectrum);
    interCol[i * 3]     = col.r;
    interCol[i * 3 + 1] = col.g;
    interCol[i * 3 + 2] = col.b;

    interSpike[i] = 0.0; // Ninguna estrella interbrazo con rayos
    interSize[i]  = sampleStarSize(0.9, 2.4, 3.4);
    interAlpha[i] = 0.30 + Math.random() * 0.45;
  }

  interGeo.setAttribute('position', new THREE.BufferAttribute(interPos, 3));
  interGeo.setAttribute('color', new THREE.BufferAttribute(interCol, 3));
  interGeo.setAttribute('aSize', new THREE.BufferAttribute(interSize, 1));
  interGeo.setAttribute('aAlpha', new THREE.BufferAttribute(interAlpha, 1));
  interGeo.setAttribute('aSpike', new THREE.BufferAttribute(interSpike, 1));
  milkyWayGroup.add(new THREE.Points(interGeo, starShaderMat));

  // ========================================================================
  // 4. FONDO ESTELAR ESFÉRICO PROFUNDO Y HALO (14.000 estrellas con alto rango dinámico)
  // ========================================================================
  const bgCount = 14000;
  const bgGeo = new THREE.BufferGeometry();
  const bgPos = new Float32Array(bgCount * 3);
  const bgCol = new Float32Array(bgCount * 3);
  const bgSize = new Float32Array(bgCount);
  const bgAlpha = new Float32Array(bgCount);
  const bgSpike = new Float32Array(bgCount);

  const bgSpectrum = [
    { c: SPECTRAL.O,   w: 0.14 },
    { c: SPECTRAL.B,   w: 0.30 },
    { c: SPECTRAL.A,   w: 0.26 },
    { c: SPECTRAL.F,   w: 0.16 },
    { c: SPECTRAL.G,   w: 0.08 },
    { c: SPECTRAL.K,   w: 0.04 },
    { c: SPECTRAL.M,   w: 0.02 }
  ];

  for (let i = 0; i < bgCount; i++) {
    const r = 1150 + Math.random() * 1700;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    bgPos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
    bgPos[i * 3 + 1] = r * Math.cos(phi);
    bgPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const baseCol = sampleStarSpectrum(bgSpectrum);
    bgCol[i * 3]     = baseCol.r;
    bgCol[i * 3 + 1] = baseCol.g;
    bgCol[i * 3 + 2] = baseCol.b;

    // Solo ~25 luceros de primera magnitud en toda la bóveda celeste profunda tienen rayos
    const isSpike = Math.random() < 0.0018;
    bgSpike[i] = isSpike ? 1.0 : 0.0;
    if (isSpike) {
      bgSize[i]  = 20.0 + Math.random() * 10.0;
      bgAlpha[i] = 1.0;
    } else {
      bgSize[i]  = sampleStarSize(5.0, 16.0, 3.2);
      bgAlpha[i] = 0.35 + 0.65 * Math.pow(Math.random(), 1.6);
    }
  }

  bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
  bgGeo.setAttribute('color', new THREE.BufferAttribute(bgCol, 3));
  bgGeo.setAttribute('aSize', new THREE.BufferAttribute(bgSize, 1));
  bgGeo.setAttribute('aAlpha', new THREE.BufferAttribute(bgAlpha, 1));
  bgGeo.setAttribute('aSpike', new THREE.BufferAttribute(bgSpike, 1));
  const celestialPoints = new THREE.Points(bgGeo, starShaderMat);
  bgStarsGroup.add(celestialPoints);

  // Guardamos referencia para actualizar uPixelRatio si cambia el tamaño de ventana
  milkyWayGroup.userData.starShaderMat = starShaderMat;
  milkyWayGroup.userData.hiiShaderMat = hiiShaderMat;

  if (!celestialSphereGroup.parent) scene.add(celestialSphereGroup);
  if (!milkyWayGroup.parent) scene.add(milkyWayGroup);
}
createRealisticMilkyWay();

/* ==========================================================================
   GALAXIAS VECINAS DEL GRUPO LOCAL Y CAMPO PROFUNDO EXTRAGALÁCTICO
   Permiten comprender que la Vía Láctea se observa desde el espacio exterior
   y que el entorno cósmico está poblado de galaxias, no de asterismos terrestres
   ========================================================================== */
const externalGalaxiesGroup = new THREE.Group();
const externalGalaxiesList = [];

const galaxyDefs = [
  {
    name: "Galaxia de Andrómeda (M31 • 2,5 M a.l.)",
    pos: new THREE.Vector3(-780, 480, 1380),
    width: 330,
    height: 165,
    tex: Textures.createAndromedaTexture(),
    labelPos: new THREE.Vector3(-780, 365, 1380)
  },
  {
    name: "Galaxia del Triángulo (M33 • 3,0 M a.l.)",
    pos: new THREE.Vector3(-990, 310, 1140),
    width: 135,
    height: 135,
    tex: Textures.createTriangulumTexture(),
    labelPos: new THREE.Vector3(-990, 220, 1140)
  },
  {
    name: "Gran Nube de Magallanes (LMC • 163.000 a.l.)",
    pos: new THREE.Vector3(260, -520, -680),
    width: 190,
    height: 190,
    tex: Textures.createMagellanicCloudTexture(true),
    labelPos: new THREE.Vector3(260, -635, -680)
  },
  {
    name: "Pequeña Nube de Magallanes (SMC • 200.000 a.l.)",
    pos: new THREE.Vector3(470, -690, -540),
    width: 120,
    height: 120,
    tex: Textures.createMagellanicCloudTexture(false),
    labelPos: new THREE.Vector3(470, -765, -540)
  },
  {
    name: "Galaxia Enana de Sagitario (Sgr dSph)",
    pos: new THREE.Vector3(80, -220, -580),
    width: 155,
    height: 78,
    tex: Textures.createSagittariusDwarfTexture(),
    labelPos: new THREE.Vector3(80, -270, -580)
  },
  {
    name: "Galaxia de Barnard (NGC 6822)",
    pos: new THREE.Vector3(640, -320, -1180),
    width: 85,
    height: 85,
    tex: Textures.createMagellanicCloudTexture(false),
    labelPos: new THREE.Vector3(640, -380, -1180)
  },
  {
    name: "Galaxia Enana de Fornax (Fornax dSph)",
    pos: new THREE.Vector3(180, -840, 720),
    width: 90,
    height: 90,
    tex: Textures.createDeepFieldGalaxyTexture('elliptical'),
    labelPos: new THREE.Vector3(180, -900, 720)
  }
];

galaxyDefs.forEach(g => {
  const geo = new THREE.PlaneGeometry(g.width, g.height);
  const mat = new THREE.MeshBasicMaterial({
    map: g.tex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(g.pos);
  externalGalaxiesGroup.add(mesh);
  externalGalaxiesList.push(mesh);
});

// 18 galaxias lejanas de campo profundo (espirales de canto, barradas, elípticas y redshift)
const dfTextures = {
  spiral_tilt: Textures.createDeepFieldGalaxyTexture('spiral_tilt'),
  barred_spiral: Textures.createDeepFieldGalaxyTexture('barred_spiral'),
  elliptical: Textures.createDeepFieldGalaxyTexture('elliptical'),
  redshift: Textures.createDeepFieldGalaxyTexture('redshift')
};
const dfTypes = ['spiral_tilt', 'elliptical', 'barred_spiral', 'redshift'];

for (let i = 0; i < 18; i++) {
  const theta = (i / 18) * Math.PI * 2 + (Math.sin(i * 1.7) * 0.4);
  const phi = Math.acos(0.85 * (2 * ((i * 1.37) % 1) - 1));
  const dist = 1800 + ((i * 73) % 700);
  const x = dist * Math.sin(phi) * Math.cos(theta);
  const y = dist * Math.cos(phi);
  const z = dist * Math.sin(phi) * Math.sin(theta);

  const type = dfTypes[i % dfTypes.length];
  const sz = 38 + ((i * 19) % 36);
  const geo = new THREE.PlaneGeometry(sz, sz * (type === 'spiral_tilt' ? 0.48 : (type === 'elliptical' ? 0.72 : 0.65)));
  const mat = new THREE.MeshBasicMaterial({
    map: dfTextures[type],
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    opacity: 0.85
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  externalGalaxiesGroup.add(mesh);
  externalGalaxiesList.push(mesh);
}

celestialSphereGroup.add(externalGalaxiesGroup);

/* ==========================================================================
   NÚCLEO GALÁCTICO REALISTA: SAGITARIO A* (ESTILO IMAGEN HISTÓRICA EHT 2022)
   Sombra central, anillo de fotones y 3 nodos de plasma turbulento (RIAF)
   ========================================================================== */
const galacticCenterGroup = new THREE.Group();

// 1. Sombra central del Agujero Negro (Horizonte de sucesos + región de captura de fotones)
// Opaca (negro absoluto) para ocluir las estrellas de fondo situadas detrás de Sgr A*
// Escala compacta (0.25×) para que la galaxia muestre su bulbo luminoso clásico en vista global
const SGRA_HORIZON_R = 2.3;
const shadowGeo = new THREE.SphereGeometry(SGRA_HORIZON_R, 64, 64);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
const shadowSphere = new THREE.Mesh(shadowGeo, shadowMat);
shadowSphere.renderOrder = 10;
galacticCenterGroup.add(shadowSphere);

// 2. Shader Relativista EHT (Anillo de Einstein grueso, 3 nodos Doppler y plasma RIAF)
// Física: la lente gravitatoria hace que el anillo de fotones y el toro de emisión
// se vean circulares desde cualquier ángulo de observación (orientado a cámara).
const sgrAEhtMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    uniform float uTime;

    // Ruido hash y valor suave para la turbulencia magnetohidrodinámica (MHD)
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 4; i++) {
        v += amp * noise(p);
        p *= 2.05;
        amp *= 0.5;
      }
      return v;
    }

    // Mapa de color oficial del Event Horizon Telescope (Sgr A* / M87*)
    vec3 ehtColorMap(float t) {
      t = clamp(t, 0.0, 1.0);
      vec3 c0 = vec3(0.0, 0.0, 0.0);       // Negro absoluto (sombra)
      vec3 c1 = vec3(0.32, 0.03, 0.01);    // Carmesí muy oscuro
      vec3 c2 = vec3(0.78, 0.16, 0.02);    // Rojo-naranja profundo
      vec3 c3 = vec3(1.00, 0.48, 0.06);    // Naranja plasma intenso
      vec3 c4 = vec3(1.00, 0.84, 0.34);    // Ámbar dorado brillante
      vec3 c5 = vec3(1.00, 0.98, 0.88);    // Núcleo blanco-cálido saturado

      if (t < 0.22) return mix(c0, c1, t / 0.22);
      if (t < 0.45) return mix(c1, c2, (t - 0.22) / 0.23);
      if (t < 0.70) return mix(c2, c3, (t - 0.45) / 0.25);
      if (t < 0.90) return mix(c3, c4, (t - 0.70) / 0.20);
      return mix(c4, c5, (t - 0.90) / 0.10);
    }

    void main() {
      // Coordenadas normalizadas [-1, 1] con centro en Sgr A*
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;

      float angle = atan(p.y, p.x);

      // Radio de la sombra central (~0.245, alineado con shadowSphere r=2.3) y radio del anillo de emisión (~0.425)
      float rShadow = 0.245;
      float rRing = 0.425;

      // Sombra central oscura con transición suavizada (resolución ~20 microarcosegundos EHT)
      float shadowMask = smoothstep(rShadow, rShadow + 0.085, r);

      // Perfil radial grueso tipo "rosquilla" (toro de acreción RIAF)
      float dr = (r - rRing);
      float width = (dr < 0.0) ? 0.11 : 0.22; // Borde interno más nítido, externo más difuso
      float ringBase = exp(-(dr * dr) / (width * width));

      // Anillo fino de fotones (n=1 photon ring) justo en el borde de la sombra
      float drPhoton = r - (rShadow + 0.060);
      float photonRing = exp(-(drPhoton * drPhoton) / 0.0012) * 0.42;

      // Los 3 nodos brillantes característicos de la foto histórica de Sgr A*
      // Rotan lentamente alrededor del horizonte de sucesos
      float rot = uTime * 0.28;
      float lump1 = 0.52 * exp(-pow(sin((angle - (0.65 + rot)) * 0.5), 2.0) * 5.2);   // Superior derecho
      float lump2 = 0.44 * exp(-pow(sin((angle - (2.45 + rot)) * 0.5), 2.0) * 5.5);   // Superior izquierdo
      float lump3 = 0.48 * exp(-pow(sin((angle - (-1.55 + rot)) * 0.5), 2.0) * 4.8);  // Inferior

      // Asimetría Doppler suave y turbulencia de plasma (FBM)
      float doppler = 0.72 + lump1 + lump2 + lump3;
      vec2 swirlUv = vec2(cos(angle - rot * 1.4), sin(angle - rot * 1.4)) * (r * 4.5);
      float turb = 0.82 + 0.34 * fbm(swirlUv + vec2(uTime * 0.12, -uTime * 0.08));

      // Halo difuso exterior del gas caliente que rodea al núcleo
      float outerCorona = exp(-r * 3.8) * 0.28;

      float brightness = (ringBase * doppler * turb + photonRing + outerCorona) * shadowMask;

      // Atenuación suave hacia el borde del plano para evitar recortes
      brightness *= (1.0 - smoothstep(0.72, 1.0, r));

      // Mapeo fotométrico calibrado al rango dinámico EHT: plasma naranja-ámbar con 3 nodos dorados (sin saturar a blanco)
      vec3 col = ehtColorMap(brightness * 0.60);
      float alpha = clamp(brightness * 0.92, 0.0, 1.0);

      if (alpha < 0.005) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending
});

const ehtPlaneGeo = new THREE.PlaneGeometry(19, 19);
const sgrAEhtMesh = new THREE.Mesh(ehtPlaneGeo, sgrAEhtMaterial);
sgrAEhtMesh.renderOrder = 11;
galacticCenterGroup.add(sgrAEhtMesh);

// 3. Flujo ecuatorial sutil en el plano galáctico con degradado radial suave (sin bordes duros)
const equatorialHazeMat = new THREE.ShaderMaterial({
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      // Desaparece suavemente hacia el horizonte interior (r < 0.28) y hacia el borde exterior (r -> 1.0)
      float innerFade = smoothstep(0.26, 0.44, r);
      float outerFade = 1.0 - smoothstep(0.46, 1.0, r);
      float glow = innerFade * outerFade * outerFade;
      vec3 col = mix(vec3(0.78, 0.22, 0.05), vec3(1.0, 0.52, 0.14), smoothstep(0.65, 0.34, r));
      float alpha = glow * 0.20;
      if (alpha < 0.003) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `,
  transparent: true,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const equatorialHaze = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), equatorialHazeMat);
equatorialHaze.rotation.x = Math.PI / 2;
equatorialHaze.renderOrder = 9;
galacticCenterGroup.add(equatorialHaze);

// 4. CÚMULO RELATIVISTA DE ESTRELLAS S (S2, S62, S4711, S4714, etc.)
// Estrellas jóvenes tipo B y O orbitando a velocidades de hasta miles de km/s en el pozo gravitatorio de Sgr A*
// Dinámica 3D kepleriana pura con aceleración relativista en el periastro
const S_STAR_COUNT = 220;
const sStarGeo = new THREE.BufferGeometry();
const sStarPos = new Float32Array(S_STAR_COUNT * 3);
const sStarCol = new Float32Array(S_STAR_COUNT * 3);
const sStarMeta = [];

const sStarColors = [
  new THREE.Color(0xdceaff), // Diamante blanco-azulado (B0V)
  new THREE.Color(0x9bc9ff), // Azul celeste brillante (B2V)
  new THREE.Color(0x6aa8ff), // Zafiro ionizado (O9V)
  new THREE.Color(0xffffff), // Blanco puro térmico
  new THREE.Color(0xffe6c2)  // Dorado tenue (estrellas masivas evolucionadas)
];

for (let i = 0; i < S_STAR_COUNT; i++) {
  // Semieje mayor a: distribuido entre 3.2 y 10.4 (escala compacta 0.25×)
  const a = 3.2 + Math.pow(Math.random(), 1.35) * 7.2;

  // Excentricidad e: muchas estrellas S reales tienen e > 0.8 (ej. S2 e=0.88, S62 e=0.976).
  // Limitamos para que el periastro nunca penetre el horizonte de sucesos (rPeri >= 2.6 > 2.3)
  const maxEcc = Math.min(0.68, (a - 2.6) / a);
  const e = 0.08 + Math.random() * Math.max(0.01, (maxEcc - 0.08));
  const b = a * Math.sqrt(Math.max(0.001, 1 - e * e));

  // Orientación orbital 3D aleatoria e isótropa (vectores de orientación de Gauss P y Q)
  const inc = Math.random() * Math.PI;
  const Omega = Math.random() * Math.PI * 2;
  const omegaArg = Math.random() * Math.PI * 2;

  const Px = Math.cos(Omega) * Math.cos(omegaArg) - Math.sin(Omega) * Math.sin(omegaArg) * Math.cos(inc);
  const Py = Math.sin(omegaArg) * Math.sin(inc);
  const Pz = Math.sin(Omega) * Math.cos(omegaArg) + Math.cos(Omega) * Math.sin(omegaArg) * Math.cos(inc);

  const Qx = -Math.cos(Omega) * Math.sin(omegaArg) - Math.sin(Omega) * Math.cos(omegaArg) * Math.cos(inc);
  const Qy = Math.cos(omegaArg) * Math.sin(inc);
  const Qz = -Math.sin(Omega) * Math.sin(omegaArg) + Math.cos(Omega) * Math.cos(omegaArg) * Math.cos(inc);

  // Frecuencia media de Kepler: n = k / a^(1.5)
  // Cerca del agujero negro (a ~ 3.3) giran a altísima velocidad orbital relativista
  const n = (6.0 + Math.random() * 1.8) / Math.pow(a, 1.5);
  const M = Math.random() * Math.PI * 2;

  const E = solveKepler(M, e);
  const xPrime = a * (Math.cos(E) - e);
  const zPrime = b * Math.sin(E);

  sStarPos[i * 3]     = xPrime * Px + zPrime * Qx;
  sStarPos[i * 3 + 1] = xPrime * Py + zPrime * Qy;
  sStarPos[i * 3 + 2] = xPrime * Pz + zPrime * Qz;

  const col = sStarColors[Math.floor(Math.random() * sStarColors.length)];
  sStarCol[i * 3]     = col.r;
  sStarCol[i * 3 + 1] = col.g;
  sStarCol[i * 3 + 2] = col.b;

  sStarMeta.push({ a, e, b, n, M, Px, Py, Pz, Qx, Qy, Qz });
}

sStarGeo.setAttribute('position', new THREE.BufferAttribute(sStarPos, 3));
sStarGeo.setAttribute('color', new THREE.BufferAttribute(sStarCol, 3));

const sStarMat = new THREE.PointsMaterial({
  size: 0.55,
  map: Textures.createStarParticle(),
  vertexColors: true,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true
});
const sgrASStarsPoints = new THREE.Points(sStarGeo, sStarMat);
galacticCenterGroup.add(sgrASStarsPoints);

// 5. MATERIA Y GAS EN CAÍDA RELATIVISTA AL AGUJERO NEGRO (Acreción RIAF interna)
// Partículas y filamentos de gas que orbitan a velocidad extrema en espiral antes de cruzar el horizonte
const INFALL_COUNT = 55;
const infallGeo = new THREE.BufferGeometry();
const infallPos = new Float32Array(INFALL_COUNT * 3);
const infallCol = new Float32Array(INFALL_COUNT * 3);
const infallMeta = [];

for (let i = 0; i < INFALL_COUNT; i++) {
  const r = 2.5 + Math.random() * 4.5;
  const theta = Math.random() * Math.PI * 2;
  const tilt = (Math.random() - 0.5) * 0.40;
  const node = Math.random() * Math.PI * 2;

  const x0 = r * Math.cos(theta);
  const z0 = r * Math.sin(theta);
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const cosN = Math.cos(node);
  const sinN = Math.sin(node);

  infallPos[i * 3]     = x0 * cosN - (z0 * cosT) * sinN;
  infallPos[i * 3 + 1] = z0 * sinT;
  infallPos[i * 3 + 2] = x0 * sinN + (z0 * cosT) * cosN;

  const heat = Math.max(0.0, Math.min(1.0, (6.5 - r) / 4.15));
  infallCol[i * 3]     = 1.0;
  infallCol[i * 3 + 1] = 0.40 + 0.58 * heat;
  infallCol[i * 3 + 2] = 0.12 + 0.78 * heat;

  infallMeta.push({ r, theta, tilt, node });
}

infallGeo.setAttribute('position', new THREE.BufferAttribute(infallPos, 3));
infallGeo.setAttribute('color', new THREE.BufferAttribute(infallCol, 3));

const infallMat = new THREE.PointsMaterial({
  size: 0.60,
  map: Textures.createStarParticle(),
  vertexColors: true,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true
});
const sgrAInfallPoints = new THREE.Points(infallGeo, infallMat);
galacticCenterGroup.add(sgrAInfallPoints);

scene.add(galacticCenterGroup);

/* ==========================================================================
   REJILLA POLAR DEL PLANO GALÁCTICO (Y = 0) Y ÓRBITA ONDULATORIA SUAVE
   ========================================================================== */
const galacticGridGroup = new THREE.Group();

const ringRadii = [100, 200, 300, G_SCALE.galRadius, 540];
ringRadii.forEach(r => {
  const ringGeo = new THREE.BufferGeometry();
  const pts = [];
  const segments = 128;
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(r * Math.cos(theta), 0, r * Math.sin(theta)));
  }
  ringGeo.setFromPoints(pts);

  const isSunOrbit = (r === G_SCALE.galRadius);
  const ringMat = new THREE.LineBasicMaterial({
    color: isSunOrbit ? 0x66d9ff : 0xa0cbee,
    transparent: true,
    opacity: isSunOrbit ? 0.55 : 0.25,
    linewidth: isSunOrbit ? 2 : 1,
    blending: THREE.AdditiveBlending
  });
  galacticGridGroup.add(new THREE.Line(ringGeo, ringMat));
});

for (let i = 0; i < 12; i++) {
  const ang = (i / 12) * Math.PI * 2;
  // Los radios comienzan fuera del entorno de Sagitario A* (r >= 32) para no interferir con el núcleo
  const radGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(32 * Math.cos(ang), 0, 32 * Math.sin(ang)),
    new THREE.Vector3(550 * Math.cos(ang), 0, 550 * Math.sin(ang))
  ]);
  const radMat = new THREE.LineBasicMaterial({
    color: 0x90c2e8,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending
  });
  galacticGridGroup.add(new THREE.Line(radGeo, radMat));
}

// Trayectoria completa del Sol en la Galaxia: Curva 3D C-infinito perfectamente cerrada
const fullSunOrbitGeo = new THREE.BufferGeometry();
const orbitPts = [];
const orbSteps = 360;
for (let i = 0; i <= orbSteps; i++) {
  const th = (i / orbSteps) * Math.PI * 2;
  const ox = G_SCALE.galRadius * Math.cos(th);
  const oz = G_SCALE.galRadius * Math.sin(th);
  const oy = G_SCALE.vertAmp * Math.sin(G_SCALE.vertFreq * th);
  orbitPts.push(new THREE.Vector3(ox, oy, oz));
}
fullSunOrbitGeo.setFromPoints(orbitPts);
const fullSunOrbitMat = new THREE.LineBasicMaterial({
  color: 0xffd54f,
  transparent: true,
  opacity: 0.38,
  linewidth: 1.5,
  blending: THREE.AdditiveBlending
});
galacticGridGroup.add(new THREE.Line(fullSunOrbitGeo, fullSunOrbitMat));

scene.add(galacticGridGroup);

/* ==========================================================================
   SISTEMA SOLAR: SOL, PLANETAS Y BASE INERCIAL ECLÍPTICA (60.2°)
   ========================================================================== */
const eclipticTiltRad = THREE.MathUtils.degToRad(G_SCALE.eclipticTiltDeg);

const eclipticNormal = new THREE.Vector3(
  Math.sin(eclipticTiltRad),
  Math.cos(eclipticTiltRad),
  0
).normalize();

const eclipticU = new THREE.Vector3(
  -Math.cos(eclipticTiltRad),
  Math.sin(eclipticTiltRad),
  0
).normalize();
const eclipticV = new THREE.Vector3(0, 0, 1);

// Sol: Fotosfera con manchas solares realistas, granulación convectiva, cromosfera y protuberancias magnéticas
const sunGroup = new THREE.Group();

const sunTexture = Textures.createSunTexture();
const sunGeo = new THREE.SphereGeometry(2.8, 64, 64);
const sunMat = new THREE.MeshBasicMaterial({
  map: sunTexture
});
const sunMesh = new THREE.Mesh(sunGeo, sunMat);
sunGroup.add(sunMesh);

// Envoltura sutil de cromosfera
const chromoGeo = new THREE.SphereGeometry(2.92, 32, 32);
const chromoMat = new THREE.MeshBasicMaterial({
  color: 0xff7711,
  transparent: true,
  opacity: 0.22,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const chromoMesh = new THREE.Mesh(chromoGeo, chromoMat);
sunGroup.add(chromoMesh);

// Corona y halo exterior
const sunSpriteMat = new THREE.SpriteMaterial({
  map: Textures.createSunGlow(),
  color: 0xffffff,
  transparent: true,
  blending: THREE.AdditiveBlending,
  opacity: 0.95,
  depthWrite: false
});
const sunSprite = new THREE.Sprite(sunSpriteMat);
sunSprite.scale.set(19, 19, 1);
sunGroup.add(sunSprite);

scene.add(sunGroup);

// --------------------------------------------------------------------------
// CÁLCULO ORBITAL KEPLERIANO (ÓRBITAS ELÍPTICAS NO CONCÉNTRICAS)
// --------------------------------------------------------------------------
function solveKepler(M, e) {
  let E = M;
  for (let i = 0; i < 4; i++) {
    const f = E - e * Math.sin(E) - M;
    const fPrime = 1 - e * Math.cos(E);
    E -= f / fPrime;
  }
  return E;
}

function getPlanetOrbitPoint(cfg, eccentricAnomaly, targetVec = new THREE.Vector3()) {
  const a = cfg.dist;
  const e = cfg.ecc || 0;
  const b = a * Math.sqrt(Math.max(0, 1 - e * e));

  // Coordenadas en el plano de la órbita con el Sol en uno de los focos (0, 0, 0):
  const xp = a * (Math.cos(eccentricAnomaly) - e);
  const yp = b * Math.sin(eccentricAnomaly);

  // Precalculamos constantes trigonométricas en cfg la primera vez para ahorrar CPU en el bucle 60 FPS
  if (cfg._cosW === undefined) {
    const incRad = THREE.MathUtils.degToRad(cfg.incDeg || 0);
    const periRad = THREE.MathUtils.degToRad(cfg.periDeg || 0);
    const nodeRad = THREE.MathUtils.degToRad(cfg.nodeDeg || 0);
    const omega = periRad - nodeRad; // Argumento del perihelio
    cfg._cosW = Math.cos(omega);
    cfg._sinW = Math.sin(omega);
    cfg._cosN = Math.cos(nodeRad);
    cfg._sinN = Math.sin(nodeRad);
    cfg._cosI = Math.cos(incRad);
    cfg._sinI = Math.sin(incRad);
  }

  const xOrb = xp * cfg._cosW - yp * cfg._sinW;
  const yOrb = xp * cfg._sinW + yp * cfg._cosW;

  const xEcl = xOrb * cfg._cosN - yOrb * cfg._cosI * cfg._sinN;
  const yEcl = xOrb * cfg._sinN + yOrb * cfg._cosI * cfg._cosN;
  const zEcl = yOrb * cfg._sinI;

  return targetVec.set(0, 0, 0)
    .addScaledVector(eclipticU, xEcl)
    .addScaledVector(eclipticV, yEcl)
    .addScaledVector(eclipticNormal, zEcl);
}

const eclipticPlaneGroup = new THREE.Group();
const eclipticDiscGeo = new THREE.CircleGeometry(46, 64);
const eclipticDiscMat = new THREE.MeshBasicMaterial({
  color: 0x3898ec,
  transparent: true,
  opacity: 0.08,
  side: THREE.DoubleSide,
  depthWrite: false
});
const eclipticDisc = new THREE.Mesh(eclipticDiscGeo, eclipticDiscMat);
eclipticDisc.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), eclipticNormal);
eclipticPlaneGroup.add(eclipticDisc);

// Trazado de las órbitas planetarias elípticas no concéntricas
PLANET_CONFIGS.forEach(p => {
  const ringGeo = new THREE.BufferGeometry();
  const pts = [];
  const segments = 120;
  for (let i = 0; i <= segments; i++) {
    const E = (i / segments) * Math.PI * 2;
    pts.push(getPlanetOrbitPoint(p, E));
  }
  ringGeo.setFromPoints(pts);
  const ringMat = new THREE.LineBasicMaterial({
    color: p.color,
    transparent: true,
    opacity: 0.24,
    linewidth: 1.2
  });
  eclipticPlaneGroup.add(new THREE.Line(ringGeo, ringMat));
});

scene.add(eclipticPlaneGroup);

// Eje perpendicular a la eclíptica (orientación y oblicuidad 60,2° invariantes en el espacio inercial)
const eclipticNormalAxisGroup = new THREE.Group();
const eclAxisLen = 19;
const eclAxisGeo = new THREE.BufferGeometry().setFromPoints([
  eclipticNormal.clone().multiplyScalar(-eclAxisLen),
  eclipticNormal.clone().multiplyScalar(eclAxisLen)
]);
const eclAxisMat = new THREE.LineBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.7
});
eclipticNormalAxisGroup.add(new THREE.Line(eclAxisGeo, eclAxisMat));
const eclArrowGeo = new THREE.ConeGeometry(0.6, 1.8, 12);
const eclArrowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
const eclArrow = new THREE.Mesh(eclArrowGeo, eclArrowMat);
eclArrow.position.copy(eclipticNormal).multiplyScalar(eclAxisLen);
eclArrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), eclipticNormal);
eclipticNormalAxisGroup.add(eclArrow);
scene.add(eclipticNormalAxisGroup);

// Vector Tangente de Velocidad Solar (sin rótulo de texto, diseño limpio)
const velocityVectorGroup = new THREE.Group();
const vLineGeo = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0, 0, 36)
]);
const vLineMat = new THREE.LineDashedMaterial({
  color: 0xffd43b,
  dashSize: 1.8,
  gapSize: 1.0,
  linewidth: 2,
  transparent: true,
  opacity: 0.85
});
const vLine = new THREE.Line(vLineGeo, vLineMat);
vLine.computeLineDistances();
velocityVectorGroup.add(vLine);

const vConeGeo = new THREE.ConeGeometry(1.2, 3.8, 16);
const vConeMat = new THREE.MeshBasicMaterial({ color: 0xffd43b });
const vCone = new THREE.Mesh(vConeGeo, vConeMat);
vCone.position.set(0, 0, 36);
vCone.rotation.x = Math.PI / 2;
velocityVectorGroup.add(vCone);

scene.add(velocityVectorGroup);

// ==========================================================================
// HELIOSFERA, ARCO DE CHOQUE (BOW SHOCK) Y LÍNEAS DE VIENTO CÓSMICO
// ==========================================================================
const heliosphereGroup = new THREE.Group();

// 1. Burbuja de la heliopausa deformada (nariz comprimida en +Z, cola cometaria en -Z)
const helioBubbleGeo = new THREE.SphereGeometry(1, 56, 40);
{
  const posAttr = helioBubbleGeo.attributes.position;
  const R_TRANS = 49.0;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    if (z >= 0) {
      const rScale = R_TRANS * (1.0 - 0.05 * z * z);
      posAttr.setXYZ(i, x * rScale, y * rScale, z * 45.0);
    } else {
      const t = -z;
      const rScale = R_TRANS * (1.0 - 0.36 * Math.pow(t, 1.35));
      posAttr.setXYZ(i, x * rScale, y * rScale, -t * 145.0);
    }
  }
  posAttr.needsUpdate = true;
  helioBubbleGeo.computeVertexNormals();
}

const helioBubbleMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  uniforms: {
    uNoseColor: { value: new THREE.Color(0x5eead4) },
    uTailColor: { value: new THREE.Color(0x2563eb) }
  },
  vertexShader: `
    varying vec3 vNormalView;
    varying vec3 vViewDir;
    varying float vLocalZ;
    void main() {
      vLocalZ = position.z;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vNormalView = normalize(normalMatrix * normal);
      vViewDir = normalize(-mvPos.xyz);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform vec3 uNoseColor;
    uniform vec3 uTailColor;
    varying vec3 vNormalView;
    varying vec3 vViewDir;
    varying float vLocalZ;
    void main() {
      float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
      float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.5);
      float noseFactor = smoothstep(-135.0, 40.0, vLocalZ);
      float tailFade = smoothstep(-145.0, -55.0, vLocalZ);
      vec3 col = mix(uTailColor, uNoseColor, noseFactor);
      float alpha = fresnel * (0.10 + 0.30 * noseFactor) * (0.25 + 0.75 * tailFade);
      gl_FragColor = vec4(col, alpha);
    }
  `
});

const helioBubbleMesh = new THREE.Mesh(helioBubbleGeo, helioBubbleMat);
helioBubbleMesh.frustumCulled = false;
heliosphereGroup.add(helioBubbleMesh);

// 2. Arco de choque interestelar (Bow Shock) frente a la heliopausa (+Z)
const bowShockGeo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.44);
bowShockGeo.rotateX(Math.PI / 2);
{
  const posAttr = bowShockGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    posAttr.setXYZ(i, x * 63.0, y * 63.0, 55.0 + (z - 1.0) * 60.0);
  }
  posAttr.needsUpdate = true;
  bowShockGeo.computeVertexNormals();
}

const bowShockMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  uniforms: {
    uColor: { value: new THREE.Color(0xa78bfa) }
  },
  vertexShader: `
    varying vec3 vNormalView;
    varying vec3 vViewDir;
    varying float vLocalZ;
    void main() {
      vLocalZ = position.z;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vNormalView = normalize(normalMatrix * normal);
      vViewDir = normalize(-mvPos.xyz);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    varying vec3 vNormalView;
    varying vec3 vViewDir;
    varying float vLocalZ;
    void main() {
      float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
      float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.1);
      float rimFade = smoothstep(7.0, 32.0, vLocalZ);
      float alpha = (0.04 + 0.24 * fresnel) * rimFade;
      gl_FragColor = vec4(uColor, alpha);
    }
  `
});

const bowShockMesh = new THREE.Mesh(bowShockGeo, bowShockMat);
bowShockMesh.frustumCulled = false;
heliosphereGroup.add(bowShockMesh);

// 3. Líneas de flujo del viento cósmico interestelar rodeando la heliosfera (sin partículas)
const heliosphereWindMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0x93c5fd) }
  },
  vertexShader: `
    attribute float aProgress;
    attribute float aPhase;
    varying float vProgress;
    varying float vPhase;
    void main() {
      vProgress = aProgress;
      vPhase = aPhase;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uColor;
    varying float vProgress;
    varying float vPhase;
    void main() {
      float endFade = smoothstep(0.0, 0.14, vProgress) * (1.0 - smoothstep(0.76, 1.0, vProgress));
      float flow = fract(vProgress * 2.2 - uTime * 0.45 + vPhase);
      float pulse = smoothstep(0.0, 0.25, flow) * (1.0 - smoothstep(0.25, 0.72, flow));
      float alpha = endFade * (0.11 + 0.34 * pulse);
      gl_FragColor = vec4(uColor, alpha);
    }
  `
});

{
  const STREAM_RINGS = [
    { count: 8, baseR: 17.0, deflect: 42.0, phaseOffset: 0.0 },
    { count: 8, baseR: 34.0, deflect: 26.0, phaseOffset: 0.5 }
  ];
  const SEGMENTS = 48;
  const Z_START = 92.0;
  const Z_END = -125.0;

  STREAM_RINGS.forEach((ring, ringIdx) => {
    for (let s = 0; s < ring.count; s++) {
      const phi = (s / ring.count) * Math.PI * 2 + ringIdx * (Math.PI / ring.count);
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const positions = new Float32Array((SEGMENTS + 1) * 3);
      const progressArr = new Float32Array(SEGMENTS + 1);
      const phaseArr = new Float32Array(SEGMENTS + 1);
      const streamPhase = ring.phaseOffset + (s / ring.count);

      for (let k = 0; k <= SEGMENTS; k++) {
        const p = k / SEGMENTS;
        const z = Z_START + (Z_END - Z_START) * p;
        // Desviación suave alrededor de la heliopausa
        const obstacleEnvelope = Math.exp(-Math.pow((z + 8.0) / 56.0, 2.0));
        const tailConverge = z < 0 ? 1.0 - 0.18 * Math.min(1.0, -z / 125.0) : 1.0;
        const r = ring.baseR * tailConverge + ring.deflect * obstacleEnvelope;

        positions[k * 3]     = r * cosP;
        positions[k * 3 + 1] = r * sinP;
        positions[k * 3 + 2] = z;
        progressArr[k] = p;
        phaseArr[k] = streamPhase;
      }

      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      lineGeo.setAttribute('aProgress', new THREE.BufferAttribute(progressArr, 1));
      lineGeo.setAttribute('aPhase', new THREE.BufferAttribute(phaseArr, 1));
      const windLine = new THREE.Line(lineGeo, heliosphereWindMat);
      windLine.frustumCulled = false;
      heliosphereGroup.add(windLine);
    }
  });
}

scene.add(heliosphereGroup);

// ==========================================================================
// ESTRELLAS PRÓXIMAS (ENTORNO SOLAR CO-MÓVIL EN COORDENADAS GALÁCTICAS l, b)
// ==========================================================================
const NEARBY_STARS_CONFIG = [
  { id: "AlphaCen", name: { es: "Alfa Centauri", ca: "Alfa Centauri", en: "Alpha Centauri" }, distLy: 4.37,  l: 315.7, b: -0.7,  color: 0xffe699, size: 1.05 },
  { id: "Barnard",  name: { es: "Estrella de Barnard", ca: "Estrella de Barnard", en: "Barnard's Star" }, distLy: 5.96, l: 31.0, b: 14.1, color: 0xff9e66, size: 0.75 },
  { id: "Wolf359",  name: { es: "Wolf 359", ca: "Wolf 359", en: "Wolf 359" }, distLy: 7.86, l: 244.1, b: 56.1, color: 0xff8a5b, size: 0.68 },
  { id: "Lalande",  name: { es: "Lalande 21185", ca: "Lalande 21185", en: "Lalande 21185" }, distLy: 8.31, l: 185.1, b: 65.4, color: 0xff9c64, size: 0.72 },
  { id: "Sirius",   name: { es: "Sirio", ca: "Sírius", en: "Sirius" }, distLy: 8.60, l: 227.2, b: -8.9, color: 0xb8dcff, size: 1.25 },
  { id: "EpsEri",   name: { es: "Épsilon Eridani", ca: "Èpsilon Eridani", en: "Epsilon Eridani" }, distLy: 10.52, l: 195.8, b: -48.1, color: 0xffd28a, size: 0.88 },
  { id: "61Cyg",    name: { es: "61 Cygni", ca: "61 Cygni", en: "61 Cygni" }, distLy: 11.40, l: 82.3, b: -5.8, color: 0xffb870, size: 0.84 },
  { id: "Procyon",  name: { es: "Proción", ca: "Proció", en: "Procyon" }, distLy: 11.46, l: 213.7, b: 13.0, color: 0xfff1c4, size: 1.08 },
  { id: "TauCeti",  name: { es: "Tau Ceti", ca: "Tau Ceti", en: "Tau Ceti" }, distLy: 11.91, l: 173.1, b: -73.4, color: 0xffe59c, size: 0.90 },
  { id: "Altair",   name: { es: "Altair", ca: "Altair", en: "Altair" }, distLy: 16.73, l: 47.7, b: -8.9, color: 0xdcebff, size: 1.12 },
  { id: "Vega",     name: { es: "Vega", ca: "Vega", en: "Vega" }, distLy: 25.04, l: 67.4, b: 19.2, color: 0xcde4ff, size: 1.20 }
];

const nearbyStarsGroup = new THREE.Group();
const nearbyStarGlowTex = Textures.createSunGlow();
const nearbyStarObjects = NEARBY_STARS_CONFIG.map(cfg => {
  const lRad = THREE.MathUtils.degToRad(cfg.l);
  const bRad = THREE.MathUtils.degToRad(cfg.b);
  const rScene = 52 + cfg.distLy * 4.2;
  const lx = -rScene * Math.cos(bRad) * Math.cos(lRad);
  const ly =  rScene * Math.sin(bRad);
  const lz =  rScene * Math.cos(bRad) * Math.sin(lRad);
  const localPos = new THREE.Vector3(lx, ly, lz);

  const starGeo = new THREE.SphereGeometry(cfg.size, 16, 16);
  const starMat = new THREE.MeshBasicMaterial({ color: cfg.color });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.position.copy(localPos);
  nearbyStarsGroup.add(starMesh);

  const glowMat = new THREE.SpriteMaterial({
    map: nearbyStarGlowTex,
    color: cfg.color,
    transparent: true,
    blending: THREE.AdditiveBlending,
    opacity: 0.78,
    depthWrite: false
  });
  const glowSprite = new THREE.Sprite(glowMat);
  glowSprite.scale.set(cfg.size * 6.5, cfg.size * 6.5, 1);
  starMesh.add(glowSprite);

  const rayGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    localPos
  ]);
  const rayLine = new THREE.Line(
    rayGeo,
    new THREE.LineBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.14 })
  );
  nearbyStarsGroup.add(rayLine);

  return { ...cfg, localPos, mesh: starMesh };
});
scene.add(nearbyStarsGroup);

let earthPrecessionPivot = null;
let earthLocalEclLine = null;
let earthPrecessionCirclesGroup = null;
let earthVelocityVectorGroup = null;

const planets = PLANET_CONFIGS.map((cfg, idx) => {
  const meshGroup = new THREE.Group();
  
  const geo = new THREE.SphereGeometry(cfg.radius, 24, 24);
  const mat = new THREE.MeshStandardMaterial({
    color: cfg.color,
    roughness: 0.6,
    metalness: 0.1,
    emissive: cfg.color,
    emissiveIntensity: 0.28
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData = { isPlanet: true, config: cfg };

  if (idx === 2) {
    // Marco de referencia eclíptico local en la Tierra (eje Y = eclipticNormal invariante)
    const earthEclipticFrame = new THREE.Group();
    earthEclipticFrame.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), eclipticNormal);
    meshGroup.add(earthEclipticFrame);

    // Eje perpendicular a la eclíptica local (invariante)
    const localEclGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -3.5, 0),
      new THREE.Vector3(0, 3.5, 0)
    ]);
    earthLocalEclLine = new THREE.Line(
      localEclGeo,
      new THREE.LineDashedMaterial({ color: 0x38bdf8, dashSize: 0.28, gapSize: 0.18, transparent: true, opacity: 0.8 })
    );
    earthLocalEclLine.computeLineDistances();
    earthEclipticFrame.add(earthLocalEclLine);

    // Cono/círculos de precesión (oblicuidad 23,44° respecto al eje eclíptico)
    const obliquityRad = THREE.MathUtils.degToRad(23.44);
    const axisHalfLen = 3.1;
    const circleY = axisHalfLen * Math.cos(obliquityRad);
    const circleR = axisHalfLen * Math.sin(obliquityRad);

    const buildPrecessionCircle = (yPos, opacity) => {
      const pts = [];
      const segs = 64;
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * circleR, yPos, Math.sin(a) * circleR));
      }
      const cGeo = new THREE.BufferGeometry().setFromPoints(pts);
      return new THREE.LineLoop(cGeo, new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity }));
    };
    earthPrecessionCirclesGroup = new THREE.Group();
    earthPrecessionCirclesGroup.add(buildPrecessionCircle(circleY, 0.9));
    earthPrecessionCirclesGroup.add(buildPrecessionCircle(-circleY, 0.35));
    earthEclipticFrame.add(earthPrecessionCirclesGroup);

    // Vector de traslación orbital de la Tierra (~30 km/s)
    earthVelocityVectorGroup = new THREE.Group();
    const evLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 4.2)
    ]);
    earthVelocityVectorGroup.add(new THREE.Line(evLineGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })));
    const evCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.72, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    evCone.position.set(0, 0, 4.2);
    evCone.rotation.x = Math.PI / 2;
    earthVelocityVectorGroup.add(evCone);
    meshGroup.add(earthVelocityVectorGroup);

    // Pivote de precesión alrededor de eclipticNormal
    earthPrecessionPivot = new THREE.Group();
    earthEclipticFrame.add(earthPrecessionPivot);

    const earthTiltPivot = new THREE.Group();
    earthTiltPivot.rotation.z = -obliquityRad;
    earthPrecessionPivot.add(earthTiltPivot);

    earthTiltPivot.add(mesh);

    // Eje de rotación terrestre (describe el círculo de precesión)
    const rotAxisGroup = new THREE.Group();
    const rotAxisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -axisHalfLen, 0),
      new THREE.Vector3(0, axisHalfLen, 0)
    ]);
    rotAxisGroup.add(new THREE.Line(rotAxisGeo, new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95 })));
    const northTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    northTip.position.set(0, axisHalfLen, 0);
    rotAxisGroup.add(northTip);
    earthTiltPivot.add(rotAxisGroup);

    // Sincronizamos la visibilidad con earthAxisVisuals en toggleLayer
    meshGroup.userData.rotAxisGroup = rotAxisGroup;
  } else {
    meshGroup.add(mesh);
  }

  if (cfg.hasRings) {
    const ringGeo = new THREE.RingGeometry(cfg.radius * 1.5, cfg.radius * 2.8, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      map: Textures.createSaturnRings(),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const ringsMesh = new THREE.Mesh(ringGeo, ringMat);
    ringsMesh.rotation.x = Math.PI / 2.3;
    meshGroup.add(ringsMesh);
  }

  let moonMesh = null;
  if (cfg.hasMoon) {
    const moonGeo = new THREE.SphereGeometry(0.2, 16, 16);
    const moonMat = new THREE.MeshStandardMaterial({
      color: 0xc4c9d0,
      roughness: 0.8,
      emissive: 0x555555,
      emissiveIntensity: 0.15
    });
    moonMesh = new THREE.Mesh(moonGeo, moonMat);
    meshGroup.add(moonMesh);
  }

  scene.add(meshGroup);

  const initAngle = Math.random() * Math.PI * 2;
  return {
    ...cfg,
    index: idx,
    group: meshGroup,
    mesh: mesh,
    moonMesh: moonMesh,
    initialAngle: initAngle,
    angle: initAngle,
    currentPos: new THREE.Vector3(),
    lastPos: new THREE.Vector3(),
    helioVelDir: new THREE.Vector3(0, 0, 1)
  };
});

/* ==========================================================================
   SISTEMA DE ESTELAS PERSISTENTES HELICOIDALES (BUFFERGEOMETRY CON DEGRADADO)
   ========================================================================== */
const MAX_TRAIL_POINTS = 2500;

// Tabla precalculada de atenuación alfa para evitar Math.pow en cada fotograma
let trailAlphaLUT = new Float32Array(MAX_TRAIL_POINTS);
let trailLUTLen = 0;
function getTrailAlphaLUT(len) {
  if (trailLUTLen === len) return trailAlphaLUT;
  for (let i = 0; i < len; i++) {
    trailAlphaLUT[i] = Math.pow((i + 1) / len, 1.8);
  }
  trailLUTLen = len;
  return trailAlphaLUT;
}

class HelicalTrail {
  constructor(colorHex, maxPoints = MAX_TRAIL_POINTS) {
    this.maxPoints = maxPoints;
    this.color = new THREE.Color(colorHex);
    this.positions = new Float32Array(maxPoints * 3);
    this.colors = new Float32Array(maxPoints * 3);
    this.count = 0;
    this.dirty = false;

    this.geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(this.colors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', posAttr);
    this.geometry.setAttribute('color', colAttr);

    this.material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      linewidth: 1.5
    });

    this.line = new THREE.Line(this.geometry, this.material);
    this.line.frustumCulled = false;
    scene.add(this.line);
  }

  addPoint(vec3, targetLength) {
    const activeLimit = Math.min(targetLength, this.maxPoints);

    if (this.count < activeLimit) {
      this.positions[this.count * 3]     = vec3.x;
      this.positions[this.count * 3 + 1] = vec3.y;
      this.positions[this.count * 3 + 2] = vec3.z;
      this.count++;
    } else {
      this.positions.copyWithin(0, 3, activeLimit * 3);
      this.positions[(activeLimit - 1) * 3]     = vec3.x;
      this.positions[(activeLimit - 1) * 3 + 1] = vec3.y;
      this.positions[(activeLimit - 1) * 3 + 2] = vec3.z;
      this.count = activeLimit;
    }
    this.dirty = true;
  }

  flush() {
    if (!this.dirty || this.count === 0) return;
    const lut = getTrailAlphaLUT(this.count);
    const r = this.color.r, g = this.color.g, b = this.color.b;
    for (let i = 0; i < this.count; i++) {
      const alpha = lut[i];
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
    this.geometry.setDrawRange(0, 0);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }

  setVisible(visible) {
    this.line.visible = visible;
  }
}

const sunTrail = new HelicalTrail(0xffaa22, MAX_TRAIL_POINTS);
const planetTrails = planets.map(p => new HelicalTrail(p.color, MAX_TRAIL_POINTS));

/* ==========================================================================
   ETIQUETAS 2D PROYECTADAS EN PANTALLA (SIN RÓTULOS SUPERFLUOS)
   ========================================================================== */
const labelElements = [];

function createHtmlLabel(text, cssClass = '') {
  const el = document.createElement('div');
  el.className = `celestial-label ${cssClass}`;
  el.textContent = text;
  labelsContainer.appendChild(el);
  return el;
}

const labelSgrA = {
  el: createHtmlLabel("Sagitario A* (4×10⁶ M☉)", "label-sgra"),
  worldPos: new THREE.Vector3(0, 0, 0)
};
labelSgrA.el.onclick = () => {
  setCameraMode('sgra_focus');
};
labelElements.push(labelSgrA);

const labelSun = {
  el: createHtmlLabel("Sol", "label-sun"),
  worldPos: new THREE.Vector3()
};
labelSun.el.onclick = () => {
  setCameraMode('sun_helical');
};
labelElements.push(labelSun);

const planetLabelObjects = planets.map(p => {
  const el = createHtmlLabel(p.name);
  el.onclick = () => openPlanetCard(p);
  const obj = { el, worldPos: p.currentPos, planetRef: p };
  labelElements.push(obj);
  return obj;
});

const nearbyStarLabelObjects = nearbyStarObjects.map(st => {
  const lyUnit = currentLang === 'en' ? 'ly' : 'al';
  const el = createHtmlLabel(`${st.name[currentLang] || st.name.es} · ${st.distLy.toFixed(1)} ${lyUnit}`, 'label-nearby-star');
  const obj = { el, worldPos: new THREE.Vector3(), starRef: st, isNearbyStarLabel: true };
  labelElements.push(obj);
  return obj;
});

// Rótulos identificadores de los Brazos Espirales de la Vía Láctea
const armLabelObjects = [
  { text: "Brazo de Perseo (Mayor)", css: "label-arm label-arm-major", pos: new THREE.Vector3(489, 0, 125) },
  { text: "Brazo de Escudo-Centauro (Mayor)", css: "label-arm label-arm-major", pos: new THREE.Vector3(155, 0, -177) },
  { text: "Brazo de Sagitario-Carina (Menor)", css: "label-arm label-arm-minor", pos: new THREE.Vector3(284, 0, -137) },
  { text: "Brazo Local / Orión (Ubicación del Sol)", css: "label-arm label-arm-local", pos: new THREE.Vector3(375, 0, 150) },
  { text: "Brazo de Norma-Exterior (Menor)", css: "label-arm label-arm-minor", pos: new THREE.Vector3(592, 0, -183) }
].map(item => {
  const el = createHtmlLabel(item.text, item.css);
  const obj = { el, basePos: item.pos.clone(), worldPos: item.pos.clone(), isArmLabel: true };
  labelElements.push(obj);
  return obj;
});

// Rótulos identificadores de las Galaxias Vecinas (Grupo Local y Satélites)
const galaxyLabelObjects = galaxyDefs.map(item => {
  const el = createHtmlLabel(item.name, "label-galaxy");
  el.title = "Galaxia externa a la Vía Láctea (Grupo Local / Satélite)";
  const obj = { el, worldPos: item.labelPos.clone(), isGalaxyLabel: true };
  labelElements.push(obj);
  return obj;
});

/* ==========================================================================
   FÍSICA ORBITAL Y MATRICES CINEMÁTICAS (FRAME-BY-FRAME)
   ========================================================================== */
const currentSunPos = new THREE.Vector3();
const prevSunPos = new THREE.Vector3();
const currentSunVel = new THREE.Vector3();
const _localPos = new THREE.Vector3();
const _localPosNext = new THREE.Vector3();
const _camDeltaPos = new THREE.Vector3();
const _resetCamOffset = new THREE.Vector3();
const Z_AXIS = new THREE.Vector3(0, 0, 1);

// Sincroniza todas las mallas en el instante State.simTime actual (al iniciar y al reiniciar T)
function syncSceneAtCurrentTime() {
  const thetaGal = G_SCALE.galOmega * State.simTime;
  const xGal = G_SCALE.galRadius * Math.cos(thetaGal);
  const zGal = G_SCALE.galRadius * Math.sin(thetaGal);
  const yGal = G_SCALE.vertAmp * Math.sin(G_SCALE.vertFreq * thetaGal);

  currentSunPos.set(xGal, yGal, zGal);
  prevSunPos.copy(currentSunPos);

  // Vector tangente analítico exacto: dR/d(theta)
  currentSunVel.set(
    -G_SCALE.galRadius * Math.sin(thetaGal),
    G_SCALE.vertAmp * G_SCALE.vertFreq * Math.cos(G_SCALE.vertFreq * thetaGal),
    G_SCALE.galRadius * Math.cos(thetaGal)
  ).normalize();

  milkyWayGroup.rotation.y = -G_SCALE.galPatternOmega * State.simTime;
  sunGroup.position.copy(currentSunPos);
  sunLight.position.copy(currentSunPos);
  eclipticPlaneGroup.position.copy(currentSunPos);
  eclipticNormalAxisGroup.position.copy(currentSunPos);

  velocityVectorGroup.position.copy(currentSunPos);
  velocityVectorGroup.quaternion.setFromUnitVectors(Z_AXIS, currentSunVel);
  heliosphereGroup.position.copy(currentSunPos);
  heliosphereGroup.quaternion.setFromUnitVectors(Z_AXIS, currentSunVel);
  nearbyStarsGroup.position.copy(currentSunPos);
  nearbyStarsGroup.rotation.y = -thetaGal;

  for (let i = 0; i < planets.length; i++) {
    const p = planets[i];
    const E = solveKepler(p.angle, p.ecc);
    getPlanetOrbitPoint(p, E, _localPos);
    const E2 = solveKepler(p.angle + 0.005, p.ecc);
    getPlanetOrbitPoint(p, E2, _localPosNext);
    p.helioVelDir.subVectors(_localPosNext, _localPos).normalize();

    p.currentPos.copy(currentSunPos).add(_localPos);
    p.lastPos.copy(p.currentPos);
    p.group.position.copy(p.currentPos);
    if (i === 2 && earthVelocityVectorGroup) {
      earthVelocityVectorGroup.quaternion.setFromUnitVectors(Z_AXIS, p.helioVelDir);
    }

    if (p.hasMoon && p.moonMesh) {
      const moonAngle = p.angle * 12.0;
      p.moonMesh.position.set(
        1.4 * Math.cos(moonAngle),
        0.5 * Math.sin(moonAngle),
        1.4 * Math.sin(moonAngle)
      );
    }
  }

  updateTelemetry(thetaGal, yGal, 0);

  if (earthPrecessionPivot) {
    earthPrecessionPivot.rotation.y = -(State.earthYearsElapsed / 16) * Math.PI * 2;
  }
}

function computeSimulationStep(dt) {
  prevSunPos.copy(currentSunPos);
  for (let i = 0; i < planets.length; i++) {
    planets[i].lastPos.copy(planets[i].currentPos);
  }
  if (!State.isPlaying) return;

  const effectiveDt = dt * State.simSpeed;
  const subSteps = Math.min(Math.max(Math.ceil(State.simSpeed * 1.5), 1), 6);
  const subDt = effectiveDt / subSteps;

  for (let step = 0; step < subSteps; step++) {
    State.simTime += subDt;

    const thetaGal = G_SCALE.galOmega * State.simTime;
    const xGal = G_SCALE.galRadius * Math.cos(thetaGal);
    const zGal = G_SCALE.galRadius * Math.sin(thetaGal);
    const yGal = G_SCALE.vertAmp * Math.sin(G_SCALE.vertFreq * thetaGal);

    currentSunPos.set(xGal, yGal, zGal);

    // Derivada analítica exacta de la trayectoria helicoidal solar (estable a cualquier paso temporal)
    currentSunVel.set(
      -G_SCALE.galRadius * Math.sin(thetaGal),
      G_SCALE.vertAmp * G_SCALE.vertFreq * Math.cos(G_SCALE.vertFreq * thetaGal),
      G_SCALE.galRadius * Math.cos(thetaGal)
    ).normalize();

    if (State.layers.sunTrail) {
      sunTrail.addPoint(currentSunPos, State.trailLength);
    }

    for (let idx = 0; idx < planets.length; idx++) {
      const p = planets[idx];
      p.angle += p.speed * 0.95 * subDt;
      const E = solveKepler(p.angle, p.ecc);
      getPlanetOrbitPoint(p, E, _localPos);

      if (step === subSteps - 1) {
        const E2 = solveKepler(p.angle + 0.005, p.ecc);
        getPlanetOrbitPoint(p, E2, _localPosNext);
        p.helioVelDir.subVectors(_localPosNext, _localPos).normalize();
      }

      p.currentPos.copy(currentSunPos).add(_localPos);

      if (State.layers.planetTrails) {
        planetTrails[idx].addPoint(p.currentPos, State.trailLength);
      }
    }
  }

  if (State.layers.sunTrail) sunTrail.flush();
  if (State.layers.planetTrails) {
    for (let i = 0; i < planetTrails.length; i++) planetTrails[i].flush();
  }

  // Rotación física del disco galáctico (onda de densidad espiral de Lin-Shu)
  milkyWayGroup.rotation.y = -G_SCALE.galPatternOmega * State.simTime;

  sunGroup.position.copy(currentSunPos);
  sunLight.position.copy(currentSunPos);
  eclipticPlaneGroup.position.copy(currentSunPos);
  eclipticNormalAxisGroup.position.copy(currentSunPos);

  velocityVectorGroup.position.copy(currentSunPos);
  velocityVectorGroup.quaternion.setFromUnitVectors(Z_AXIS, currentSunVel);
  heliosphereGroup.position.copy(currentSunPos);
  heliosphereGroup.quaternion.setFromUnitVectors(Z_AXIS, currentSunVel);

  for (let i = 0; i < planets.length; i++) {
    const p = planets[i];
    p.group.position.copy(p.currentPos);
    p.mesh.rotation.y += 0.02 * effectiveDt;
    if (i === 2 && earthVelocityVectorGroup) {
      earthVelocityVectorGroup.quaternion.setFromUnitVectors(Z_AXIS, p.helioVelDir);
    }

    if (p.hasMoon && p.moonMesh) {
      const moonAngle = p.angle * 12.0;
      p.moonMesh.position.set(
        1.4 * Math.cos(moonAngle),
        0.5 * Math.sin(moonAngle),
        1.4 * Math.sin(moonAngle)
      );
    }
  }

  const curTheta = G_SCALE.galOmega * State.simTime;
  nearbyStarsGroup.position.copy(currentSunPos);
  nearbyStarsGroup.rotation.y = -curTheta;
  updateTelemetry(curTheta, currentSunPos.y, effectiveDt);

  // Precesión axial terrestre (retrógrada alrededor del eje perpendicular a la eclíptica)
  if (earthPrecessionPivot) {
    earthPrecessionPivot.rotation.y = -(State.earthYearsElapsed / 16) * Math.PI * 2;
  }
}

/* ==========================================================================
   TELEMETRÍA EN TIEMPO REAL (HUD)
   ========================================================================== */
const TELEMETRY_THROTTLE_MS = 160;
let _lastTelemetryDomMs = -Infinity;
let _lastTelemetryLang = null;
let _hudEarthYears = null;
let _hudGalacticYears = null;
let _hudGalacticRealEquiv = null;
let _hudVerticalOsc = null;
let _hudGalacticArm = null;

function updateTelemetry(thetaGal, yGal, dt) {
  // Sincronizado exactamente con las revoluciones orbitales reales de la Tierra (1 vuelta = 1,0 año)
  const earthObj = planets[2];
  State.earthYearsElapsed = (earthObj.angle - earthObj.initialAngle) / (Math.PI * 2);

  const nowMs = performance.now();
  const forceDom = (dt === 0) || (currentLang !== _lastTelemetryLang);
  if (!forceDom && (nowMs - _lastTelemetryDomMs) < TELEMETRY_THROTTLE_MS) {
    return;
  }
  _lastTelemetryDomMs = nowMs;
  _lastTelemetryLang = currentLang;

  const galacticYearFraction = (thetaGal / (Math.PI * 2));

  if (!_hudEarthYears) _hudEarthYears = document.getElementById('hud-earth-years');
  if (!_hudGalacticYears) _hudGalacticYears = document.getElementById('hud-galactic-years');
  if (!_hudGalacticRealEquiv) _hudGalacticRealEquiv = document.getElementById('hud-galactic-real-equiv');
  if (!_hudVerticalOsc) _hudVerticalOsc = document.getElementById('hud-vertical-osc');
  if (!_hudGalacticArm) _hudGalacticArm = document.getElementById('hud-galactic-arm');

  const t = I18N[currentLang] ? I18N[currentLang].telemetry : null;
  const yearsUnit = t ? t.yearsUnit : "años";
  const galYearUnit = t ? t.galYearUnit : "AG";
  const lyUnit = t ? t.lyUnit : "al";

  if (_hudEarthYears) {
    _hudEarthYears.textContent = `+${State.earthYearsElapsed.toFixed(1)} ${yearsUnit}`;
  }
  if (_hudGalacticYears) {
    _hudGalacticYears.textContent = `${galacticYearFraction.toFixed(4)} ${galYearUnit}`;
  }
  if (_hudGalacticRealEquiv) {
    const realMa = (galacticYearFraction * 230).toFixed(1);
    const myLabel = t ? t.realMyUnit : "M años reales";
    _hudGalacticRealEquiv.textContent = `~${realMa} ${myLabel}`;
  }
  if (_hudGalacticArm) {
    // Fase relativa respecto a la onda de densidad espiral (Omega_Sol - Omega_patron)
    const relPhaseDeg = (((G_SCALE.galOmega - G_SCALE.galPatternOmega) * State.simTime) * 180 / Math.PI) % 360;
    let armRegion = t ? t.armRegions.local : "Brazo Local (Espolón de Orión)";
    if (relPhaseDeg >= 20 && relPhaseDeg < 43) {
      armRegion = t ? t.armRegions.interOrionPerseus : "Región Interbrazos (Orión → Perseo)";
    } else if (relPhaseDeg >= 43 && relPhaseDeg < 83) {
      armRegion = t ? t.armRegions.crossPerseus : "Cruce: Brazo de Perseo (Mayor)";
    } else if (relPhaseDeg >= 83 && relPhaseDeg < 275) {
      armRegion = t ? t.armRegions.interPerseusSag : "Región Interbrazos (Perseo → Sagitario)";
    } else if (relPhaseDeg >= 275 && relPhaseDeg < 316) {
      armRegion = t ? t.armRegions.crossSag : "Cruce: Brazo de Sagitario-Carina (Menor)";
    } else if (relPhaseDeg >= 316 && relPhaseDeg < 338) {
      armRegion = t ? t.armRegions.interSagOrion : "Región Interbrazos (Sagitario → Orión)";
    }
    _hudGalacticArm.textContent = armRegion;
  }
  if (_hudVerticalOsc) {
    const lyEquivalent = ((yGal / G_SCALE.vertAmp) * 280).toFixed(0);
    const hemisphere = t ? ((yGal >= 0) ? t.northHemisphere : t.southHemisphere) : ((yGal >= 0) ? "Norte galáctico" : "Sur galáctico");
    _hudVerticalOsc.textContent = `${lyEquivalent > 0 ? '+' : ''}${lyEquivalent} ${lyUnit} (${hemisphere})`;
  }

  if (State.selectedPlanet) {
    updatePlanetCardData(State.selectedPlanet);
  }
}

/* ==========================================================================
   GESTIÓN DE CÁMARA Y MARCOS DE REFERENCIA
   ========================================================================== */
function updateCameraFrame() {
  _camDeltaPos.subVectors(currentSunPos, prevSunPos);
  if (State.cameraMode === 'sun_helical' || State.cameraMode === 'heliocentric_classic') {
    camera.position.add(_camDeltaPos);
    controls.target.copy(currentSunPos);
  } else if (State.cameraMode === 'galactic_global' || State.cameraMode === 'sgra_focus') {
    controls.target.set(0, 0, 0);
  } else if (State.cameraMode === 'planet_focus' && State.selectedPlanet) {
    _camDeltaPos.subVectors(State.selectedPlanet.currentPos, State.selectedPlanet.lastPos);
    camera.position.add(_camDeltaPos);
    controls.target.copy(State.selectedPlanet.currentPos);
  }
}

function setCameraMode(mode) {
  State.cameraMode = mode;

  document.querySelectorAll('.cam-btn').forEach(btn => btn.classList.remove('active'));
  const activeBtn = document.getElementById(
    mode === 'sun_helical' ? 'cam-btn-helical' :
    mode === 'galactic_global' ? 'cam-btn-galactic' :
    mode === 'sgra_focus' ? 'cam-btn-sgra' : 'cam-btn-classic'
  );
  if (activeBtn) activeBtn.classList.add('active');

  if (mode === 'sun_helical') {
    controls.target.copy(currentSunPos);
    camera.position.copy(currentSunPos).add(new THREE.Vector3(70, 40, 85));
  } else if (mode === 'galactic_global') {
    controls.target.set(0, 0, 0);
    camera.position.set(0, 560, 720);
  } else if (mode === 'heliocentric_classic') {
    controls.target.copy(currentSunPos);
    const normalOffset = eclipticNormal.clone().multiplyScalar(95);
    camera.position.copy(currentSunPos).add(normalOffset);
  } else if (mode === 'sgra_focus') {
    controls.target.set(0, 0, 0);
    camera.position.set(0, 4.8, 14.5);
  }
  controls.update();
}

/* ==========================================================================
   FICHA DE PLANETA E INTERACCIÓN CON CLIC
   ========================================================================== */
function openPlanetCard(p) {
  State.selectedPlanet = p;
  const card = document.getElementById('planet-info-card');
  const name = document.getElementById('card-planet-name');
  const dot = document.getElementById('card-color-dot');
  const dist = document.getElementById('card-dist');
  const period = document.getElementById('card-period');
  const vHel = document.getElementById('card-v-hel');

  name.textContent = (I18N[currentLang] && I18N[currentLang].planets[p.index]) ? I18N[currentLang].planets[p.index].name : p.name;
  dot.style.background = `#${p.color.toString(16).padStart(6, '0')}`;
  dist.textContent = `${(p.realDistAu !== undefined ? p.realDistAu : (p.dist / 12.5)).toFixed(2)} AU`;
  period.textContent = (I18N[currentLang] && I18N[currentLang].planets[p.index]) ? I18N[currentLang].planets[p.index].period : p.realPeriod;
  vHel.textContent = `${p.realV.toFixed(1)} km/s`;

  const eccEl = document.getElementById('card-ecc');
  if (eccEl) eccEl.textContent = (p.realEcc !== undefined ? p.realEcc : p.ecc).toFixed(3);
  const incEl = document.getElementById('card-inc');
  if (incEl) incEl.textContent = `${(p.incDeg || 0).toFixed(1)}°`;

  card.style.display = 'block';
  updatePlanetCardData(p);
}

function updatePlanetCardData(p) {
  const vGalEl = document.getElementById('card-v-gal');
  if (!vGalEl) return;
  const vH = p.realV;
  const vSun = G_SCALE.sunRealSpeedKms;
  // Composición vectorial instantánea 3D: |v_Sol + v_Planeta|
  const cosAngle = currentSunVel.dot(p.helioVelDir);
  const vGalInst = Math.sqrt(vSun * vSun + vH * vH + 2 * vSun * vH * cosAngle).toFixed(1);
  vGalEl.textContent = `${vGalInst} km/s`;
}

function closePlanetCard() {
  document.getElementById('planet-info-card').style.display = 'none';
  if (State.cameraMode === 'planet_focus') {
    setCameraMode('sun_helical');
  }
  State.selectedPlanet = null;
}

function focusCameraOnPlanet() {
  if (!State.selectedPlanet) return;
  State.cameraMode = 'planet_focus';
  controls.target.copy(State.selectedPlanet.currentPos);
  camera.position.copy(State.selectedPlanet.currentPos).add(new THREE.Vector3(12, 8, 14));
  controls.update();
}

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.ui-layer') || e.target.closest('#didactic-modal-overlay') || e.target.closest('#planet-info-card')) {
    return;
  }

  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const planetMeshes = planets.map(p => p.mesh);
  const intersects = raycaster.intersectObjects(planetMeshes);

  if (intersects.length > 0) {
    const hit = intersects[0].object;
    if (hit.userData && hit.userData.config) {
      const cfg = hit.userData.config;
      const planetObj = planets.find(p => p.name === cfg.name);
      if (planetObj) openPlanetCard(planetObj);
    }
  }
});

/* ==========================================================================
   ACTUALIZACIÓN DE ETIQUETAS 2D PROYECTADAS EN PANTALLA
   ========================================================================== */
const tempProjVec = new THREE.Vector3();
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function updateProjectedLabels() {
  if (!State.layers.labels) {
    labelsContainer.style.display = 'none';
    return;
  }
  labelsContainer.style.display = 'block';

  labelSun.worldPos.copy(currentSunPos);

  labelElements.forEach(item => {
    if (item.isNearbyStarLabel && item.starRef) {
      item.starRef.mesh.getWorldPosition(item.worldPos);
    } else if (item.isArmLabel && item.basePos) {
      item.worldPos.copy(item.basePos);
      if (milkyWayGroup.rotation.y !== 0) {
        item.worldPos.applyAxisAngle(Y_AXIS, milkyWayGroup.rotation.y);
      }
    }
    tempProjVec.copy(item.worldPos);
    tempProjVec.project(camera);

    if (tempProjVec.z < 1) {
      const x = (tempProjVec.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-(tempProjVec.y * 0.5) + 0.5) * window.innerHeight;

      if (item.isArmLabel) {
        if (!State.layers.armLabels) {
          item.el.style.opacity = '0';
        } else {
          const camDistToOrigin = camera.position.length();
          // Mostrar claramente en vistas amplias/galácticas; atenuar suavemente en zoom extremo planetario
          if (camDistToOrigin < 320 && State.cameraMode === 'sun_helical') {
            item.el.style.opacity = '0.15';
          } else {
            item.el.style.opacity = '0.95';
          }
          item.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
        }
      } else if (item.isNearbyStarLabel) {
        if (!State.layers.nearbyStars || !State.layers.nearbyStarLabels || State.cameraMode === 'sgra_focus') {
          item.el.style.opacity = '0';
        } else {
          const distToCam = camera.position.distanceTo(item.worldPos);
          item.el.style.opacity = distToCam > 550 ? '0.2' : '0.88';
          item.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -135%)`;
        }
      } else if (item.isGalaxyLabel) {
        if (!State.layers.galaxyLabels || State.cameraMode === 'sgra_focus') {
          item.el.style.opacity = '0';
        } else {
          const camDistToOrigin = camera.position.length();
          if (camDistToOrigin < 280 && State.cameraMode === 'sun_helical') {
            item.el.style.opacity = '0.12';
          } else {
            item.el.style.opacity = '0.92';
          }
          item.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -135%)`;
        }
      } else if (item === labelSgrA) {
        if (!State.layers.galaxyLabels) {
          item.el.style.opacity = '0';
        } else {
          tempProjVec.set(0, 0, 0);
          tempProjVec.project(camera);
          if (tempProjVec.z < 1) {
            const cx = (tempProjVec.x * 0.5 + 0.5) * window.innerWidth;
            const cy = (-(tempProjVec.y * 0.5) + 0.5) * window.innerHeight;
            const camDist = camera.position.length();

            // Elevar el rótulo por encima del núcleo galáctico o del anillo del agujero negro para no taparlo
            const coreRadiusWorld = (camDist < 60) ? 8.6 : 14.0;
            const fovFactor = 1.0 / (2.0 * Math.tan((camera.fov * Math.PI / 360.0)));
            const pixelRadius = (coreRadiusWorld / Math.max(camDist, 8.0)) * window.innerHeight * fovFactor;
            const extraMargin = (camDist < 60) ? 24 : 14;
            const yOffset = pixelRadius + extraMargin;
            const targetY = (camDist < 60) ? Math.max(45, cy - yOffset) : (cy - yOffset);

            item.el.style.opacity = '1';
            item.el.style.transform = `translate3d(${cx}px, ${targetY}px, 0) translate(-50%, -135%)`;
          } else {
            item.el.style.opacity = '0';
          }
        }
      } else {
        const dist = camera.position.distanceTo(item.worldPos);
        if (!State.layers.solarSystemLabels || (dist > 950 && item !== labelSun)) {
          item.el.style.opacity = '0';
        } else {
          item.el.style.opacity = '1';
          item.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -135%)`;
        }
      }
    } else {
      item.el.style.opacity = '0';
    }
  });
}

/* ==========================================================================
   BUCLE PRINCIPAL DE RENDERIZADO (60 FPS)
   ========================================================================== */
let lastTime = performance.now();
let fpsFrameCount = 0;
let fpsLastSample = lastTime;

function updateGfxStats(nowMs) {
  fpsFrameCount++;
  const elapsed = nowMs - fpsLastSample;
  if (elapsed < 500) return;
  const fps = Math.round((fpsFrameCount * 1000) / elapsed);
  fpsFrameCount = 0;
  fpsLastSample = nowMs;

  const elFps = document.getElementById('gfx-fps');
  if (elFps) elFps.textContent = `${fps} FPS`;
}

function animate(currentTime) {
  requestAnimationFrame(animate);

  const dt = Math.min((currentTime - lastTime) / 1000, 0.1);
  lastTime = currentTime;

  computeSimulationStep(dt);

  // Animación relativista del anillo EHT de Sagitario A* (sincronizada con pausa y dt)
  if (typeof sgrAEhtMaterial !== 'undefined' && typeof sgrAEhtMesh !== 'undefined') {
    if (State.isPlaying) {
      sgrAEhtMaterial.uniforms.uTime.value += dt * Math.min(State.simSpeed, 6.0);
    }
    sgrAEhtMesh.quaternion.copy(camera.quaternion);
  }
  if (typeof heliosphereWindMat !== 'undefined' && State.isPlaying) {
    heliosphereWindMat.uniforms.uTime.value += dt * Math.min(State.simSpeed, 6.0);
  }
  // Orientación y adaptación de exposición del bulbo galáctico al acercarse a Sagitario A*
  if (typeof milkyWayGroup !== 'undefined') {
    const camDistCore = camera.position.length();
    if (milkyWayGroup.userData.bulgeHaloMesh) {
      milkyWayGroup.userData.bulgeHaloMesh.quaternion.copy(camera.quaternion);
    }
    if (milkyWayGroup.userData.bulgeGlowMats) {
      const tGlow = Math.max(0.0, Math.min(1.0, (camDistCore - 48.0) / 102.0));
      const smoothGlow = tGlow * tGlow * (3.0 - 2.0 * tGlow);
      milkyWayGroup.userData.bulgeGlowMats.forEach(m => {
        m.uniforms.uOpacity.value = smoothGlow;
      });
    }
    if (milkyWayGroup.userData.bulgeStarMat) {
      const tStar = Math.max(0.0, Math.min(1.0, (camDistCore - 20.0) / 90.0));
      const smoothStar = tStar * tStar * (3.0 - 2.0 * tStar);
      milkyWayGroup.userData.bulgeStarMat.uniforms.uAlphaScale.value = 0.22 + 0.78 * smoothStar;
    }
    if (milkyWayGroup.userData.gasShaderMat) {
      const tGas = Math.max(0.0, Math.min(1.0, (camDistCore - 40.0) / 110.0));
      const smoothGas = tGas * tGas * (3.0 - 2.0 * tGas);
      milkyWayGroup.userData.gasShaderMat.uniforms.uAlphaScale.value = 0.15 + 0.85 * smoothGas;
    }
    if (milkyWayGroup.userData.dustShaderMat) {
      const tDust = Math.max(0.0, Math.min(1.0, (camDistCore - 40.0) / 110.0));
      const smoothDust = tDust * tDust * (3.0 - 2.0 * tDust);
      milkyWayGroup.userData.dustShaderMat.uniforms.uAlphaScale.value = 0.12 + 0.88 * smoothDust;
    }
  }
  if (typeof sgrALight !== 'undefined' && State.isPlaying) {
    sgrALight.intensity = 3.6 + Math.sin(sgrAEhtMaterial.uniforms.uTime.value * 3.0) * 0.4;
  }

  // Dinámica orbital 3D relativista de las estrellas S (cúmulo nuclear)
  if (typeof sStarMeta !== 'undefined' && typeof sStarGeo !== 'undefined') {
    const sStarDt = State.isPlaying ? dt * Math.min(State.simSpeed, 6.0) : 0.0;
    if (sStarDt > 0) {
      for (let i = 0; i < S_STAR_COUNT; i++) {
        const sp = sStarMeta[i];
        sp.M += sp.n * sStarDt;
        const E = solveKepler(sp.M, sp.e);
        const xPrime = sp.a * (Math.cos(E) - sp.e);
        const zPrime = sp.b * Math.sin(E);
        sStarPos[i * 3]     = xPrime * sp.Px + zPrime * sp.Qx;
        sStarPos[i * 3 + 1] = xPrime * sp.Py + zPrime * sp.Qy;
        sStarPos[i * 3 + 2] = xPrime * sp.Pz + zPrime * sp.Qz;
      }
      sStarGeo.attributes.position.needsUpdate = true;
    }
  }

  // Dinámica de materia y gas en caída relativista (acreción RIAF en espiral al horizonte)
  if (typeof infallMeta !== 'undefined' && typeof infallGeo !== 'undefined') {
    const infallDt = State.isPlaying ? dt * Math.min(State.simSpeed, 6.0) : 0.0;
    if (infallDt > 0) {
      for (let i = 0; i < INFALL_COUNT; i++) {
        const inf = infallMeta[i];
        const omega = 9.4 / Math.pow(inf.r, 1.45);
        const vRad = 0.6 + 1.75 / Math.sqrt(inf.r);
        inf.theta += omega * infallDt;
        inf.r -= vRad * infallDt;

        // Al cruzar el horizonte de sucesos (r <= 2.35), cae al agujero y reaparece fuera
        if (inf.r <= 2.35) {
          inf.r = 6.2 + Math.random() * 2.0;
          inf.theta = Math.random() * Math.PI * 2;
          inf.tilt = (Math.random() - 0.5) * 0.40;
          inf.node = Math.random() * Math.PI * 2;
        }

        const x0 = inf.r * Math.cos(inf.theta);
        const z0 = inf.r * Math.sin(inf.theta);
        const cosT = Math.cos(inf.tilt);
        const sinT = Math.sin(inf.tilt);
        const cosN = Math.cos(inf.node);
        const sinN = Math.sin(inf.node);

        infallPos[i * 3]     = x0 * cosN - (z0 * cosT) * sinN;
        infallPos[i * 3 + 1] = z0 * sinT;
        infallPos[i * 3 + 2] = x0 * sinN + (z0 * cosT) * cosN;

        const heat = Math.max(0.0, Math.min(1.0, (6.5 - inf.r) / 4.15));
        infallCol[i * 3]     = 1.0;
        infallCol[i * 3 + 1] = 0.40 + 0.58 * heat;
        infallCol[i * 3 + 2] = 0.12 + 0.78 * heat;
      }
      infallGeo.attributes.position.needsUpdate = true;
      infallGeo.attributes.color.needsUpdate = true;
    }
  }

  // Rotación axial del Sol (independiente de la tasa de refresco Hz y sincronizada con pausa)
  if (typeof sunMesh !== 'undefined' && State.isPlaying) {
    sunMesh.rotation.y += 0.15 * dt * Math.min(State.simSpeed, 8.0);
  }

  // Orientación billboard de galaxias exteriores hacia la cámara
  if (typeof externalGalaxiesList !== 'undefined') {
    for (let i = 0; i < externalGalaxiesList.length; i++) {
      externalGalaxiesList[i].quaternion.copy(camera.quaternion);
    }
  }

  updateCameraFrame();
  controls.update();

  renderer.render(scene, camera);
  updateGfxStats(currentTime);

  updateProjectedLabels();
}

/* ==========================================================================
   GESTIÓN DE EVENTOS Y CONTROLES DE LA INTERFAZ
   ========================================================================== */
function togglePlayPause() {
  State.isPlaying = !State.isPlaying;
  const btn = document.getElementById('btn-play-pause');
  const icon = document.getElementById('icon-play-pause');
  const text = document.getElementById('text-play-pause');

  if (State.isPlaying) {
    btn.classList.remove('paused');
    icon.textContent = "⏸";
    text.textContent = I18N[currentLang] ? I18N[currentLang].pause : "Pausar";
  } else {
    btn.classList.add('paused');
    icon.textContent = "▶";
    text.textContent = I18N[currentLang] ? I18N[currentLang].play : "Reanudar";
  }
}

function resetSimulationTime() {
  _resetCamOffset.subVectors(camera.position, currentSunPos);
  State.simTime = 0;
  State.earthYearsElapsed = 0;
  for (let i = 0; i < planets.length; i++) {
    planets[i].angle = planets[i].initialAngle;
  }
  clearAllTrails();
  syncSceneAtCurrentTime();

  if (State.cameraMode === 'sun_helical' || State.cameraMode === 'heliocentric_classic') {
    camera.position.copy(currentSunPos).add(_resetCamOffset);
    controls.target.copy(currentSunPos);
  } else if (State.cameraMode === 'planet_focus' && State.selectedPlanet) {
    controls.target.copy(State.selectedPlanet.currentPos);
    camera.position.copy(State.selectedPlanet.currentPos).add(new THREE.Vector3(12, 8, 14));
  }
  controls.update();
}

function updateSimSpeed(val) {
  State.simSpeed = parseFloat(val);
  document.getElementById('val-sim-speed').textContent = `${State.simSpeed.toFixed(1)}x`;
}

function updateTrailLength(val) {
  State.trailLength = parseInt(val, 10);
  document.getElementById('val-trail-len').textContent = `${State.trailLength} pts`;
}

function clearAllTrails() {
  sunTrail.reset();
  planetTrails.forEach(t => t.reset());
}

function toggleLayer(layerName, isChecked) {
  State.layers[layerName] = isChecked;

  if (layerName === 'planetTrails') {
    planetTrails.forEach(t => t.setVisible(isChecked));
  } else if (layerName === 'sunTrail') {
    sunTrail.setVisible(isChecked);
  } else if (layerName === 'galacticGrid') {
    galacticGridGroup.visible = isChecked;
  } else if (layerName === 'milkyWayArms') {
    milkyWayGroup.visible = isChecked;
  } else if (layerName === 'eclipticPlane') {
    eclipticPlaneGroup.visible = isChecked;
  } else if (layerName === 'heliosphere') {
    heliosphereGroup.visible = isChecked;
  } else if (layerName === 'nearbyStars') {
    nearbyStarsGroup.visible = isChecked;
  } else if (layerName === 'vectorsGroup' || layerName === 'earthVelocityVector' || layerName === 'earthRotAxis' || layerName === 'eclipticAxis' || layerName === 'earthPrecessionCircles' || layerName === 'velocityVector') {
    const masterOn = !!State.layers.vectorsGroup;
    const sub = document.getElementById('vectors-subtoggles');
    if (sub) sub.classList.toggle('disabled', !masterOn);
    velocityVectorGroup.visible = masterOn && !!State.layers.velocityVector;
    if (earthVelocityVectorGroup) earthVelocityVectorGroup.visible = masterOn && !!State.layers.earthVelocityVector;
    const earthObj = planets[2];
    if (earthObj && earthObj.group.userData.rotAxisGroup) {
      earthObj.group.userData.rotAxisGroup.visible = masterOn && !!State.layers.earthRotAxis;
    }
    const eclOn = masterOn && !!State.layers.eclipticAxis;
    if (eclipticNormalAxisGroup) eclipticNormalAxisGroup.visible = eclOn;
    if (earthLocalEclLine) earthLocalEclLine.visible = eclOn;
    if (earthPrecessionCirclesGroup) {
      earthPrecessionCirclesGroup.visible = masterOn && !!State.layers.earthPrecessionCircles;
    }
  } else if (layerName === 'labels') {
    labelsContainer.style.display = isChecked ? 'block' : 'none';
    const sub = document.getElementById('label-subtoggles');
    if (sub) sub.classList.toggle('disabled', !isChecked);
  } else if (layerName === 'armLabels') {
    armLabelObjects.forEach(item => {
      item.el.style.display = isChecked ? 'block' : 'none';
    });
  } else if (layerName === 'solarSystemLabels') {
    labelSun.el.style.display = isChecked ? 'block' : 'none';
    planetLabelObjects.forEach(item => {
      item.el.style.display = isChecked ? 'block' : 'none';
    });
  } else if (layerName === 'nearbyStarLabels') {
    nearbyStarLabelObjects.forEach(item => {
      item.el.style.display = isChecked ? 'block' : 'none';
    });
  } else if (layerName === 'galaxyLabels') {
    labelSgrA.el.style.display = isChecked ? 'block' : 'none';
    labelElements.forEach(item => {
      if (item.isGalaxyLabel) item.el.style.display = isChecked ? 'block' : 'none';
    });
  }
}

function updateTopNavPosition() {
  const navBar = document.getElementById('top-nav-bar');
  const hud = document.getElementById('hud-telemetry');
  if (!navBar || !hud) return;
  navBar.style.left = '15px';
  const hudOpen = !hud.classList.contains('hidden');
  if (hudOpen && !hud.classList.contains('is-user-dragged')) {
    navBar.style.top = `${hud.offsetTop + hud.offsetHeight + 8}px`;
  } else {
    navBar.style.top = '15px';
  }
}

let maxPanelZIndex = 40;
function bringPanelToFront(panel) {
  if (!panel) return;
  maxPanelZIndex++;
  panel.style.zIndex = maxPanelZIndex;
}

function resetPanelDefaultPosition(panel) {
  if (!panel) return;
  panel.classList.remove('is-user-dragged');
  panel.style.left = '';
  panel.style.top = '';
  panel.style.right = '';
  panel.style.bottom = '';
  panel.style.margin = '';
  panel.style.transform = '';
  updateTopNavPosition();
}

function initDraggablePanels() {
  const configs = [
    { panel: document.getElementById('hud-telemetry'), headerSel: '.hud-header' },
    { panel: document.getElementById('panel-controls'), headerSel: '.panel-header' }
  ];
  configs.forEach(({ panel, headerSel }) => {
    if (!panel) return;
    const header = panel.querySelector(headerSel);
    if (!header) return;

    panel.addEventListener('pointerdown', () => bringPanelToFront(panel));

    header.addEventListener('dblclick', (e) => {
      if (window.innerWidth <= 900) return;
      if (e.target.closest('button') || e.target.closest('a')) return;
      resetPanelDefaultPosition(panel);
    });

    let isDragging = false, startX = 0, startY = 0, startLeft = 0, startTop = 0;

    header.addEventListener('pointerdown', (e) => {
      if (window.innerWidth <= 900) return;
      if (e.target.closest('button') || e.target.closest('input') || e.target.closest('select') || e.target.closest('a')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const rect = panel.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startLeft = rect.left;
      startTop = rect.top;

      isDragging = true;
      document.body.classList.add('is-dragging-panel');
      panel.classList.add('is-user-dragged');
      header.setPointerCapture(e.pointerId);
      header.classList.add('is-dragging');
      bringPanelToFront(panel);

      panel.style.left = `${startLeft}px`;
      panel.style.top = `${startTop}px`;
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      panel.style.transform = 'none';
      panel.style.margin = '0';
      updateTopNavPosition();
      e.preventDefault();
    });

    header.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const maxLeft = Math.max(10, window.innerWidth - panel.offsetWidth - 10);
      const maxTop = Math.max(10, window.innerHeight - 60);
      panel.style.left = `${Math.max(10, Math.min(maxLeft, startLeft + dx))}px`;
      panel.style.top = `${Math.max(10, Math.min(maxTop, startTop + dy))}px`;
    });

    const endDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      document.body.classList.remove('is-dragging-panel');
      header.classList.remove('is-dragging');
    };
    header.addEventListener('pointerup', endDrag);
    header.addEventListener('pointercancel', endDrag);
  });
  window.addEventListener('resize', updateTopNavPosition);
  updateTopNavPosition();
}

function toggleControlPanel(forceCollapse) {
  const panel = document.getElementById('panel-controls');
  const isCollapsed = (typeof forceCollapse === 'boolean')
    ? panel.classList.toggle('collapsed', forceCollapse)
    : panel.classList.toggle('collapsed');
  document.body.classList.toggle('panel-controls-collapsed', isCollapsed);
  if (!isCollapsed) bringPanelToFront(panel);
  updateTopNavPosition();
}

function setTelemetryVisible(visible) {
  const hud = document.getElementById('hud-telemetry');
  if (visible) {
    hud.classList.remove('hidden');
    document.body.classList.remove('hud-collapsed');
    bringPanelToFront(hud);
  } else {
    hud.classList.add('hidden');
    document.body.classList.add('hud-collapsed');
  }
  updateTopNavPosition();
}

initDraggablePanels();

function toggleTelemetry() {
  const hud = document.getElementById('hud-telemetry');
  const isCurrentlyHidden = hud.classList.contains('hidden');
  setTelemetryVisible(isCurrentlyHidden);
}

function togglePresentationMode(enable) {
  if (enable) {
    document.body.classList.add('presentation-mode');
  } else {
    document.body.classList.remove('presentation-mode');
  }
}

function openDidacticModal() {
  document.getElementById('didactic-modal-overlay').classList.add('active');
}

function closeDidacticModal() {
  document.getElementById('didactic-modal-overlay').classList.remove('active');
}

document.getElementById('didactic-modal-overlay').addEventListener('click', (e) => {
  if (e.target.id === 'didactic-modal-overlay') {
    closeDidacticModal();
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlayPause();
  } else if (e.code === 'KeyR') {
    clearAllTrails();
  } else if (e.code === 'KeyP') {
    const isPresent = document.body.classList.contains('presentation-mode');
    togglePresentationMode(!isPresent);
  } else if (e.code === 'KeyI') {
    toggleTelemetry();
  } else if (e.code === 'KeyC') {
    toggleControlPanel();
  } else if (e.code === 'Escape') {
    closeDidacticModal();
    closePlanetCard();
    togglePresentationMode(false);
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  const pr = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(pr);
  if (milkyWayGroup.userData.starShaderMat) {
    milkyWayGroup.userData.starShaderMat.uniforms.uPixelRatio.value = pr;
  }
  if (milkyWayGroup.userData.bulgeStarMat) {
    milkyWayGroup.userData.bulgeStarMat.uniforms.uPixelRatio.value = pr;
  }
  if (milkyWayGroup.userData.hiiShaderMat) {
    milkyWayGroup.userData.hiiShaderMat.uniforms.uPixelRatio.value = pr;
  }
  if (milkyWayGroup.userData.gasShaderMat) {
    milkyWayGroup.userData.gasShaderMat.uniforms.uPixelRatio.value = pr;
  }
  if (milkyWayGroup.userData.dustShaderMat) {
    milkyWayGroup.userData.dustShaderMat.uniforms.uPixelRatio.value = pr;
  }
});

syncSceneAtCurrentTime();
setCameraMode('sun_helical');
initLanguage();

requestAnimationFrame(animate);
