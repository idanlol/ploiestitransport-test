  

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
const routeStopsLayer = L.layerGroup().addTo(map)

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

let obisTR = null;
let obisDIR = null;
    // var obisDIR = "R";
    // var obisTR = "32";

let activeStops = [];
let traseeCache = null;
let lastUserCoords = null;
let currentTargetIndex = null;
let lastVisitedIndex = -1;

let data_onlyTrasee = [];
let stopsLinesMap = {};
let lastRenderedRouteKeys = [];


let lastSelectRefresh = 0;
let hasSortedByUserLocation = false;



window.initObisFromParams = function (tr, dir) {
  obisTR = tr || null;
  obisDIR = dir || null;
  if (traseeCache) {
    applyObisRoute(obisTR, obisDIR);
  }
};

// fetch('./JSON/trasee.json')
fetch('https://mytp-api.duckdns.org/trasee.json')
  .then(response => response.json())
  .then(data => {
    traseeCache = data;

    data_onlyTrasee = Object.keys(data).filter(k => 
      !['IDs', 'HomeTrasee', 'HomeTraseeTramvai', 'HomeTraseeTroleu', 'ZileVac'].includes(k)
    );
    // console.log('dot', data_onlyTrasee)
    data_onlyTrasee.forEach(linie => {
      ['StatiiTur', 'StatiiRetur'].forEach(sens => {
        if (!data[linie][sens]) return;
        // if (!areOrarAzi(data[linie], sens)) return;
        data[linie][sens].forEach((s, index) => {
          if (!s.stopId) return;
          if (!stopsLinesMap[s.stopId]) {
            let stopInfo = data.IDs.find(id => id.stopId === s.stopId)
            let coords = stopInfo ? stopInfo.coord : null;
            let [latitude, longitude] = coords ? coords.split(',').map(Number) : [null, null];
            stopsLinesMap[s.stopId] = [];
            stopsLinesMap[s.stopId].lat = latitude;
            stopsLinesMap[s.stopId].lon = longitude;
            stopsLinesMap[s.stopId].linii = [];
          }
          if (!stopsLinesMap[s.stopId].linii.includes(linie)) {
            stopsLinesMap[s.stopId].linii.push(linie);
          }
          // stopsLinesMap[s.stopId].push({
          //   linie/*,
          //   sens,
          //   index: index,
          //   statie: s*/
          // });
        });
      });
    });
    // console.log('stopsLinesMap', stopsLinesMap)
    
    populateRouteSelect(data);
    bindObisControls();

    if (obisDIR && obisTR) {
      applyObisRoute(obisTR, obisDIR);
    } else {
      renderAllStopsCluster(data);
    }
  })
  .catch(err => console.error('Eroare la încărcarea trasee.json:', err));


function createStopMarker(latlong, nume, stopId, data) {
  const ruteInStatie = searchForTrasee(stopId, data);
  const listaTraseeStr = [...new Set(ruteInStatie.map(r => r.NrTraseu))].join(', ');
  return L.circleMarker(latlong, {
    radius: 9,
    fillColor: "var(--map-fill)",
    color: "var(--map-border-small)",
    weight: 1,
    opacity: 1,
    fillOpacity: 0.85,
    className: 'map_circle_small'
  }).bindPopup(`<b>${nume}</b><br>Trasee: ${listaTraseeStr || 'Niciun traseu'}<br><a href="./statie.html?sID=${stopId}">Vezi plecari din statie</a>`);
}

