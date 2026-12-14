/**
 * Update the status text under the map.
 *
 * @param {string} text Status message to show.
 */
function setMapStatus(text) {
  const statusEl = document.getElementById('mapStatus');
  if (statusEl) statusEl.textContent = text;
}

/**
 * Read the stops JSON from the map container's data attribute.
 *
 * @param {HTMLElement | null} mapEl Map container element.
 * @returns {Array<object>} Parsed stops, or an empty array if missing or invalid.
 */
function readStops(mapEl) {
  if (!mapEl?.dataset.stops) return [];
  try {
    return JSON.parse(mapEl.dataset.stops);
  } catch {
    return [];
  }
}

/**
 * Build the popup content for a stop marker.
 *
 * @param {{order: number, title: string, address?: string}} stop Stop details.
 * @returns {HTMLDivElement} Popup element.
 */
function buildInfoBox(stop) {
  const box = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = `${stop.order}. ${stop.title}`;
  box.append(title);

  if (stop.address) {
    const addr = document.createElement('div');
    addr.textContent = stop.address;
    box.append(addr);
  }
  return box;
}

/**
 * Open the shared info window on a stop marker.
 *
 * @param {google.maps.Map} map Active Google Map instance.
 * @param {google.maps.InfoWindow} infoWindow Shared info window.
 * @param {google.maps.marker.AdvancedMarkerElement} marker Marker to anchor to.
 * @param {{order: number, title: string, address?: string}} stop Stop details to show.
 */
function openStopPopup(map, infoWindow, marker, stop) {
  infoWindow.setContent(buildInfoBox(stop));
  infoWindow.open({ anchor: marker, map });
}

/**
 * Clear all route lines from the map and empty the tracking array.
 *
 * @param {Array<google.maps.Polyline>} lines Active polyline instances.
 */
function clearPolylines(lines) {
  lines.forEach((line) => line.setMap(null));
  lines.length = 0;
}

/**
 * Draw straight lines between stops when road routing fails.
 *
 * @param {google.maps.Map} map Active Google Map instance.
 * @param {Array<{lat: number, lng: number}>} stops Ordered stops to connect.
 * @param {typeof google.maps.Polyline} Polyline Google Maps Polyline constructor.
 * @param {Array<google.maps.Polyline>} activeLines Array tracking drawn polylines.
 */
function drawStraightFallback(map, stops, Polyline, activeLines) {
  clearPolylines(activeLines);
  const fallback = new Polyline({
    map,
    path: stops.map((s) => ({ lat: s.lat, lng: s.lng })),
    strokeColor: '#6c757d',
    strokeWeight: 3,
  });
  activeLines.push(fallback);
}

/**
 * Fetch road routes across chunks of stops and draw them on the map.
 * Falls back to straight lines if any segment fails to route.
 *
 * @param {google.maps.Map} map Active Google Map instance.
 * @param {Array<{lat: number, lng: number}>} stops Ordered stops to route through.
 * @param {string} travelMode Google Maps travel mode, such as `DRIVING` or `WALKING`.
 * @param {{Route: any, Polyline: typeof google.maps.Polyline}} libs Loaded Google Maps classes.
 * @param {Array<google.maps.Polyline>} activeLines Array tracking drawn polylines.
 */
