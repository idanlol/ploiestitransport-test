  

// Exemplu: adăugarea unei stații (ex: Hale Catedrală)
// [Latitudine, Longitudine], opțiuni vizuale
//====≈============== dot on map gen ==

// L.circleMarker([44.9405, 26.0264], {
//     radius: 7,          // Dimensiunea cercului (raza în pixeli)
//     fillColor: "var(--btnlink-bg)", // Culoarea din interior (ex: roșu)
//     color: "#ffffff",     // Culoarea bordurii (ex: alb)
//     weight: 2,          // Grosimea bordurii în pixeli
//     opacity: 1,         // Opacitatea bordurii
//     fillOpacity: 0.9    // Opacitatea umplerii
// }).addTo(map).bindPopup("<b>Stația: Hale Catedrală</b><br>Trasee: 4B, 22, 39");

// =========



const map = L.map('map', {maxZoom: 23}).setView([44.9405, 26.0264], 12);
let currentTileLayer = null;
resetMapTheme()

let userLocationMarker = null;
let userAccuracyCircle = null;
let hasCenteredOnUser = false;

function resetMapTheme () {
  if (currentTileLayer) {
    map.removeLayer(currentTileLayer);
  }
  let styleLINK = localStorage.getItem('theme') === 'dark'
    ? 'https://tiles.openfreemap.org/styles/dark'
    : 'https://tiles.openfreemap.org/styles/positron';
    // ? 'https://tiles.openfreemap.org/styles/fiord'
  
  currentTileLayer = L.maplibreGL({
    style: styleLINK,
    attribution: '&copy; <a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
  }).addTo(map);  
  
    // L.tileLayer('https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png', {
    // L.tileLayer('https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png', {
}

// console.log('L keys:', window.L ? Object.keys(window.L).filter(k => k.toLowerCase().includes('cluster')) : 'no L');

const markersCluster = L.markerClusterGroup({
  iconCreateFunction: function (cluster) {
    const count = cluster.getChildCount();
    let size = 40; // dimensiunea în pixeli
    return L.divIcon({
      html: `<div style="
        background-color: var(--map-fill-cluster); 
        color: var(--font); 
        border: 1px solid var(--map-border); 
        width: 100%; 
        height: 100%; 
        display: flex; 
        align-items: center; 
        justify-content: center; 
        border-radius: 50%; 
        font-weight: bold;
        box-shadow: 0 2px 10px var(--card-boxshadow);
        backdrop-filter: blur(10px);
      "><span>${count}</span></div>`,
      className: 'custom-cluster',
      iconSize: L.point(size, size)
    });
  }
});

// let obisDIR, obisTR;
    var obisDIR = "R";
    var obisTR = "32";

let activeStops = [];
let traseeCache = null;
let currentTargetIndex = null;
let lastVisitedIndex = -1;
fetch('./JSON/trasee.json')
  .then(response => response.json())
  .then(data => {
    traseeCache = data;
    // obisDIRval = (!obisDIR) ? "" : obisDIR;
    if (!obisDIR) {
      data.IDs.forEach(i => {
        if (!i.coord) return;
        const ruteInStatie = searchForTrasee(i.stopId, data);
        const listaTraseeStr = [...new Set(ruteInStatie.map(r => r.NrTraseu))].join(', ');
        const latlong = i.coord.split(',').map(c => parseFloat(c.trim()));
        const stopCircle = L.circleMarker(latlong, {
          radius: 9,          // Dimensiunea cercului (raza în pixeli)
          fillColor: "var(--map-fill)", // Culoarea din interior (ex: roșu)
          color: "var(--map-border-small)",     // Culoarea bordurii (ex: alb)
          weight: 1,          // Grosimea bordurii în pixeli
          opacity: 1,         // Opacitatea bordurii
          fillOpacity: 0.85,    // Opacitatea umplerii
          className: 'map_circle_small'
        })//.addTo(map)
          .bindPopup(`<b>${i.nume}</b><br>Trasee: ${listaTraseeStr || 'Niciun traseu'}<br> <a href="./statie.html?sID=${i.stopId}">Vezi plecari din statie</a>`);
        markersCluster.addLayer(stopCircle);
      });
      map.addLayer(markersCluster);
    } else {
      let obisDIRval = (obisDIR == "T") ? "StatiiTur" : "StatiiRetur";
      activeStops = data[obisTR][obisDIRval];
      console.log(data[obisTR][obisDIRval])
      data[obisTR][obisDIRval].forEach(i => {
        if (!i.stopId) return;
        const ruteInStatie = searchForTrasee(i.stopId, data);
        const listaTraseeStr = [...new Set(ruteInStatie.map(r => r.NrTraseu))].join(', ');
        // console.warn(data.IDs.find(id => id.stopId === i.stopId).coord)
        const latlong = data.IDs.find(id => id.stopId === i.stopId).coord.split(',').map(c => parseFloat(c.trim()));
        const stopCircle = L.circleMarker(latlong, {
          radius: 9,          // Dimensiunea cercului (raza în pixeli)
          fillColor: "var(--map-fill)", // Culoarea din interior (ex: roșu)
          color: "var(--map-border-small)",     // Culoarea bordurii (ex: alb)
          weight: 1,          // Grosimea bordurii în pixeli
          opacity: 1,         // Opacitatea bordurii
          fillOpacity: 0.85,    // Opacitatea umplerii
          className: 'map_circle_small'
        }).addTo(map)
          .bindPopup(`<b>${i.nume}</b><br>Trasee: ${listaTraseeStr || 'Niciun traseu'}<br> <a href="./statie.html?sID=${i.stopId}">Vezi plecari din statie</a>`);
      });
      // updateObisNextStop(44.91808687359778, 26.034998331882754);
    }
  })

