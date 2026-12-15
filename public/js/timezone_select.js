function populateTimeZones(select) {
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago';
  const defaultZone = select.dataset.defaultZone?.trim() || browserZone;

  let zones;
  try {
    zones = Intl.supportedValuesOf('timeZone');
  } catch {
    zones = ['UTC', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles'];
  }
  if (!zones.includes('UTC')) zones = ['UTC', ...zones];
  if (!zones.includes(defaultZone)) zones = [defaultZone, ...zones];

  for (const zone of zones) {
    const opt = document.createElement('option');
    opt.value = zone;
    opt.textContent = zone;
    if (zone === defaultZone) {
      opt.selected = true;
      opt.defaultSelected = true;
    }
    select.append(opt);
  }
}

function setupEndZoneToggle(prefix) {
  const startZone = document.getElementById(`${prefix}StartZone`);
  const endZone = document.getElementById(`${prefix}EndZone`);
  const endWrap = document.getElementById(`${prefix}EndZoneWrap`);
  const diffBox = document.getElementById(`${prefix}DiffEndZone`);
  if (!startZone || !endZone || !endWrap || !diffBox) return;

  const sync = () => {
    endWrap.hidden = !diffBox.checked;
    if (!diffBox.checked) {
      endZone.value = startZone.value;
    }
  };

  startZone.addEventListener('change', sync);
  diffBox.addEventListener('change', sync);
  sync();
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('select[data-tz-select]').forEach(populateTimeZones);
  setupEndZoneToggle('proposal');
  setupEndZoneToggle('edit');
});
