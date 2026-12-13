(function () {
    const statusEl = document.getElementById("mapStatus");
    const stopsScript = document.getElementById("mapStopsData");
    const mapContainer = document.getElementById("tripMap");
    const modeSelect = document.getElementById("mapTravelMode");

    if (!stopsScript) return;

    let stops = [];
    try {
        stops = JSON.parse(stopsScript.textContent || "[]");
    } catch {
        stops = [];
    }

    function setStatus(text) {
        if (statusEl) statusEl.textContent = text;
    }

    function createInfoContent(stop) {
        const wrapper = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = `${stop.order}. ${stop.title}`;
        wrapper.append(title);

        if (stop.address) {
            const addr = document.createElement("div");
            addr.textContent = stop.address;
            wrapper.append(addr);
        }
        return wrapper;
    }

    window.initTripMap = async function () {
        if (!mapContainer || stops.length === 0) {
            if (stops.length === 0) setStatus("No stops to plot for this day.");
            return;
        }

        try {
            const { Map, Polyline, InfoWindow } = await google.maps.importLibrary("maps");
            const { AdvancedMarkerElement, PinElement } = await google.maps.importLibrary("marker");
            const { Route } = await google.maps.importLibrary("routes");
            const { LatLngBounds } = await google.maps.importLibrary("core");

            const mapId = mapContainer.dataset.mapId || "DEMO_MAP_ID";
            const firstPos = { lat: stops[0].lat, lng: stops[0].lng };

            const map = new Map(mapContainer, {
                center: firstPos,
                zoom: 13,
                mapId
            });

            const infoWindow = new InfoWindow();
            const bounds = new LatLngBounds();
            const markers = [];

            stops.forEach((stop, index) => {
                const position = { lat: stop.lat, lng: stop.lng };
                bounds.extend(position);

                const pin = new PinElement({ glyphText: String(stop.order) });
                const marker = new AdvancedMarkerElement({
                    map,
                    position,
                    title: stop.title,
                    content: pin.element
                });

                marker.addListener("click", () => {
                    infoWindow.setContent(createInfoContent(stop));
                    infoWindow.open({ anchor: marker, map });
                });

                markers.push(marker);
            });

            if (stops.length > 1) {
                map.fitBounds(bounds);
            }

            document.querySelectorAll(".focus-stop-btn").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const idx = Number(btn.dataset.stopIndex);
                    const marker = markers[idx];
                    const stop = stops[idx];
                    if (!marker || !stop) return;
                    map.panTo({ lat: stop.lat, lng: stop.lng });
                    map.setZoom(15);
                    infoWindow.setContent(createInfoContent(stop));
                    infoWindow.open({ anchor: marker, map });
                });
            });

            let activeLines = [];

            function clearLines() {
                activeLines.forEach((line) => line.setMap(null));
                activeLines = [];
            }

            function drawFallbackLine() {
                clearLines();
                const path = stops.map((s) => ({ lat: s.lat, lng: s.lng }));
                const fallback = new Polyline({
                    map,
                    path,
                    strokeColor: "#6c757d",
                    strokeWeight: 3
                });
                activeLines.push(fallback);
            }

            async function drawChainedRoute() {
                if (stops.length < 2) return;
                clearLines();
                setStatus("Calculating route...");

                const travelMode = modeSelect?.value || "DRIVING";
                const chunkSize = 10;
                let totalMeters = 0;
                let totalMillis = 0;

                try {
                    for (let i = 0; i < stops.length - 1; i += chunkSize) {
                        const segment = stops.slice(i, i + chunkSize + 1);
                        const origin = { lat: segment[0].lat, lng: segment[0].lng };
                        const destination = {
                            lat: segment[segment.length - 1].lat,
                            lng: segment[segment.length - 1].lng
                        };
                        const intermediates = segment
                            .slice(1, -1)
                            .map((s) => ({ location: { lat: s.lat, lng: s.lng } }));

                        const { routes } = await Route.computeRoutes({
                            origin,
                            destination,
                            intermediates,
                            travelMode,
                            fields: ["path", "distanceMeters", "durationMillis"]
                        });

                        if (!routes || routes.length === 0) {
                            throw new Error("No route found");
                        }

                        const [route] = routes;
                        const polylines = route.createPolylines
                            ? route.createPolylines()
                            : [new Polyline({ path: route.path, strokeColor: "#0d6efd", strokeWeight: 5 })];

                        polylines.forEach((p) => {
                            p.setMap(map);
                            activeLines.push(p);
                        });

                        totalMeters += route.distanceMeters || 0;
                        totalMillis += route.durationMillis || 0;
                    }

                    const km = (totalMeters / 1000).toFixed(1);
                    const mins = Math.round(totalMillis / 60000);
                    setStatus(`Route total: ${km} km (${mins} min)`);
                } catch {
                    drawFallbackLine();
                    setStatus("Direct road route unavailable for one or more stops; showing straight-line order.");
                }
            }

            await drawChainedRoute();
            modeSelect?.addEventListener("change", drawChainedRoute);
        } catch {
            setStatus("Unable to load Google Maps. Use the ordered stop list and external links.");
        }
    };
})();
