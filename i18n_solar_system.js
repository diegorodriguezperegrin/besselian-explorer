/* =========================================================================
   COSMOS MATARÓ - INTERNACIONALIZACIÓN SISTEMA SOLAR 3D (i18n_solar_system.js)
   Diccionario trilingüe completo: Català (ca, por defecto), Español (es), English (en).
   ========================================================================= */
(function (global) {
  'use strict';

  const SOLAR_SYSTEM_I18N = {
    ca: {
      pageTitle: 'Sistema Solar 3D — Simulador Orbital | Cosmos Mataró',
      appTitle: 'Sistema Solar 3D',
      pillObjects: 'Objectes i Efemèrides',
      pillVisual: 'Visualització',
      pillTime: 'Temps',
      tabCatalog: 'Catàleg',
      tabEphemeris: 'Efemèrides',
      searchPlaceholder: 'Cercar planeta, cometa, asteroide…',
      clearSearch: 'Netejar cerca',
      emptySearch: 'Cap objecte coincideix amb la cerca.',
      eventsTitle: 'Esdeveniments destacats',
      btnCenter: 'Centrar',
      btnFollow: 'Seguir',
      btnFollowing: 'Seguint',
      btnViewFromEarth: 'Veure des de la Terra',
      crossLinkEclipse: 'Obrir Solar Eclipse Explorer',
      crossLinkJS: 'Obrir Júpiter i Saturn',
      scaleTitle: 'Escala de distàncies',
      scaleTrue: 'Real (UA)',
      scaleCompact: 'Compacta',
      planetSizeLabel: 'Mida dels planetes',
      camTitle: 'Vistes de càmera',
      camTop: 'Superior',
      camOblique: 'Obliqua',
      camEdge: 'De cantó',
      camInner: 'Interiors',
      camOuter: 'Exteriors',
      camEarth: 'Des de Terra',
      layersTitle: 'Capes visuals',
      layerOrbits: 'Òrbites',
      layerLabels: 'Etiquetes',
      layerMoons: 'Llunes principals',
      layerBelts: 'Cinturó asteroides i Kuiper',
      layerComets: 'Cometes i cues solars',
      layerInterstellar: 'Interestel·lars',
      layerSpacecraft: 'Sondes espacials',
      layerAsteroids: 'Asteroides i NEOs',
      layerDwarfs: 'Planetes nans',
      layerGrid: 'Graella eclíptica (UA)',
      layerZodiac: 'Cercle zodiacal',
      layerElongation: 'Línia d’elongació',
      layerStars: 'Fons estel·lar',
      btnPresentation: 'Mode presentació',
      exitPresentation: 'Sortir de presentació',
      btnCopyLink: 'Copiar enllaç',
      linkCopied: 'Enllaç copiat!',
      guideBtn: 'Guia Didàctica',
      guideTitle: 'Guia Didàctica — Sistema Solar 3D',
      closeLabel: 'Tancar',
      minimizeLabel: 'Minimitzar',
      liveBtn: 'LIVE',
      pausedLabel: 'Pausat',
      utcHint: 'Temps UTC',
      speedReal: '1× real',
      playPauseTitle: 'Reproduir / Pausar (Espai)',
      stepBackTitle: 'Retrocedir 1 dia',
      stepFwdTitle: 'Avançar 1 dia',
      slowerTitle: 'Menys velocitat',
      fasterTitle: 'Més velocitat',
      resetTimeTitle: 'Tornar a temps real',
      unitAU: 'UA',
      unitKms: 'km/s',
      unitMin: 'min',
      unitYr: 'anys',
      unitDays: 'd',
      unitMag: 'mag',
      lblDistSun: 'Dist. al Sol (r)',
      lblDistEarth: 'Dist. a la Terra (Δ)',
      lblSpeed: 'Velocitat orbital',
      lblLightTime: 'Temps-llum',
      lblElongation: 'Elongació solar',
      lblPhase: 'Fase / Il·lum.',
      lblRa: 'Ascensió recta',
      lblDec: 'Declinació',
      lblConstellation: 'Constel·lació',
      lblMag: 'Magnitud est.',
      lblPerihelion: 'Periheli (q)',
      lblAphelion: 'Afeli (Q)',
      lblEcc: 'Excentricitat (e)',
      lblInc: 'Inclinació (i)',
      lblPeriod: 'Període orbital',
      lblOpenOrbit: 'Òrbita oberta',
      lblOrbitalElements: 'Elements orbitals',
      lblNodeAsc: 'Node asc. ☊',
      lblNodeDesc: 'Node desc. ☋',
      lblPeriShort: 'q',
      lblAphShort: 'Q',
      cats: {
        all: 'Tots',
        star: 'Estrella',
        planet: 'Planetes',
        dwarf: 'Nans',
        asteroid: 'Asteroides',
        comet: 'Cometes',
        interstellar: 'Interestel·lars',
        spacecraft: 'Sondes'
      },
      catSingular: {
        star: 'Estrella',
        planet: 'Planeta',
        dwarf: 'Planeta nan',
        asteroid: 'Asteroide / NEO',
        comet: 'Cometa',
        interstellar: 'Interestel·lar',
        spacecraft: 'Sonda espacial'
      },
      constellations: {
        ari: 'Àries', tau: 'Taure', gem: 'Bessons', cnc: 'Cranc',
        leo: 'Lleó', vir: 'Verge', lib: 'Balança', sco: 'Escorpí',
        oph: 'Ofiüc', sgr: 'Sagitari', cap: 'Capricorn', aqr: 'Aquari',
        psc: 'Peixos', pav: 'Pau', dra: 'Dragó', oct: 'Octant'
      },
      events: {
        now: 'Ara (Temps real)',
        eclipse2026: 'Eclipsi solar total 2026',
        apophis2029: 'Pas ras d’Apophis',
        halley2061: 'Periheli d’1P/Halley',
        tsuchinshan2024: 'Periheli C/2023 A3',
        conjunction2020: 'Gran conjunció Júp.-Sat.',
        oumuamua2017: 'Periheli 1I/’Oumuamua',
        newhorizons2015: 'Sobrevoleig de Plutó'
      },
      bodies: {
        sun: { name: 'Sol', desc: 'Estrella nana groga de tipus G2V que concentra el 99,86% de la massa del Sistema Solar.' },
        mercury: { name: 'Mercuri', desc: 'El planeta més interior i petit, amb l’excentricitat orbital més alta entre els planetes majors.' },
        venus: { name: 'Venus', desc: 'Planeta rocós amb rotació retrògrada lenta i una atmosfera densa de CO₂.' },
        earth: { name: 'Terra', desc: 'El nostre planeta, a 1 UA del Sol, amb la Lluna com a satèl·lit natural principal.' },
        mars: { name: 'Mart', desc: 'El planeta vermell, amb una òrbita força excèntrica i dues petites llunes (Fobos i Deimos).' },
        jupiter: { name: 'Júpiter', desc: 'El gegant gasós més gran; domina la dinàmica orbital amb les seves 4 llunes galileanes.' },
        saturn: { name: 'Saturn', desc: 'Cèlebre pel seu extens sistema d’anells de gel i roca i pel satèl·lit Tità.' },
        uranus: { name: 'Urà', desc: 'Gegant de gel amb l’eix de rotació inclinat 97,8°, girant gairebé «ajagut».' },
        neptune: { name: 'Neptú', desc: 'El planeta major més llunyà, a ~30 UA, amb un període orbital de 165 anys.' },
        pluto: { name: 'Plutó', desc: 'Planeta nan del cinturó de Kuiper amb òrbita inclinada (17,1°) i ressonància 2:3 amb Neptú.' },
        ceres: { name: 'Ceres', desc: 'L’únic planeta nan del cinturó principal d’asteroides, visitat per la sonda Dawn.' },
        eris: { name: 'Eris', desc: 'Planeta nan massiu del disc dispers amb una òrbita molt inclinada (44°).' },
        makemake: { name: 'Makemake', desc: 'Planeta nan clàssic del cinturó de Kuiper amb superfície gelada de metà.' },
        haumea: { name: 'Haumea', desc: 'Planeta nan de forma allargada i rotació ultraràpida (~3,9 h) amb sistema d’anells.' },
        vesta: { name: '4 Vesta', desc: 'Un dels asteroides més grans i brillants del cinturó principal.' },
        pallas: { name: '2 Pal·les', desc: 'Segon asteroide descobert, notable per la seva elevada inclinació orbital (34,8°).' },
        juno: { name: '3 Juno', desc: 'Asteroide rocós del cinturó principal descobert el 1804.' },
        psyche: { name: '16 Psique', desc: 'Asteroide ric en metalls, objectiu de la missió Psyche de la NASA.' },
        eros: { name: '433 Eros', desc: 'Asteroide proper a la Terra (NEO) orbitat i aterrat per la sonda NEAR Shoemaker.' },
        apophis: { name: '99942 Apophis', desc: 'Asteroide proper a la Terra que passarà a només ~32 000 km de la superfície el 13 d’abril de 2029.' },
        bennu: { name: '101955 Bennu', desc: 'Asteroide NEO carbonaci del qual la sonda OSIRIS-REx va recollir mostres.' },
        ryugu: { name: '162173 Ryugu', desc: 'Asteroide NEO visitat per Hayabusa2, que va retornar mostres primitives a la Terra.' },
        halley: { name: '1P/Halley', desc: 'El cometa periòdic més famós, retrògrad (i = 162°), amb proper periheli el juliol de 2061.' },
        encke: { name: '2P/Encke', desc: 'Cometa amb el període orbital més curt conegut (~3,3 anys), origen dels Taurides.' },
        churyumov: { name: '67P/C–G', desc: 'Cometa estudiat in situ per la missió Rosetta i el mòdul Philae de l’ESA.' },
        pons_brooks: { name: '12P/Pons–Brooks', desc: 'Cometa criovolcànic de tipus Halley que va arribar al periheli l’abril de 2024.' },
        tsuchinshan_atlas: { name: 'C/2023 A3', desc: 'Cometa Tsuchinshan–ATLAS, brillant cometa retrògrad que va passar pel periheli el setembre de 2024.' },
        neowise: { name: 'C/2020 F3', desc: 'Cometa NEOWISE, un dels grans cometes observables a ull nu de l’estiu de 2020.' },
        hale_bopp: { name: 'C/1995 O1', desc: 'Gran cometa Hale–Bopp, visible a ull nu durant 18 mesos el 1996–1997.' },
        atlas_g3: { name: 'C/2024 G3', desc: 'Cometa ATLAS rasant del Sol (q = 0,093 UA) amb periheli el gener de 2025.' },
        oumuamua: { name: '1I/’Oumuamua', desc: 'Primer objecte interestel·lar confirmat, en trajectòria hiperbòlica (e = 1,20).' },
        borisov: { name: '2I/Borisov', desc: 'Primer cometa interestel·lar confirmat, amb excentricitat clarament hiperbòlica (e = 3,36).' },
        voyager1: { name: 'Voyager 1', desc: 'L’objecte humà més llunyà de la Terra; va superar 1 dia-llum de distància el novembre de 2026.' },
        voyager2: { name: 'Voyager 2', desc: 'Única sonda que ha visitat els quatre gegants; navega sota el pla eclíptic (lat. −39°).' },
        newhorizons: { name: 'New Horizons', desc: 'Va sobrevolar Plutó el 2015 i Arrokoth el 2019; s’allunya a ~2,9 UA/any.' },
        parker: { name: 'Parker Solar Probe', desc: 'Sonda solar que s’apropa a menys de 0,05 UA del Sol en òrbita molt excèntrica.' },
        jwst: { name: 'JWST', desc: 'Telescopi espacial James Webb en òrbita d’halo al punt de Lagrange Sol–Terra L2.' }
      },
      guideHtml: `
        <section>
          <h2><i class="fa-solid fa-compass"></i> Escala Real (UA) vs. Escala Compacta</h2>
          <p>En <strong>escala real</strong> totes les distàncies segueixen la proporció exacta en unitats astronòmiques (1 UA ≈ 149,6 M km), ideal per apreciar el buit entre els planetes exteriors. L’<strong>escala compacta</strong> aplica una compressió radial (<code>R ∝ r<sup>0,52</sup></code>) per poder veure alhora Mercuri, els planetes gegants i el cinturó de Kuiper.</p>
        </section>
        <section>
          <h2><i class="fa-solid fa-arrows-rotate"></i> Efemèrides i lleis de Kepler</h2>
          <p>Les posicions es calculen resolent l’equació de Kepler en temps real per a òrbites <strong>el·líptiques</strong>, <strong>quasi-parabòliques</strong> (Barker) i <strong>hiperbòliques</strong> (com 1I/’Oumuamua i 2I/Borisov). En seleccionar un cos es mostren el periheli (<strong>q</strong>), l’afeli (<strong>Q</strong>) i els nodes (<strong>☊ / ☋</strong>) respecte a l’eclíptica.</p>
        </section>
        <section>
          <h2><i class="fa-solid fa-meteor"></i> Cometes, cues solars i elongació</h2>
          <p>La cua de pols i la cua iònica dels cometes apunten sempre en direcció <strong>antisolar</strong> (allunyant-se del Sol) i creixen a mesura que disminueix la distància heliocèntrica. Activa <em>Línia d’elongació</em> per visualitzar l’angle Sol–Terra–Objecte.</p>
        </section>
        <section>
          <h2><i class="fa-solid fa-keyboard"></i> Dreceres de teclat</h2>
          <ul>
            <li><kbd>Espai</kbd> — Reproduir o pausar el temps</li>
            <li><kbd>0</kbd> — Centrar el Sol · <kbd>1</kbd>–<kbd>8</kbd> — Mercuri a Neptú</li>
            <li><kbd>R</kbd> — Restablir vista orbital</li>
            <li><kbd>P</kbd> — Activar/sortir del mode presentació</li>
          </ul>
        </section>`
    },

    es: {
      pageTitle: 'Sistema Solar 3D — Simulador Orbital | Cosmos Mataró',
      appTitle: 'Sistema Solar 3D',
      pillObjects: 'Objetos y Efemérides',
      pillVisual: 'Visualización',
      pillTime: 'Tiempo',
      tabCatalog: 'Catálogo',
      tabEphemeris: 'Efemérides',
      searchPlaceholder: 'Buscar planeta, cometa, asteroide…',
      clearSearch: 'Limpiar búsqueda',
      emptySearch: 'Ningún objeto coincide con la búsqueda.',
      eventsTitle: 'Eventos destacados',
      btnCenter: 'Centrar',
      btnFollow: 'Seguir',
      btnFollowing: 'Siguiendo',
      btnViewFromEarth: 'Ver desde la Tierra',
      crossLinkEclipse: 'Abrir Solar Eclipse Explorer',
      crossLinkJS: 'Abrir Júpiter y Saturno',
      scaleTitle: 'Escala de distancias',
      scaleTrue: 'Real (UA)',
      scaleCompact: 'Compacta',
      planetSizeLabel: 'Tamaño de planetas',
      camTitle: 'Vistas de cámara',
      camTop: 'Superior',
      camOblique: 'Oblicua',
      camEdge: 'De canto',
      camInner: 'Interiores',
      camOuter: 'Exteriores',
      camEarth: 'Desde Tierra',
      layersTitle: 'Capas visuales',
      layerOrbits: 'Órbitas',
      layerLabels: 'Etiquetas',
      layerMoons: 'Lunas principales',
      layerBelts: 'Cinturón asteroides y Kuiper',
      layerComets: 'Cometas y colas solares',
      layerInterstellar: 'Interestelares',
      layerSpacecraft: 'Sondas espaciales',
      layerAsteroids: 'Asteroides y NEOs',
      layerDwarfs: 'Planetas enanos',
      layerGrid: 'Rejilla eclíptica (UA)',
      layerZodiac: 'Círculo zodiacal',
      layerElongation: 'Línea de elongación',
      layerStars: 'Fondo estelar',
      btnPresentation: 'Modo presentación',
      exitPresentation: 'Salir de presentación',
      btnCopyLink: 'Copiar enlace',
      linkCopied: '¡Enlace copiado!',
      guideBtn: 'Guía Didáctica',
      guideTitle: 'Guía Didáctica — Sistema Solar 3D',
      closeLabel: 'Cerrar',
      minimizeLabel: 'Minimizar',
      liveBtn: 'LIVE',
      pausedLabel: 'Pausado',
      utcHint: 'Tiempo UTC',
      speedReal: '1× real',
      playPauseTitle: 'Reproducir / Pausar (Espacio)',
      stepBackTitle: 'Retroceder 1 día',
      stepFwdTitle: 'Avanzar 1 día',
      slowerTitle: 'Reducir velocidad',
      fasterTitle: 'Aumentar velocidad',
      resetTimeTitle: 'Volver a tiempo real',
      unitAU: 'UA',
      unitKms: 'km/s',
      unitMin: 'min',
      unitYr: 'años',
      unitDays: 'd',
      unitMag: 'mag',
      lblDistSun: 'Dist. al Sol (r)',
      lblDistEarth: 'Dist. a la Tierra (Δ)',
      lblSpeed: 'Velocidad orbital',
      lblLightTime: 'Tiempo-luz',
      lblElongation: 'Elongación solar',
      lblPhase: 'Fase / Ilum.',
      lblRa: 'Ascensión recta',
      lblDec: 'Declinación',
      lblConstellation: 'Constelación',
      lblMag: 'Magnitud est.',
      lblPerihelion: 'Perihelio (q)',
      lblAphelion: 'Afelio (Q)',
      lblEcc: 'Excentricidad (e)',
      lblInc: 'Inclinación (i)',
      lblPeriod: 'Período orbital',
      lblOpenOrbit: 'Órbita abierta',
      lblOrbitalElements: 'Elementos orbitales',
      lblNodeAsc: 'Nodo asc. ☊',
      lblNodeDesc: 'Nodo desc. ☋',
      lblPeriShort: 'q',
      lblAphShort: 'Q',
      cats: {
        all: 'Todos',
        star: 'Estrella',
        planet: 'Planetas',
        dwarf: 'Enanos',
        asteroid: 'Asteroides',
        comet: 'Cometas',
        interstellar: 'Interestelares',
        spacecraft: 'Sondas'
      },
      catSingular: {
        star: 'Estrella',
        planet: 'Planeta',
        dwarf: 'Planeta enano',
        asteroid: 'Asteroide / NEO',
        comet: 'Cometa',
        interstellar: 'Interestelar',
        spacecraft: 'Sonda espacial'
      },
      constellations: {
        ari: 'Aries', tau: 'Tauro', gem: 'Géminis', cnc: 'Cáncer',
        leo: 'Leo', vir: 'Virgo', lib: 'Libra', sco: 'Escorpio',
        oph: 'Ofiuco', sgr: 'Sagitario', cap: 'Capricornio', aqr: 'Acuario',
        psc: 'Piscis', pav: 'Pavo', dra: 'Dragón', oct: 'Octante'
      },
      events: {
        now: 'Ahora (Tiempo real)',
        eclipse2026: 'Eclipse solar total 2026',
        apophis2029: 'Paso rasante de Apophis',
        halley2061: 'Perihelio de 1P/Halley',
        tsuchinshan2024: 'Perihelio C/2023 A3',
        conjunction2020: 'Gran conjunción Júp.–Sat.',
        oumuamua2017: 'Perihelio 1I/’Oumuamua',
        newhorizons2015: 'Sobrevuelo de Plutón'
      },
      bodies: {
        sun: { name: 'Sol', desc: 'Estrella enana amarilla de tipo G2V que concentra el 99,86% de la masa del Sistema Solar.' },
        mercury: { name: 'Mercurio', desc: 'El planeta más interior y pequeño, con la mayor excentricidad orbital entre los planetas mayores.' },
        venus: { name: 'Venus', desc: 'Planeta rocoso con rotación retrógrada lenta y una densa atmósfera de CO₂.' },
        earth: { name: 'Tierra', desc: 'Nuestro planeta, a 1 UA del Sol, con la Luna como satélite natural principal.' },
        mars: { name: 'Marte', desc: 'El planeta rojo, con una órbita excéntrica y dos pequeñas lunas (Fobos y Deimos).' },
        jupiter: { name: 'Júpiter', desc: 'El mayor gigante gaseoso; domina la dinámica orbital junto a sus 4 lunas galileanas.' },
        saturn: { name: 'Saturno', desc: 'Célebre por su extenso sistema de anillos de hielo y roca y por su luna Titán.' },
        uranus: { name: 'Urano', desc: 'Gigante de hielo con eje inclinado 97,8°, girando casi «tumbado».' },
        neptune: { name: 'Neptuno', desc: 'El planeta mayor más lejano, a ~30 UA, con un período orbital de 165 años.' },
        pluto: { name: 'Plutón', desc: 'Planeta enano del cinturón de Kuiper con órbita inclinada (17,1°) y resonancia 2:3 con Neptuno.' },
        ceres: { name: 'Ceres', desc: 'Único planeta enano del cinturón principal de asteroides, visitado por la sonda Dawn.' },
        eris: { name: 'Eris', desc: 'Planeta enano masivo del disco disperso con órbita muy inclinada (44°).' },
        makemake: { name: 'Makemake', desc: 'Planeta enano clásico del cinturón de Kuiper con superficie helada de metano.' },
        haumea: { name: 'Haumea', desc: 'Planeta enano elipsoidal de rotación ultrarrápida (~3,9 h) con sistema de anillos.' },
        vesta: { name: '4 Vesta', desc: 'Uno de los asteroides más grandes y brillantes del cinturón principal.' },
        pallas: { name: '2 Palas', desc: 'Segundo asteroide descubierto, notable por su elevada inclinación orbital (34,8°).' },
        juno: { name: '3 Juno', desc: 'Asteroide rocoso del cinturón principal descubierto en 1804.' },
        psyche: { name: '16 Psique', desc: 'Asteroide rico en metales, objetivo de la misión Psyche de la NASA.' },
        eros: { name: '433 Eros', desc: 'Asteroide cercano a la Tierra (NEO) orbitado y visitado por la sonda NEAR Shoemaker.' },
        apophis: { name: '99942 Apophis', desc: 'Asteroide cercano a la Tierra que pasará a solo ~32 000 km de la superficie el 13 de abril de 2029.' },
        bennu: { name: '101955 Bennu', desc: 'Asteroide NEO carbonáceo del que la sonda OSIRIS-REx recogió muestras.' },
        ryugu: { name: '162173 Ryugu', desc: 'Asteroide NEO visitado por Hayabusa2, que trajo muestras primitivas a la Tierra.' },
        halley: { name: '1P/Halley', desc: 'El cometa periódico más famoso, retrógrado (i = 162°), con próximo perihelio en julio de 2061.' },
        encke: { name: '2P/Encke', desc: 'Cometa con el período orbital más corto conocido (~3,3 años), origen de las Táuridas.' },
        churyumov: { name: '67P/C–G', desc: 'Cometa estudiado in situ por la misión Rosetta y el módulo Philae de la ESA.' },
        pons_brooks: { name: '12P/Pons–Brooks', desc: 'Cometa criovolcánico tipo Halley que alcanzó el perihelio en abril de 2024.' },
        tsuchinshan_atlas: { name: 'C/2023 A3', desc: 'Cometa Tsuchinshan–ATLAS, brillante cometa retrógrado con perihelio en septiembre de 2024.' },
        neowise: { name: 'C/2020 F3', desc: 'Cometa NEOWISE, uno de los grandes cometas visibles a simple vista en 2020.' },
        hale_bopp: { name: 'C/1995 O1', desc: 'Gran cometa Hale–Bopp, visible a simple vista durante 18 meses en 1996–1997.' },
        atlas_g3: { name: 'C/2024 G3', desc: 'Cometa ATLAS rasante del Sol (q = 0,093 UA) con perihelio en enero de 2025.' },
        oumuamua: { name: '1I/’Oumuamua', desc: 'Primer objeto interestelar confirmado, en trayectoria hiperbólica (e = 1,20).' },
        borisov: { name: '2I/Borisov', desc: 'Primer cometa interestelar confirmado, con excentricidad claramente hiperbólica (e = 3,36).' },
        voyager1: { name: 'Voyager 1', desc: 'El objeto humano más lejano de la Tierra; superó 1 día-luz de distancia en noviembre de 2026.' },
        voyager2: { name: 'Voyager 2', desc: 'Única sonda que ha visitado los cuatro gigantes; navega bajo el plano eclíptico (lat. −39°).' },
        newhorizons: { name: 'New Horizons', desc: 'Sobrevoló Plutón en 2015 y Arrokoth en 2019; se aleja a ~2,9 UA/año.' },
        parker: { name: 'Parker Solar Probe', desc: 'Sonda solar que se acerca a menos de 0,05 UA del Sol en una órbita muy excéntrica.' },
        jwst: { name: 'JWST', desc: 'Telescopio espacial James Webb en órbita de halo en el punto de Lagrange Sol–Tierra L2.' }
      },
      guideHtml: `
        <section>
          <h2><i class="fa-solid fa-compass"></i> Escala Real (UA) vs. Escala Compacta</h2>
          <p>En <strong>escala real</strong> todas las distancias mantienen su proporción exacta en unidades astronómicas (1 UA ≈ 149,6 M km). La <strong>escala compacta</strong> aplica una compresión radial (<code>R ∝ r<sup>0,52</sup></code>) para observar simultáneamente los planetas interiores, los gigantes gaseosos y el cinturón de Kuiper.</p>
        </section>
        <section>
          <h2><i class="fa-solid fa-arrows-rotate"></i> Efemérides y leyes de Kepler</h2>
          <p>Las posiciones se calculan resolviendo la ecuación de Kepler en tiempo real para órbitas <strong>elípticas</strong>, <strong>casi parabólicas</strong> (Barker) e <strong>hiperbólicas</strong> (como 1I/’Oumuamua y 2I/Borisov). Al seleccionar un cuerpo se muestran el perihelio (<strong>q</strong>), el afelio (<strong>Q</strong>) y los nodos (<strong>☊ / ☋</strong>) respecto a la eclíptica.</p>
        </section>
        <section>
          <h2><i class="fa-solid fa-meteor"></i> Cometas, colas solares y elongación</h2>
          <p>Las colas de polvo e iónica de los cometas apuntan siempre en dirección <strong>antisolar</strong> y se intensifican al acercarse al Sol. Activa <em>Línea de elongación</em> para visualizar el ángulo Sol–Tierra–Objeto.</p>
        </section>
        <section>
          <h2><i class="fa-solid fa-keyboard"></i> Atajos de teclado</h2>
          <ul>
            <li><kbd>Espacio</kbd> — Reproducir o pausar el tiempo</li>
            <li><kbd>0</kbd> — Centrar el Sol · <kbd>1</kbd>–<kbd>8</kbd> — Mercurio a Neptuno</li>
            <li><kbd>R</kbd> — Restablecer vista orbital</li>
            <li><kbd>P</kbd> — Activar/salir del modo presentación</li>
          </ul>
        </section>`
    },

    en: {
      pageTitle: '3D Solar System — Orbital Simulator | Cosmos Mataró',
      appTitle: '3D Solar System',
      pillObjects: 'Objects & Ephemeris',
      pillVisual: 'Display',
      pillTime: 'Time',
      tabCatalog: 'Catalog',
      tabEphemeris: 'Ephemeris',
      searchPlaceholder: 'Search planet, comet, asteroid…',
      clearSearch: 'Clear search',
      emptySearch: 'No objects match your search.',
      eventsTitle: 'Featured events',
      btnCenter: 'Center',
      btnFollow: 'Follow',
      btnFollowing: 'Following',
      btnViewFromEarth: 'View from Earth',
      crossLinkEclipse: 'Open Solar Eclipse Explorer',
      crossLinkJS: 'Open Jupiter & Saturn',
      scaleTitle: 'Distance scale',
      scaleTrue: 'True (AU)',
      scaleCompact: 'Compact',
      planetSizeLabel: 'Planet size',
      camTitle: 'Camera views',
      camTop: 'Top',
      camOblique: 'Oblique',
      camEdge: 'Edge-on',
      camInner: 'Inner',
      camOuter: 'Outer',
      camEarth: 'From Earth',
      layersTitle: 'Visual layers',
      layerOrbits: 'Orbits',
      layerLabels: 'Labels',
      layerMoons: 'Major moons',
      layerBelts: 'Asteroid & Kuiper belts',
      layerComets: 'Comets & solar tails',
      layerInterstellar: 'Interstellar',
      layerSpacecraft: 'Spacecraft',
      layerAsteroids: 'Asteroids & NEOs',
      layerDwarfs: 'Dwarf planets',
      layerGrid: 'Ecliptic grid (AU)',
      layerZodiac: 'Zodiac ring',
      layerElongation: 'Elongation line',
      layerStars: 'Starfield',
      btnPresentation: 'Presentation mode',
      exitPresentation: 'Exit presentation',
      btnCopyLink: 'Copy link',
      linkCopied: 'Link copied!',
      guideBtn: 'Guide',
      guideTitle: 'Educational Guide — 3D Solar System',
      closeLabel: 'Close',
      minimizeLabel: 'Minimize',
      liveBtn: 'LIVE',
      pausedLabel: 'Paused',
      utcHint: 'UTC Time',
      speedReal: '1× real',
      playPauseTitle: 'Play / Pause (Space)',
      stepBackTitle: 'Step back 1 day',
      stepFwdTitle: 'Step forward 1 day',
      slowerTitle: 'Slower',
      fasterTitle: 'Faster',
      resetTimeTitle: 'Jump to live time',
      unitAU: 'AU',
      unitKms: 'km/s',
      unitMin: 'min',
      unitYr: 'yr',
      unitDays: 'd',
      unitMag: 'mag',
      lblDistSun: 'Sun dist. (r)',
      lblDistEarth: 'Earth dist. (Δ)',
      lblSpeed: 'Orbital speed',
      lblLightTime: 'Light-time',
      lblElongation: 'Solar elongation',
      lblPhase: 'Phase / Illum.',
      lblRa: 'Right ascension',
      lblDec: 'Declination',
      lblConstellation: 'Constellation',
      lblMag: 'Est. magnitude',
      lblPerihelion: 'Perihelion (q)',
      lblAphelion: 'Aphelion (Q)',
      lblEcc: 'Eccentricity (e)',
      lblInc: 'Inclination (i)',
      lblPeriod: 'Orbital period',
      lblOpenOrbit: 'Open orbit',
      lblOrbitalElements: 'Orbital elements',
      lblNodeAsc: 'Asc. node ☊',
      lblNodeDesc: 'Desc. node ☋',
      lblPeriShort: 'q',
      lblAphShort: 'Q',
      cats: {
        all: 'All',
        star: 'Star',
        planet: 'Planets',
        dwarf: 'Dwarfs',
        asteroid: 'Asteroids',
        comet: 'Comets',
        interstellar: 'Interstellar',
        spacecraft: 'Spacecraft'
      },
      catSingular: {
        star: 'Star',
        planet: 'Planet',
        dwarf: 'Dwarf planet',
        asteroid: 'Asteroid / NEO',
        comet: 'Comet',
        interstellar: 'Interstellar',
        spacecraft: 'Spacecraft'
      },
      constellations: {
        ari: 'Aries', tau: 'Taurus', gem: 'Gemini', cnc: 'Cancer',
        leo: 'Leo', vir: 'Virgo', lib: 'Libra', sco: 'Scorpius',
        oph: 'Ophiuchus', sgr: 'Sagittarius', cap: 'Capricornus', aqr: 'Aquarius',
        psc: 'Pisces', pav: 'Pavo', dra: 'Draco', oct: 'Octans'
      },
      events: {
        now: 'Now (Live)',
        eclipse2026: 'Total Solar Eclipse 2026',
        apophis2029: 'Apophis Close Approach',
        halley2061: '1P/Halley Perihelion',
        tsuchinshan2024: 'C/2023 A3 Perihelion',
        conjunction2020: 'Great Conjunction Jup.–Sat.',
        oumuamua2017: '1I/’Oumuamua Perihelion',
        newhorizons2015: 'Pluto Flyby'
      },
      bodies: {
        sun: { name: 'Sun', desc: 'G2V yellow dwarf star holding 99.86% of the Solar System’s mass.' },
        mercury: { name: 'Mercury', desc: 'The innermost and smallest planet, with the highest eccentricity of the major planets.' },
        venus: { name: 'Venus', desc: 'Rocky planet with slow retrograde rotation and a dense CO₂ atmosphere.' },
        earth: { name: 'Earth', desc: 'Our home planet at 1 AU from the Sun, orbited by the Moon.' },
        mars: { name: 'Mars', desc: 'The Red Planet, with an eccentric orbit and two small moons (Phobos & Deimos).' },
        jupiter: { name: 'Jupiter', desc: 'Largest gas giant, dominating planetary dynamics with its four Galilean moons.' },
        saturn: { name: 'Saturn', desc: 'Famous for its extensive ice-and-rock ring system and large moon Titan.' },
        uranus: { name: 'Uranus', desc: 'Ice giant tilted 97.8° on its side, rolling around the Sun.' },
        neptune: { name: 'Neptune', desc: 'The outermost major planet at ~30 AU, orbiting every 165 years.' },
        pluto: { name: 'Pluto', desc: 'Kuiper Belt dwarf planet with a 17.1° inclination and 2:3 resonance with Neptune.' },
        ceres: { name: 'Ceres', desc: 'The only dwarf planet in the main asteroid belt, explored by NASA’s Dawn.' },
        eris: { name: 'Eris', desc: 'Massive scattered-disc dwarf planet on a steeply inclined orbit (44°).' },
        makemake: { name: 'Makemake', desc: 'Classical Kuiper Belt dwarf planet covered in methane ice.' },
        haumea: { name: 'Haumea', desc: 'Elongated dwarf planet spinning in ~3.9 hours with a thin ring system.' },
        vesta: { name: '4 Vesta', desc: 'One of the largest and brightest asteroids in the main belt.' },
        pallas: { name: '2 Pallas', desc: 'Second asteroid discovered, notable for its high 34.8° orbital inclination.' },
        juno: { name: '3 Juno', desc: 'Stony main-belt asteroid discovered in 1804.' },
        psyche: { name: '16 Psyche', desc: 'Metal-rich asteroid, target of NASA’s Psyche mission.' },
        eros: { name: '433 Eros', desc: 'Near-Earth asteroid orbited and landed on by NEAR Shoemaker.' },
        apophis: { name: '99942 Apophis', desc: 'Near-Earth asteroid passing ~32,000 km above Earth’s surface on April 13, 2029.' },
        bennu: { name: '101955 Bennu', desc: 'Carbonaceous NEO sampled by NASA’s OSIRIS-REx mission.' },
        ryugu: { name: '162173 Ryugu', desc: 'NEO visited by JAXA’s Hayabusa2 sample-return spacecraft.' },
        halley: { name: '1P/Halley', desc: 'Most famous periodic comet, retrograde (i = 162°); next perihelion in July 2061.' },
        encke: { name: '2P/Encke', desc: 'Comet with the shortest known orbital period (~3.3 yr), parent of the Taurids.' },
        churyumov: { name: '67P/C–G', desc: 'Comet studied in situ by ESA’s Rosetta orbiter and Philae lander.' },
        pons_brooks: { name: '12P/Pons–Brooks', desc: 'Halley-type cryovolcanic comet reaching perihelion in April 2024.' },
        tsuchinshan_atlas: { name: 'C/2023 A3', desc: 'Comet Tsuchinshan–ATLAS, bright retrograde comet with perihelion in September 2024.' },
        neowise: { name: 'C/2020 F3', desc: 'Comet NEOWISE, a standout naked-eye comet of summer 2020.' },
        hale_bopp: { name: 'C/1995 O1', desc: 'Great Comet Hale–Bopp, visible to the naked eye for 18 months in 1996–1997.' },
        atlas_g3: { name: 'C/2024 G3', desc: 'Sun-skirting ATLAS comet (q = 0.093 AU) reaching perihelion in January 2025.' },
        oumuamua: { name: '1I/’Oumuamua', desc: 'First confirmed interstellar object, on a hyperbolic trajectory (e = 1.20).' },
        borisov: { name: '2I/Borisov', desc: 'First confirmed interstellar comet, strongly hyperbolic (e = 3.36).' },
        voyager1: { name: 'Voyager 1', desc: 'Farthest human-made object; crossed 1 light-day from Earth in November 2026.' },
        voyager2: { name: 'Voyager 2', desc: 'Only probe to visit all four giant planets; heading south of the ecliptic (−39°).' },
        newhorizons: { name: 'New Horizons', desc: 'Flew past Pluto in 2015 and Arrokoth in 2019; escaping at ~2.9 AU/yr.' },
        parker: { name: 'Parker Solar Probe', desc: 'Solar probe diving under 0.05 AU from the Sun on a highly eccentric orbit.' },
        jwst: { name: 'JWST', desc: 'James Webb Space Telescope in a halo orbit around the Sun–Earth L2 point.' }
      },
      guideHtml: `
        <section>
          <h2><i class="fa-solid fa-compass"></i> True Scale (AU) vs. Compact Scale</h2>
          <p><strong>True scale</strong> preserves exact proportions in astronomical units (1 AU ≈ 149.6M km). <strong>Compact scale</strong> applies radial compression (<code>R ∝ r<sup>0.52</sup></code>) so inner planets, gas giants, and the Kuiper Belt fit together clearly.</p>
        </section>
        <section>
          <h2><i class="fa-solid fa-arrows-rotate"></i> Ephemeris & Kepler’s Laws</h2>
          <p>Positions are solved in real time using Kepler’s equation for <strong>elliptical</strong>, <strong>near-parabolic</strong> (Barker), and <strong>hyperbolic</strong> orbits (such as 1I/’Oumuamua and 2I/Borisov). Selecting a body highlights perihelion (<strong>q</strong>), aphelion (<strong>Q</strong>), and ecliptic nodes (<strong>☊ / ☋</strong>).</p>
        </section>
        <section>
          <h2><i class="fa-solid fa-meteor"></i> Comets, Tails & Elongation</h2>
          <p>Dust and ion tails always point <strong>anti-sunward</strong> and brighten near perihelion. Toggle <em>Elongation line</em> to visualize the Sun–Earth–Target geometry.</p>
        </section>
        <section>
          <h2><i class="fa-solid fa-keyboard"></i> Keyboard Shortcuts</h2>
          <ul>
            <li><kbd>Space</kbd> — Play or pause time</li>
            <li><kbd>0</kbd> — Focus Sun · <kbd>1</kbd>–<kbd>8</kbd> — Mercury to Neptune</li>
            <li><kbd>R</kbd> — Reset orbital view</li>
            <li><kbd>P</kbd> — Toggle presentation mode</li>
          </ul>
        </section>`
    }
  };

  global.SOLAR_SYSTEM_I18N = SOLAR_SYSTEM_I18N;
})(window);
