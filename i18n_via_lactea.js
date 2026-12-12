/* ==========================================================================
   CONFIGURACIÓN DE PARÁMETROS FÍSICOS Y VISUALES
   ========================================================================== */

/* ==========================================================================
   DICCIONARIO DE INTERNACIONALIZACIÓN (i18n: ES / CA / EN)
   100% Autónomo sin dependencias externas, CORS ni llamadas a red
   ========================================================================== */
// Idioma inicial por defecto (especialmente útil si se embebe en Google Sites):
// Opciones: 'es' (Español) | 'ca' (Catalán) | 'en' (Inglés)
const DEFAULT_SITE_LANG = 'ca';
const I18N = {
  es: {
    pageTitle: "Vía Láctea 3D • Movimiento Helicoidal del Sistema Solar",
    appTitle: "Movimiento Helicoidal del Sistema Solar",
    appSubtitle1: "Vía Láctea &bull; Marco galactocéntrico",
    appSubtitle2: "Simulación orbital 3D alrededor de Sagitario A* con oscilación vertical armónica e inclinación inercial de la eclíptica a 60,2&deg;.",
    exitPresentation: "✕ Salir de Modo Presentación",
    planetDefault: "Planeta",
    closeCardTitle: "Cerrar ficha",
    cardDist: "Distancia Media (a):",
    cardEcc: "Excentricidad orbital (e):",
    cardInc: "Inclinación Eclíptica (i):",
    cardPeriod: "Período Orbital Real:",
    cardVHel: "Vel. Heliocéntrica:",
    cardVGal: "Vel. Galáctica Resultante:",
    cardFollowBtn: "<span>🎯</span> Seguir con la Cámara",
    hudTitle: "Vía Láctea 3D",
    hudSimTime: "Tiempo Simulado",
    hudGalacticYear: "Año Galáctico",
    hudOrbitalSpeed: "Velocidad Orbital",
    hudDistCore: "Distancia al Núcleo",
    hudDistCoreVal: "~26 670 al",
    hudGalacticLocation: "Ubicación Galáctica del Sol",
    hudVerticalOsc: "Oscilación Vertical Z<sub>gal</sub> (Plano Y=0)",
    hudEarthSubval: "Órbitas terrestres (1 v = 1 año)",
    gfxFps: "FPS",
    gfxRes: "Resolución",
    gfxStars: "Estrellas",
    gfxDraws: "Calls / Tri",
    telemetryCloseTitle: "Ocultar panel de telemetría",
    hudScaleNote: "<span>ℹ️</span> <div><strong>Escala didáctica:</strong> 1 Año Galáctico (AG) = <strong>~230 millones de años terrestres</strong>. La traslación solar está acelerada didácticamente respecto a los planetas para permitir contemplar ambos ciclos en una misma animación.</div>",
    controlTimeScaleNote: "<span>⏱️</span> <div><strong>Compresión temporal:</strong> 1 AG = ~230 M de años terrestres. Ambas escalas están desacopladas para hacer visibles las órbitas planetarias y el avance galáctico a la vez.</div>",
    panelTitle: "Solar System Orbiting",
    langGroupTitle: "Idioma",
    collapseTitle: "Minimizar panel a icono",
    pillVisualizacion: "Visualización",
    openControlsTitle: "Abrir controles de visualización",
    timeGroupTitle: "Tiempo y Reproducción",
    pause: "Pausar",
    play: "Reanudar",
    resetTime: "<span>↺</span> Reiniciar T",
    resetTimeTitle: "Reiniciar reloj",
    speedLabel: "Velocidad de reproducción:",
    trailLenLabel: "Longitud de estela:",
    clearTrails: "<span>🧹</span> Limpiar estelas",
    clearTrailsTitle: "Limpiar historial de estelas",
    camGroupTitle: "Marco de Referencia y Cámara",
    camHelicalTitle: "Seguimiento al Sol (Helicoidal)",
    camHelicalDesc: "Acompaña la traslación solar en 3D libre",
    camGalacticTitle: "Vista Galáctica Global",
    camGalacticDesc: "Centrada en Sagitario A* y brazos espirales",
    camClassicTitle: "Heliocéntrica Clásica (Plana)",
    camClassicDesc: "Fija al plano eclíptico (órbitas elípticas)",
    camSgrATitle: "Agujero Negro (Sagitario A*)",
    camSgrADesc: "Enfoque cinemático al disco de acreción",
    layersGroupTitle: "Capas y Opciones",
    layerPlanetTrails: "Estelas planetarias (Hélices)",
    layerSunTrail: "Estela dorada del Sol",
    layerGalacticGrid: "Rejilla Plano Galáctico (Y=0)",
    layerMilkyWayArms: "Brazos Espirales de la Vía Láctea",
    layerArmLabels: "Brazos galácticos",
    layerExternalGalaxies: "Galaxias vecinas (Grupo Local)",
    layerEclipticPlane: "Disco Eclíptico translúcido (60,2&deg;)",
    layerHeliosphere: "Heliosfera y viento cósmico",
    layerEarthAxes: "Eje terrestre (precesión) y eje eclíptico",
    layerNearbyStars: "Estrellas próximas (entorno solar)",
    layerVelocityVector: "Vector traslación solar (~220 km/s)",
    vectorsGroupTitle: "Vectores y Precesión",
    layerEarthVelocity: "Vector traslación terrestre (~30 km/s)",
    layerEarthRotAxis: "Eje de rotación terrestre (23,4°)",
    layerEclipticAxis: "Eje perpendicular eclíptica (60,2°)",
    layerPrecessionCircles: "Círculos de precesión",
    layerLabels: "Etiquetas",
    layerSolarLabels: "Sistema Solar",
    layerNearbyStarLabels: "Estrellas próximas",
    layerGalaxyLabels: "Galaxias",
    layerTelemetry: "Panel de Telemetría (HUD)",
    presentationModeBtn: "<span>📺</span> Modo Presentación (Pantalla Limpia)",
    didacticBtnShort: "Guía Didáctica",
    didacticBtnTitle: "Sobre la Escala y el \"Mito del Vórtice\"",
    didacticModalBtn: "<span>💡</span> Sobre la Escala y el \"Mito del Vórtice\"",
    modalCloseTitle: "Cerrar ventana",
    telemetry: {
      yearsUnit: "años",
      realMyUnit: "M años reales",
      galYearUnit: "AG",
      lyUnit: "al",
      northHemisphere: "Norte galáctico",
      southHemisphere: "Sur galáctico",
      inNorthHemisphere: "En hemisferio galáctico Norte",
      inSouthHemisphere: "En hemisferio galáctico Sur",
      planePrefix: "Plano Y=0",
      nodeAscending: "Cruce Sur → Norte (Nodo ascendente)",
      nodeDescending: "Cruce Norte → Sur (Nodo descendente)",
      armRegions: {
        local: "Brazo Local (Espolón de Orión)",
        interOrionPerseus: "Región Interbrazos (Orión → Perseo)",
        crossPerseus: "Cruce: Brazo de Perseo (Mayor)",
        interPerseusSag: "Región Interbrazos (Perseo → Sagitario)",
        crossSag: "Cruce: Brazo de Sagitario-Carina (Menor)",
        interSagOrion: "Región Interbrazos (Sagitario → Orión)"
      }
    },
    labels: {
      sun: "Sol",
      sgra: "Sagitario A* (4×10⁶ M☉)"
    },
    planets: [
      { name: "Mercurio", period: "88 d" },
      { name: "Venus",    period: "225 d" },
      { name: "Tierra",   period: "365 d" },
      { name: "Marte",    period: "687 d" },
      { name: "Júpiter",  period: "11,9 a" },
      { name: "Saturno",  period: "29,5 a" },
      { name: "Urano",    period: "84 a" },
      { name: "Neptuno",  period: "165 a" }
    ],
    arms: [
      "Brazo de Perseo (Mayor)",
      "Brazo de Escudo-Centauro (Mayor)",
      "Brazo de Sagitario-Carina (Menor)",
      "Brazo Local / Orión (Ubicación del Sol)",
      "Brazo de Norma-Exterior (Menor)"
    ],
    galaxies: [
      "Galaxia de Andrómeda (M31 • 2,5 M a.l.)",
      "Galaxia del Triángulo (M33 • 3,0 M a.l.)",
      "Gran Nube de Magallanes (LMC • 163.000 a.l.)",
      "Pequeña Nube de Magallanes (SMC • 200.000 a.l.)",
      "Galaxia Enana de Sagitario (Sgr dSph)",
      "Galaxia de Barnard (NGC 6822)",
      "Galaxia Enana de Fornax (Fornax dSph)"
    ],
    galaxyTooltip: "Galaxia externa a la Vía Láctea (Grupo Local / Satélite)",
    modalHtml: `
  <div class="modal-title">
    <span>🌌</span> Física del Movimiento Helicoidal y Escalas
  </div>

  <div class="modal-section">
    <h3>1. ¿Por qué una hélice en 3D? (Marcos de Referencia)</h3>
    <p>
      El movimiento helicoidal de los planetas <strong>no se debe a ninguna fuerza misteriosa</strong> ni a un arrastre gravitatorio especial. Es simplemente una consecuencia directa del <strong>Principio de Relatividad de Galileo</strong> al cambiar el marco de referencia:
    </p>
    <ul style="margin-left: 20px; margin-top: 6px;">
      <li><strong>Marco heliocéntrico (Sol en reposo):</strong> Conforme a la 1ª Ley de Kepler, los planetas describen <strong>órbitas elípticas no concéntricas</strong> con el Sol situado en uno de los focos comunes (no círculos concéntricos), con distintas excentricidades orbitales (notables en Mercurio y Marte) e inclinaciones tridimensionales respecto a la eclíptica.</li>
      <li><strong>Marco galactocéntrico (Sagitario A* en el centro):</strong> El Sol se traslada a unos <strong>~220 km/s</strong> (~792 000 km/h) en su órbita galáctica. Al componer la traslación curvilínea con la revolución orbital periódica, la trayectoria geométrica resultante en el espacio inercial es una <strong>hélice cónica</strong>.</li>
    </ul>
  </div>

  <div class="modal-alert">
    <strong>⚠️ Desmintiendo el bulo del "Vórtice Solar":</strong><br>
    En internet abunda una animación pseudocientífica que muestra al Sol surcando el espacio como la cabeza de un cometa, con los planetas arrastrados detrás formando una estela vertical. <strong>Ese modelo es físicamente incorrecto</strong>:
    <ul style="margin-left: 18px; margin-top: 4px;">
      <li>El Sistema Solar <strong>NO rueda como una rueda de carro</strong> ni el plano eclíptico es perpendicular a la trayectoria.</li>
      <li>La eclíptica mantiene una inclinación fija de <strong>60,2&deg;</strong> en el espacio inercial por conservación del momento angular.</li>
      <li>Debido a esta inclinación, los planetas pasan <em>por delante</em> del Sol en una parte de su órbita y <em>por detrás</em> en la otra. ¡Jamás van a remolque!</li>
    </ul>
  </div>

  <div class="modal-section">
    <h3>2. Oscilación Vertical a través del Disco Galáctico</h3>
    <p>
      Además de orbitar a 26 000 años luz del centro galáctico (período de ~230 millones de años), el Sol experimenta una oscilación vertical armónica suave perpendicular al plano galáctico debido a la atracción de la masa del disco estelar:
    </p>
    <ul style="margin-left: 20px; margin-top: 6px;">
      <li>El período de oscilación vertical es de aproximadamente <strong>55 a 65 millones de años</strong> (completando 4 oscilaciones armónicas completas por órbita galáctica).</li>
      <li>En cada vuelta completa a la galaxia, el Sol <strong>atraviesa de lado a lado el plano galáctico 8 veces</strong> (4 ascensos Sur &rarr; Norte y 4 descensos Norte &rarr; Sur), emergiendo limpia y suavemente a través de la densa banda estelar de la Vía Láctea.</li>
    </ul>
  </div>

  <div class="modal-section">
    <h3>3. Estructura Real de la Vía Láctea y Ubicación del Sol</h3>
    <p>
      Durante décadas se representó comúnmente a la Vía Láctea como una galaxia de 4 brazos mayores idénticos. Sin embargo, la astrofísica moderna ha demostrado una estructura mucho más fascinante:
    </p>
    <ul style="margin-left: 20px; margin-top: 6px;">
      <li><strong>El censo de masa estelar (Telescopio Espacial Spitzer):</strong> Las observaciones infrarrojas de las estrellas viejas revelaron que la galaxia posee <strong>DOS brazos mayores principales (Major Arms)</strong>: el <em>Brazo de Escudo-Centauro</em> y el <em>Brazo de Perseo</em>, que nacen directamente en los extremos opuestos de la barra galáctica central (inclinada ~28&deg;).</li>
      <li><strong>Los dos brazos menores (Minor Arms):</strong> El <em>Brazo de Sagitario-Carina</em> y el <em>Brazo de Norma-Exterior</em> tienen menor densidad de estrellas viejas, pero son extraordinariamente ricos en gas interestelar, nubes moleculares y guarderías de formación estelar reciente (regiones HII rosáceas y cúmulos jóvenes O/B).</li>
      <li><strong>¿Dónde reside el Sistema Solar? El Brazo Local (Espolón de Orión):</strong> El Sol <strong>no</strong> está en Perseo ni en Sagitario, sino en el <strong>Brazo Local (Local Arm / Espolón de Orión)</strong>, ubicado a ~26 700 años luz del núcleo galáctico. Las mediciones de radiointerferometría de muy larga base (VLBI, sondeo BeSSeL, Reid et al.) confirmaron que es una estructura prominente de más de 20 000 años luz de longitud, en cuyo interior el Sistema Solar avanza a ~220 km/s.</li>
      <li><strong>Rotación física y ondas de densidad (Lin-Shu):</strong> Los brazos espirales no son estructuras rígidas de estrellas fijas, sino ondas de densidad gravitatorias que rotan a la velocidad de patrón (&Omega;<sub>p</sub> &approx; 0,88 &Omega;<sub>&odot;</sub>). Al residir cerca del <em>círculo de corrotación</em>, el Sol no surca la galaxia en solitario como un objeto errante, sino que avanza inmerso en el flujo de su vecindario estelar y su brazo local.</li>
      <li><strong>¿Por qué no vemos las constelaciones terrestres (Orión, Osa Mayor)?</strong> Las constelaciones familiares son asterismos aparentes formados por estrellas locales muy cercanas al Sol (a decenas o pocos cientos de años luz). Al observar la Vía Láctea desde el espacio exterior en escala macro-galáctica, esas estrellas locales quedan subsumidas en el punto solar. El entorno visible alrededor de la Vía Láctea no son las constelaciones terrestres, sino las <strong>galaxias satélites y vecinas del Grupo Local</strong> (la Gran y Pequeña Nube de Magallanes, la majestuosa Galaxia de Andrómeda M31, el Triángulo M33 y galaxias de campo profundo).</li>
    </ul>
  </div>

  <div class="modal-tip">
    <strong>🔭 Compresión Didáctica de Escalas Espaciales y Temporales:</strong><br>
    <strong>1. Escala espacial:</strong> En el Universo real, el diámetro de la órbita de Neptuno es de ~60 Unidades Astronómicas (~8 horas luz), mientras que la distancia al centro galáctico es de <strong>26 670 años luz</strong> (¡30 millones de veces más grande!). Si dibujáramos las proporciones 1:1, los planetas serían invisibles o la galaxia ocuparía decenas de kilómetros.
    <br><br>
    <strong>2. Desacoplamiento temporal didáctico:</strong> La Tierra completa 1 órbita alrededor del Sol en <strong>1 año terrestre</strong>, mientras que el Sol tarda <strong>~230 millones de años terrestres en completar 1 Año Galáctico (AG)</strong>. Si la animación fuera 1:1 en tiempo real, para ver al Sol recorrer solo el 1% de su órbita (0,01 AG), tendrías que ver a la Tierra dar <strong>2,3 millones de vueltas completas</strong> (una hélice borrosa y supersónica). Por ello, la simulación desacopla y acelera el avance solar respecto al giro planetario para que ambos fenómenos sean nítidamente visibles a la vez.
  </div>`
  },
  ca: {
    pageTitle: "Via Làctea 3D • Moviment Helicoïdal del Sistema Solar",
    appTitle: "Moviment Helicoïdal del Sistema Solar",
    appSubtitle1: "Via Làctea &bull; Marc galactocèntric",
    appSubtitle2: "Simulació orbital 3D al voltant de Sagitari A* amb oscil·lació vertical harmònica i inclinació inercial de l'eclíptica a 60,2&deg;.",
    exitPresentation: "✕ Sortir del Mode Presentació",
    planetDefault: "Planeta",
    closeCardTitle: "Tancar fitxa",
    cardDist: "Distància Mitjana (a):",
    cardEcc: "Excentricitat orbital (e):",
    cardInc: "Inclinació Eclíptica (i):",
    cardPeriod: "Període Orbital Real:",
    cardVHel: "Vel. Heliocèntrica:",
    cardVGal: "Vel. Galàctica Resultant:",
    cardFollowBtn: "<span>🎯</span> Seguir amb la Càmera",
    hudTitle: "Via Làctea 3D",
    hudSimTime: "Temps Simulat",
    hudGalacticYear: "Any Galàctic",
    hudOrbitalSpeed: "Velocitat Orbital",
    hudDistCore: "Distància al Nucli",
    hudDistCoreVal: "~26 670 a.l.",
    hudGalacticLocation: "Ubicació Galàctica del Sol",
    hudVerticalOsc: "Oscil·lació Vertical Z<sub>gal</sub> (Pla Y=0)",
    hudEarthSubval: "Òrbites terrestres (1 v = 1 any)",
    gfxFps: "FPS",
    gfxRes: "Resolució",
    gfxStars: "Estrelles",
    gfxDraws: "Calls / Tri",
    telemetryCloseTitle: "Amagar panell de telemetria",
    hudScaleNote: "<span>ℹ️</span> <div><strong>Escala didàctica:</strong> 1 Any Galàctic (AG) = <strong>~230 milions d'anys terrestres</strong>. La translació solar està accelerada didàcticament respecte als planetes per permetre contemplar ambdós moviments alhora.</div>",
    controlTimeScaleNote: "<span>⏱️</span> <div><strong>Compressió temporal:</strong> 1 AG = ~230 M d'anys terrestres. Ambdues escales estan desacoblades per fer visibles les òrbites planetàries i l'avanç galàctic alhora.</div>",
    panelTitle: "Solar System Orbiting",
    langGroupTitle: "Idioma / Llengua",
    collapseTitle: "Minimitzar panell a icona",
    pillVisualizacion: "Visualització",
    openControlsTitle: "Obrir controls de visualització",
    timeGroupTitle: "Temps i Reproducció",
    pause: "Pausar",
    play: "Reprèn",
    resetTime: "<span>↺</span> Reiniciar T",
    resetTimeTitle: "Reiniciar rellotge",
    speedLabel: "Velocitat de reproducció:",
    trailLenLabel: "Longitud d'estela:",
    clearTrails: "<span>🧹</span> Netejar esteles",
    clearTrailsTitle: "Netejar historial d'esteles",
    camGroupTitle: "Marc de Referència i Càmera",
    camHelicalTitle: "Seguiment al Sol (Helicoïdal)",
    camHelicalDesc: "Acompanya la translació solar en 3D lliure",
    camGalacticTitle: "Vista Galàctica Global",
    camGalacticDesc: "Centrada a Sagitari A* i braços espirals",
    camClassicTitle: "Heliocèntrica Clàssica (Plana)",
    camClassicDesc: "Fixa al pla eclíptic (òrbites el·líptiques)",
    camSgrATitle: "Forat Negre (Sagitari A*)",
    camSgrADesc: "Enfocament cinemàtic al disc d'acreció",
    layersGroupTitle: "Capes i Opcions",
    layerPlanetTrails: "Esteles planetàries (Hèlixs)",
    layerSunTrail: "Estela daurada del Sol",
    layerGalacticGrid: "Graella Pla Galàctic (Y=0)",
    layerMilkyWayArms: "Braços Espirals de la Via Làctea",
    layerArmLabels: "Braços galàctics",
    layerExternalGalaxies: "Galàxies veïnes (Grup Local)",
    layerEclipticPlane: "Disc Eclíptic translúcid (60,2&deg;)",
    layerHeliosphere: "Heliosfera i vent còsmic",
    layerEarthAxes: "Eix terrestre (precessió) i eix eclíptic",
    layerNearbyStars: "Estrelles properes (entorn solar)",
    layerVelocityVector: "Vector translació solar (~220 km/s)",
    vectorsGroupTitle: "Vectors i Precessió",
    layerEarthVelocity: "Vector translació terrestre (~30 km/s)",
    layerEarthRotAxis: "Eix de rotació terrestre (23,4°)",
    layerEclipticAxis: "Eix perpendicular eclíptica (60,2°)",
    layerPrecessionCircles: "Cercles de precessió",
    layerLabels: "Etiquetes",
    layerSolarLabels: "Sistema Solar",
    layerNearbyStarLabels: "Estrelles properes",
    layerGalaxyLabels: "Galàxies",
    layerTelemetry: "Panell de Telemetria (HUD)",
    presentationModeBtn: "<span>📺</span> Mode Presentació (Pantalla Neta)",
    didacticBtnShort: "Guia Didàctica",
    didacticBtnTitle: "Sobre l'Escala i el \"Mite del Vòrtex\"",
    didacticModalBtn: "<span>💡</span> Sobre l'Escala i el \"Mite del Vòrtex\"",
    modalCloseTitle: "Tancar finestra",
    telemetry: {
      yearsUnit: "anys",
      realMyUnit: "M anys reals",
      galYearUnit: "AG",
      lyUnit: "a.l.",
      northHemisphere: "Nord galàctic",
      southHemisphere: "Sud galàctic",
      inNorthHemisphere: "En hemisferi galàctic Nord",
      inSouthHemisphere: "En hemisferi galàctic Sud",
      planePrefix: "Pla Y=0",
      nodeAscending: "Creuament Sud → Nord (Node ascendent)",
      nodeDescending: "Creuament Nord → Sud (Node descendent)",
      armRegions: {
        local: "Braç Local (Esporó d'Orió)",
        interOrionPerseus: "Regió Interbraços (Orió → Perseu)",
        crossPerseus: "Creuament: Braç de Perseu (Major)",
        interPerseusSag: "Regió Interbraços (Perseu → Sagitari)",
        crossSag: "Creuament: Braç de Sagitari-Carina (Menor)",
        interSagOrion: "Regió Interbraços (Sagitari → Orió)"
      }
    },
    labels: {
      sun: "Sol",
      sgra: "Sagitari A* (4×10⁶ M☉)"
    },
    planets: [
      { name: "Mercuri", period: "88 d" },
      { name: "Venus",   period: "225 d" },
      { name: "Terra",   period: "365 d" },
      { name: "Mart",    period: "687 d" },
      { name: "Júpiter", period: "11,9 a" },
      { name: "Saturn",  period: "29,5 a" },
      { name: "Urà",     period: "84 a" },
      { name: "Neptú",   period: "165 a" }
    ],
    arms: [
      "Braç de Perseu (Major)",
      "Braç de l'Escut-Centaure (Major)",
      "Braç de Sagitari-Carina (Menor)",
      "Braç Local / Orió (Ubicació del Sol)",
      "Braç de Norma-Exterior (Menor)"
    ],
    galaxies: [
      "Galàxia d'Andròmeda (M31 • 2,5 M a.l.)",
      "Galàxia del Triangle (M33 • 3,0 M a.l.)",
      "Gran Núvol de Magallanes (LMC • 163.000 a.l.)",
      "Petit Núvol de Magallanes (SMC • 200.000 a.l.)",
      "Galàxia Nana de Sagitari (Sgr dSph)",
      "Galàxia de Barnard (NGC 6822)",
      "Galàxia Nana del Forn (Fornax dSph)"
    ],
    galaxyTooltip: "Galàxia externa a la Via Làctea (Grup Local / Satèl·lit)",
    modalHtml: `
  <div class="modal-title">
    <span>🌌</span> Física del Moviment Helicoïdal i Escales
  </div>

  <div class="modal-section">
    <h3>1. Per què una hèlix en 3D? (Marcs de Referència)</h3>
    <p>
      El moviment helicoïdal dels planetes <strong>no es deu a cap força misteriosa</strong> ni a un arrossegament gravitatori especial. És simplement una conseqüència directa del <strong>Principi de Relativitat de Galileu</strong> en canviar el marc de referència:
    </p>
    <ul style="margin-left: 20px; margin-top: 6px;">
      <li><strong>Marc heliocèntric (Sol en repòs):</strong> Conforme a la 1a Llei de Kepler, els planetes descriuen <strong>òrbites el·líptiques no concèntriques</strong> amb el Sol situat en un dels focus comuns (no pas cercles concèntrics), amb diferents excentricitats orbitals (notables a Mercuri i Mart) i inclinacions tridimensionals respecte a l'eclíptica.</li>
      <li><strong>Marc galactocèntric (Sagitari A* al centre):</strong> El Sol es trasllada a uns <strong>~220 km/s</strong> (~792 000 km/h) en la seva òrbita galàctica. En compondre la translació curvilínia amb la revolució orbital periòdica, la trajectòria geomètrica resultant a l'espai inercial és una <strong>hèlix cònica</strong>.</li>
    </ul>
  </div>

  <div class="modal-alert">
    <strong>⚠️ Desmentint la faula del "Vòrtex Solar":</strong><br>
    A internet abunda una animació pseudocientífica que mostra el Sol solcant l'espai com el cap d'un cometa, amb els planetes arrossegats al darrere formant una estela vertical. <strong>Aquest model és físicament incorrecte</strong>:
    <ul style="margin-left: 18px; margin-top: 4px;">
      <li>El Sistema Solar <strong>NO roda com una roda de carro</strong> ni el pla eclíptic és perpendicular a la trajectòria.</li>
      <li>L'eclíptica manté una inclinació fixa de <strong>60,2&deg;</strong> a l'espai inercial per conservació del moment angular.</li>
      <li>Degut a aquesta inclinació, els planetes passen <em>per davant</em> del Sol en una part de la seva òrbita i <em>per darrere</em> en l'altra. Mai no van a remolc!</li>
    </ul>
  </div>

  <div class="modal-section">
    <h3>2. Oscil·lació Vertical a través del Disc Galàctic</h3>
    <p>
      A més d'orbitar a 26 000 anys llum del centre galàctic (període de ~230 milions d'anys), el Sol experimenta una oscil·lació vertical harmònica suau perpendicular al pla galàctic degut a l'atracció de la massa del disc estel·lar:
    </p>
    <ul style="margin-left: 20px; margin-top: 6px;">
      <li>El període d'oscil·lació vertical és d'aproximadament <strong>55 a 65 milions d'anys</strong> (completant 4 oscil·lacions harmòniques completes per òrbita galàctica).</li>
      <li>En cada volta completa a la galàxia, el Sol <strong>travessa de banda a banda el pla galàctic 8 vegades</strong> (4 ascensos Sud &rarr; Nord i 4 descensos Nord &rarr; Sud), emergint netament i suaument a través de la densa banda estel·lar de la Via Làctea.</li>
    </ul>
  </div>

  <div class="modal-section">
    <h3>3. Estructura Real de la Via Làctea i Ubicació del Sol</h3>
    <p>
      Durant dècades es va representar comunament la Via Làctea com una galàxia de 4 braços majors idèntics. No obstant això, l'astrofísica moderna ha demostrat una estructura molt més fascinant:
    </p>
    <ul style="margin-left: 20px; margin-top: 6px;">
      <li><strong>El cens de massa estel·lar (Telescopi Espacial Spitzer):</strong> Les observacions infraroges de les estrelles velles van revelar que la galàxia posseeix <strong>DOS braços majors principals (Major Arms)</strong>: el <em>Braç de l'Escut-Centaure</em> i el <em>Braç de Perseu</em>, que neixen directament als extrems oposats de la barra galàctica central (inclinada ~28&deg;).</li>
      <li><strong>Els dos braços menors (Minor Arms):</strong> El <em>Braç de Sagitari-Carina</em> i el <em>Braç de Norma-Exterior</em> tenen menor densitat d'estrelles velles, però són extraordinàriament rics en gas interestel·lar, núvols moleculars i vivers de formació estel·lar recent (regions HII rosàcies i cúmuls joves O/B).</li>
      <li><strong>On resideix el Sistema Solar? El Braç Local (Esporó d'Orió):</strong> El Sol <strong>no</strong> està a Perseu ni a Sagitari, sinó al <strong>Braç Local (Local Arm / Esporó d'Orió)</strong>, situat a ~26 700 anys llum del nucli galàctic. Les mesures de radiointerferometria de molt llarga base (VLBI, sondeig BeSSeL, Reid et al.) van confirmar que és una estructura prominent de més de 20 000 anys llum de longitud, a l'interior de la qual el Sistema Solar avança a ~220 km/s.</li>
      <li><strong>Rotació física i ones de densitat (Lin-Shu):</strong> Els braços espirals no són estructures rígides d'estrelles fixes, sinó ones de densitat gravitatòries que roten a la velocitat de patró (&Omega;<sub>p</sub> &approx; 0,88 &Omega;<sub>&odot;</sub>). En residir a prop del <em>cercle de corrotació</em>, el Sol no solca la galàxia en solitari com un objecte errant, sinó que avança immers en el flux del seu veïnat estel·lar i el seu braç local.</li>
      <li><strong>Per què no veiem les constel·lacions terrestres (Orió, Ossa Major)?</strong> Les constel·lacions familiars són asterismes aparents formats per estrelles locals molt properes al Sol (a desenes o pocs centenars d'anys llum). En observar la Via Làctea des de l'espai exterior a escala macro-galàctica, aquestes estrelles locals queden subsumides en el punt solar. L'entorn visible al voltant de la Via Làctea no són les constel·lacions terrestres, sinó les <strong>galàxies satèl·lits i veïnes del Grup Local</strong> (el Gran i Petit Núvol de Magallanes, la majestuosa Galàxia d'Andròmeda M31, el Triangle M33 i galàxies de camp profund).</li>
    </ul>
  </div>

  <div class="modal-tip">
    <strong>🔭 Compressió Didàctica d'Escales:</strong><br>
    A l'Univers real, el diàmetre de l'òrbita de Neptú és de ~60 Unitats Astronòmiques (~8 hores llum), mentre que la distància al centre galàctic és de <strong>26 670 anys llum</strong> (30 milions de vegades més gran!).
    <br><br>
    Si dibuixéssim les proporcions 1:1 a la pantalla, els planetes serien <em>invisibles a nivell subatòmic</em> o la galàxia ocuparia desenes de quilòmetres. Per això, la simulació aplica una <strong>compressió radial logarítmica i temporal equilibrada</strong> que permet contemplar simultàniament en un sol enquadrament Sagitari A*, l'avanç galàctic i les espirals planetàries.
  </div>`
  },
  en: {
    pageTitle: "Milky Way 3D • Helical Motion of the Solar System",
    appTitle: "Helical Motion of the Solar System",
    appSubtitle1: "Milky Way &bull; Galactocentric frame",
    appSubtitle2: "3D orbital simulation around Sagittarius A* with harmonic vertical oscillation and inertial ecliptic tilt at 60.2&deg;.",
    exitPresentation: "✕ Exit Presentation Mode",
    planetDefault: "Planet",
    closeCardTitle: "Close card",
    cardDist: "Semi-Major Axis (a):",
    cardEcc: "Orbital Eccentricity (e):",
    cardInc: "Ecliptic Inclination (i):",
    cardPeriod: "Real Orbital Period:",
    cardVHel: "Heliocentric Speed:",
    cardVGal: "Resulting Galactic Speed:",
    cardFollowBtn: "<span>🎯</span> Follow with Camera",
    hudTitle: "Milky Way 3D",
    hudSimTime: "Simulated Time",
    hudGalacticYear: "Galactic Year",
    hudOrbitalSpeed: "Orbital Speed",
    hudDistCore: "Distance to Core",
    hudDistCoreVal: "~26,670 ly",
    hudGalacticLocation: "Sun's Galactic Location",
    hudVerticalOsc: "Vertical Oscillation Z<sub>gal</sub> (Plane Y=0)",
    hudEarthSubval: "Earth orbits (1 rev = 1 yr)",
    gfxFps: "FPS",
    gfxRes: "Resolution",
    gfxStars: "Stars",
    gfxDraws: "Calls / Tri",
    telemetryCloseTitle: "Hide telemetry panel",
    hudScaleNote: "<span>ℹ️</span> <div><strong>Didactic time scale:</strong> 1 Galactic Year (GY) = <strong>~230 million Earth years</strong>. Solar translation is accelerated relative to planetary orbits so both cycles can be viewed together.</div>",
    controlTimeScaleNote: "<span>💡</span> <div><strong>Time compression:</strong> 1 GY = ~230 M Earth years. Both time scales are decoupled so planetary spirals and galactic motion are visible simultaneously.</div>",
    panelTitle: "Solar System Orbiting",
    langGroupTitle: "Language",
    collapseTitle: "Minimize panel to icon",
    pillVisualizacion: "Visualization",
    openControlsTitle: "Open visualization controls",
    timeGroupTitle: "Time & Playback",
    pause: "Pause",
    play: "Resume",
    resetTime: "<span>↺</span> Reset T",
    resetTimeTitle: "Reset clock",
    speedLabel: "Playback speed:",
    trailLenLabel: "Trail length:",
    clearTrails: "<span>🧹</span> Clear trails",
    clearTrailsTitle: "Clear trails history",
    camGroupTitle: "Reference Frame & Camera",
    camHelicalTitle: "Follow the Sun (Helical)",
    camHelicalDesc: "Accompanies solar translation in free 3D",
    camGalacticTitle: "Global Galactic View",
    camGalacticDesc: "Centered on Sagittarius A* and spiral arms",
    camClassicTitle: "Classic Heliocentric (Flat)",
    camClassicDesc: "Fixed to ecliptic plane (elliptical orbits)",
    camSgrATitle: "Black Hole (Sagittarius A*)",
    camSgrADesc: "Kinematic focus on accretion disk",
    layersGroupTitle: "Layers & Options",
    layerPlanetTrails: "Planetary trails (Helices)",
    layerSunTrail: "Sun's golden trail",
    layerGalacticGrid: "Galactic Plane Grid (Y=0)",
    layerMilkyWayArms: "Milky Way Spiral Arms",
    layerArmLabels: "Galactic arms",
    layerExternalGalaxies: "Neighboring Galaxies (Local Group)",
    layerEclipticPlane: "Translucent Ecliptic Disc (60.2&deg;)",
    layerHeliosphere: "Heliosphere & cosmic wind",
    layerEarthAxes: "Earth precession axis & ecliptic normal",
    layerNearbyStars: "Nearby stars (Solar neighborhood)",
    layerVelocityVector: "Solar translation vector (~220 km/s)",
    vectorsGroupTitle: "Vectors & Precession",
    layerEarthVelocity: "Earth translation vector (~30 km/s)",
    layerEarthRotAxis: "Earth rotation axis (23.4°)",
    layerEclipticAxis: "Ecliptic normal axis (60.2°)",
    layerPrecessionCircles: "Precession circles",
    layerLabels: "Labels",
    layerSolarLabels: "Solar System",
    layerNearbyStarLabels: "Nearby stars",
    layerGalaxyLabels: "Galaxies",
    layerTelemetry: "Telemetry HUD Panel",
    presentationModeBtn: "<span>📺</span> Presentation Mode (Clean Screen)",
    didacticBtnShort: "Didactic Guide",
    didacticBtnTitle: "On Scale and the \"Vortex Myth\"",
    didacticModalBtn: "<span>💡</span> On Scale and the \"Vortex Myth\"",
    modalCloseTitle: "Close window",
    telemetry: {
      yearsUnit: "years",
      realMyUnit: "M real years",
      galYearUnit: "GY",
      lyUnit: "ly",
      northHemisphere: "Galactic North",
      southHemisphere: "Galactic South",
      inNorthHemisphere: "In North Galactic Hemisphere",
      inSouthHemisphere: "In South Galactic Hemisphere",
      planePrefix: "Plane Y=0",
      nodeAscending: "Crossing South → North (Ascending node)",
      nodeDescending: "Crossing North → South (Descending node)",
      armRegions: {
        local: "Local Arm (Orion Spur)",
        interOrionPerseus: "Interarm Region (Orion → Perseus)",
        crossPerseus: "Crossing: Perseus Arm (Major)",
        interPerseusSag: "Interarm Region (Perseus → Sagittarius)",
        crossSag: "Crossing: Sagittarius-Carina Arm (Minor)",
        interSagOrion: "Interarm Region (Sagittarius → Orion)"
      }
    },
    labels: {
      sun: "Sun",
      sgra: "Sagittarius A* (4×10⁶ M☉)"
    },
    planets: [
      { name: "Mercury", period: "88 d" },
      { name: "Venus",   period: "225 d" },
      { name: "Earth",   period: "365 d" },
      { name: "Mars",    period: "687 d" },
      { name: "Jupiter", period: "11.9 y" },
      { name: "Saturn",  period: "29.5 y" },
      { name: "Uranus",  period: "84 y" },
      { name: "Neptune", period: "165 y" }
    ],
    arms: [
      "Perseus Arm (Major)",
      "Scutum-Centaurus Arm (Major)",
      "Sagittarius-Carina Arm (Minor)",
      "Local Arm / Orion (Sun's Location)",
      "Norma-Outer Arm (Minor)"
    ],
    galaxies: [
      "Andromeda Galaxy (M31 • 2.5 M ly)",
      "Triangulum Galaxy (M33 • 3.0 M ly)",
      "Large Magellanic Cloud (LMC • 163,000 ly)",
      "Small Magellanic Cloud (SMC • 200,000 ly)",
      "Sagittarius Dwarf Spheroidal (Sgr dSph)",
      "Barnard's Galaxy (NGC 6822)",
      "Fornax Dwarf Spheroidal (Fornax dSph)"
    ],
    galaxyTooltip: "External galaxy to the Milky Way (Local Group / Satellite)",
    modalHtml: `
  <div class="modal-title">
    <span>🌌</span> Physics of Helical Motion and Scales
  </div>

  <div class="modal-section">
    <h3>1. Why a 3D Helix? (Reference Frames)</h3>
    <p>
      The helical motion of the planets is <strong>not caused by any mysterious force</strong> or special gravitational drag. It is simply a direct consequence of the <strong>Galilean Principle of Relativity</strong> when shifting the reference frame:
    </p>
    <ul style="margin-left: 20px; margin-top: 6px;">
      <li><strong>Heliocentric frame (Sun at rest):</strong> In accordance with Kepler's 1st Law, the planets trace <strong>non-concentric elliptical orbits</strong> with the Sun at one common focus (not concentric circles), having distinct orbital eccentricities (notably Mercury and Mars) and three-dimensional inclinations relative to the ecliptic.</li>
      <li><strong>Galactocentric frame (Sagittarius A* at center):</strong> The Sun translates at approximately <strong>~220 km/s</strong> (~792,000 km/h) in its galactic orbit. Combining this curvilinear translation with periodic orbital revolution, the resulting geometric trajectory in inertial space is a <strong>conical helix</strong>.</li>
    </ul>
  </div>

  <div class="modal-alert">
    <strong>⚠️ Debunking the "Solar Vortex" Myth:</strong><br>
    A pseudoscientific animation frequently circulates online showing the Sun plowing through space like a comet's head, with planets trailing behind forming a vertical wake. <strong>That model is physically false</strong>:
    <ul style="margin-left: 18px; margin-top: 4px;">
      <li>The Solar System <strong>does NOT roll like a wagon wheel</strong>, nor is the ecliptic plane perpendicular to the flight path.</li>
      <li>The ecliptic maintains a fixed tilt of <strong>60.2&deg;</strong> in inertial space due to conservation of angular momentum.</li>
      <li>Because of this tilt, planets travel <em>in front of</em> the Sun during part of their orbit and <em>behind</em> it during the other. They are never towed behind!</li>
    </ul>
  </div>

  <div class="modal-section">
    <h3>2. Vertical Oscillation through the Galactic Disc</h3>
    <p>
      In addition to orbiting 26,000 light-years from the galactic center (~230 million year period), the Sun undergoes a gentle harmonic vertical oscillation perpendicular to the galactic plane due to the gravitational pull of the stellar disc's mass:
    </p>
    <ul style="margin-left: 20px; margin-top: 6px;">
      <li>The vertical oscillation period is approximately <strong>55 to 65 million years</strong> (completing 4 full harmonic cycles per galactic orbit).</li>
      <li>In each full revolution around the galaxy, the Sun <strong>crosses the galactic plane 8 times</strong> (4 ascending South &rarr; North and 4 descending North &rarr; South), emerging smoothly through the dense stellar band of the Milky Way.</li>
    </ul>
  </div>

  <div class="modal-section">
    <h3>3. Real Structure of the Milky Way & Solar Location</h3>
    <p>
      For decades, the Milky Way was commonly depicted as a symmetrical 4-major-arm galaxy. Modern astrophysics, however, has revealed a far richer structure:
    </p>
    <ul style="margin-left: 20px; margin-top: 6px;">
      <li><strong>Stellar Mass Census (Spitzer Space Telescope):</strong> Infrared observations of old stars revealed that the galaxy possesses <strong>TWO principal Major Arms</strong>: the <em>Scutum-Centaurus Arm</em> and the <em>Perseus Arm</em>, originating directly from opposite ends of the central galactic bar (~28&deg; tilt).</li>
      <li><strong>The Two Minor Arms:</strong> The <em>Sagittarius-Carina Arm</em> and the <em>Norma-Outer Arm</em> have lower old-star density, but are extraordinarily rich in interstellar gas, molecular clouds, and active star nurseries (pinkish HII regions and young O/B star clusters).</li>
      <li><strong>Where does the Solar System reside? The Local Arm (Orion Spur):</strong> The Sun is <strong>not</strong> in Perseus or Sagittarius, but in the <strong>Local Arm (Orion Spur)</strong>, located ~26,700 light-years from the galactic nucleus. Very Long Baseline Interferometry (VLBI, BeSSeL survey, Reid et al.) confirmed it is a prominent structure over 20,000 light-years long, within which the Solar System moves at ~220 km/s.</li>
      <li><strong>Physical Rotation & Density Waves (Lin-Shu):</strong> Spiral arms are not rigid star spokes, but gravitational density waves rotating at pattern speed (&Omega;<sub>p</sub> &approx; 0.88 &Omega;<sub>&odot;</sub>). Residing near the <em>corotation radius</em>, the Sun does not travel alone as a rogue object, but moves embedded within the galactic flow of its stellar neighborhood and local arm.</li>
      <li><strong>Why can't we see Earth constellations (Orion, Ursa Major)?</strong> Familiar constellations are apparent asterisms made of local stars very close to the Sun (tens or hundreds of light-years away). When observing the Milky Way from deep space at a macro-galactic scale, those local stars merge into the single solar point. The true visible cosmic environment around the Milky Way consists of the <strong>satellite and neighboring galaxies of the Local Group</strong> (the Large and Small Magellanic Clouds, the majestic Andromeda Galaxy M31, Triangulum M33, and deep-field galaxies).</li>
    </ul>
  </div>

  <div class="modal-tip">
    <strong>🔭 Didactic Spatial and Temporal Scale Compression:</strong><br>
    <strong>1. Spatial scale:</strong> In the physical Universe, Neptune's orbital diameter is ~60 Astronomical Units (~8 light-hours), while the distance to the galactic center is <strong>26,670 light-years</strong> (30 million times larger!). If drawn to 1:1 scale, planets would be invisible or the galaxy would span kilometers.
    <br><br>
    <strong>2. Didactic time decoupling:</strong> Earth completes 1 orbit around the Sun in <strong>1 Earth year</strong>, while the Sun takes <strong>~230 million Earth years to complete 1 Galactic Year (GY)</strong>. If run 1:1 in real time, to see the Sun advance just 1% of its galactic orbit (0.01 GY), Earth would have to spin <strong>2.3 million times</strong> (a supersonic blur). The simulation therefore decouples and accelerates solar translation relative to planetary revolution so both cycles are clearly observable together.
  </div>`
  }
};

