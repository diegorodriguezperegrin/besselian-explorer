// =========================================================================
// RUTA CINEMÁTICA: GRAN ECLIPSE TOTAL DEL 2 DE AGOSTO DE 2027
// Plano secuencia continuo sin cortes ni teletransportes
// =========================================================================
window.ECLIPSE_ROUTES = window.ECLIPSE_ROUTES || {};
window.ECLIPSE_ROUTES["2027_08_02"] = {
  "id": "eclipse_2027_08_02",
  "title": "Gran Eclipse Total del 2 de Agosto de 2027",
  "date": "2027-08-02",
  "year": 2027,
  "month": 8,
  "day": 2,
  "cat_no": 9568,
  "totalDurationSec": 75.0,
  "introDuration": 4.0,
  "scenes": [
    {
      "timeStart": 0.0,
      "duration": 9.0,
      "title": "1/6 · Encuentro cósmico con la Luna",
      "desc": "La cámara enfoca la Luna en el espacio profundo y gira con prontitud hacia la Tierra, siendo testigo del nacimiento y avance de la umbra por el Atlántico hacia las costas de África.",
      "camStart": { "lat": 22.0, "lng": -50.0, "radius": 240.0 },
      "camEnd":   { "lat": 33.0, "lng": -26.0, "radius": 82.0 },
      "targetStart": "moon",
      "targetEnd":   "shadow",
      "targetTurnEnd": 0.40,
      "horizonBlendStart": 0.0,
      "horizonBlendEnd": 1.0,
      "horizonBlendTurnStart": 0.40,
      "tEclipseStart": -1.450,
      "tEclipseEnd":   -1.120,
      "showSpaceCones": true,
      "mapPip": { "id": "spain_south_2027", "name": "Sur de España · Estrecho", "lat": 36.1, "lng": -4.0, "zoom": 5.25, "showStart": 0.45, "showEnd": 1.0 }
    },
    {
      "timeStart": 9.0,
      "duration": 12.0,
      "title": "2/6 · Persecución aérea en el Estrecho de Gibraltar",
      "desc": "Seguimos la estela de la umbra desde la órbita baja con el horizonte terrestre al frente: la totalidad cubre Tarifa, Cádiz y la costa andaluza a 2.500 km/h.",
      "camStart": { "lat": 33.0, "lng": -26.0, "radius": 82.0 },
      "camEnd":   { "lat": 30.0, "lng": -4.0,  "radius": 75.0 },
      "targetStart": "shadow",
      "targetEnd":   "shadow",
      "horizonBlendStart": 1.0,
      "horizonBlendEnd": 1.0,
      "tEclipseStart": -1.120,
      "tEclipseEnd":   -0.680,
      "showSpaceCones": false,
      "mapPip": { "id": "spain_south_2027", "name": "Sur de España · Estrecho", "lat": 36.1, "lng": -4.0, "zoom": 5.25, "showStart": 0.0, "showEnd": 0.30 }
    },
    {
      "timeStart": 21.0,
      "duration": 13.0,
      "title": "3/6 · Gran travesía por el desierto del Sahara",
      "desc": "Sobrevuelo orbital a velocidad constante sobre el desierto del Sahara, manteniendo el horizonte nivelado mientras la umbra corre veloz por el desierto.",
      "camStart": { "lat": 30.0, "lng": -4.0,  "radius": 75.0 },
      "camEnd":   { "lat": 26.0, "lng": 14.0,  "radius": 75.0 },
      "targetStart": "shadow",
      "targetEnd":   "shadow",
      "horizonBlendStart": 1.0,
      "horizonBlendEnd": 1.0,
      "tEclipseStart": -0.680,
      "tEclipseEnd":   -0.203,
      "showSpaceCones": false,
      "telescopePip": { "name": "Bengasi, Libia", "lat": 32.119, "lon": 20.087, "elev": 10, "showStart": 0.08, "showEnd": 0.92 }
    },
    {
      "timeStart": 34.0,
      "duration": 13.0,
      "title": "4/6 · Clímax en Luxor: El eclipse del siglo",
      "desc": "Avanzamos a velocidad constante hacia los templos del Nilo donde se alcanza la máxima duración en tierra: 6 minutos y 23 segundos de noche al mediodía.",
      "camStart": { "lat": 26.0, "lng": 14.0, "radius": 75.0 },
      "camEnd":   { "lat": 22.0, "lng": 28.0, "radius": 82.0 },
      "targetStart": "shadow",
      "targetEnd":   "shadow",
      "horizonBlendStart": 1.0,
      "horizonBlendEnd": 1.0,
      "tEclipseStart": -0.203,
      "tEclipseEnd":   0.273,
      "showSpaceCones": false,
      "telescopePip": { "name": "Luxor, Egipto", "lat": 25.687, "lon": 32.639, "elev": 76, "showStart": 0.05, "showEnd": 0.95 }
    },
    {
      "timeStart": 47.0,
      "duration": 13.0,
      "title": "5/6 · Contraluz hacia el Sol desde la estratosfera",
      "desc": "La cámara eleva suavemente su mirada sobre el Mar Rojo apuntando hacia el Sol: la silueta lunar oculta el disco solar en el espacio.",
      "camStart": { "lat": 22.0, "lng": 28.0, "radius": 82.0 },
      "camEnd":   { "lat": 18.0, "lng": 44.0, "radius": 140.0 },
      "targetStart": "shadow",
      "targetEnd":   "sun",
      "targetTurnStart": 0.0,
      "targetTurnEnd": 0.55,
      "horizonBlendStart": 1.0,
      "horizonBlendEnd": 0.0,
      "tEclipseStart": 0.273,
      "tEclipseEnd":   0.750,
      "showSpaceCones": true
    },
    {
      "timeStart": 60.0,
      "duration": 15.0,
      "title": "6/6 · Despedida cósmica sobre el Océano Índico",
      "desc": "La mirada desciende del Sol hacia el globo terrestre y se aleja hacia el espacio profundo mientras la sombra se despide en el Índico.",
      "camStart": { "lat": 18.0, "lng": 44.0, "radius": 140.0 },
      "camEnd":   { "lat": 10.0, "lng": 65.0, "radius": 240.0 },
      "targetStart": "sun",
      "targetEnd":   "earth",
      "horizonBlendStart": 0.0,
      "horizonBlendEnd": 0.0,
      "tEclipseStart": 0.750,
      "tEclipseEnd":   1.300,
      "showSpaceCones": true
    }
  ]
};

// Indexación canónica adicional por número de catálogo NASA
window.ECLIPSE_ROUTES[9568] = window.ECLIPSE_ROUTES["2027_08_02"];
