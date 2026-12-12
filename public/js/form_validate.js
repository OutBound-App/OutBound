function validateRegistrationForm(form) {
  // TODO: Check username, email and matching passwords. Keep passwords untrimmed; omit confirmation from the request.
}
function validateLoginForm(form) {
  // TODO: Check email/password presence and length; skip registration complexity rules.
}
function validateTripForm(form) {
  const fields = form.elements;
  const textFields = [
    ['title', 'Title', 100],
    ['destination', 'Destination', 200],
    ['details', 'Details', 2000]
  ];
  const body = {};

  for (const [name, label, maxLength] of textFields) {
    const field = fields[name];
    const value = field.value.trim();
    body[name] = value;
    let message = '';
    if (field.required && !value) {
      message = `Enter a ${label.toLowerCase()}.`;
    } else if (value.length > maxLength) {
      message = `${label} must be at most ${maxLength} characters.`;
    }
    field.setCustomValidity(message);
  }

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const { startDate, endDate, timeZone } = fields;
  body.startDate = startDate.value;
  body.endDate = endDate.value;
  body.timeZone = timeZone.value.trim();
  const hasStartDate = datePattern.test(body.startDate) && startDate.valueAsDate !== null;
  const hasEndDate = datePattern.test(body.endDate) && endDate.valueAsDate !== null;
  startDate.setCustomValidity(hasStartDate ? '' : 'Enter a valid start date.');
  endDate.setCustomValidity(hasEndDate ? '' : 'Enter a valid end date.');
  if (hasStartDate && hasEndDate && body.endDate < body.startDate) {
    endDate.setCustomValidity('End date cannot be before the start date.');
  }

  timeZone.setCustomValidity('');
  try {
    if (!body.timeZone || /^[+-]/.test(body.timeZone)) throw new RangeError();
    const formatter = new Intl.DateTimeFormat('en', {
      timeZone: body.timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
    });
    const { year, month, day } = Object.fromEntries(
      formatter.formatToParts(new Date()).map(({ type, value }) => [type, value])
    );
    const today = `${year}-${month}-${day}`;
    const keepsPreviousStart = form.dataset.tripId && body.startDate === startDate.defaultValue;
    if (hasStartDate && !keepsPreviousStart && body.startDate < today) {
      startDate.setCustomValidity('Start date cannot be in the past.');
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    timeZone.setCustomValidity('Enter an IANA time zone such as America/Chicago or UTC.');
  }

  return form.reportValidity() ? body : null;
}
function validateActivityForm(form) {
  // TODO: Check title, categories, endpoint zones, UTC order and Point [lng,lat].
}
/**
 * @author tianyi
 * @date 2026-12-12 09:50
 * @description Trim the comment and check the length. The server checks it again.
 */
function validateCommentForm(form) {
  const field = form.elements.comment;
  const comment = field.value.trim();
  const valid = comment.length > 0 && comment.length <= 1000;
  field.classList.toggle('is-invalid', !valid);
  return valid ? { comment } : null;
}

// Shared browser handlers follow the form validators.

/**
 * @author tianyi
 * @date 2026-12-12 11:00
 * @description Send one AJAX request with jQuery. Gives back the data part of the
 *   answer, or throws the server's error message.
 */
async function apiRequest(url, options = {}) {
  const token = document.querySelector('meta[name="csrf-token"]')?.content ?? '';
  try {
    const payload = await $.ajax({
      url,
      method: options.method ?? 'GET',
      data: options.body,
      contentType: options.body ? 'application/json' : undefined,
      dataType: 'json',
      headers: { 'X-CSRF-Token': token, ...options.headers }
    });
    return payload?.data;
  } catch (xhr) {
    throw new Error(xhr.responseJSON?.error?.message ?? 'The request could not be completed.');
  }
}
async function loadSession() {
  // TODO: GET /api/auth/session before submitting forms.
}
function showFieldErrors(form, error) {
  // TODO: Show field errors, focus the first error and keep typed input.
}
function bindOutboundForms() {
  bindInviteMemberModal();
  bindRemoveMemberModal();
  bindRejectInvitationModal();
  bindAcceptInvitationButtons();
  bindEditTripForm();
  bindCancelTripModal();
  bindNewTripForm();
  bindLeaveTripModal();
  bindVoteButtons();
  bindComments();
  // TODO: Bind the other forms.
}
async function submitRegistration(form) {
  // TODO: Validate and POST /api/auth/register; go to /login or keep input on errors.
}
async function submitLogin(form) {
  // TODO: Validate and POST /api/auth/login; go to /trips or show a generic login error.
}
async function logout() {
  // TODO: POST /api/auth/logout, then go to /login. Never log out through GET.
}
async function saveTrip(form, tripId) {
  const body = validateTripForm(form);
  if (!body) return null;

  const url = tripId ? `/api/trips/${encodeURIComponent(tripId)}` : '/api/trips';
  return apiRequest(url, {
    method: tripId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

function bindNewTripForm() {
  const form = document.getElementById('tripForm');
  const submitButton = document.getElementById('confirmNewTrip');
  const feedback = document.getElementById('newTripError');
  if (!form || !submitButton || !feedback) return;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitButton.disabled) return;

    feedback.hidden = true;
    submitButton.disabled = true;
    try {
      if (await saveTrip(form, null)) window.location.reload();
    } catch (error) {
      feedback.textContent = error.message;
      feedback.hidden = false;
    } finally {
      submitButton.disabled = false;

    }
  });
}

function bindEditTripForm() {
  const form = document.getElementById('tripForm');
  const submitButton = document.getElementById('confirmEditTrip');
  const feedback = document.getElementById('editTripError');
  if (!form?.dataset.tripId || !submitButton || !feedback) return;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitButton.disabled) return;

    feedback.hidden = true;
    submitButton.disabled = true;
    try {
      if (await saveTrip(form, form.dataset.tripId)) window.location.reload();
    } catch (error) {
      feedback.textContent = error.message;
      feedback.hidden = false;
    } finally {
      submitButton.disabled = false;
    }
  });
}
async function cancelTrip(tripId) {
  return apiRequest(`/api/trips/${encodeURIComponent(tripId)}/cancel`, { method: 'POST' });
}

