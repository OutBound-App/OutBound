/* global luxon */
const proposalForm = document.getElementById('proposalForm');
const modalEl = document.getElementById('newProposalModal');
const modalTitleEl = document.getElementById('newProposalTitle');
const errEl = document.getElementById('newProposalError');
const submitBtn = document.getElementById('confirmNewProposal');
const eventIdInput = document.getElementById('proposalEventId');
const newProposalBtn = document.getElementById('newProposalBtn');
const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content || '';

function toOffsetIso(localVal, zone) {
  if (!localVal || !zone || typeof luxon === 'undefined') return null;
  const dt = luxon.DateTime.fromISO(localVal, { zone });
  if (!dt.isValid || dt.toFormat("yyyy-MM-dd'T'HH:mm") !== localVal) return null;
  return dt.toISO();
}

function toLocalInput(isoValue, zone) {
  if (!isoValue || typeof luxon === 'undefined') return '';
  const dt = luxon.DateTime.fromISO(String(isoValue), { zone: zone || 'UTC' });
  return dt.isValid ? dt.toFormat("yyyy-MM-dd'T'HH:mm") : '';
}

function resetProposalModal() {
  if (!proposalForm) return;
  proposalForm.reset();
  const startLocalEl = document.getElementById('proposalStartLocal');
  const endLocalEl = document.getElementById('proposalEndLocal');
  if (startLocalEl?.dataset.defaultValue) startLocalEl.value = startLocalEl.dataset.defaultValue;
  if (endLocalEl?.dataset.defaultValue) endLocalEl.value = endLocalEl.dataset.defaultValue;
  const diffBox = document.getElementById('proposalDiffEndZone');
  if (diffBox) {
    diffBox.checked = false;
    diffBox.dispatchEvent(new Event('change'));
  }
  if (eventIdInput) eventIdInput.value = '';
  const placeIdEl = document.getElementById('proposalPlaceId');
  if (placeIdEl) placeIdEl.value = '';
  if (modalTitleEl) modalTitleEl.textContent = 'New proposal';
  if (submitBtn) submitBtn.textContent = 'Create proposal';
  if (errEl) {
    errEl.hidden = true;
    errEl.textContent = '';
  }
}

function populateProposalModal(event) {
  if (!event) return;
  if (eventIdInput) eventIdInput.value = event.id || '';
  document.getElementById('proposalTitle').value = event.title || '';
  document.getElementById('proposalPrice').value = event.price || '';
  document.getElementById('proposalNotes').value = event.notes || '';
  const startZone = event.startTimeZone || '';
  const endZone = event.endTimeZone || startZone;
  document.getElementById('proposalStartZone').value = startZone;
  document.getElementById('proposalEndZone').value = endZone;
  const diffBox = document.getElementById('proposalDiffEndZone');
  if (diffBox) {
    diffBox.checked = Boolean(startZone && endZone && startZone !== endZone);
    diffBox.dispatchEvent(new Event('change'));
  }
  document.getElementById('proposalStartLocal').value = toLocalInput(
    event.startTime,
    event.startTimeZone,
  );
  document.getElementById('proposalEndLocal').value = toLocalInput(
    event.endTime,
    event.endTimeZone,
  );
  document.getElementById('proposalLocationName').value = event.location?.name || '';
  document.getElementById('proposalLocationAddress').value = event.location?.address || '';
  document.getElementById('proposalPlaceId').value = event.location?.placeId || '';

  const coords = event.location?.coordinates?.coordinates;
  document.getElementById('proposalLng').value = Array.isArray(coords) ? (coords[0] ?? '') : '';
  document.getElementById('proposalLat').value = Array.isArray(coords) ? (coords[1] ?? '') : '';

  const activeCats = Array.isArray(event.categories) ? event.categories : [];
  document.querySelectorAll('.proposal-cat').forEach((box) => {
    box.checked = activeCats.includes(box.value);
  });

  if (modalTitleEl) modalTitleEl.textContent = 'Edit proposal';
  if (submitBtn) submitBtn.textContent = 'Save changes';
  if (errEl) {
    errEl.hidden = true;
    errEl.textContent = '';
  }
}

if (proposalForm && modalEl && errEl && submitBtn) {
  newProposalBtn?.addEventListener('click', () => {
    resetProposalModal();
  });

  document.querySelectorAll('.edit-proposal-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const tripId = modalEl.dataset.tripId;
      const eventId = btn.dataset.eventId;
      if (!tripId || !eventId) return;

      resetProposalModal();
      if (modalTitleEl) modalTitleEl.textContent = 'Edit proposal';
      if (submitBtn) submitBtn.textContent = 'Save changes';

      try {
        const res = await fetch(`/api/trips/${tripId}/events/${eventId}`, {
          headers: { Accept: 'application/json' },
        });
        const payload = await res.json().catch(() => null);
        if (!res.ok || !payload?.data?.event) {
          throw new Error(payload?.error?.message || 'Could not load proposal.');
        }
        populateProposalModal(payload.data.event);
        document.getElementById('proposalLat')?.dispatchEvent(new Event('input'));
      } catch (err) {
        errEl.textContent = err.message;
        errEl.hidden = false;
      }
    });
  });

  ['proposalLocationName', 'proposalLocationAddress', 'proposalLat', 'proposalLng'].forEach(
    (id) => {
      document.getElementById(id)?.addEventListener('input', () => {
        const placeIdEl = document.getElementById('proposalPlaceId');
        if (placeIdEl) placeIdEl.value = '';
      });
    },
  );

  proposalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;

    const tripId = modalEl.dataset.tripId;
    const eventId = eventIdInput?.value.trim() || '';
    const isEdit = Boolean(eventId);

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
      const endpoint = isEdit
        ? `/api/trips/${tripId}/events/${eventId}`
        : `/api/trips/${tripId}/events`;
      const res = await fetch(endpoint, {
        method: isEdit ? 'PATCH' : 'POST',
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
      if (!res.ok) {
        throw new Error(
          payload?.error?.message ||
            (isEdit ? 'Could not update proposal.' : 'Could not create proposal.'),
        );
      }
      window.location.reload();
    } catch (err) {
      failForm(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });
}