function searchForTrasee(ReqStopID, data) {
      const results = [];
      Object.keys(data).forEach(trKey => {
        const traseu = data[trKey];
        if (!traseu || typeof traseu !== 'object' || !Array.isArray(traseu.Variante) && !traseu.StatiiTur && !traseu.StatiiRetur) {
          // console.log(trKey);
          return;
        }
        // console.log('numar', trKey);
        if (traseu.StatiiTur && Array.isArray(traseu.StatiiTur)) {
          const StatieIndex = traseu.StatiiTur.findIndex(s => s.stopId === ReqStopID);
          if (StatieIndex !== -1) {
            results.push({
              NrTraseu: trKey
            });
          }
        }
        if (traseu.StatiiRetur && Array.isArray(traseu.StatiiRetur)) {
          const StatieIndex = traseu.StatiiRetur.findIndex(s => s.stopId === ReqStopID);
          if (StatieIndex !== -1) {
            results.push({
              NrTraseu: trKey
            });
          }
        }
      });
      return results;
}

function distanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function updateObisNextStop(lat, lng) {
  if (!Array.isArray(activeStops) || !activeStops.length || !traseeCache?.IDs) return;

  let closestIndex = 0;
  let minDist = Infinity;
  // console.warn(minDist)

  activeStops.forEach((st, index) => {
    //console.warn(traseeCache.IDs)
    const meta = traseeCache.IDs.find((item) => item.stopId === st.stopId);
    if (!meta?.coord) return;
    const [sLat, sLng] = meta.coord.split(',').map((n) => parseFloat(n.trim()));
    if (Number.isNaN(sLat) || Number.isNaN(sLng)) return;

    const d = distanceMeters(lat, lng, sLat, sLng);
    if (d < minDist) {
      // console.log('1', minDist)
      minDist = d;
      // console.log('2', minDist)
      closestIndex = index;
    }
  });

  // Dacă ești deja în stație (< 70m), arătăm stația următoare dacă există
  if (currentTargetIndex === null) {
    currentTargetIndex = closestIndex;
  }
  
  if (minDist < 25 && closestIndex >= currentTargetIndex) {
    lastVisitedIndex = closestIndex;
    if (closestIndex + 1 < activeStops.length) {
      currentTargetIndex = closestIndex + 1;
    }
  } else if (closestIndex > currentTargetIndex && closestIndex > lastVisitedIndex) {
    currentTargetIndex = closestIndex;
  }
  
  const nextStop = activeStops[currentTargetIndex];
  if (!nextStop) return;

  const transfers = [...new Set(
    searchForTrasee(nextStop.stopId, traseeCache)
      .map((r) => r.NrTraseu)
      .filter((tr) => tr !== obisTR)
  )].join(', ');

  document.getElementById('obisNextStop').innerHTML = `<strong>${(nextStop.nume || '').toUpperCase()}</strong>`;
  document.getElementById('obisTransfers').innerHTML = `<strong>${transfers || '-'}</strong>`;
}

function enableUserLocationOnMap() {
  if (!('geolocation' in navigator)) {
    console.warn('Geolocation nu este suportat de acest browser.');
    return;
  }

  // Opțional: dacă vrei să nu ceară permisiunea automat la încărcare, leagă asta de un buton
  navigator.geolocation.watchPosition(
    (position) => {
      let lat = position.coords.latitude;
      let lng = position.coords.longitude;
      //testing
      //lat = 44.91808687359778;
      //lng = 26.034998331882754;
      const accuracy = position.coords.accuracy; // în metri
      const latLng = [lat, lng];

      if (!userLocationMarker) {
        userLocationMarker = L.circleMarker(latLng, {
          radius: 8,
          fillColor: '#3b82f6',
          color: '#ffffff',
          weight: 2.5,
          opacity: 1,
          fillOpacity: 1
        })
          .addTo(map)
          .bindPopup('Locația ta actuală');
      } else {
        userLocationMarker.setLatLng(latLng);
      }

      if (!userAccuracyCircle) {
        userAccuracyCircle = L.circle(latLng, {
          radius: accuracy,
          color: '#3b82f600',
          weight: 1,
          opacity: 0.35,
          fillColor: '#3b82f6',
          fillOpacity: 0.12
        }).addTo(map);
      } else {
        userAccuracyCircle.setLatLng(latLng).setRadius(accuracy);
      }

      // Centrează harta pe tine doar la prima poziție primită, ca să nu te „tragă” forțat dacă dai pan/zoom
      if (!hasCenteredOnUser) {
        map.setView(latLng, Math.max(map.getZoom(), 15));
        hasCenteredOnUser = true;
      }
      if (obisDIR && activeStops.length && traseeCache) {
        updateObisNextStop(lat, lng);
      }
    },
    (err) => {
      console.warn('Eroare geolocație:', err.code, err.message);
    },
    {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 15000
    }
  );
}

enableUserLocationOnMap();