function populateRouteSelect(data) {
  const buzUrcElem = document.getElementById('buzUrc');
  if (!buzUrcElem) return;

  const previousSelection = buzUrcElem.value || obisTR;
  let routeKeys = [];

  // console.warn(data)

  if (lastUserCoords && stopsLinesMap) {
    let closestStops = [];
    Object.keys(stopsLinesMap).forEach(idStatie => {
      // let dist = (idStatie === fromObj?.stopId) ? 0 : calcDistMeters(stopsLinesMap, fromObj, { stopId: idStatie });
      let dist = distanceMeters(lastUserCoords.lat, lastUserCoords.lng, stopsLinesMap[idStatie].lat, stopsLinesMap[idStatie].lon);
      // closestStops[idStatie] = [];
      // // closestStops[idStatie].IDstp = idStatie;
      // closestStops[idStatie].distanta = dist;
      closestStops.push({sID: idStatie, distanta: dist, linii: stopsLinesMap[idStatie].linii})
    });
    closestStops.sort((a,b) => a.distanta - b.distanta).splice(3);
    // console.log("closestStops", closestStops.length , closestStops)

    closestStops.forEach(s => {
      if (!Array.isArray(s?.linii)) return;
      s.linii.forEach(linie => {
        if (!routeKeys.includes(linie)) {
          routeKeys.push(linie);
        }
      });
    });
    
    // routeKeys = Object.keys(data).filter(k => {
    //   // let dist = distanceMeters(lastUserCoords.lat, lastUserCoords.lng, sCoordsLast.sLat, sCoordsLast.sLng);
    //   const item = data[k];
    //   return item && typeof item === 'object' && (Array.isArray(item.StatiiTur) || Array.isArray(item.StatiiRetur));
    // });
  } else {
    routeKeys = Object.keys(data).filter(k => {
      const item = data[k];
      return item && typeof item === 'object' && (Array.isArray(item.StatiiTur) || Array.isArray(item.StatiiRetur));
    });
  }

  // console.log('rk', routeKeys)

  if (routeKeys.length) {
    if (previousSelection && !routeKeys.includes(previousSelection)) {
      const existsInData = Object.keys(data).some(
        k =>
          k === previousSelection &&
          data[k] &&
          typeof data[k] === 'object' &&
          (Array.isArray(data[k].StatiiTur) || Array.isArray(data[k].StatiiRetur))
      );
      if (existsInData) routeKeys.push(previousSelection);
    }

    const isSameList =
      routeKeys.length === lastRenderedRouteKeys.length &&
      routeKeys.every((val, idx) => val === lastRenderedRouteKeys[idx]);

    if (!isSameList) {
      console.log('update buzurc');
      lastRenderedRouteKeys = [...routeKeys];
      buzUrcElem.innerHTML = routeKeys
        .map(k => `<option value="${k}">${k}</option>`)
        .join('');
    }

    if (previousSelection && routeKeys.includes(previousSelection) && buzUrcElem.value !== previousSelection) {
      buzUrcElem.value = previousSelection;
    }
  }

  if (!obisTR && buzUrcElem.value) {
    const buzDirElem = document.getElementById('buzDir');
    const defaultDir = (buzDirElem && buzDirElem.value) || 'T';
    applyObisRoute(buzUrcElem.value, defaultDir);
  }
}

function renderAllStopsCluster(data) {
  routeStopsLayer.clearLayers();
  markersCluster.clearLayers();

  data.IDs.forEach(i => {
    if (!i.coord) return;
    const latlong = i.coord.split(',').map(c => parseFloat(c.trim()));
    if (latlong.length !== 2 || latlong.some(Number.isNaN)) return;
    markersCluster.addLayer(createStopMarker(latlong, i.nume, i.stopId, data));
  });

  if (!map.hasLayer(markersCluster)) {
    map.addLayer(markersCluster);
  }
}

