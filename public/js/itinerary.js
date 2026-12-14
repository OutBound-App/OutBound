const appEl = document.getElementById("itineraryApp");
const calendarEl = document.getElementById("itineraryCalendar");
const cards = document.querySelectorAll("[data-inspector-card]");
const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content || "";

function showInspectorCard(eventId) {
    cards.forEach((card) => {
        card.hidden = card.dataset.inspectorCard !== eventId;
    });
}

function mountCalendar(config) {
    if (typeof FullCalendar === "undefined") {
        document.getElementById("calendarFallbackNotice").hidden = false;
        cards.forEach((card) => {
            card.hidden = false;
        });
        return;
    }

    const selectedDay = config.selectedDay || "";
    const isLongTrip = Number(config.dayCount) > 7;
    const calendarView = selectedDay ? "timeGridDay" : (isLongTrip ? "timeGridWeek" : "tripTimeGrid");
    const listView = selectedDay ? "listDay" : "tripList";
    let selectedId = config.events?.[0]?.id || null;

    const calendar = new FullCalendar.Calendar(calendarEl, {
        initialView: calendarView,
        initialDate: selectedDay || config.startDate,
        validRange: { start: config.startDate, end: config.endExclusive },
        views: {
            tripTimeGrid: {
                type: "timeGrid",
                visibleRange: { start: config.startDate, end: config.endExclusive },
                buttonText: "Calendar"
            },
            tripList: {
                type: "list",
                visibleRange: { start: config.startDate, end: config.endExclusive },
                buttonText: "List"
            },
            timeGridWeek: { buttonText: "Calendar" },
            timeGridDay: { buttonText: "Calendar" },
            listDay: { buttonText: "List" }
        },
        headerToolbar: {
            left: isLongTrip && !selectedDay ? "prev,next title" : "title",
            center: "",
            right: `${calendarView},${listView}`
        },
        slotMinTime: "00:00:00",
        slotMaxTime: "24:00:00",
        scrollTime: "08:00:00",
        slotDuration: "00:30:00",
        allDaySlot: false,
        height: 620,
        events: (config.events || []).map((ev) => ({
            id: ev.id,
            title: ev.title,
            start: ev.start,
            end: ev.end,
            extendedProps: { locationName: ev.locationName || "" }
        })),
        eventDidMount(info) {
            if (info.event.id === selectedId) {
                info.el.classList.add("fc-selected-event");
            }
        },
        eventContent(arg) {
            const wrap = document.createElement("div");
            const title = document.createElement("div");
            title.className = "fc-event-title-line";
            title.textContent = arg.event.title;
            wrap.append(title);

            if (arg.event.extendedProps.locationName) {
                const loc = document.createElement("div");
                loc.className = "fc-event-loc-line";
                loc.textContent = arg.event.extendedProps.locationName;
                wrap.append(loc);
            }
            return { domNodes: [wrap] };
        },
        eventClick(info) {
            selectedId = info.event.id;
            calendarEl.querySelectorAll(".fc-selected-event").forEach((el) => el.classList.remove("fc-selected-event"));
            info.el.classList.add("fc-selected-event");
            showInspectorCard(selectedId);
        }
    });

    calendar.render();
}

function toOffsetIso(localValue, zone) {
    if (!localValue || !zone || typeof luxon === "undefined") return null;
    const dt = luxon.DateTime.fromISO(localValue, { zone: zone.trim() });
    return dt.isValid ? dt.toISO() : null;
}

