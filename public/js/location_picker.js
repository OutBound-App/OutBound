/**
 * Load Google Places autocomplete and a lazy-initialized map preview in the
 * edit modal so hosts can search, inspect, and fine-tune event coordinates.
 * Manual inputs still work if Google Maps fails to load.
 */
window.initLocationPicker = async function (opts = {}) {
  const pickerContainer = document.getElementById(opts.pickerId || 'editPlacePicker');
  const mapEl = document.getElementById(opts.mapId || 'editPlaceMap');
  const modalEl = document.getElementById(opts.modalId || 'editConfirmedModal');
  if (!pickerContainer || typeof google === 'undefined') return;

  const DEFAULT_CENTER = { lat: 39.8283, lng: -98.5795 };
  const DEFAULT_ZOOM = 4;
  const FOCUSED_ZOOM = 15;

  let PlaceAutocompleteCtor = null;
  let map = null;
  let marker = null;
  let useAdvancedMarker = false;

  const latInput = document.getElementById(opts.latId || 'editLat');
  const lngInput = document.getElementById(opts.lngId || 'editLng');
  const placeIdInput = document.getElementById(opts.placeId || 'editPlaceId');
  const nameInput = document.getElementById(opts.nameId || 'editLocationName');
  const addressInput = document.getElementById(opts.addressId || 'editLocationAddress');

  function readValidCoords() {
    const latRaw = latInput?.value.trim() ?? '';
    const lngRaw = lngInput?.value.trim() ?? '';
    if (!latRaw || !lngRaw) return null;
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) return null;
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) return null;
    return { lat, lng };
  }

  function writeManualCoords(lat, lng) {
    if (latInput) latInput.value = lat.toFixed(6);
    if (lngInput) lngInput.value = lng.toFixed(6);
    if (placeIdInput) placeIdInput.value = '';
  }

  function setMarkerPosition(pos) {
    if (!marker) return;
    if (useAdvancedMarker) {
      marker.position = pos;
    } else {
      marker.setPosition(pos);
    }
  }

  function focusMap(pos, zoomLevel) {
    if (!map) return;
    setMarkerPosition(pos);
    map.panTo(pos);
    if (zoomLevel) map.setZoom(zoomLevel);
  }

  async function ensureMap() {
    if (map || !mapEl) return;
    const { Map } = await google.maps.importLibrary('maps');
    const coords = readValidCoords();
    const initial = coords || DEFAULT_CENTER;
    const mapId = mapEl.dataset.mapId?.trim();
    const mapOptions = {
      center: initial,
      zoom: coords ? FOCUSED_ZOOM : DEFAULT_ZOOM,
      mapTypeControl: false,
      streetViewControl: false,
    };
    if (mapId) mapOptions.mapId = mapId;

    map = new Map(mapEl, mapOptions);

    if (mapId) {
      const { AdvancedMarkerElement } = await google.maps.importLibrary('marker');
      useAdvancedMarker = true;
      marker = new AdvancedMarkerElement({
        map,
        position: initial,
        gmpDraggable: true,
      });
      marker.addListener('dragend', () => {
        const pos = marker.position;
        if (!pos) return;
        const lat = typeof pos.lat === 'function' ? pos.lat() : pos.lat;
        const lng = typeof pos.lng === 'function' ? pos.lng() : pos.lng;
        writeManualCoords(lat, lng);
      });
    } else {
      marker = new google.maps.Marker({
        map,
        position: initial,
        draggable: true,
      });
      marker.addListener('dragend', (ev) => {
        if (!ev.latLng) return;
        writeManualCoords(ev.latLng.lat(), ev.latLng.lng());
      });
    }

    map.addListener('click', (ev) => {
      if (!ev.latLng) return;
      const pos = { lat: ev.latLng.lat(), lng: ev.latLng.lng() };
      setMarkerPosition(pos);
      writeManualCoords(pos.lat, pos.lng);
    });
  }

  function mountPicker() {
    if (!PlaceAutocompleteCtor) return;
    const picker = new PlaceAutocompleteCtor();
    pickerContainer.replaceChildren(picker);

    picker.addEventListener('gmp-select', async ({ placePrediction }) => {
      if (!placePrediction) return;
      const place = placePrediction.toPlace();
      await place.fetchFields({
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
      });

      if (place.displayName && nameInput) {
        nameInput.value = place.displayName;
      }
      if (addressInput) addressInput.value = place.formattedAddress || '';
      if (placeIdInput) placeIdInput.value = place.id || '';

      if (place.location) {
        const pos = { lat: place.location.lat(), lng: place.location.lng() };
        if (latInput) latInput.value = pos.lat;
        if (lngInput) lngInput.value = pos.lng;
        await ensureMap();
        focusMap(pos, FOCUSED_ZOOM);
      }
    });
  }

  try {
    const { PlaceAutocompleteElement } = await google.maps.importLibrary('places');
    PlaceAutocompleteCtor = PlaceAutocompleteElement;
    mountPicker();
  } catch {
    // Manual location inputs remain usable if Places fails to load.
  }

  if (modalEl) {
    modalEl.addEventListener('show.bs.modal', () => {
      mountPicker();
    });

    modalEl.addEventListener('shown.bs.modal', async () => {
      try {
        await ensureMap();
        const coords = readValidCoords();
        if (coords) {
          focusMap(coords, FOCUSED_ZOOM);
        } else if (map) {
          focusMap(DEFAULT_CENTER, DEFAULT_ZOOM);
        }
      } catch {
        // Manual location inputs remain usable if Maps fails to load.
      }
    });
  }

  [latInput, lngInput].forEach((input) => {
    input?.addEventListener('input', () => {
      const coords = readValidCoords();
      if (coords && map) focusMap(coords);
    });
  });
};

window.initProposalPicker = function () {
  return window.initLocationPicker({
    pickerId: 'proposalPlacePicker',
    mapId: 'proposalPlaceMap',
    modalId: 'newProposalModal',
    latId: 'proposalLat',
    lngId: 'proposalLng',
    placeId: 'proposalPlaceId',
    nameId: 'proposalLocationName',
    addressId: 'proposalLocationAddress',
  });
};
