const proposalForm = document.getElementById('proposalForm');
const modalEl = document.getElementById('newProposalModal');
const errEl = document.getElementById('newProposalError');
const submitBtn = document.getElementById('confirmNewProposal');
const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content || '';

function toOffsetIso(localVal, zone) {
  if (!localVal || !zone || typeof luxon === 'undefined') return null;
  const dt = luxon.DateTime.fromISO(localVal, { zone });
  return dt.isValid ? dt.toISO() : null;
}

if (proposalForm && modalEl && errEl && submitBtn) {
  proposalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;

    const tripId = modalEl.dataset.tripId;
    const title = document.getElementById('proposalTitle').value.trim();
    const price = document.getElementById('proposalPrice').value.trim();
    const notes = document.getElementById('proposalNotes').value.trim();
    const startZone = document.getElementById('proposalStartZone').value.trim();
    const endZone = document.getElementById('proposalEndZone').value.trim();
    const startTime = toOffsetIso(document.getElementById('proposalStartLocal').value, startZone);
    const endTime = toOffsetIso(document.getElementById('proposalEndLocal').value, endZone);
    const locName = document.getElementById('proposalLocationName').value.trim();
    const locAddr = document.getElementById('proposalLocationAddress').value.trim();
    const placeId = document.getElementById('proposalPlaceId').value.trim();
    const latRaw = document.getElementById('proposalLat').value.trim();
    const lngRaw = document.getElementById('proposalLng').value.trim();
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    const categories = Array.from(document.querySelectorAll('.proposal-cat:checked')).map(
      (el) => el.value,
    );

    const failForm = (msg) => {
      errEl.textContent = msg;
      errEl.hidden = false;
    };

    if (!title || title.length > 100) return failForm('Title must be 1 to 100 characters.');
    if (price.length > 100) return failForm('Price must be at most 100 characters.');
    if (!startTime || !endTime) {
      return failForm('Provide valid start and end times and IANA time zones.');
    }
    if (Date.parse(startTime) >= Date.parse(endTime)) {
      return failForm('End time must be after start time.');
    }
    if (categories.length > 5) return failForm('Select at most 5 categories.');
    if (!locName || locName.length > 200) {
      return failForm('Location name must be 1 to 200 characters.');
    }
    if (locAddr.length > 500) return failForm('Address must be at most 500 characters.');
    if (notes.length > 2000) return failForm('Notes must be at most 2000 characters.');
    if (
      !latRaw ||
      !lngRaw ||
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      return failForm('Provide valid latitude (-90 to 90) and longitude (-180 to 180).');
    }

    try {
      submitBtn.disabled = true;
      const res = await fetch(`/api/trips/${tripId}/events`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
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
            coordinates: { type: 'Point', coordinates: [lng, lat] },
          },
        }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) throw new Error(payload?.error?.message || 'Could not create proposal.');
      window.location.reload();
    } catch (err) {
      failForm(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });
}