let currentLang = 'es';

function initLanguage() {
  if (!window.CosmosI18n) return;
  CosmosI18n.initDataI18n({
    dictionaries: I18N,
    defaultLang: (typeof DEFAULT_SITE_LANG !== 'undefined' ? DEFAULT_SITE_LANG : 'ca'),
    onApply: (lang) => {
      currentLang = lang;

      const modalBox = document.getElementById('modal-content-container');
      if (modalBox && I18N[lang].modalHtml) {
        modalBox.innerHTML = I18N[lang].modalHtml;
      }

      if (typeof labelSun !== 'undefined' && labelSun.el) {
        labelSun.el.textContent = I18N[lang].labels.sun;
      }
      if (typeof labelSgrA !== 'undefined' && labelSgrA.el) {
        labelSgrA.el.textContent = I18N[lang].labels.sgra;
      }
      if (typeof planetLabelObjects !== 'undefined' && planetLabelObjects.length) {
        planetLabelObjects.forEach((obj, idx) => {
          if (I18N[lang].planets[idx]) obj.el.textContent = I18N[lang].planets[idx].name;
        });
      }
      if (typeof armLabelObjects !== 'undefined' && armLabelObjects.length) {
        armLabelObjects.forEach((obj, idx) => {
          if (I18N[lang].arms[idx]) obj.el.textContent = I18N[lang].arms[idx];
        });
      }
      if (typeof galaxyLabelObjects !== 'undefined' && galaxyLabelObjects.length) {
        galaxyLabelObjects.forEach((obj, idx) => {
          if (I18N[lang].galaxies[idx]) obj.el.textContent = I18N[lang].galaxies[idx];
          obj.el.title = I18N[lang].galaxyTooltip;
        });
      }

      const textPlayPause = document.getElementById('text-play-pause');
      if (textPlayPause) {
        textPlayPause.textContent = State.isPlaying ? I18N[lang].pause : I18N[lang].play;
      }

      if (typeof G_SCALE !== 'undefined' && typeof currentSunPos !== 'undefined') {
        const curTheta = G_SCALE.galOmega * State.simTime;
        updateTelemetry(curTheta, currentSunPos.y, 0);
      }

      if (State.selectedPlanet && typeof updatePlanetCardData === 'function') {
        const nameEl = document.getElementById('card-planet-name');
        if (nameEl && I18N[lang].planets[State.selectedPlanet.index]) {
          nameEl.textContent = I18N[lang].planets[State.selectedPlanet.index].name;
        }
        const periodEl = document.getElementById('card-period');
        if (periodEl && I18N[lang].planets[State.selectedPlanet.index]) {
          periodEl.textContent = I18N[lang].planets[State.selectedPlanet.index].period;
        }
        updatePlanetCardData(State.selectedPlanet);
      }
    }
  });
}

