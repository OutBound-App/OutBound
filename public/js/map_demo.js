// Temporary place search and route page.
(function () {
    const status = document.getElementById("mapStatus");

    // Stop the form from reloading the page while Google Maps is still loading.
    document.getElementById("placeSearch")?.addEventListener("submit", (e) => e.preventDefault());

    /**
     * @author tianyi
     * @date 2026-12-11 12:02
     * @description Set up place search, result pins and routing.
     */
    window.initDemoMap = async () => {
        try {
            const { Polyline } = await google.maps.importLibrary("maps");
            const { AdvancedMarkerElement, PinElement } = await google.maps.importLibrary("marker");
            const { Place } = await google.maps.importLibrary("places");
            const { Route } = await google.maps.importLibrary("routes");
            const { LatLngBounds } = await google.maps.importLibrary("core");

            const map = document.getElementById("demoMap").innerMap;
            const form = document.getElementById("placeSearch");
            const query = document.getElementById("placeQuery");
            const results = document.getElementById("placeResults");
            const startName = document.getElementById("startName");
            const mode = document.getElementById("travelMode");

            let markers = [];
            let start; // chosen start; the browser location is used until one is picked
            let destination;
            let line;

            const myLocation = () =>
                new Promise((resolve, reject) => {
                    navigator.geolocation.getCurrentPosition(
                        ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
                        reject,
                        { timeout: 10000 },
                    );
                });

            const drawRoute = async () => {
                if (!destination) return;
                line?.setMap(null);
                status.textContent = "Finding a route…";

                let origin = start?.location;
                if (!origin) {
                    try {
                        origin = await myLocation();
                    } catch (e) {
                        status.textContent = "Your location is not available. Choose a start from the list.";
                        return;
                    }
                }

                try {
                    const { routes } = await Route.computeRoutes({
                        origin,
                        destination: destination.location,
                        travelMode: mode.value,
                        fields: ["path", "distanceMeters", "durationMillis"],
                    });
                    const [route] = routes;
                    line = new Polyline({ map, path: route.path, strokeColor: "#0d6efd", strokeWeight: 5 });
                    const bounds = new LatLngBounds();
                    route.path.forEach((point) => bounds.extend(point));
                    map.fitBounds(bounds);
                    const km = (route.distanceMeters / 1000).toFixed(1);
                    const minutes = Math.round(route.durationMillis / 60000);
                    status.textContent = `To ${destination.displayName}: ${km} km, about ${minutes} minutes`;
                } catch (e) {
                    status.textContent = "No route could be found.";
                }
            };

            const button = (text, style, label, onClick) => {
                const element = document.createElement("button");
                element.type = "button";
                element.className = `btn btn-sm ${style} me-2 mt-2`;
                element.textContent = text;
                element.setAttribute("aria-label", label);
                element.addEventListener("click", onClick);
                return element;
            };

            const showPlaces = (places) => {
                markers.forEach((marker) => (marker.map = null));
                markers = [];
                results.replaceChildren();
                const bounds = new LatLngBounds();

                places.forEach((place, index) => {
                    const marker = new AdvancedMarkerElement({
                        map,
                        position: place.location,
                        title: place.displayName,
                    });
                    marker.append(new PinElement({ glyphText: String(index + 1) }));
                    markers.push(marker);
                    bounds.extend(place.location);

                    const item = document.createElement("li");
                    item.className = "list-group-item";
                    const name = document.createElement("strong");
                    name.textContent = place.displayName;
                    const address = document.createElement("div");
                    address.textContent = place.formattedAddress;

                    const route = button("Route", "btn-primary", `Route to ${place.displayName}`, () => {
                        destination = place;
                        drawRoute();
                    });
                    const from = button("Start here", "btn-outline-secondary", `Start from ${place.displayName}`, () => {
                        start = place;
                        startName.textContent = place.displayName;
                        drawRoute();
                    });
                    item.append(name, address, route, from);
                    results.append(item);
                });

                map.fitBounds(bounds);
            };

            form.addEventListener("submit", async () => {
                const text = query.value.trim();
                if (!text) {
                    status.textContent = "Enter a place to search for.";
                    return;
                }
                status.textContent = "Searching…";
                try {
                    const { places } = await Place.searchByText({
                        textQuery: text,
                        fields: ["displayName", "formattedAddress", "location"],
                        locationBias: map.getBounds(),
                        maxResultCount: 8,
                        language: "en",
                    });
                    showPlaces(places);
                    status.textContent = places.length ? "" : "No places found.";
                } catch (e) {
                    status.textContent = "The search failed. Try again later.";
                }
            });

            mode.addEventListener("change", drawRoute);
            document.getElementById("searchButton").disabled = false;
        } catch (e) {
            status.textContent = "The map could not be loaded.";
        }
    };
})();
