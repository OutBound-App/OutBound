/**
 * Load Google Places autocomplete in the edit modal and fill the name,
 * address, place ID, and coordinates when a place is picked.
 * Manual inputs still work if Places fails to load.
 */
window.initLocationPicker = async function () {
  const container = document.getElementById('editPlacePicker');
  if (!container || typeof google === 'undefined') return;

  try {
    const { PlaceAutocompleteElement } = await google.maps.importLibrary('places');
    const picker = new PlaceAutocompleteElement();
    container.replaceChildren(picker);

    picker.addEventListener('gmp-select', async ({ placePrediction }) => {
      if (!placePrediction) return;
      const place = placePrediction.toPlace();
      await place.fetchFields({
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
      });

      if (place.displayName) {
        document.getElementById('editLocationName').value = place.displayName;
      }
      document.getElementById('editLocationAddress').value = place.formattedAddress || '';
      document.getElementById('editPlaceId').value = place.id || '';

      if (place.location) {
        document.getElementById('editLat').value = place.location.lat();
        document.getElementById('editLng').value = place.location.lng();
      }
    });
  } catch {
    // Manual location inputs remain usable if Places fails to load.
  }
};