function setupEditModal() {
    const modalEl = document.getElementById("editConfirmedModal");
    const editForm = document.getElementById("editConfirmedForm");
    if (!modalEl || !editForm) return;

    const errEl = document.getElementById("editConfirmedError");
    const submitBtn = document.getElementById("editConfirmedSubmit");

    document.querySelectorAll(".edit-confirmed-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.getElementById("editEventId").value = btn.dataset.eventId || "";
            document.getElementById("editTitle").value = btn.dataset.title || "";
            document.getElementById("editPrice").value = btn.dataset.price || "";
            document.getElementById("editNotes").value = btn.dataset.notes || "";
            document.getElementById("editStartLocal").value = btn.dataset.startLocal || "";
            document.getElementById("editEndLocal").value = btn.dataset.endLocal || "";
            document.getElementById("editStartZone").value = btn.dataset.startZone || "";
            document.getElementById("editEndZone").value = btn.dataset.endZone || "";
            document.getElementById("editLocationName").value = btn.dataset.locationName || "";
            document.getElementById("editLocationAddress").value = btn.dataset.locationAddress || "";
            document.getElementById("editPlaceId").value = btn.dataset.placeId || "";
            document.getElementById("editLat").value = btn.dataset.lat || "";
            document.getElementById("editLng").value = btn.dataset.lng || "";

            const activeCats = (btn.dataset.categories || "").split(",").filter(Boolean);
            document.querySelectorAll(".edit-cat").forEach((box) => {
                box.checked = activeCats.includes(box.value);
            });

            errEl.hidden = true;
            errEl.textContent = "";
        });
    });

    ["editLocationName", "editLocationAddress", "editLat", "editLng"].forEach((id) => {
        document.getElementById(id)?.addEventListener("input", () => {
            document.getElementById("editPlaceId").value = "";
        });
    });

    editForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        errEl.hidden = true;

        const tripId = modalEl.dataset.tripId;
        const eventId = document.getElementById("editEventId").value;
        const title = document.getElementById("editTitle").value.trim();
        const price = document.getElementById("editPrice").value.trim();
        const notes = document.getElementById("editNotes").value.trim();
        const startZone = document.getElementById("editStartZone").value.trim();
        const endZone = document.getElementById("editEndZone").value.trim();
        const startTime = toOffsetIso(document.getElementById("editStartLocal").value, startZone);
        const endTime = toOffsetIso(document.getElementById("editEndLocal").value, endZone);
        const locName = document.getElementById("editLocationName").value.trim();
        const locAddr = document.getElementById("editLocationAddress").value.trim();
        const placeId = document.getElementById("editPlaceId").value.trim();
        const latRaw = document.getElementById("editLat").value.trim();
        const lngRaw = document.getElementById("editLng").value.trim();
        const lat = Number(latRaw);
        const lng = Number(lngRaw);
        const categories = Array.from(document.querySelectorAll(".edit-cat:checked")).map((el) => el.value);

        const failForm = (msg) => {
            errEl.textContent = msg;
            errEl.hidden = false;
        };

        if (!title || title.length > 100) return failForm("Title must be 1 to 100 characters.");
        if (price.length > 100) return failForm("Price must be at most 100 characters.");
        if (!startTime || !endTime) return failForm("Provide valid start and end times and IANA time zones.");
        if (Date.parse(startTime) >= Date.parse(endTime)) return failForm("End time must be after start time.");
        if (categories.length > 5) return failForm("Select at most 5 categories.");
        if (!locName || locName.length > 200) return failForm("Location name must be 1 to 200 characters.");
        if (locAddr.length > 500) return failForm("Address must be at most 500 characters.");
        if (notes.length > 2000) return failForm("Notes must be at most 2000 characters.");
        if (!latRaw || !lngRaw || !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
            return failForm("Provide valid latitude (-90 to 90) and longitude (-180 to 180).");
        }

        try {
            submitBtn.disabled = true;
            const res = await fetch(`/api/trips/${tripId}/itinerary/${eventId}`, {
                method: "PATCH",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                    "X-CSRF-Token": csrfToken
                },
                body: JSON.stringify({
                    title,
                    price,
                    notes,
                    startTime,
                    endTime,
                    startTimeZone: startZone,
                    endTimeZone: endZone,
                    categories,
                    location: {
                        name: locName,
                        address: locAddr,
                        placeId,
                        coordinates: { type: "Point", coordinates: [lng, lat] }
                    }
                })
            });
            const payload = await res.json().catch(() => null);
            if (!res.ok) throw new Error(payload?.error?.message || "Could not save changes.");
            window.location.reload();
        } catch (err) {
            failForm(err.message);
        } finally {
            submitBtn.disabled = false;
        }
    });
}

function setupRemoveModal() {
    const modalEl = document.getElementById("removeConfirmedModal");
    const confirmBtn = document.getElementById("confirmRemoveBtn");
    if (!modalEl || !confirmBtn) return;

    const errEl = document.getElementById("removeConfirmedError");
    let targetEventId = null;

    document.querySelectorAll(".remove-confirmed-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            targetEventId = btn.dataset.eventId || null;
            document.getElementById("removeEventName").textContent = btn.dataset.title || "this activity";
            errEl.hidden = true;
            errEl.textContent = "";
        });
    });

    confirmBtn.addEventListener("click", async () => {
        if (!targetEventId) return;
        const tripId = modalEl.dataset.tripId;
        errEl.hidden = true;

        try {
            confirmBtn.disabled = true;
            const res = await fetch(`/api/trips/${tripId}/itinerary/${targetEventId}`, {
                method: "DELETE",
                headers: { Accept: "application/json", "X-CSRF-Token": csrfToken }
            });
            if (!res.ok) {
                const payload = await res.json().catch(() => null);
                throw new Error(payload?.error?.message || "Could not remove activity.");
            }
            window.location.reload();
        } catch (err) {
            errEl.textContent = err.message;
            errEl.hidden = false;
        } finally {
            confirmBtn.disabled = false;
        }
    });
}

if (appEl && calendarEl) {
    setupEditModal();
    setupRemoveModal();
    try {
        const config = JSON.parse(appEl.dataset.calendar || "{}");
        mountCalendar(config);
    } catch {
        document.getElementById("calendarFallbackNotice").hidden = false;
        cards.forEach((card) => {
            card.hidden = false;
        });
    }
}