function applyObisRoute(tr, dir) {
  if (!traseeCache) return;

  if (!dir || !tr || !traseeCache[tr]) {
    activeStops = [];
    renderAllStopsCluster(traseeCache);
    return;
  }

  if (map.hasLayer(markersCluster)) {
    map.removeLayer(markersCluster);
  }
  routeStopsLayer.clearLayers();

  obisTR = tr;
  obisDIR = dir;
  currentTargetIndex = null;
  lastVisitedIndex = -1;

  const routeData = traseeCache[obisTR];
  const dirKey = (obisDIR === "T") ? "StatiiTur" : "StatiiRetur";
  activeStops = Array.isArray(routeData[dirKey]) ? routeData[dirKey] : [];

  const bounds = [];
  activeStops.forEach(st => {
    if (!st.stopId) return;
    const meta = traseeCache.IDs.find(id => id.stopId === st.stopId);
    if (!meta?.coord) return;
    const latlong = meta.coord.split(',').map(c => parseFloat(c.trim()));
    if (latlong.length !== 2 || latlong.some(Number.isNaN)) return;

    bounds.push(latlong);
    createStopMarker(latlong, st.nume || meta.nume, st.stopId, traseeCache).addTo(routeStopsLayer);
  });

  if (bounds.length) {
    map.fitBounds(bounds, { padding: [25, 25] });
  }

  let buzUrcElem = document.getElementById('buzUrc');
  let buzDirElem = document.getElementById('buzDir');
  let buzDirTElem = document.getElementById('buzDirT');
  let buzDirRElem = document.getElementById('buzDirR');

  if (buzUrcElem && [...buzUrcElem.options].some(o => o.value === obisTR)) {
    buzUrcElem.value = obisTR;
  }
  if (buzDirTElem) buzDirTElem.textContent = routeData.Cap2 || 'Tur';
  if (buzDirRElem) buzDirRElem.textContent = routeData.Cap4 || 'Retur';
  if (buzDirElem && obisDIR) buzDirElem.value = obisDIR;

  const nextStopEl = document.getElementById('obisNextStop');
  const transfersEl = document.getElementById('obisTransfers');
  if (nextStopEl) nextStopEl.innerHTML = '<strong>-</strong>';
  if (transfersEl) transfersEl.innerHTML = '<strong>-</strong>';

  if (lastUserCoords) {
    updateObisNextStop(lastUserCoords.lat, lastUserCoords.lng);
  }
}

function bindObisControls() {
  const buzUrcElem = document.getElementById('buzUrc');
  const buzDirElem = document.getElementById('buzDir');

  if (buzUrcElem) {
    buzUrcElem.addEventListener('change', () => {
      const currentDir = buzDirElem ? buzDirElem.value : (obisDIR || 'T');
      applyObisRoute(buzUrcElem.value, currentDir);
    });
  }

  if (buzDirElem) {
    buzDirElem.addEventListener('change', () => {
      const currentTr = buzUrcElem ? buzUrcElem.value : (obisTR || '32');
      applyObisRoute(currentTr, buzDirElem.value);
    });
  }
}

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

// function updateObisNextStop(lat, lng) {
//   if (!Array.isArray(activeStops) || !activeStops.length || !traseeCache?.IDs) return;

//   let closestIndex = 0;
//   let minDist = Infinity;
//   // console.warn(minDist)

//   activeStops.forEach((st, index) => {
//     //console.warn(traseeCache.IDs)
//     const meta = traseeCache.IDs.find((item) => item.stopId === st.stopId);
//     if (!meta?.coord) return;
//     const [sLat, sLng] = meta.coord.split(',').map((n) => parseFloat(n.trim()));
//     if (Number.isNaN(sLat) || Number.isNaN(sLng)) return;

//     const d = distanceMeters(lat, lng, sLat, sLng);
//     if (d < minDist) {
//       // console.log('1', minDist)
//       minDist = d;
//       // console.log('2', minDist)
//       closestIndex = index;
//     }
//   });
//   console.log(closestIndex)

//   // Dacă ești deja în stație (< 70m), arătăm stația următoare dacă există
//   if (currentTargetIndex === null) {
//     currentTargetIndex = closestIndex;
//   }
  
//   if (minDist < 25 && closestIndex >= currentTargetIndex) {
//     lastVisitedIndex = closestIndex;
//     if (closestIndex + 1 < activeStops.length) {
//       currentTargetIndex = closestIndex + 1;
//     }
//   } else if (closestIndex > currentTargetIndex && closestIndex > lastVisitedIndex) {
//     currentTargetIndex = closestIndex;
//   }
//   console.log(lastVisitedIndex)
  
//   const nextStop = activeStops[currentTargetIndex];
//   console.log(nextStop)
//   if (!nextStop) return;

