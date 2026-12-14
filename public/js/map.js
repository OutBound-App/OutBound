function setMapStatus(text) {
    const statusEl = document.getElementById("mapStatus");
    if (statusEl) statusEl.textContent = text;
}

function readStops(mapEl) {
    if (!mapEl?.dataset.stops) return [];
    try {
        return JSON.parse(mapEl.dataset.stops);
    } catch {
        return [];
    }
}

function buildInfoBox(stop) {
    const box = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = `${stop.order}. ${stop.title}`;
    box.append(title);

    if (stop.address) {
        const addr = document.createElement("div");
        addr.textContent = stop.address;
        box.append(addr);
    }
    return box;
}

function openStopPopup(map, infoWindow, marker, stop) {
    infoWindow.setContent(buildInfoBox(stop));
    infoWindow.open({ anchor: marker, map });
}

function clearPolylines(lines) {
    lines.forEach((line) => line.setMap(null));
    lines.length = 0;
}

function drawStraightFallback(map, stops, Polyline, activeLines) {
    clearPolylines(activeLines);
    const fallback = new Polyline({
        map,
        path: stops.map((s) => ({ lat: s.lat, lng: s.lng })),
        strokeColor: "#6c757d",
        strokeWeight: 3
    });
    activeLines.push(fallback);
}

async function drawChainedRoute(map, stops, travelMode, libs, activeLines) {
    clearPolylines(activeLines);
    if (stops.length < 2) {
        setMapStatus(stops.length === 1 ? "Select at least 2 stops to draw a route." : "No stops selected for routing.");
        return;
    }
    setMapStatus("Calculating route...");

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
                    lng: segment[segment.length - 1].lng
                },
                intermediates,
                travelMode,
                fields: ["path", "distanceMeters", "durationMillis"]
            });

            if (!routes?.length) throw new Error("No route found");

            const [route] = routes;
            const polylines = route.createPolylines
                ? route.createPolylines()
                : [new Polyline({ path: route.path, strokeColor: "#0d6efd", strokeWeight: 5 })];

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
        setMapStatus("Direct road route unavailable for one or more stops; showing straight-line order.");
    }
}

window.initTripMap = async function () {
    const mapEl = document.getElementById("tripMap");
    const stops = readStops(mapEl);
    if (!mapEl || stops.length === 0) {
        if (stops.length === 0) setMapStatus("No stops to plot for this day.");
        return;
    }

    try {
        const { Map, Polyline, InfoWindow } = await google.maps.importLibrary("maps");
        const { AdvancedMarkerElement, PinElement } = await google.maps.importLibrary("marker");
        const { Route } = await google.maps.importLibrary("routes");
        const { LatLngBounds } = await google.maps.importLibrary("core");

        const map = new Map(mapEl, {
            center: { lat: stops[0].lat, lng: stops[0].lng },
            zoom: 13,
            mapId: mapEl.dataset.mapId || "DEMO_MAP_ID"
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
                content: pin.element
            });
            marker.addListener("click", () => openStopPopup(map, infoWindow, marker, stop));
            return marker;
        });

        if (stops.length > 1) map.fitBounds(bounds);

        document.querySelectorAll(".focus-stop-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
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
        const modeSelect = document.getElementById("mapTravelMode");
        const stopToggles = document.querySelectorAll(".route-stop-toggle");

        const selectedStops = () => {
            if (!stopToggles.length) return stops;
            return stops.filter((_, idx) => {
                const toggle = document.querySelector(`.route-stop-toggle[data-stop-index="${idx}"]`);
                return !toggle || toggle.checked;
            });
        };

        const redraw = () =>
            drawChainedRoute(map, selectedStops(), modeSelect?.value || "DRIVING", { Route, Polyline }, activeLines);

        await redraw();
        modeSelect?.addEventListener("change", redraw);
        stopToggles.forEach((toggle) => toggle.addEventListener("change", redraw));
    } catch {
        setMapStatus("Unable to load Google Maps. Use the ordered stop list and external links.");
    }
};
