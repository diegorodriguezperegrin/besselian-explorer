/* =========================================================================
   COSMOS MATARÓ - ESCENA 3D DEL SISTEMA SOLAR (solar_system_scene_3d.js)
   Renderizador Three.js r128 con efemérides reales, colas cometarias
   dinámicas, lunas principales, cinturones de asteroides/Kuiper, etiquetas
   2D anti-colisión, cámara inteligente, viaje en el tiempo y deep-linking.
   ========================================================================= */
(function () {
  'use strict';

  const E = window.SolarSystemEphemeris;
  const DICTS = window.SOLAR_SYSTEM_I18N;
  if (!E || !DICTS || !window.THREE) return;

  const RAD = Math.PI / 180;

  /* =====================================================================
     ESTADO DE LA APLICACIÓN
     ===================================================================== */
  const SPEED_STEPS = [
    { secPerSec: -365.25 * 86400, label: '−1 yr/s', ca: '−1 any/s', es: '−1 año/s' },
    { secPerSec: -180 * 86400,    label: '−180 d/s' },
    { secPerSec: -30 * 86400,     label: '−30 d/s' },
    { secPerSec: -7 * 86400,      label: '−7 d/s' },
    { secPerSec: -86400,          label: '−1 d/s' },
    { secPerSec: -3600,           label: '−1 h/s' },
    { secPerSec: -60,             label: '−1 min/s' },
    { secPerSec: 1,               label: null }, // 1× real
    { secPerSec: 60,              label: '+1 min/s' },
    { secPerSec: 3600,            label: '+1 h/s' },
    { secPerSec: 86400,           label: '+1 d/s' },
    { secPerSec: 7 * 86400,       label: '+7 d/s' },
    { secPerSec: 30 * 86400,      label: '+30 d/s' },
    { secPerSec: 180 * 86400,     label: '+180 d/s' },
    { secPerSec: 365.25 * 86400,  label: '+1 yr/s', ca: '+1 any/s', es: '+1 año/s' }
  ];

  const State = {
    lang: 'ca',
    scaleMode: 'compact', // 'compact' | 'true'
    planetSizeFactor: 1.0,
    selectedId: 'earth',
    followTarget: false,
    cameraPreset: 'oblique',
    isPlaying: true,
    isLive: true,
    speedIndex: 7, // 1× real
    simJd: E.dateToJd(new Date()),
    activeCategory: 'all',
    searchQuery: '',
    eventsExpanded: true,
    presentationMode: false,
    layers: {
      orbits: true,
      labels: true,
      moons: true,
      dwarfs: true,
      asteroids: true,
      comets: true,
      interstellar: true,
      spacecraft: true,
      belts: true,
      grid: true,
      zodiac: false,
      elongation: true,
      stars: true
    }
  };

  // Parámetros URL iniciales (deep-linking)
  function readInitialUrlParams() {
    try {
      const p = new URLSearchParams(window.location.search);
      const scale = p.get('scale');
      if (scale === 'true' || scale === 'compact') State.scaleMode = scale;
      const obj = p.get('obj');
      if (obj && E.getBody(obj)) State.selectedId = obj;
      const dateStr = p.get('date');
      if (dateStr) {
        const parsed = new Date(dateStr);
        if (!Number.isNaN(parsed.getTime())) {
          State.simJd = E.dateToJd(parsed);
          State.isLive = false;
          State.isPlaying = false;
        }
      }
    } catch (_) {}
  }
  readInitialUrlParams();

  function dict() {
    return DICTS[State.lang] || DICTS.ca;
  }

  function bodyName(id) {
    const d = dict();
    return (d.bodies && d.bodies[id] && d.bodies[id].name) || id;
  }

  function bodyDesc(id) {
    const d = dict();
    return (d.bodies && d.bodies[id] && d.bodies[id].desc) || '';
  }

  /* =====================================================================
     MAPEO DE COORDENADAS ECLÍPTICAS (UA) -> ESCENA THREE.JS
     +Y = Polo Norte Eclíptico, +X = Equinoccio vernal (0°)
     ===================================================================== */
  function mapRadiusAuToScene(rAu) {
    if (rAu <= 1e-7) return 0;
    if (State.scaleMode === 'true') return rAu * 10;
    return 18 * Math.pow(rAu, 0.52);
  }

  function mapHelioAuToScene(x, y, z, out) {
    const r = Math.hypot(x, y, z);
    const k = r > 1e-7 ? mapRadiusAuToScene(r) / r : 0;
    const sx = x * k;
    const sy = z * k;
    const sz = -y * k;
    if (out) {
      out.set(sx, sy, sz);
      return out;
    }
    return new THREE.Vector3(sx, sy, sz);
  }

  /* =====================================================================
     TEXTURAS PROCEDURALES + LOCALES (con fallback seguro para file:///)
     ===================================================================== */
  function createCanvasTexture(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function createSoftGlowTexture(innerHex, midHex, outerAlpha) {
    return createCanvasTexture(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, innerHex);
      g.addColorStop(0.22, midHex);
      g.addColorStop(0.55, outerAlpha);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  function createPlanetProceduralTexture(key) {
    return createCanvasTexture(512, 256, (ctx, w, h) => {
      if (key === 'sun') {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#f59e0b');
        g.addColorStop(0.5, '#fef08a');
        g.addColorStop(1, '#ea580c');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 420; i++) {
          const x = Math.random() * w;
          const y = Math.random() * h;
          const r = 2 + Math.random() * 14;
          ctx.fillStyle = Math.random() > 0.35 ? 'rgba(255,250,200,0.22)' : 'rgba(217,119,6,0.28)';
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (key === 'mercury') {
        ctx.fillStyle = '#8b857e';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 240; i++) {
          const x = Math.random() * w, y = Math.random() * h, r = 1.5 + Math.random() * 9;
          ctx.fillStyle = Math.random() > 0.5 ? 'rgba(190,185,178,0.25)' : 'rgba(70,66,62,0.35)';
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (key === 'venus') {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#d6b47c');
        g.addColorStop(0.3, '#e8cfa0');
        g.addColorStop(0.5, '#c99f62');
        g.addColorStop(0.8, '#e3c898');
        g.addColorStop(1, '#b8945e');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 6) {
          ctx.fillStyle = `rgba(255,244,214,${0.04 + Math.random() * 0.08})`;
          ctx.fillRect(0, y, w, 3 + Math.random() * 4);
        }
      } else if (key === 'earth') {
        ctx.fillStyle = '#144272';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#2d6a4f';
        for (let i = 0; i < 24; i++) {
          ctx.beginPath();
          ctx.ellipse(Math.random() * w, 40 + Math.random() * (h - 80), 22 + Math.random() * 45, 14 + Math.random() * 28, Math.random() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0, 0, w, 16);
        ctx.fillRect(0, h - 16, w, 16);
      } else if (key === 'mars') {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#e5d4c5');
        g.addColorStop(0.08, '#b55a36');
        g.addColorStop(0.5, '#c8603a');
        g.addColorStop(0.92, '#a84a2e');
        g.addColorStop(1, '#e8dfd8');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) {
          ctx.fillStyle = Math.random() > 0.5 ? 'rgba(92,38,24,0.28)' : 'rgba(220,140,95,0.22)';
          ctx.beginPath();
          ctx.ellipse(Math.random() * w, 20 + Math.random() * (h - 40), 6 + Math.random() * 28, 4 + Math.random() * 14, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (key === 'jupiter' || key === 'saturn') {
        const bands = key === 'jupiter'
          ? ['#d8cab8', '#b87d52', '#e8dcc8', '#c68a5c', '#efe5d8', '#a86440', '#dfceb8', '#b4744c', '#d5c6b0']
          : ['#e8d8b0', '#d8c292', '#f2e6c8', '#cbb17d', '#e6d4a8', '#bfa372', '#ede0be', '#cfb583', '#dfd0a6'];
        bands.forEach((col, idx) => {
          const y0 = (idx / bands.length) * h;
          const bh = h / bands.length + 2;
          ctx.fillStyle = col;
          ctx.fillRect(0, y0, w, bh);
        });
        for (let y = 0; y < h; y += 3) {
          ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
          ctx.fillRect(0, y, w, 2);
        }
        if (key === 'jupiter') {
          ctx.fillStyle = '#b94c32';
          ctx.beginPath();
          ctx.ellipse(w * 0.35, h * 0.62, 26, 13, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (key === 'uranus') {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#9be8e4');
        g.addColorStop(0.5, '#68d0cc');
        g.addColorStop(1, '#84dcd8');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      } else if (key === 'neptune') {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#2a4fb8');
        g.addColorStop(0.45, '#3b6ef0');
        g.addColorStop(0.55, '#2543a0');
        g.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 8) {
          ctx.fillStyle = 'rgba(147,197,253,0.12)';
          ctx.fillRect(0, y, w, 3);
        }
      } else if (key === 'pluto') {
        ctx.fillStyle = '#b89478';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#e7d8c9';
        ctx.beginPath();
        ctx.ellipse(w * 0.52, h * 0.52, 46, 36, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6c4230';
        ctx.beginPath();
        ctx.ellipse(w * 0.28, h * 0.62, 58, 22, 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(0, 0, w, h);
      }
    });
  }

  function createSaturnRingsTexture() {
    return createCanvasTexture(512, 32, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      for (let x = 0; x < w; x++) {
        const t = x / w; // 0 interior -> 1 exterior
        let alpha = 0;
        let col = '226, 206, 168';
        if (t < 0.08) {
          alpha = t * 1.2;
          col = '160, 145, 125';
        } else if (t < 0.22) {
          alpha = 0.22 + 0.12 * Math.sin(t * 90);
          col = '186, 170, 142';
        } else if (t < 0.58) {
          alpha = 0.72 + 0.18 * Math.sin(t * 140) * Math.cos(t * 53);
          col = '234, 214, 174';
        } else if (t < 0.66) {
          alpha = 0.05; // División de Cassini
          col = '120, 110, 95';
        } else if (t < 0.96) {
          alpha = 0.55 + 0.14 * Math.sin(t * 120);
          col = '212, 196, 164';
        } else {
          alpha = Math.max(0, (1 - t) * 12);
        }
        ctx.fillStyle = `rgba(${col}, ${Math.min(0.95, Math.max(0, alpha)).toFixed(3)})`;
        ctx.fillRect(x, 0, 1, h);
      }
    });
  }

  function createRingGeometry(innerR, outerR, segments) {
    const geo = new THREE.RingGeometry(innerR, outerR, segments, 1);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const dist = Math.hypot(vx, vy);
      uv.setXY(i, (dist - innerR) / (outerR - innerR), 0.5);
    }
    return geo;
  }

  const textureLoader = new THREE.TextureLoader();
  function loadLocalTexture(url, fallbackTex, targetMat, prop) {
    textureLoader.load(
      url,
      (tex) => {
        if (targetMat) {
          targetMat[prop || 'map'] = tex;
          targetMat.needsUpdate = true;
        }
      },
      undefined,
      () => {
        if (fallbackTex && targetMat) {
          targetMat[prop || 'map'] = fallbackTex;
          targetMat.needsUpdate = true;
        }
      }
    );
  }

  /* =====================================================================
     INICIALIZACIÓN DE THREE.JS
     ===================================================================== */
  const canvasHost = document.getElementById('webgl-canvas');
  const labelsHost = document.getElementById('labels-container');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03060f);

  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.005, 50000);
  camera.position.set(0, 75, 130);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    logarithmicDepthBuffer: true
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  canvasHost.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 0.04;
  controls.maxDistance = 6000;

  // Iluminación
  const ambientLight = new THREE.AmbientLight(0x3b4860, 0.52);
  scene.add(ambientLight);

  const sunPointLight = new THREE.PointLight(0xfff6e5, 2.35, 0, 0);
  sunPointLight.position.set(0, 0, 0);
  scene.add(sunPointLight);

  const softDotTex = createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0.08)');
  const sunGlowTex = createSoftGlowTexture('rgba(255,248,200,1)', 'rgba(251,191,36,0.55)', 'rgba(249,115,22,0.12)');
  const cometComaTex = createSoftGlowTexture('rgba(224,242,254,1)', 'rgba(56,189,248,0.55)', 'rgba(14,165,233,0.06)');

  /* =====================================================================
     FONDO ESTELAR + VÍA LÁCTEA SUTIL
     ===================================================================== */
  const starGroup = new THREE.Group();
  scene.add(starGroup);
  (function buildStarfield() {
    const count = 3600;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color(0xcad7ff),
      new THREE.Color(0xffffff),
      new THREE.Color(0xfff4d6),
      new THREE.Color(0xffd2a1),
      new THREE.Color(0x9bb8ff)
    ];
    for (let i = 0; i < count; i++) {
      const inBand = i < 1200;
      const u = Math.random();
      const v = Math.random();
      const lon = u * Math.PI * 2;
      let lat = Math.acos(2 * v - 1) - Math.PI / 2;
      if (inBand) {
        lat = (Math.random() - 0.5) * 0.28 + (Math.random() - 0.5) * 0.16;
      }
      const R = 14000;
      let x = R * Math.cos(lat) * Math.cos(lon);
      let y = R * Math.sin(lat);
      let z = R * Math.cos(lat) * Math.sin(lon);
      if (inBand) {
        // Inclinar plano galáctico ~60° respecto a eclíptica
        const tilt = 60.2 * RAD;
        const ny = y * Math.cos(tilt) - z * Math.sin(tilt);
        const nz = y * Math.sin(tilt) + z * Math.cos(tilt);
        y = ny;
        z = nz;
      }
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      const c = palette[i % palette.length];
      const bright = inBand ? 0.55 + Math.random() * 0.45 : 0.45 + Math.random() * 0.55;
      colors[i * 3] = c.r * bright;
      colors[i * 3 + 1] = c.g * bright;
      colors[i * 3 + 2] = c.b * bright;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 26,
      sizeAttenuation: true,
      map: softDotTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    starGroup.add(new THREE.Points(geo, mat));
  })();

  /* =====================================================================
     REJILLA ECLÍPTICA (UA) Y CÍRCULO ZODIACAL
     ===================================================================== */
  const AU_RINGS = [1, 2, 5, 10, 20, 30, 50];
  const gridGroup = new THREE.Group();
  scene.add(gridGroup);
  const auRingLabels = []; // { au, el }

  const zodiacGroup = new THREE.Group();
  zodiacGroup.visible = State.layers.zodiac;
  scene.add(zodiacGroup);
  const zodiacLabels = []; // { code, el }
  const ZODIAC_CODES = ['ari', 'tau', 'gem', 'cnc', 'leo', 'vir', 'lib', 'sco', 'sgr', 'cap', 'aqr', 'psc'];

  function rebuildGridAndZodiac() {
    while (gridGroup.children.length) {
      const ch = gridGroup.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) ch.material.dispose();
    }
    while (zodiacGroup.children.length) {
      const ch = zodiacGroup.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) ch.material.dispose();
    }

    const ringMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.42 });
    const ringMatMajor = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.3 });

    AU_RINGS.forEach((au) => {
      const R = mapRadiusAuToScene(au);
      const pts = [];
      for (let i = 0; i <= 128; i++) {
        const a = (i / 128) * Math.PI * 2;
        pts.push(new THREE.Vector3(R * Math.cos(a), 0, -R * Math.sin(a)));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      gridGroup.add(new THREE.Line(geo, au === 1 || au === 30 ? ringMatMajor : ringMat));
    });

    const maxR = mapRadiusAuToScene(50);
    const spokeMat = new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.55 });
    const vernalMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 });
    for (let deg = 0; deg < 360; deg += 30) {
      const a = deg * RAD;
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(maxR * Math.cos(a), 0, -maxR * Math.sin(a))
      ]);
      gridGroup.add(new THREE.Line(geo, deg === 0 ? vernalMat : spokeMat));
    }

    // Círculo zodiacal exterior
    const zR = mapRadiusAuToScene(58);
    const zPts = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      zPts.push(new THREE.Vector3(zR * Math.cos(a), 0, -zR * Math.sin(a)));
    }
    zodiacGroup.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(zPts),
      new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.35 })
    ));
    const zSpokeMat = new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.18 });
    for (let i = 0; i < 12; i++) {
      const a = (i * 30) * RAD;
      zodiacGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(zR * 0.92 * Math.cos(a), 0, -zR * 0.92 * Math.sin(a)),
          new THREE.Vector3(zR * Math.cos(a), 0, -zR * Math.sin(a))
        ]),
        zSpokeMat
      ));
    }
  }

  /* =====================================================================
     CINTURÓN DE ASTEROIDES Y CINTURÓN DE KUIPER
     ===================================================================== */
  const beltsGroup = new THREE.Group();
  scene.add(beltsGroup);
  let asteroidBeltData = null;
  let kuiperBeltData = null;

  function generateBeltSeeds(count, rMin, rMax, zSpread) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        r: rMin + Math.pow(Math.random(), 0.95) * (rMax - rMin),
        ang: Math.random() * Math.PI * 2,
        z: (Math.random() - 0.5) * 2 * zSpread
      });
    }
    return arr;
  }

  function buildBelts() {
    while (beltsGroup.children.length) {
      const ch = beltsGroup.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) ch.material.dispose();
    }
    if (!asteroidBeltData) asteroidBeltData = generateBeltSeeds(1800, 2.15, 3.25, 0.28);
    if (!kuiperBeltData) kuiperBeltData = generateBeltSeeds(1400, 30.5, 48.0, 4.2);

    const makeBelt = (seeds, colorHex, opacity, size) => {
      const pos = new Float32Array(seeds.length * 3);
      const tmp = new THREE.Vector3();
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        mapHelioAuToScene(s.r * Math.cos(s.ang), s.r * Math.sin(s.ang), s.z, tmp);
        pos[i * 3] = tmp.x;
        pos[i * 3 + 1] = tmp.y;
        pos[i * 3 + 2] = tmp.z;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color: colorHex,
        size,
        sizeAttenuation: true,
        map: softDotTex,
        transparent: true,
        opacity,
        depthWrite: false
      });
      return new THREE.Points(geo, mat);
    };

    beltsGroup.add(makeBelt(asteroidBeltData, 0xb8b2a6, 0.55, 0.55));
    beltsGroup.add(makeBelt(kuiperBeltData, 0x7dd3fc, 0.42, 0.95));
  }

  /* =====================================================================
     CUERPOS CELESTES, ÓRBITAS, COLAS Y LUNAS
     ===================================================================== */
  const bodyGroups = {};   // id -> THREE.Group (posicionada en escena)
  const bodyMeshes = {};   // id -> malla clickable (para raycast y escala)
  const bodyHitMeshes = []; // mallas para raycast
  const bodyOrbits = {};   // id -> THREE.Line
  const bodyLabels = {};   // id -> HTMLElement
  const cometTails = {};   // id -> { dust, ion, coma }
  const planetMoons = {};  // parentId -> [{ id, mesh, orbitLine }]
  const bodySpinMeshes = {}; // id -> malla con rotación axial
  const bodyCloudMeshes = {}; // id -> capa nubes

  function baseVisualRadius(body) {
    if (body.id === 'sun') return 3.2;
    if (body.category === 'planet') {
      const map = {
        mercury: 0.42, venus: 0.62, earth: 0.68, mars: 0.48,
        jupiter: 1.85, saturn: 1.55, uranus: 1.05, neptune: 1.02
      };
      return map[body.id] || 0.65;
    }
    if (body.category === 'dwarf') return body.id === 'pluto' ? 0.36 : 0.28;
    if (body.category === 'comet') return 0.22;
    if (body.category === 'interstellar') return 0.26;
    if (body.category === 'spacecraft') return 0.24;
    return 0.22;
  }

  function createCometTailMesh(colorHex, length, width, opacity) {
    // Cono apuntando hacia +Y desde el origen (vértice en 0 -> se abre hacia +Y)
    const geo = new THREE.CylinderGeometry(width * 1.4, width * 0.14, length, 10, 1, true);
    geo.translate(0, length / 2, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    return new THREE.Mesh(geo, mat);
  }

  function buildBodies() {
    E.BODIES.forEach((body) => {
      const group = new THREE.Group();
      group.userData.bodyId = body.id;
      scene.add(group);
      bodyGroups[body.id] = group;

      const rVis = baseVisualRadius(body);
      let mainMesh = null;

      if (body.id === 'sun') {
        const sunTex = createPlanetProceduralTexture('sun');
        const mat = new THREE.MeshBasicMaterial({ map: sunTex });
        mainMesh = new THREE.Mesh(new THREE.SphereGeometry(rVis, 40, 28), mat);
        group.add(mainMesh);
        bodySpinMeshes.sun = mainMesh;

        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: sunGlowTex,
          color: 0xffd166,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }));
        glow.scale.set(rVis * 6.2, rVis * 6.2, 1);
        group.add(glow);
        group.userData.glow = glow;
      } else if (body.category === 'planet' || body.id === 'pluto') {
        const tiltGroup = new THREE.Group();
        tiltGroup.rotation.z = (body.axialTiltDeg || 0) * RAD;
        group.add(tiltGroup);

        const fallbackTex = createPlanetProceduralTexture(body.textureKey || body.id);
        const mat = new THREE.MeshStandardMaterial({
          map: fallbackTex,
          roughness: body.id === 'earth' ? 0.65 : 0.85,
          metalness: 0.05
        });

        if (body.id === 'earth') {
          loadLocalTexture('earth_topo_2048.jpg', fallbackTex, mat, 'map');
        } else if (body.id === 'jupiter') {
          loadLocalTexture('jupiter_map_cassini.jpg', fallbackTex, mat, 'map');
        }

        const sphere = new THREE.Mesh(new THREE.SphereGeometry(rVis, 36, 24), mat);
        if (body.oblateness) sphere.scale.set(1, body.oblateness, 1);
        tiltGroup.add(sphere);
        bodySpinMeshes[body.id] = sphere;
        mainMesh = tiltGroup;

        if (body.id === 'earth') {
          const cloudMat = new THREE.MeshStandardMaterial({
            transparent: true,
            opacity: 0.38,
            depthWrite: false
          });
          const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(rVis * 1.022, 32, 20), cloudMat);
          tiltGroup.add(cloudMesh);
          bodyCloudMeshes.earth = cloudMesh;
          loadLocalTexture('earth_clouds_1024.png', null, cloudMat, 'map');

          const atmo = new THREE.Mesh(
            new THREE.SphereGeometry(rVis * 1.08, 28, 20),
            new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.16,
              blending: THREE.AdditiveBlending,
              side: THREE.BackSide,
              depthWrite: false
            })
          );
          tiltGroup.add(atmo);
        }

        if (body.hasRings === 'saturn') {
          const ringGeo = createRingGeometry(rVis * 1.24, rVis * 2.28, 96);
          const ringMat = new THREE.MeshBasicMaterial({
            map: createSaturnRingsTexture(),
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
            depthWrite: false
          });
          const ringMesh = new THREE.Mesh(ringGeo, ringMat);
          ringMesh.rotation.x = Math.PI / 2;
          tiltGroup.add(ringMesh);
        } else if (body.hasRings === 'uranus') {
          const ringGeo = createRingGeometry(rVis * 1.48, rVis * 1.88, 64);
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0x99f6e4,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
            depthWrite: false
          });
          const ringMesh = new THREE.Mesh(ringGeo, ringMat);
          ringMesh.rotation.x = Math.PI / 2;
          tiltGroup.add(ringMesh);
        }
      } else if (body.category === 'comet') {
        const nuc = new THREE.Mesh(
          new THREE.IcosahedronGeometry(rVis, 1),
          new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
        );
        group.add(nuc);
        mainMesh = nuc;

        const coma = new THREE.Sprite(new THREE.SpriteMaterial({
          map: cometComaTex,
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }));
        coma.scale.set(rVis * 7, rVis * 7, 1);
        group.add(coma);

        const dust = createCometTailMesh(0xfef3c7, 5.5, 0.52, 0.36);
        const ion = createCometTailMesh(0x38bdf8, 8.2, 0.26, 0.42);
        group.add(dust);
        group.add(ion);
        cometTails[body.id] = { dust, ion, coma };
      } else if (body.category === 'interstellar') {
        mainMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(rVis * 1.15, 0),
          new THREE.MeshBasicMaterial({ color: body.color })
        );
        group.add(mainMesh);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: cometComaTex,
          color: body.color,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }));
        halo.scale.set(rVis * 6, rVis * 6, 1);
        group.add(halo);
      } else if (body.category === 'spacecraft') {
        mainMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(rVis, 0),
          new THREE.MeshBasicMaterial({ color: body.color })
        );
        group.add(mainMesh);
        const beacon = new THREE.Sprite(new THREE.SpriteMaterial({
          map: softDotTex,
          color: body.color,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }));
        beacon.scale.set(rVis * 5, rVis * 5, 1);
        group.add(beacon);
      } else {
        // Planeta enano o asteroide
        mainMesh = new THREE.Mesh(
          new THREE.IcosahedronGeometry(rVis, 0),
          new THREE.MeshStandardMaterial({ color: body.color, roughness: 0.9, metalness: 0.1 })
        );
        group.add(mainMesh);
      }

      // Hit sphere invisible para facilitar clic en cuerpos pequeños
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(rVis * 2.2, 0.75), 10, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData.bodyId = body.id;
      group.add(hitMesh);
      bodyHitMeshes.push(hitMesh);

      bodyMeshes[body.id] = mainMesh;

      // Órbita
      if (body.id !== 'sun' && body.orbitType !== 'l2') {
        const lineMat = new THREE.LineBasicMaterial({
          color: body.color,
          transparent: true,
          opacity: body.category === 'planet' ? 0.42 : (body.category === 'interstellar' ? 0.52 : 0.24)
        });
        const line = new THREE.Line(new THREE.BufferGeometry(), lineMat);
        line.userData.bodyId = body.id;
        scene.add(line);
        bodyOrbits[body.id] = line;
      }

      // Etiqueta 2D proyectada
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `ss-label ss-label--${body.category}`;
      el.innerHTML = `<span class="ss-label--dot" style="background:${body.color};color:${body.color};"></span><span class="ss-label-text"></span>`;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectBody(body.id, { openTab: true, fly: false });
      });
      el.addEventListener('dblclick', (ev) => {
        ev.stopPropagation();
        selectBody(body.id, { openTab: true, fly: true });
      });
      labelsHost.appendChild(el);
      bodyLabels[body.id] = el;
    });

    // Lunas principales (Tierra, Júpiter, Saturno)
    ['earth', 'jupiter', 'saturn'].forEach((parentId) => {
      const parentGroup = bodyGroups[parentId];
      const moons = E.getMajorMoons(parentId, State.simJd);
      const rParent = baseVisualRadius(E.getBody(parentId));
      planetMoons[parentId] = moons.map((m) => {
        const orbPts = [];
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          orbPts.push(new THREE.Vector3(m.dist * rParent * Math.cos(a), 0, -m.dist * rParent * Math.sin(a)));
        }
        const orbitLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(orbPts),
          new THREE.LineBasicMaterial({ color: m.color, transparent: true, opacity: 0.25 })
        );
        parentGroup.add(orbitLine);

        const mMat = new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.9 });
        if (m.id === 'moon') {
          loadLocalTexture('moon_topo_2048.jpg', null, mMat, 'map');
        }
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(rParent * m.relRadius, 18, 12), mMat);
        parentGroup.add(mesh);
        return { id: m.id, mesh, orbitLine, dist: m.dist };
      });
    });

    // Etiquetas de anillos UA y zodiaco
    AU_RINGS.forEach((au) => {
      const el = document.createElement('span');
      el.className = 'ss-label ss-label--au-ring';
      labelsHost.appendChild(el);
      auRingLabels.push({ au, el });
    });

    ZODIAC_CODES.forEach((code, idx) => {
      const el = document.createElement('span');
      el.className = 'ss-label ss-label--au-ring';
      el.style.color = 'rgba(192,132,252,0.72)';
      labelsHost.appendChild(el);
      zodiacLabels.push({ code, lonDeg: idx * 30 + 15, el });
    });
  }

  function rebuildOrbits() {
    E.BODIES.forEach((body) => {
      const line = bodyOrbits[body.id];
      if (!line) return;
      const pts = E.sampleOrbitPoints(body.id, State.simJd, body.category === 'planet' ? 180 : 160);
      const scenePts = pts.map((p) => mapHelioAuToScene(p.x, p.y, p.z));
      line.geometry.dispose();
      line.geometry = new THREE.BufferGeometry().setFromPoints(scenePts);
    });
  }

  /* =====================================================================
     OVERLAYS DEL OBJETO SELECCIONADO: NODOS, ÁPSIDES, LÍNEA VERTICAL Y ELONGACIÓN
     ===================================================================== */
  const overlayGroup = new THREE.Group();
  scene.add(overlayGroup);

  const dropLine = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineDashedMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, dashSize: 0.6, gapSize: 0.45 })
  );
  overlayGroup.add(dropLine);

  const elongSunEarthLine = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.48 })
  );
  const elongEarthTargetLine = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.62 })
  );
  overlayGroup.add(elongSunEarthLine);
  overlayGroup.add(elongEarthTargetLine);

  const nodeMarkers = {};
  const nodeLabels = {};
  [
    { key: 'perihelion', color: 0xfacc15, cls: 'ss-label ss-label--node' },
    { key: 'aphelion',   color: 0xf59e0b, cls: 'ss-label ss-label--node' },
    { key: 'ascNode',    color: 0x34d399, cls: 'ss-label ss-label--node ss-label--node-asc' },
    { key: 'descNode',   color: 0xfb7185, cls: 'ss-label ss-label--node ss-label--node-desc' }
  ].forEach((def) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 8),
      new THREE.MeshBasicMaterial({ color: def.color })
    );
    m.visible = false;
    overlayGroup.add(m);
    nodeMarkers[def.key] = m;

    const el = document.createElement('span');
    el.className = def.cls;
    el.style.display = 'none';
    labelsHost.appendChild(el);
    nodeLabels[def.key] = el;
  });

  /* =====================================================================
     ACTUALIZACIÓN DE VISIBILIDAD DE CAPAS
     ===================================================================== */
  function isCategoryVisible(cat) {
    if (cat === 'star' || cat === 'planet') return true;
    if (cat === 'dwarf') return State.layers.dwarfs;
    if (cat === 'asteroid') return State.layers.asteroids;
    if (cat === 'comet') return State.layers.comets;
    if (cat === 'interstellar') return State.layers.interstellar;
    if (cat === 'spacecraft') return State.layers.spacecraft;
    return true;
  }

  function applyLayerVisibility() {
    starGroup.visible = State.layers.stars;
    gridGroup.visible = State.layers.grid;
    zodiacGroup.visible = State.layers.zodiac;
    beltsGroup.visible = State.layers.belts;

    E.BODIES.forEach((body) => {
      const catVis = isCategoryVisible(body.category) || body.id === State.selectedId;
      bodyGroups[body.id].visible = catVis;

      const line = bodyOrbits[body.id];
      if (line) {
        const isSel = body.id === State.selectedId;
        line.visible = catVis && (State.layers.orbits || isSel);
        line.material.opacity = isSel
          ? 0.92
          : (body.category === 'planet' ? 0.36 : (body.category === 'interstellar' ? 0.45 : 0.2));
      }

      if (cometTails[body.id]) {
        cometTails[body.id].dust.visible = State.layers.comets && catVis;
        cometTails[body.id].ion.visible = State.layers.comets && catVis;
        cometTails[body.id].coma.visible = State.layers.comets && catVis;
      }

      if (planetMoons[body.id]) {
        planetMoons[body.id].forEach((m) => {
          m.mesh.visible = State.layers.moons;
          m.orbitLine.visible = State.layers.moons;
        });
      }
    });
  }

  /* =====================================================================
     ACTUALIZACIÓN POR FRAME DE POSICIONES, COLAS, ESCALA ADAPTATIVA Y ETIQUETAS
     ===================================================================== */
  const _tmpVec = new THREE.Vector3();
  const _tmpAntiSun = new THREE.Vector3();
  const _upY = new THREE.Vector3(0, 1, 0);
  const _projVec = new THREE.Vector3();
  const _prevTargetWorld = new THREE.Vector3();
  let _hasPrevTarget = false;

  // Transición suave de cámara
  let camAnim = null;

  function startCameraTransition(goalPos, goalTarget, durationMs) {
    camAnim = {
      startTime: performance.now(),
      duration: durationMs || 700,
      fromPos: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPos: goalPos.clone(),
      toTarget: goalTarget.clone()
    };
  }

  function updateBodyPositions(dtSec) {
    // 1. Posicionar cada cuerpo
    const positions = {};
    E.BODIES.forEach((body) => {
      const h = E.getHelioPosition(body.id, State.simJd);
      positions[body.id] = h;
      const g = bodyGroups[body.id];
      mapHelioAuToScene(h.x, h.y, h.z, g.position);

      // Rotación axial sutil
      const spinMesh = bodySpinMeshes[body.id];
      if (spinMesh && body.rotPeriodHours) {
        const dir = body.rotPeriodHours < 0 ? -1 : 1;
        spinMesh.rotation.y += dtSec * dir * (body.id === 'sun' ? 0.08 : 0.28);
      }
      if (bodyCloudMeshes.earth) {
        bodyCloudMeshes.earth.rotation.y += dtSec * 0.34;
      }

      // Escala adaptativa según distancia cámara-cuerpo para que los planetas nunca desaparezcan
      if (body.id !== 'sun') {
        const camDist = camera.position.distanceTo(g.position);
        const rVis = baseVisualRadius(body);
        const adaptiveMin = (body.category === 'planet' ? 0.011 : 0.0065) * camDist;
        const desiredScale = Math.max(State.planetSizeFactor, (adaptiveMin / rVis) * (0.65 + 0.35 * State.planetSizeFactor));
        const maxScale = body.category === 'planet' ? 5.2 : 3.6;
        const s = Math.min(maxScale, Math.max(0.25, desiredScale));
        g.scale.setScalar(s);
      } else {
        const sunScale = Math.max(0.45, Math.min(2.0, State.planetSizeFactor * 0.9));
        g.scale.setScalar(sunScale);
      }

      // Colas cometarias orientadas en dirección antisolar
      const tail = cometTails[body.id];
      if (tail && h.r > 1e-4) {
        _tmpAntiSun.copy(g.position).normalize();
        const strength = h.r < 6.0 ? Math.min(1.0, Math.pow(1.0 / Math.max(0.22, h.r), 1.05)) : 0.0;
        const invScale = 1 / Math.max(0.25, g.scale.x);
        const tailLenFactor = strength * (State.scaleMode === 'true' ? 1.8 : 1.0) * invScale;
        if (strength > 0.04) {
          tail.dust.visible = State.layers.comets && isCategoryVisible(body.category);
          tail.ion.visible = State.layers.comets && isCategoryVisible(body.category);
          tail.dust.quaternion.setFromUnitVectors(_upY, _tmpAntiSun);
          tail.ion.quaternion.setFromUnitVectors(_upY, _tmpAntiSun);
          tail.dust.scale.set(1 * invScale, Math.max(0.2, tailLenFactor * 1.15), 1 * invScale);
          tail.ion.scale.set(1 * invScale, Math.max(0.25, tailLenFactor * 1.45), 1 * invScale);
          tail.dust.material.opacity = Math.min(0.45, 0.42 * strength);
          tail.ion.material.opacity = Math.min(0.55, 0.50 * strength);
        } else {
          tail.dust.visible = false;
          tail.ion.visible = false;
        }
      }

      // Lunas principales
      if (planetMoons[body.id] && State.layers.moons) {
        const rParent = baseVisualRadius(body);
        const moons = E.getMajorMoons(body.id, State.simJd);
        planetMoons[body.id].forEach((mObj, idx) => {
          const m = moons[idx];
          if (m) {
            mObj.mesh.position.set(m.x * rParent, m.z * rParent, -m.y * rParent);
          }
        });
      }
    });

    // 2. Overlays del objeto seleccionado
    const selPos = positions[State.selectedId];
    const selGroup = bodyGroups[State.selectedId];
    if (selPos && selGroup && State.selectedId !== 'sun') {
      // Línea vertical al plano eclíptico
      if (Math.abs(selGroup.position.y) > 0.15) {
        dropLine.visible = true;
        dropLine.geometry.dispose();
        dropLine.geometry = new THREE.BufferGeometry().setFromPoints([
          selGroup.position.clone(),
          new THREE.Vector3(selGroup.position.x, 0, selGroup.position.z)
        ]);
        dropLine.computeLineDistances();
      } else {
        dropLine.visible = false;
      }

      // Líneas de elongación Sol–Tierra–Objetivo
      if (State.layers.elongation && State.selectedId !== 'earth') {
        const earthPos = bodyGroups.earth.position;
        elongSunEarthLine.visible = true;
        elongEarthTargetLine.visible = true;
        elongSunEarthLine.geometry.dispose();
        elongSunEarthLine.geometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          earthPos.clone()
        ]);
        elongEarthTargetLine.geometry.dispose();
        elongEarthTargetLine.geometry = new THREE.BufferGeometry().setFromPoints([
          earthPos.clone(),
          selGroup.position.clone()
        ]);
      } else {
        elongSunEarthLine.visible = false;
        elongEarthTargetLine.visible = false;
      }
    } else {
      dropLine.visible = false;
      elongSunEarthLine.visible = false;
      elongEarthTargetLine.visible = false;
    }

    // Nodos y ápsides del seleccionado
    const apsides = State.selectedId !== 'sun' ? E.getOrbitNodesAndApsides(State.selectedId, State.simJd) : null;
    ['perihelion', 'aphelion', 'ascNode', 'descNode'].forEach((key) => {
      const m = nodeMarkers[key];
      const lbl = nodeLabels[key];
      const pt = apsides ? apsides[key] : null;
      if (pt) {
        mapHelioAuToScene(pt.x, pt.y, pt.z, m.position);
        const cd = camera.position.distanceTo(m.position);
        m.scale.setScalar(Math.min(4.0, Math.max(0.45, cd * 0.012)));
        m.visible = true;
      } else {
        m.visible = false;
        lbl.style.display = 'none';
      }
    });

    // 3. Modo seguimiento
    if (State.followTarget && selGroup && !camAnim) {
      if (_hasPrevTarget) {
        const delta = _tmpVec.copy(selGroup.position).sub(_prevTargetWorld);
        camera.position.add(delta);
        controls.target.add(delta);
      }
      _prevTargetWorld.copy(selGroup.position);
      _hasPrevTarget = true;
    } else if (selGroup) {
      _prevTargetWorld.copy(selGroup.position);
      _hasPrevTarget = false;
    }
  }

  /* =====================================================================
     PROYECCIÓN DE ETIQUETAS 2D CON ANTI-COLISIÓN
     ===================================================================== */
  function projectToScreen(worldPos, w, h) {
    _projVec.copy(worldPos).project(camera);
    if (_projVec.z < -1 || _projVec.z > 1) return null;
    const x = (_projVec.x * 0.5 + 0.5) * w;
    const y = (-_projVec.y * 0.5 + 0.5) * h;
    if (x < -80 || x > w + 80 || y < -40 || y > h + 40) return null;
    return { x, y };
  }

  function updateLabels2D() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const showLabels = State.layers.labels && !State.presentationMode;
    const placedBoxes = [];

    const candidates = E.BODIES.map((b) => ({
      body: b,
      prio: b.id === State.selectedId ? 1000 : (b.priority || 10)
    })).sort((a, b) => b.prio - a.prio);

    candidates.forEach(({ body }) => {
      const el = bodyLabels[body.id];
      const visible = showLabels && bodyGroups[body.id].visible;
      if (!visible) {
        el.style.display = 'none';
        return;
      }
      const p = projectToScreen(bodyGroups[body.id].position, w, h);
      if (!p) {
        el.style.display = 'none';
        return;
      }
      const isSel = body.id === State.selectedId;
      el.classList.toggle('ss-label--selected', isSel);
      const txtSpan = el.querySelector('.ss-label-text');
      const nameStr = bodyName(body.id);
      if (txtSpan.textContent !== nameStr) txtSpan.textContent = nameStr;

      const bw = Math.max(46, nameStr.length * 6.8 + 18);
      const bh = 18;
      const box = { x1: p.x - bw / 2, y1: p.y - 26, x2: p.x + bw / 2, y2: p.y - 26 + bh };

      if (!isSel) {
        const collides = placedBoxes.some((b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2));
        if (collides) {
          el.style.display = 'none';
          return;
        }
      }
      placedBoxes.push(box);
      el.style.display = 'block';
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -135%)`;
    });

    // Etiquetas de anillos UA
    const unitAu = dict().unitAU || 'UA';
    auRingLabels.forEach((item) => {
      if (!State.layers.grid || !State.layers.labels || State.presentationMode) {
        item.el.style.display = 'none';
        return;
      }
      const R = mapRadiusAuToScene(item.au);
      const p = projectToScreen(_tmpVec.set(R, 0, 0), w, h);
      if (!p) {
        item.el.style.display = 'none';
        return;
      }
      item.el.textContent = `${item.au} ${unitAu}`;
      item.el.style.display = 'block';
      item.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
    });

    // Etiquetas zodiacales
    const constMap = dict().constellations || {};
    zodiacLabels.forEach((item) => {
      if (!State.layers.zodiac || State.presentationMode) {
        item.el.style.display = 'none';
        return;
      }
      const zR = mapRadiusAuToScene(59.5);
      const a = item.lonDeg * RAD;
      const p = projectToScreen(_tmpVec.set(zR * Math.cos(a), 0, -zR * Math.sin(a)), w, h);
      if (!p) {
        item.el.style.display = 'none';
        return;
      }
      item.el.textContent = constMap[item.code] || item.code.toUpperCase();
      item.el.style.display = 'block';
      item.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
    });

    // Etiquetas de nodos y ápsides
    const d = dict();
    const nTexts = {
      perihelion: d.lblPeriShort || 'q',
      aphelion: d.lblAphShort || 'Q',
      ascNode: '☊',
      descNode: '☋'
    };
    ['perihelion', 'aphelion', 'ascNode', 'descNode'].forEach((key) => {
      const m = nodeMarkers[key];
      const lbl = nodeLabels[key];
      if (!m.visible || State.presentationMode || !State.layers.labels) {
        lbl.style.display = 'none';
        return;
      }
      const p = projectToScreen(m.position, w, h);
      if (!p) {
        lbl.style.display = 'none';
        return;
      }
      lbl.textContent = nTexts[key];
      lbl.style.display = 'block';
      lbl.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -130%)`;
    });
  }

  /* =====================================================================
     CÁMARA: PRESETS, CENTRAR, SEGUIR Y VISTA DESDE LA TIERRA
     ===================================================================== */
  function applyCameraPreset(preset) {
    State.cameraPreset = preset;
    document.querySelectorAll('.ss-cam-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cam === preset);
    });

    if (preset === 'earth') {
      viewFromEarth(State.selectedId);
      return;
    }

    State.followTarget = false;
    updateActionButtons();

    const s = State.scaleMode === 'true' ? 1 : 0.48;
    const origin = new THREE.Vector3(0, 0, 0);
    let pos;
    if (preset === 'top') pos = new THREE.Vector3(0, 260 * s, 0.01);
    else if (preset === 'edge') pos = new THREE.Vector3(0, 6 * s, 210 * s);
    else if (preset === 'inner') pos = new THREE.Vector3(0, 48 * (State.scaleMode === 'true' ? 0.5 : 0.72), 68 * (State.scaleMode === 'true' ? 0.5 : 0.72));
    else if (preset === 'outer') pos = new THREE.Vector3(-120 * s, 190 * s, 460 * s);
    else pos = new THREE.Vector3(0, 125 * s, 225 * s); // oblique

    startCameraTransition(pos, origin, 750);
  }

  function flyToBody(id) {
    const g = bodyGroups[id];
    const body = E.getBody(id);
    if (!g || !body) return;
    const rVis = baseVisualRadius(body) * g.scale.x;
    const dist = body.id === 'sun' ? 42 : Math.max(4.5, rVis * (body.hasRings ? 6.5 : 5.5));
    const offset = new THREE.Vector3(dist * 0.55, dist * 0.42, dist * 0.85);
    startCameraTransition(g.position.clone().add(offset), g.position.clone(), 700);
  }

  function viewFromEarth(targetId) {
    const target = targetId && targetId !== 'earth' ? targetId : 'jupiter';
    if (!bodyGroups[target] || !bodyGroups.earth) return;
    State.followTarget = false;
    updateActionButtons();
    const ePos = bodyGroups.earth.position.clone();
    const tPos = bodyGroups[target].position.clone();
    const dir = tPos.clone().sub(ePos).normalize();
    const camPos = ePos.clone().addScaledVector(dir, -1.2).add(new THREE.Vector3(0, 0.8, 0));
    startCameraTransition(camPos, tPos, 850);
  }

  /* =====================================================================
     UI: CATÁLOGO, EFEMÉRIDES, EVENTOS Y RELOJ
     ===================================================================== */
  const CATEGORY_ORDER = ['all', 'planet', 'dwarf', 'asteroid', 'comet', 'interstellar', 'spacecraft', 'star'];

  function renderCategoryChips() {
    const host = document.getElementById('cat-chips');
    if (!host) return;
    const cats = dict().cats || {};
    host.innerHTML = '';
    CATEGORY_ORDER.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ss-chip' + (State.activeCategory === cat ? ' active' : '');
      btn.textContent = cats[cat] || cat;
      btn.addEventListener('click', () => {
        State.activeCategory = cat;
        renderCategoryChips();
        renderBodyList();
      });
      host.appendChild(btn);
    });
  }

  function renderBodyList() {
    const host = document.getElementById('body-list');
    if (!host) return;
    const q = State.searchQuery.trim().toLowerCase();
    const unitAu = dict().unitAU || 'UA';
    const catSing = dict().catSingular || {};

    const filtered = E.BODIES.filter((b) => {
      if (State.activeCategory !== 'all' && b.category !== State.activeCategory) return false;
      if (!q) return true;
      const n = bodyName(b.id).toLowerCase();
      return n.includes(q) || (b.desig || '').toLowerCase().includes(q) || b.id.includes(q);
    });

    if (!filtered.length) {
      host.innerHTML = `<div class="ss-empty-msg">${dict().emptySearch}</div>`;
      return;
    }

    host.innerHTML = '';
    filtered.forEach((b) => {
      const h = E.getHelioPosition(b.id, State.simJd);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ss-body-item' + (b.id === State.selectedId ? ' selected' : '');
      btn.setAttribute('role', 'listitem');
      const distTxt = b.id === 'sun' ? '0.00' : (h.r >= 10 ? h.r.toFixed(1) : h.r.toFixed(2));
      btn.innerHTML = `
        <span class="ss-body-item-left">
          <span class="ss-body-dot" style="background:${b.color};color:${b.color};"></span>
          <span class="ss-body-name-wrap">
            <span class="ss-body-name">${bodyName(b.id)}</span>
            <span class="ss-body-sub">${b.desig} · ${catSing[b.category] || b.category}</span>
          </span>
        </span>
        <span class="ss-body-dist">${distTxt} ${unitAu}</span>`;
      btn.addEventListener('click', () => {
        selectBody(b.id, { openTab: true, fly: true });
      });
      host.appendChild(btn);
    });
  }

  function renderEventsList() {
    const host = document.getElementById('events-list');
    if (!host) return;
    const evDict = dict().events || {};
    host.innerHTML = '';
    E.EVENTS.forEach((ev) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ss-event-btn';
      btn.innerHTML = `<span>${evDict[ev.id] || ev.id}</span><span class="ss-event-date">${ev.dateLabel}</span>`;
      btn.addEventListener('click', () => {
        if (ev.id === 'now') {
          jumpToLive();
        } else {
          const dt = new Date(ev.iso);
          State.simJd = E.dateToJd(dt);
          State.isLive = false;
          State.isPlaying = false;
          syncClockUI();
          rebuildOrbits();
          updateBodyPositions(0);
        }
        if (ev.focus) selectBody(ev.focus, { openTab: true, fly: true });
      });
      host.appendChild(btn);
    });
  }

  function updateActionButtons() {
    const fBtn = document.getElementById('btn-detail-follow');
    if (fBtn) {
      fBtn.classList.toggle('active', State.followTarget);
      const span = fBtn.querySelector('span');
      if (span) span.textContent = State.followTarget ? dict().btnFollowing : dict().btnFollow;
    }
  }

  function renderEphemerisDetail() {
    const host = document.getElementById('ephemeris-detail');
    if (!host) return;
    const body = E.getBody(State.selectedId);
    const tel = E.getBodyTelemetry(State.selectedId, State.simJd);
    if (!body || !tel) return;

    const d = dict();
    const u = d.unitAU || 'UA';
    const catName = (d.catSingular && d.catSingular[body.category]) || body.category;
    const constName = tel.constellationCode && d.constellations ? (d.constellations[tel.constellationCode] || tel.constellationCode.toUpperCase()) : '—';
    const fmtNum = (v, dec) => (v != null && Number.isFinite(v)) ? v.toFixed(dec) : '—';

    const s = tel.summary;
    const crossLinks = [];
    if (body.id === 'earth') {
      crossLinks.push(`<a class="ss-cross-link" href="solareclipseexplorer.html?lang=${State.lang}"><span><i class="fa-solid fa-sun"></i> ${d.crossLinkEclipse}</span><i class="fa-solid fa-arrow-up-right-from-square"></i></a>`);
    }
    if (body.id === 'jupiter' || body.id === 'saturn') {
      crossLinks.push(`<a class="ss-cross-link" href="jupitersaturnexplorer.html?lang=${State.lang}"><span><i class="fa-solid fa-circle-dot"></i> ${d.crossLinkJS}</span><i class="fa-solid fa-arrow-up-right-from-square"></i></a>`);
    }

    host.innerHTML = `
      <div class="ss-card">
        <div class="ss-detail-head">
          <div class="ss-detail-title-wrap">
            <span class="ss-detail-swatch" style="background:${body.color};color:${body.color};"></span>
            <div>
              <div class="ss-detail-name">${bodyName(body.id)}</div>
              <div class="ss-detail-desig">${body.desig}</div>
            </div>
          </div>
          <span class="ss-cat-badge ss-cat-badge--${body.category}">${catName}</span>
        </div>
        <p class="ss-detail-desc">${bodyDesc(body.id)}</p>
        <div class="ss-action-row">
          <button type="button" class="ss-btn ss-btn--primary" id="btn-detail-center">
            <i class="fa-solid fa-crosshairs" aria-hidden="true"></i>
            <span>${d.btnCenter}</span>
          </button>
          <button type="button" class="ss-btn ${State.followTarget ? 'active' : ''}" id="btn-detail-follow">
            <i class="fa-solid fa-location-arrow" aria-hidden="true"></i>
            <span>${State.followTarget ? d.btnFollowing : d.btnFollow}</span>
          </button>
        </div>
        ${body.id !== 'earth' ? `
          <button type="button" class="ss-btn ss-btn--full" id="btn-detail-from-earth">
            <i class="fa-solid fa-earth-americas" aria-hidden="true"></i>
            <span>${d.btnViewFromEarth}</span>
          </button>` : ''}
      </div>

      <div class="ss-card">
        <div class="ss-metrics-grid">
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblDistSun}</span>
            <span class="ss-metric-val ss-metric-val--gold">${body.id === 'sun' ? '0.000' : fmtNum(tel.helio.r, tel.helio.r >= 10 ? 2 : 4)} ${u}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblDistEarth}</span>
            <span class="ss-metric-val ss-metric-val--cyan">${body.id === 'earth' ? '0.000' : fmtNum(tel.deltaAu, tel.deltaAu >= 10 ? 2 : 4)} ${u}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblSpeed}</span>
            <span class="ss-metric-val">${body.id === 'sun' ? '0.0' : fmtNum(tel.helio.vKms, 2)} ${d.unitKms}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblLightTime}</span>
            <span class="ss-metric-val">${body.id === 'earth' ? '0.0' : (tel.lightTimeMin >= 120 ? (tel.lightTimeMin / 60).toFixed(2) + ' h' : fmtNum(tel.lightTimeMin, 1) + ' ' + d.unitMin)}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblElongation}</span>
            <span class="ss-metric-val">${tel.elongationDeg != null ? `${tel.elongationDeg.toFixed(1)}° ${tel.elongationDir}` : '—'}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblPhase}</span>
            <span class="ss-metric-val">${tel.illumPct != null ? `${tel.illumPct.toFixed(0)}%` : '—'}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblRa}</span>
            <span class="ss-metric-val">${tel.raDeg != null ? E.formatRa(tel.raDeg) : '—'}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblDec}</span>
            <span class="ss-metric-val">${tel.decDeg != null ? E.formatDec(tel.decDeg) : '—'}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblConstellation}</span>
            <span class="ss-metric-val ss-metric-val--green">${constName}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblMag}</span>
            <span class="ss-metric-val">${tel.mag != null ? tel.mag.toFixed(1) : '—'}</span>
          </div>
        </div>
      </div>

      ${s ? `
      <div class="ss-card">
        <div class="ss-section-title">
          <span class="ss-section-title-left"><i class="fa-solid fa-circle-nodes" aria-hidden="true"></i>${d.lblOrbitalElements}</span>
        </div>
        <div class="ss-metrics-grid">
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblPerihelion}</span>
            <span class="ss-metric-val">${fmtNum(s.q, s.q >= 10 ? 2 : 3)} ${u}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblAphelion}</span>
            <span class="ss-metric-val">${Number.isFinite(s.Q) ? fmtNum(s.Q, s.Q >= 10 ? 2 : 3) + ' ' + u : '∞'}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblEcc}</span>
            <span class="ss-metric-val">${fmtNum(s.e, 4)}</span>
          </div>
          <div class="ss-metric">
            <span class="ss-metric-lbl">${d.lblInc}</span>
            <span class="ss-metric-val">${fmtNum(s.i, 2)}°</span>
          </div>
          <div class="ss-metric" style="grid-column: span 2;">
            <span class="ss-metric-lbl">${d.lblPeriod}</span>
            <span class="ss-metric-val">${s.periodYears && Number.isFinite(s.periodYears) ? (s.periodYears < 1.5 ? `${(s.periodYears * 365.25).toFixed(1)} ${d.unitDays}` : `${s.periodYears.toFixed(s.periodYears >= 50 ? 1 : 2)} ${d.unitYr}`) : d.lblOpenOrbit}</span>
          </div>
        </div>
      </div>` : ''}

      ${crossLinks.length ? `<div class="ss-cross-links">${crossLinks.join('')}</div>` : ''}
    `;

    const cBtn = document.getElementById('btn-detail-center');
    if (cBtn) cBtn.addEventListener('click', () => flyToBody(State.selectedId));
    const fBtn = document.getElementById('btn-detail-follow');
    if (fBtn) {
      fBtn.addEventListener('click', () => {
        State.followTarget = !State.followTarget;
        updateActionButtons();
      });
    }
    const eBtn = document.getElementById('btn-detail-from-earth');
    if (eBtn) eBtn.addEventListener('click', () => viewFromEarth(State.selectedId));
  }

  function switchTab(tab) {
    const isCat = tab === 'catalog';
    document.getElementById('tab-btn-catalog').classList.toggle('active', isCat);
    document.getElementById('tab-btn-catalog').setAttribute('aria-selected', String(isCat));
    document.getElementById('tab-btn-ephemeris').classList.toggle('active', !isCat);
    document.getElementById('tab-btn-ephemeris').setAttribute('aria-selected', String(!isCat));
    document.getElementById('tab-pane-catalog').classList.toggle('active', isCat);
    document.getElementById('tab-pane-ephemeris').classList.toggle('active', !isCat);
  }

  function selectBody(id, opts) {
    if (!E.getBody(id)) return;
    State.selectedId = id;
    State.followTarget = false;
    applyLayerVisibility();
    renderBodyList();
    renderEphemerisDetail();
    if (opts && opts.openTab) switchTab('ephemeris');
    if (opts && opts.fly) flyToBody(id);
  }

  /* =====================================================================
     RELOJ, VELOCIDAD Y PANELES
     ===================================================================== */
  function formatDateForInput(dateObj) {
    const y = dateObj.getUTCFullYear();
    const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getUTCDate()).padStart(2, '0');
    const hh = String(dateObj.getUTCHours()).padStart(2, '0');
    const mm = String(dateObj.getUTCMinutes()).padStart(2, '0');
    return `${y}-${m}-${day}T${hh}:${mm}`;
  }

  function syncClockUI() {
    const dateInput = document.getElementById('date-input');
    if (dateInput && document.activeElement !== dateInput) {
      const dt = E.jdToDate(State.simJd);
      if (dt.getUTCFullYear() >= 1900 && dt.getUTCFullYear() <= 2199) {
        dateInput.value = formatDateForInput(dt);
      }
    }
    const liveBtn = document.getElementById('btn-live');
    if (liveBtn) liveBtn.classList.toggle('is-live', State.isLive && State.isPlaying && State.speedIndex === 7);

    const icon = document.getElementById('play-pause-icon');
    if (icon) icon.className = State.isPlaying ? 'fa-solid fa-pause' : 'fa-solid fa-play';

    const badge = document.getElementById('speed-badge');
    if (badge) {
      if (!State.isPlaying) {
        badge.textContent = dict().pausedLabel || 'Paused';
      } else {
        const st = SPEED_STEPS[State.speedIndex];
        badge.textContent = st.label ? (st[State.lang] || st.label) : (dict().speedReal || '1× real');
      }
    }
  }

  function jumpToLive() {
    State.simJd = E.dateToJd(new Date());
    State.isLive = true;
    State.isPlaying = true;
    State.speedIndex = 7;
    syncClockUI();
    rebuildOrbits();
    updateBodyPositions(0);
    renderEphemerisDetail();
  }

  function setScaleMode(mode) {
    if (mode !== 'true' && mode !== 'compact') return;
    State.scaleMode = mode;
    document.getElementById('btn-scale-true').classList.toggle('active', mode === 'true');
    document.getElementById('btn-scale-compact').classList.toggle('active', mode === 'compact');
    rebuildGridAndZodiac();
    buildBelts();
    rebuildOrbits();
    updateBodyPositions(0);
    applyCameraPreset(State.cameraPreset === 'earth' ? 'oblique' : State.cameraPreset);
  }

  function syncReopenButtons() {
    const leftCollapsed = document.getElementById('sidebar-panel').classList.contains('collapsed');
    const rightCollapsed = document.getElementById('settings-panel').classList.contains('collapsed');
    const dockCollapsed = document.getElementById('playback-dock').classList.contains('collapsed');

    document.getElementById('btn-reopen-left').style.display = leftCollapsed ? 'inline-flex' : 'none';
    document.getElementById('btn-reopen-right').style.display = rightCollapsed ? 'inline-flex' : 'none';
    document.getElementById('btn-reopen-dock').style.display = dockCollapsed ? 'inline-flex' : 'none';
    document.body.classList.toggle('ss-mobile-panel-open', window.innerWidth <= 900 && (!leftCollapsed || !rightCollapsed));
  }

  function setPanelCollapsed(id, collapsed) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('collapsed', collapsed);
    if (window.innerWidth <= 900 && !collapsed) {
      if (id === 'sidebar-panel') document.getElementById('settings-panel').classList.add('collapsed');
      if (id === 'settings-panel') document.getElementById('sidebar-panel').classList.add('collapsed');
    }
    syncReopenButtons();
  }

  function togglePresentationMode(force) {
    State.presentationMode = typeof force === 'boolean' ? force : !State.presentationMode;
    document.body.classList.toggle('presentation-mode', State.presentationMode);
  }

  function copyShareLink() {
    const url = new URL(window.location.href);
    url.searchParams.set('obj', State.selectedId);
    url.searchParams.set('date', E.jdToDate(State.simJd).toISOString().slice(0, 16) + 'Z');
    url.searchParams.set('scale', State.scaleMode);
    url.searchParams.set('lang', State.lang);

    const lbl = document.getElementById('copy-link-label');
    const showCopied = () => {
      if (!lbl) return;
      lbl.textContent = dict().linkCopied;
      setTimeout(() => { lbl.textContent = dict().btnCopyLink; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url.toString()).then(showCopied).catch(showCopied);
    } else {
      showCopied();
    }
  }

  function updateGuideContent() {
    const body = document.getElementById('didactic-modal-body');
    if (body) body.innerHTML = dict().guideHtml || '';
  }

  function applyLanguage(lang) {
    State.lang = DICTS[lang] ? lang : 'ca';
    const d = dict();
    const sInput = document.getElementById('search-input');
    if (sInput) sInput.placeholder = d.searchPlaceholder;
    const sClear = document.getElementById('search-clear');
    if (sClear) { sClear.title = d.clearSearch; sClear.setAttribute('aria-label', d.clearSearch); }
    renderCategoryChips();
    renderBodyList();
    renderEventsList();
    renderEphemerisDetail();
    syncClockUI();
    updateGuideContent();
  }

  /* =====================================================================
     EVENTOS DOM, RAYCASTING Y TECLADO
     ===================================================================== */
  function bindEvents() {
    document.getElementById('tab-btn-catalog').addEventListener('click', () => switchTab('catalog'));
    document.getElementById('tab-btn-ephemeris').addEventListener('click', () => switchTab('ephemeris'));

    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear');
    searchInput.addEventListener('input', () => {
      State.searchQuery = searchInput.value;
      searchClear.classList.toggle('visible', !!State.searchQuery);
      renderBodyList();
    });
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      State.searchQuery = '';
      searchClear.classList.remove('visible');
      renderBodyList();
      searchInput.focus();
    });

    document.getElementById('btn-toggle-events').addEventListener('click', () => {
      State.eventsExpanded = !State.eventsExpanded;
      document.getElementById('events-list').classList.toggle('is-collapsed', !State.eventsExpanded);
      document.getElementById('btn-toggle-events').setAttribute('aria-expanded', String(State.eventsExpanded));
      document.getElementById('events-chevron').className = State.eventsExpanded ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-right';
    });

    document.getElementById('btn-collapse-left').addEventListener('click', () => setPanelCollapsed('sidebar-panel', true));
    document.getElementById('btn-collapse-right').addEventListener('click', () => setPanelCollapsed('settings-panel', true));
    document.getElementById('btn-collapse-dock').addEventListener('click', () => setPanelCollapsed('playback-dock', true));
    document.getElementById('btn-reopen-left').addEventListener('click', () => setPanelCollapsed('sidebar-panel', false));
    document.getElementById('btn-reopen-right').addEventListener('click', () => setPanelCollapsed('settings-panel', false));
    document.getElementById('btn-reopen-dock').addEventListener('click', () => setPanelCollapsed('playback-dock', false));

    document.getElementById('btn-scale-true').addEventListener('click', () => setScaleMode('true'));
    document.getElementById('btn-scale-compact').addEventListener('click', () => setScaleMode('compact'));

    const sizeSlider = document.getElementById('slider-planet-size');
    const sizeVal = document.getElementById('val-planet-size');
    sizeSlider.addEventListener('input', () => {
      State.planetSizeFactor = parseFloat(sizeSlider.value);
      sizeVal.textContent = `${State.planetSizeFactor.toFixed(1)}×`;
    });

    document.querySelectorAll('.ss-cam-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyCameraPreset(btn.dataset.cam));
    });

    document.querySelectorAll('input[data-layer]').forEach((chk) => {
      chk.addEventListener('change', () => {
        State.layers[chk.dataset.layer] = chk.checked;
        applyLayerVisibility();
      });
    });

    document.getElementById('btn-presentation').addEventListener('click', () => togglePresentationMode(true));
    document.getElementById('exit-presentation-btn').addEventListener('click', () => togglePresentationMode(false));
    document.getElementById('btn-copy-link').addEventListener('click', copyShareLink);

    // Dock de tiempo
    document.getElementById('btn-live').addEventListener('click', jumpToLive);
    document.getElementById('btn-reset-time').addEventListener('click', jumpToLive);
    document.getElementById('btn-play-pause').addEventListener('click', () => {
      State.isPlaying = !State.isPlaying;
      if (State.isPlaying && State.speedIndex !== 7) State.isLive = false;
      syncClockUI();
    });
    document.getElementById('btn-slower').addEventListener('click', () => {
      State.speedIndex = Math.max(0, State.speedIndex - 1);
      State.isPlaying = true;
      State.isLive = State.speedIndex === 7 && State.isLive;
      syncClockUI();
    });
    document.getElementById('btn-faster').addEventListener('click', () => {
      State.speedIndex = Math.min(SPEED_STEPS.length - 1, State.speedIndex + 1);
      State.isPlaying = true;
      State.isLive = State.speedIndex === 7 && State.isLive;
      syncClockUI();
    });
    document.getElementById('btn-step-back').addEventListener('click', () => {
      State.simJd -= 1;
      State.isLive = false;
      syncClockUI();
      renderEphemerisDetail();
    });
    document.getElementById('btn-step-fwd').addEventListener('click', () => {
      State.simJd += 1;
      State.isLive = false;
      syncClockUI();
      renderEphemerisDetail();
    });
    document.getElementById('date-input').addEventListener('change', (ev) => {
      if (!ev.target.value) return;
      const dt = new Date(ev.target.value + 'Z');
      if (!Number.isNaN(dt.getTime())) {
        State.simJd = E.dateToJd(dt);
        State.isLive = false;
        State.isPlaying = false;
        rebuildOrbits();
        updateBodyPositions(0);
        syncClockUI();
        renderEphemerisDetail();
      }
    });

    // Modal nativo <dialog> + fallback closedBy (Safari)
    const dialog = document.getElementById('didactic-modal');
    document.getElementById('btn-open-guide').addEventListener('click', () => {
      updateGuideContent();
      if (dialog && typeof dialog.showModal === 'function') dialog.showModal();
    });
    if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
      dialog.addEventListener('pointerup', (e) => { if (pressedOutside && isOutside(e)) dialog.close(); });
    }

    // Raycasting en canvas (click simple para seleccionar)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0, downY = 0;
    renderer.domElement.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const visibleHits = bodyHitMeshes.filter((m) => m.parent && m.parent.visible);
      const hits = raycaster.intersectObjects(visibleHits, false);
      if (hits.length) {
        const id = hits[0].object.userData.bodyId;
        if (id) selectBody(id, { openTab: true, fly: false });
      }
    });

    // Atajos de teclado
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        State.isPlaying = !State.isPlaying;
        syncClockUI();
      } else if (e.key === 'p' || e.key === 'P') {
        togglePresentationMode();
      } else if (e.key === 'r' || e.key === 'R') {
        applyCameraPreset('oblique');
      } else if (e.key === '0') {
        selectBody('sun', { openTab: true, fly: true });
      } else if (e.key >= '1' && e.key <= '8') {
        const planetIds = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
        selectBody(planetIds[parseInt(e.key, 10) - 1], { openTab: true, fly: true });
      }
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Cancelar transición suave si el usuario interactúa manualmente
    controls.addEventListener('start', () => {
      camAnim = null;
    });
  }

  /* =====================================================================
     BUCLE PRINCIPAL DE ANIMACIÓN
     ===================================================================== */
  let lastTime = performance.now();
  let lastUiRefresh = 0;
  let fpsFrames = 0;
  let fpsTimer = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dtSec = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    // Avanzar reloj
    if (State.isPlaying) {
      if (State.isLive && State.speedIndex === 7) {
        State.simJd = E.dateToJd(new Date());
      } else {
        State.simJd += (SPEED_STEPS[State.speedIndex].secPerSec * dtSec) / 86400;
      }
    }

    // Transición suave de cámara
    if (camAnim) {
      const t = Math.min(1, (now - camAnim.startTime) / camAnim.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, ease);
      controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, ease);
      if (t >= 1) camAnim = null;
    }

    updateBodyPositions(dtSec);
    controls.update();
    renderer.render(scene, camera);
    updateLabels2D();

    // Actualizar UI numérica cada ~400 ms
    if (now - lastUiRefresh > 400) {
      lastUiRefresh = now;
      syncClockUI();
      if (document.getElementById('tab-pane-ephemeris').classList.contains('active')) {
        renderEphemerisDetail();
      }
      if (document.getElementById('tab-pane-catalog').classList.contains('active') && State.isPlaying && State.speedIndex !== 7) {
        renderBodyList();
      }
    }

    // FPS badge
    fpsFrames++;
    if (now - fpsTimer >= 700) {
      const fps = Math.round((fpsFrames * 1000) / (now - fpsTimer));
      const badge = document.getElementById('gfx-fps');
      if (badge) badge.textContent = `${fps} FPS`;
      fpsFrames = 0;
      fpsTimer = now;
    }
  }

  /* =====================================================================
     ARRANQUE
     ===================================================================== */
  rebuildGridAndZodiac();
  buildBelts();
  buildBodies();
  rebuildOrbits();
  applyLayerVisibility();
  bindEvents();

  // Sincronizar botón escala inicial
  document.getElementById('btn-scale-true').classList.toggle('active', State.scaleMode === 'true');
  document.getElementById('btn-scale-compact').classList.toggle('active', State.scaleMode === 'compact');

  // En móvil, colapsar paneles laterales al iniciar para ver la escena 3D limpia
  if (window.innerWidth <= 900) {
    document.getElementById('sidebar-panel').classList.add('collapsed');
    document.getElementById('settings-panel').classList.add('collapsed');
  }
  syncReopenButtons();

  // Inicializar idioma compartido con CosmosI18n
  if (window.CosmosI18n && typeof window.CosmosI18n.initDataI18n === 'function') {
    window.CosmosI18n.initDataI18n({
      dictionaries: DICTS,
      defaultLang: 'ca',
      onApply: (lang) => applyLanguage(lang)
    });
  } else {
    applyLanguage('ca');
  }

  updateBodyPositions(0);
  applyCameraPreset('oblique');
  requestAnimationFrame(animate);
})();