//   const transfers = [...new Set(
//     searchForTrasee(nextStop.stopId, traseeCache)
//       .map((r) => r.NrTraseu)
//       .filter((tr) => tr !== obisTR)
//   )].join(', ');

//   const nextStopEl = document.getElementById('obisNextStop');
//   const transfersEl = document.getElementById('obisTransfers');
//   if (nextStopEl) nextStopEl.innerHTML = `<strong>${(nextStop.nume || '').toUpperCase()}</strong>`;
//   if (transfersEl) transfersEl.innerHTML = `<strong>${transfers || '-'}</strong>`;

//   // document.getElementById('obisNextStop').innerHTML = `<strong>${(nextStop.nume || '').toUpperCase()}</strong>`;
//   // document.getElementById('obisTransfers').innerHTML = `<strong>${transfers || '-'}</strong>`;
// }

function updateObisNextStop(lat, lng) {
  if (!Array.isArray(activeStops) || !activeStops.length || !traseeCache?.IDs) return;

  const stopsWithDist = activeStops
    .map((st, index) => {
      const meta = traseeCache.IDs.find((item) => item.stopId === st.stopId);
      if (!meta?.coord) return null;
      const [sLat, sLng] = meta.coord.split(',').map((n) => parseFloat(n.trim()));
      if (Number.isNaN(sLat) || Number.isNaN(sLng)) return null;
      return { index, dist: distanceMeters(lat, lng, sLat, sLng), stop: st };
    })
    .filter(Boolean);

  if (!stopsWithDist.length) return;

  const sortedByDist = [...stopsWithDist].sort((a, b) => a.dist - b.dist);
  const closest = sortedByDist[0];
  const secondClosest = sortedByDist[1] || null;
  const closestIndex = closest.index;
  const minDist = closest.dist;

  if (currentTargetIndex === null) {
    currentTargetIndex = closestIndex;
  }

  // Dacă suntem lângă stația țintă (< 35m), marcăm vizitată și trecem la următoarea din sens
  if (minDist < 25 && closestIndex >= currentTargetIndex) {
    lastVisitedIndex = Math.max(lastVisitedIndex, closestIndex);
    currentTargetIndex = Math.min(closestIndex + 1, activeStops.length - 1);
  } else if (closestIndex > currentTargetIndex && closestIndex > lastVisitedIndex) {
    currentTargetIndex = closestIndex;
  } else if (
    secondClosest &&
    Math.abs(closest.index - secondClosest.index) === 1
  ) {
    // Suntem între 2 stații consecutive: alegem stația cu index mai mare în sensul direcției
    // dacă nu am depășit-o deja și nu ne întoarcem înapoi
    const forwardIdx = Math.max(closest.index, secondClosest.index);
    if (forwardIdx > lastVisitedIndex && forwardIdx >= currentTargetIndex) {
      currentTargetIndex = forwardIdx;
    }
  }

  const nextStop = activeStops[currentTargetIndex];
  if (!nextStop) return;

  const transfers = [...new Set(
    searchForTrasee(nextStop.stopId, traseeCache)
      .map((r) => r.NrTraseu)
      .filter((tr) => tr !== obisTR)
  )].join(', ');

  const nextStopEl = document.getElementById('obisNextStop');
  const transfersEl = document.getElementById('obisTransfers');
  if (nextStopEl) nextStopEl.innerHTML = `<strong>${(nextStop.nume || '').toUpperCase()}</strong>`;
  if (transfersEl) transfersEl.innerHTML = `<strong>${transfers || '-'}</strong>`;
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
      // let testcords = '44,9469820, 25,9946096';
      // [lat, lng] = testcords.split(', ').map(part => Number(part.trim().replace(',', '.')));

      //lat = 44.91808687359778;
      //lng = 26.034998331882754;
      
      const accuracy = position.coords.accuracy; // în metri
      const latLng = [lat, lng];
      lastUserCoords = { lat, lng };

      if (traseeCache) {
        populateRouteSelect(traseeCache);
      }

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
          color: '#3b82f655',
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
