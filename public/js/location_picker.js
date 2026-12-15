const DEFAULT_CENTER = { lat: 39.8283, lng: -98.5795 };
const DEFAULT_ZOOM = 4;
const FOCUSED_ZOOM = 15;

function getPickerFields(prefix) {
  return {
    pickerEl: document.getElementById(`${prefix}PlacePicker`),
    mapEl: document.getElementById(`${prefix}PlaceMap`),
    latInput: document.getElementById(`${prefix}Lat`),
    lngInput: document.getElementById(`${prefix}Lng`),
    placeIdInput: document.getElementById(`${prefix}PlaceId`),
    nameInput: document.getElementById(`${prefix}LocationName`),
    addressInput: document.getElementById(`${prefix}LocationAddress`),
  };
}

function readValidCoords(fields) {
  const latRaw = fields.latInput?.value.trim() || '';
  const lngRaw = fields.lngInput?.value.trim() || '';
  if (!latRaw || !lngRaw) return null;

  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return null;
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function writeManualCoords(fields, lat, lng) {
  if (fields.latInput) fields.latInput.value = lat.toFixed(6);
  if (fields.lngInput) fields.lngInput.value = lng.toFixed(6);
  if (fields.placeIdInput) fields.placeIdInput.value = '';
}

function focusMap(state, pos, zoom) {
  if (!state.map || !state.marker) return;
  state.marker.position = pos;
  state.map.panTo(pos);
  if (zoom) state.map.setZoom(zoom);
}

async function ensureMap(fields, state) {
  if (state.map || !fields.mapEl) return;

  const { Map } = await google.maps.importLibrary('maps');
  const { AdvancedMarkerElement } = await google.maps.importLibrary('marker');
  const coords = readValidCoords(fields);
  const initial = coords || DEFAULT_CENTER;

  state.map = new Map(fields.mapEl, {
    center: initial,
    zoom: coords ? FOCUSED_ZOOM : DEFAULT_ZOOM,
    mapId: fields.mapEl.dataset.mapId?.trim() || 'DEMO_MAP_ID',
    mapTypeControl: false,
    streetViewControl: false,
  });

  state.marker = new AdvancedMarkerElement({
    map: state.map,
    position: initial,
    gmpDraggable: true,
  });

  state.marker.addListener('dragend', () => {
    const pos = state.marker.position;
    if (!pos) return;
    const lat = typeof pos.lat === 'function' ? pos.lat() : pos.lat;
    const lng = typeof pos.lng === 'function' ? pos.lng() : pos.lng;
    writeManualCoords(fields, lat, lng);
  });

  state.map.addListener('click', (ev) => {
    if (!ev.latLng) return;
    const pos = { lat: ev.latLng.lat(), lng: ev.latLng.lng() };
    state.marker.position = pos;
    writeManualCoords(fields, pos.lat, pos.lng);
  });
}

function mountPlacePicker(fields, state) {
  if (!state.PlaceAutocomplete || !fields.pickerEl) return;
  const picker = new state.PlaceAutocomplete();
  fields.pickerEl.replaceChildren(picker);

  picker.addEventListener('gmp-select', async ({ placePrediction }) => {
    if (!placePrediction) return;
    const place = placePrediction.toPlace();
    await place.fetchFields({
      fields: ['id', 'displayName', 'formattedAddress', 'location'],
    });

    if (place.displayName && fields.nameInput) fields.nameInput.value = place.displayName;
    if (fields.addressInput) fields.addressInput.value = place.formattedAddress || '';
    if (fields.placeIdInput) fields.placeIdInput.value = place.id || '';

    if (place.location) {
      const pos = { lat: place.location.lat(), lng: place.location.lng() };
      if (fields.latInput) fields.latInput.value = pos.lat;
      if (fields.lngInput) fields.lngInput.value = pos.lng;
      await ensureMap(fields, state);
      focusMap(state, pos, FOCUSED_ZOOM);
    }
  });
}

window.initLocationPicker = async function (prefix = 'edit', modalId = 'editConfirmedModal') {
  const fields = getPickerFields(prefix);
  if (!fields.pickerEl || typeof google === 'undefined') return;

  const state = { map: null, marker: null, PlaceAutocomplete: null };
  try {
    const { PlaceAutocompleteElement } = await google.maps.importLibrary('places');
    state.PlaceAutocomplete = PlaceAutocompleteElement;
    mountPlacePicker(fields, state);
  } catch {
    // Manual coordinate inputs still work if Places fails to load.
  }

  const modalEl = document.getElementById(modalId);
  modalEl?.addEventListener('show.bs.modal', () => mountPlacePicker(fields, state));
  modalEl?.addEventListener('shown.bs.modal', async () => {
    try {
      await ensureMap(fields, state);
      const coords = readValidCoords(fields);
      focusMap(state, coords || DEFAULT_CENTER, coords ? FOCUSED_ZOOM : DEFAULT_ZOOM);
    } catch {
      // Manual coordinate inputs still work if Maps fails to load.
    }
  });

  [fields.latInput, fields.lngInput].forEach((input) => {
    input?.addEventListener('input', () => {
      const coords = readValidCoords(fields);
      if (coords) focusMap(state, coords);
    });
  });
};

window.initProposalPicker = function () {
  return window.initLocationPicker('proposal', 'newProposalModal');
};