function bindCancelTripModal() {
  const modal = document.getElementById('cancelTripModal');
  if (!modal) return;

  const { tripId } = modal.dataset;
  const confirmButton = document.getElementById('confirmCancelTrip');
  const feedback = document.getElementById('cancelTripError');

  modal.addEventListener('show.bs.modal', () => {
    feedback.hidden = true;
  });

  confirmButton.addEventListener('click', async () => {
    if (!tripId || confirmButton.disabled) return;

    confirmButton.disabled = true;
    feedback.hidden = true;
    try {
      await cancelTrip(tripId);
      window.location.reload();
    } catch (error) {
      feedback.textContent = error.message;
      feedback.hidden = false;
      confirmButton.disabled = false;
    }
  });
}
async function searchInvitees(tripId, query) {
  const params = new URLSearchParams({ q: query });
  return apiRequest(`/api/trips/${encodeURIComponent(tripId)}/invitees?${params}`);
}
async function inviteMember(tripId, userId) {
  return apiRequest(`/api/trips/${encodeURIComponent(tripId)}/invitations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId })
  });
}

function bindInviteMemberModal() {
  const modal = document.getElementById('inviteMemberModal');
  if (!modal) return;

  const { tripId } = modal.dataset;
  const form = document.getElementById('inviteMemberForm');
  const fieldset = form.querySelector('fieldset');
  const query = form.elements.q;
  const feedback = modal.querySelector('[role="status"]');
  const results = modal.querySelector('ul');

  modal.addEventListener('shown.bs.modal', () => query.focus());

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (fieldset.disabled) return;

    const q = query.value.trim();
    results.replaceChildren();
    if (!q) {
      feedback.textContent = 'Enter a username or email.';
      return;
    }

    fieldset.disabled = true;
    feedback.textContent = 'Searching…';
    try {
      const { items } = await searchInvitees(tripId, q);
      feedback.textContent = items.length ? '' : 'No matching users.';
      for (const user of items) {
        const row = document.createElement('li');
        row.className = 'list-group-item d-flex justify-content-between align-items-center gap-2';
        const name = document.createElement('span');
        name.textContent = user.username;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-outline-primary btn-sm';
        button.textContent = 'Invite';
        button.dataset.userId = user.id;
        row.append(name, button);
        results.append(row);
      }
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      fieldset.disabled = false;
    }
  });

  results.addEventListener('click', async event => {
    const button = event.target.closest('button[data-user-id]');
    if (!button || fieldset.disabled) return;

    fieldset.disabled = true;
    feedback.textContent = 'Sending invitation…';
    try {
      await inviteMember(tripId, button.dataset.userId);
      window.location.reload();
    } catch (error) {
      feedback.textContent = error.message;
      fieldset.disabled = false;
    }
  });
}
async function respondToInvitation(tripId, decision) {
  // PATCH own invite with accepted/rejected; open the trip or refresh the inbox.
  const url = `/api/trips/${encodeURIComponent(tripId)}/invitation`;
  return apiRequest(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision })
  });
}

function bindAcceptInvitationButtons() {
  const buttons = document.querySelectorAll('[data-accept-invitation]');
  const errorMessage = document.getElementById('error');
  if (!buttons) return;

  buttons.forEach(button => {
    button.addEventListener('click', async () => {
      const tripId = button.dataset.tripId;
      if (!tripId) return;
      button.disabled = true;
      errorMessage.hidden = true;

      try {
        await respondToInvitation(tripId, 'accepted');
        window.location.reload();
      } catch (error) {
        errorMessage.textContent = error.message;
        errorMessage.hidden = false;
        button.disabled = false;
      }
    });
  });
}

function bindRejectInvitationModal() {
      const modal = document.getElementById('rejectInvitationModal');
      if (!modal) return;

      const tripName = document.getElementById('rejectTripName');
      const errorMessage = document.getElementById('rejectInvitationError');
      const confirmButton = document.getElementById('confirmRejectInvitation');
      let tripId;

      modal.addEventListener('show.bs.modal', event => {
        const invitation = event.relatedTarget?.dataset;
        tripId = invitation?.tripId;
        tripName.textContent = invitation?.tripTitle ?? 'this trip';
        errorMessage.hidden = true;
      });

      confirmButton.addEventListener('click', async () => {
        if (!tripId) return;
        confirmButton.disabled = true;
        errorMessage.hidden = true;

        try {
          await respondToInvitation(tripId, 'rejected');
          window.location.reload();
        } catch (error) {
          errorMessage.textContent = error.message;
          errorMessage.hidden = false;
          confirmButton.disabled = false;
        }
      });

    }

async function removeMember(tripId, userId) {
      // DELETE /api/trips/:t/members/:u; go to Trips after leaving, otherwise refresh.
      const url = `/api/trips/${encodeURIComponent(tripId)}/members/${encodeURIComponent(userId)}`;
      return apiRequest(url, { method: 'DELETE' });
    }

function bindRemoveMemberModal() {
      const modal = document.getElementById('removeMemberModal');
      if (!modal) return;

      const name = document.getElementById('removeMemberName');
      const errorMessage = document.getElementById('removeMemberError');
      const confirmButton = document.getElementById('confirmRemoveMember');
      let userId;

      modal.addEventListener('show.bs.modal', event => {
        const member = event.relatedTarget?.dataset;
        userId = member?.memberId;
        name.textContent = member?.memberUsername ?? 'this member';
        errorMessage.hidden = true;
      });

      confirmButton.addEventListener('click', async () => {
        if (!userId) return;
        confirmButton.disabled = true;
        errorMessage.hidden = true;

        try {
          await removeMember(modal.dataset.tripId, userId);
          window.location.href = '/trips';
        } catch (error) {
          errorMessage.textContent = error.message;
          errorMessage.hidden = false;
          confirmButton.disabled = false;
        }
      });
    }

function bindLeaveTripModal() {
  const modal = document.getElementById('leaveTripModal');
  if (!modal) return;

  const { tripId, userId } = modal.dataset;
  const errorMessage = document.getElementById('leaveTripError');
  const confirmButton = document.getElementById('confirmLeaveTrip');

  modal.addEventListener('show.bs.modal', () => {
    errorMessage.hidden = true;
  });

  confirmButton.addEventListener('click', async () => {
    if (!tripId || !userId || confirmButton.disabled) return;

    confirmButton.disabled = true;
    errorMessage.hidden = true;
    try {
      await removeMember(tripId, userId);
      window.location.assign('/trips');
    } catch (error) {
      errorMessage.textContent = error.message;
      errorMessage.hidden = false;
      confirmButton.disabled = false;
    }
  });
}

function activityInput(form) {
      // TODO: Use Luxon for separate start/end zones; reject invalid/ambiguous DST times and send offset ISO.
      // TODO: Build name/address/placeId and GeoJSON Point [lng,lat].
    }
async function saveActivity(form, tripId, eventId, status) {
      // TODO: Validate; POST events to create, PATCH events/:e for proposals or itinerary/:e for confirmed edits.
    }
/**
 * @author tianyi
 * @date 2026-12-12 09:50
 * @description Send a vote. phase is add or remove.
 */
async function vote(tripId, eventId, phase, choice, expectedStatus) {
  return apiRequest(voteUrl(tripId, eventId, phase), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ choice, expectedStatus })
  });
}

/**
 * @author tianyi
 * @date 2026-12-12 09:50
 * @description Take a vote back.
 */
async function withdrawVote(tripId, eventId, phase, expectedStatus) {
  return apiRequest(voteUrl(tripId, eventId, phase), {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expectedStatus })
  });
}

/**
 * @author tianyi
 * @date 2026-12-12 09:50
 * @description Address of one activity in the API.
 */
function eventUrl(tripId, eventId) {
  return `/api/trips/${encodeURIComponent(tripId)}/events/${encodeURIComponent(eventId)}`;
}

/**
 * @author tianyi
 * @date 2026-12-12 09:50
 * @description Address of the add or remove ballot.
 */
function voteUrl(tripId, eventId, phase) {
  return `${eventUrl(tripId, eventId)}/votes/${phase}`;
}

/**
 * @author tianyi
 * @date 2026-12-12 09:50
 * @description Hook up the vote buttons. The page reloads afterwards so counts and
 *   buttons come straight from the server.
 */
function bindVoteButtons() {
  document.addEventListener('click', async event => {
    const button = event.target.closest('button[data-vote], button[data-withdraw]');
    if (!button || button.disabled) return;

    const box = button.closest('[data-event-id]');
    const { tripId, eventId } = box.dataset;
    const { vote: phase, choice, withdraw } = button.dataset;
    const status = (phase ?? withdraw) === 'add' ? 'proposed' : 'confirmed';
    const feedback = box.querySelector('[data-vote-error]');
    const buttons = box.querySelectorAll('button');

    buttons.forEach(item => { item.disabled = true; });
    feedback.hidden = true;
    try {
      if (withdraw) await withdrawVote(tripId, eventId, withdraw, status);
      else await vote(tripId, eventId, phase, choice, status);
      window.location.reload();
    } catch (error) {
      feedback.textContent = error.message;
      feedback.hidden = false;
      buttons.forEach(item => { item.disabled = false; });
    }
  });
}

async function removeConfirmedActivity(tripId, eventId) {
      // TODO: Host DELETE itinerary/:e, then open itinerary. Keep event history.
    }
/**
 * @author tianyi
 * @date 2026-12-12 09:50
 * @description Post a comment. What you typed stays put if it fails.
 */
async function postComment(form, tripId, eventId) {
  const body = validateCommentForm(form);
  if (!body) return null;

  return apiRequest(`${eventUrl(tripId, eventId)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

/**
 * @author tianyi
 * @date 2026-12-12 09:50
 * @description Delete one of your comments.
 */
async function deleteComment(tripId, eventId, commentId) {
  return apiRequest(`${eventUrl(tripId, eventId)}/comments/${encodeURIComponent(commentId)}`,
    { method: 'DELETE' });
}

/**
 * @author tianyi
 * @date 2026-12-12 09:50
 * @description Hook up the comment form and the delete buttons.
 */
function bindComments() {
  const form = document.getElementById('commentForm');
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const feedback = form.querySelector('[data-comment-error]');
    if (button.disabled) return;

    button.disabled = true;
    feedback.hidden = true;
    try {
      if (await postComment(form, form.dataset.tripId, form.dataset.eventId)) window.location.reload();
    } catch (error) {
      feedback.textContent = error.message;
      feedback.hidden = false;
    } finally {
      button.disabled = false;
    }
  });

  document.querySelectorAll('[data-delete-comment]').forEach(button => {
    button.addEventListener('click', async () => {
      const { tripId, eventId, deleteComment: commentId } = button.dataset;
      const feedback = document.getElementById('commentListError');

      button.disabled = true;
      feedback.hidden = true;
      try {
        await deleteComment(tripId, eventId, commentId);
        window.location.reload();
      } catch (error) {
        feedback.textContent = error.message;
        feedback.hidden = false;
        button.disabled = false;
      }
    });
  });
}

async function previewLocation(form, tripId) {
      // TODO: POST location-preview with {link}; fill name/address/placeId/pin and allow manual edits.
    }
function initializeMap(container, stops) {
      // TODO: Show numbered Leaflet stops, safe detail links and OpenStreetMap attribution.
      // TODO: Convert [lng,lat] to [lat,lng]; handle zero/one stop and fit multiple stops.
    }
function handleTileFailure() {
      // TODO: Show tile errors while keeping the stop list and Google links.
    }
function showGoogleMap(container, embedUrl) {
      // TODO: Show the server-provided Google embed if available; keep external links.
    }
function bindMapFilters(form, tripId) {
      // TODO: Keep day/category/creatorId filters between map and itinerary; use the trip zone.
    }

bindOutboundForms();