async function drawChainedRoute(map, stops, travelMode, libs, activeLines) {
  clearPolylines(activeLines);
  if (stops.length < 2) {
    setMapStatus(
      stops.length === 1
        ? 'Select at least 2 stops to draw a route.'
        : 'No stops selected for routing.',
    );
    return;
  }
  setMapStatus('Calculating route...');

  const { Route, Polyline } = libs;
  const chunkSize = 10;
  let totalMeters = 0;
  let totalMillis = 0;

  try {
    for (let i = 0; i < stops.length - 1; i += chunkSize) {
      const segment = stops.slice(i, i + chunkSize + 1);
      const intermediates = segment
        .slice(1, -1)
        .map((s) => ({ location: { lat: s.lat, lng: s.lng } }));

      const { routes } = await Route.computeRoutes({
        origin: { lat: segment[0].lat, lng: segment[0].lng },
        destination: {
          lat: segment[segment.length - 1].lat,
          lng: segment[segment.length - 1].lng,
        },
        intermediates,
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis'],
      });

      if (!routes?.length) throw new Error('No route found');

      const [route] = routes;
      const polylines = route.createPolylines
        ? route.createPolylines()
        : [
            new Polyline({
              path: route.path,
              strokeColor: '#0d6efd',
              strokeWeight: 5,
            }),
          ];

      polylines.forEach((line) => {
        line.setMap(map);
        activeLines.push(line);
      });

      totalMeters += route.distanceMeters || 0;
      totalMillis += route.durationMillis || 0;
    }

    const km = (totalMeters / 1000).toFixed(1);
    const mins = Math.round(totalMillis / 60000);
    setMapStatus(`Route total: ${km} km (${mins} min)`);
  } catch {
    drawStraightFallback(map, stops, Polyline, activeLines);
    setMapStatus(
      'Direct road route unavailable for one or more stops; showing straight-line order.',
    );
  }
}

/**
 * Set up the daily trip map, numbered stop pins, focus buttons,
 * travel mode selector, and stop toggles.
 */
window.initTripMap = async function () {
  const mapEl = document.getElementById('tripMap');
  const stops = readStops(mapEl);
  if (!mapEl || stops.length === 0) {
    if (stops.length === 0) setMapStatus('No stops to plot for this day.');
    return;
  }

  try {
    const { Map, Polyline, InfoWindow } = await google.maps.importLibrary('maps');
    const { AdvancedMarkerElement, PinElement } = await google.maps.importLibrary('marker');
    const { Route } = await google.maps.importLibrary('routes');
    const { LatLngBounds } = await google.maps.importLibrary('core');

    const map = new Map(mapEl, {
      center: { lat: stops[0].lat, lng: stops[0].lng },
      zoom: 13,
      mapId: mapEl.dataset.mapId || 'DEMO_MAP_ID',
    });

    const infoWindow = new InfoWindow();
    const bounds = new LatLngBounds();
    const markers = stops.map((stop) => {
      const position = { lat: stop.lat, lng: stop.lng };
      bounds.extend(position);

      const pin = new PinElement({ glyphText: String(stop.order) });
      const marker = new AdvancedMarkerElement({
        map,
        position,
        title: stop.title,
        content: pin.element,
      });
      marker.addListener('click', () => openStopPopup(map, infoWindow, marker, stop));
      return marker;
    });

    if (stops.length > 1) map.fitBounds(bounds);

    document.querySelectorAll('.focus-stop-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.stopIndex);
        const marker = markers[idx];
        const stop = stops[idx];
        if (!marker || !stop) return;
        map.panTo({ lat: stop.lat, lng: stop.lng });
        map.setZoom(15);
        openStopPopup(map, infoWindow, marker, stop);
      });
    });

    const activeLines = [];
    const modeSelect = document.getElementById('mapTravelMode');
    const stopToggles = document.querySelectorAll('.route-stop-toggle');

    const selectedStops = () => {
      if (!stopToggles.length) return stops;
      return stops.filter((_, idx) => {
        const toggle = document.querySelector(`.route-stop-toggle[data-stop-index="${idx}"]`);
        return !toggle || toggle.checked;
      });
    };

    const redraw = () =>
      drawChainedRoute(
        map,
        selectedStops(),
        modeSelect?.value || 'DRIVING',
        { Route, Polyline },
        activeLines,
      );

    await redraw();
    modeSelect?.addEventListener('change', redraw);
    stopToggles.forEach((toggle) => toggle.addEventListener('change', redraw));
  } catch {
    setMapStatus('Unable to load Google Maps. Use the ordered stop list and external links.');
  }
};
