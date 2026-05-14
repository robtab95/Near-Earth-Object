// ── NEO WATCH — Main Script ──
const API_KEY = 'DEMO_KEY'; // Replace with your NASA API key from https://api.nasa.gov

const state = {
  neos: [],
  loading: false,
  error: null,
  selectedNeo: null,
  startDate: '',
  endDate: '',
};

// ── UTILITIES ──
function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

function offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function fmtNumber(n, decimals = 2) {
  if (n === null || n === undefined) return 'N/A';
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function fmtKm(n) {
  const km = parseFloat(n);
  if (isNaN(km)) return 'N/A';
  return km >= 1000
    ? fmtNumber(km / 1000, 2) + ' M km'
    : fmtNumber(km, 0) + ' km';
}

function threatColor(isHazardous, missKm) {
  if (isHazardous) return 'danger';
  if (missKm < 1000000) return 'warn';
  return 'safe';
}

function threatBarColor(isHazardous, missKm) {
  if (isHazardous) return '#ff1744';
  if (missKm < 1000000) return '#ff6b35';
  return '#00e676';
}

function threatPercent(missKm, isHazardous) {
  if (isHazardous) return Math.min(95, 60 + Math.random() * 30);
  const maxDist = 80000000;
  return Math.max(2, (1 - Math.min(missKm, maxDist) / maxDist) * 60);
}

// ── DATA ──
async function fetchNEOs(startDate, endDate) {
  const url = `https://api.nasa.gov/neo/rest/v1/feed?start_date=${startDate}&end_date=${endDate}&api_key=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error_message || `HTTP ${res.status}`);
  }
  return res.json();
}

function parseNEOs(data) {
  const all = [];
  const dates = Object.keys(data.near_earth_objects || {}).sort();
  for (const date of dates) {
    for (const neo of data.near_earth_objects[date]) {
      const approach = neo.close_approach_data?.[0];
      const minDiam = neo.estimated_diameter?.kilometers?.estimated_diameter_min;
      const maxDiam = neo.estimated_diameter?.kilometers?.estimated_diameter_max;
      const missKm = parseFloat(approach?.miss_distance?.kilometers || 0);
      all.push({
        id: neo.id,
        name: neo.name,
        date,
        isHazardous: neo.is_potentially_hazardous_asteroid,
        absM: neo.absolute_magnitude_h,
        diamMin: minDiam,
        diamMax: maxDiam,
        velocity: parseFloat(approach?.relative_velocity?.kilometers_per_hour || 0),
        missKm,
        missLunar: parseFloat(approach?.miss_distance?.lunar || 0),
        missAu: parseFloat(approach?.miss_distance?.astronomical || 0),
        orbitingBody: approach?.orbiting_body || 'Earth',
        approachTime: approach?.close_approach_date_full || approach?.close_approach_date || date,
        allApproaches: neo.close_approach_data || [],
        nasaUrl: neo.nasa_jpl_url,
      });
    }
  }
  // Sort: hazardous first, then by closest miss
  return all.sort((a, b) => {
    if (a.isHazardous !== b.isHazardous) return a.isHazardous ? -1 : 1;
    return a.missKm - b.missKm;
  });
}

// ── RENDER ──
function renderStats(neos) {
  const total = neos.length;
  const hazardous = neos.filter(n => n.isHazardous).length;
  const closest = neos.length ? Math.min(...neos.map(n => n.missKm)) : 0;
  const fastest = neos.length ? Math.max(...neos.map(n => n.velocity)) : 0;
  const large = neos.filter(n => n.diamMax > 0.1).length;

  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-hazardous').textContent = hazardous;
  document.getElementById('stat-closest').textContent = closest ? fmtKm(closest) : 'N/A';
  document.getElementById('stat-fastest').textContent = fastest ? fmtNumber(fastest / 1000, 1) + ' km/s' : 'N/A';
  document.getElementById('stat-large').textContent = large;
}

function renderCards(neos) {
  const grid = document.getElementById('neo-grid');

  if (!neos.length) {
    grid.innerHTML = `<div class="empty-state">⬡ No objects detected in this date range.</div>`;
    return;
  }

  grid.innerHTML = neos.map(neo => {
    const color = threatColor(neo.isHazardous, neo.missKm);
    const barColor = threatBarColor(neo.isHazardous, neo.missKm);
    const barPct = threatPercent(neo.missKm, neo.isHazardous);
    const cardClass = neo.isHazardous ? 'hazardous' : (neo.missKm < 1000000 ? 'watch' : '');
    const badgeClass = neo.isHazardous ? 'badge-danger' : (neo.missKm < 1000000 ? 'badge-warn' : 'badge-safe');
    const badgeText = neo.isHazardous ? '⚠ HAZARDOUS' : (neo.missKm < 1000000 ? '◉ WATCH' : '● SAFE');

    return `
    <div class="neo-card ${cardClass}" onclick="openModal('${neo.id}')">
      <span class="card-threat-badge ${badgeClass}">${badgeText}</span>
      <div class="card-name">${neo.name}</div>
      <div class="card-id">ID: ${neo.id} &nbsp;·&nbsp; H: ${fmtNumber(neo.absM, 1)}</div>
      <div class="card-metrics">
        <div class="metric">
          <div class="metric-label">Est. Diameter</div>
          <div class="metric-value">${fmtNumber(neo.diamMin * 1000, 0)}–${fmtNumber(neo.diamMax * 1000, 0)} m</div>
        </div>
        <div class="metric">
          <div class="metric-label">Velocity</div>
          <div class="metric-value accent">${fmtNumber(neo.velocity / 1000, 1)} km/s</div>
        </div>
        <div class="metric">
          <div class="metric-label">Miss Distance</div>
          <div class="metric-value ${color}">${fmtKm(neo.missKm)}</div>
        </div>
        <div class="metric">
          <div class="metric-label">Lunar Distance</div>
          <div class="metric-value">${fmtNumber(neo.missLunar, 2)} LD</div>
        </div>
      </div>
      <div class="card-approach">
        <div class="approach-label">Closest Approach</div>
        <div class="approach-row">
          <span>${neo.approachTime}</span>
          <span style="color:var(--muted);font-size:0.65rem;">Body: ${neo.orbitingBody}</span>
        </div>
        <div class="threat-bar-wrap">
          <div class="threat-bar-label">
            <span>THREAT PROXIMITY INDEX</span>
            <span>${Math.round(barPct)}%</span>
          </div>
          <div class="threat-bar">
            <div class="threat-bar-fill" style="width:${barPct}%;background:${barColor};"></div>
          </div>
        </div>
      </div>
    </div>`;
  }).join('');
}

function renderLoading() {
  document.getElementById('neo-grid').innerHTML = `
    <div class="loading-state" style="grid-column:1/-1">
      <div class="spinner"></div>
      <div class="loading-text">SCANNING ORBITAL PATHS...</div>
    </div>`;
  document.getElementById('stat-total').textContent = '—';
  document.getElementById('stat-hazardous').textContent = '—';
  document.getElementById('stat-closest').textContent = '—';
  document.getElementById('stat-fastest').textContent = '—';
  document.getElementById('stat-large').textContent = '—';
}

function renderError(msg) {
  document.getElementById('neo-grid').innerHTML = `
    <div class="error-state" style="grid-column:1/-1">
      <div class="error-icon">⚠</div>
      <div class="error-title">SIGNAL LOST</div>
      <div class="error-msg">${msg}</div>
      <button class="btn btn-ghost" onclick="loadData()">RETRY</button>
    </div>`;
}

// ── MODAL ──
function openModal(id) {
  const neo = state.neos.find(n => n.id === id);
  if (!neo) return;
  state.selectedNeo = neo;

  const color = threatColor(neo.isHazardous, neo.missKm);
  const badgeClass = neo.isHazardous ? 'badge-danger' : (neo.missKm < 1000000 ? 'badge-warn' : 'badge-safe');
  const badgeText = neo.isHazardous ? '⚠ POTENTIALLY HAZARDOUS' : (neo.missKm < 1000000 ? '◉ CLOSE APPROACH WATCH' : '● NOMINAL');

  const approachRows = neo.allApproaches.map(ap => `
    <tr>
      <td>${ap.close_approach_date_full || ap.close_approach_date}</td>
      <td>${fmtKm(parseFloat(ap.miss_distance?.kilometers || 0))}</td>
      <td>${fmtNumber(parseFloat(ap.relative_velocity?.kilometers_per_hour || 0) / 1000, 1)} km/s</td>
      <td>${ap.orbiting_body}</td>
    </tr>`).join('') || '<tr><td colspan="4" style="color:var(--muted)">No approach data</td></tr>';

  document.getElementById('modal-body').innerHTML = `
    <div class="modal-title">${neo.name}</div>
    <div class="modal-id">NASA ID: ${neo.id} &nbsp;·&nbsp; <span class="card-threat-badge ${badgeClass}" style="position:static;display:inline-block;">${badgeText}</span></div>

    <div class="modal-grid">
      <div class="modal-metric">
        <div class="modal-metric-label">Abs. Magnitude (H)</div>
        <div class="modal-metric-value accent">${fmtNumber(neo.absM, 1)}</div>
      </div>
      <div class="modal-metric">
        <div class="modal-metric-label">Diameter (min–max)</div>
        <div class="modal-metric-value">${fmtNumber(neo.diamMin * 1000, 0)}–${fmtNumber(neo.diamMax * 1000, 0)} m</div>
      </div>
      <div class="modal-metric">
        <div class="modal-metric-label">Miss Distance</div>
        <div class="modal-metric-value ${color}">${fmtKm(neo.missKm)}</div>
      </div>
      <div class="modal-metric">
        <div class="modal-metric-label">Miss (AU)</div>
        <div class="modal-metric-value">${fmtNumber(neo.missAu, 6)}</div>
      </div>
      <div class="modal-metric">
        <div class="modal-metric-label">Lunar Distance</div>
        <div class="modal-metric-value">${fmtNumber(neo.missLunar, 4)} LD</div>
      </div>
      <div class="modal-metric">
        <div class="modal-metric-label">Velocity</div>
        <div class="modal-metric-value warn">${fmtNumber(neo.velocity / 1000, 2)} km/s</div>
      </div>
    </div>

    <div class="modal-section-title">All Close Approaches</div>
    <div style="overflow-x:auto;">
      <table class="approach-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Miss Dist.</th>
            <th>Velocity</th>
            <th>Body</th>
          </tr>
        </thead>
        <tbody>${approachRows}</tbody>
      </table>
    </div>

    ${neo.nasaUrl ? `
    <div style="margin-top:1.25rem;text-align:right;">
      <a href="${neo.nasaUrl}" target="_blank" rel="noopener" class="btn btn-ghost" style="font-size:0.7rem;">
        VIEW ON NASA JPL →
      </a>
    </div>` : ''}
  `;

  document.getElementById('modal-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.body.style.overflow = '';
  state.selectedNeo = null;
}

// ── LOAD ──
async function loadData() {
  const start = document.getElementById('date-start').value;
  const end = document.getElementById('date-end').value;
  if (!start || !end) return;

  // NASA feed API max range is 7 days
  const diff = (new Date(end) - new Date(start)) / (1000 * 60 * 60 * 24);
  if (diff > 7) {
    alert('NASA API allows max 7-day range. Adjusting end date.');
    const newEnd = new Date(start);
    newEnd.setDate(newEnd.getDate() + 7);
    document.getElementById('date-end').value = newEnd.toISOString().split('T')[0];
    return;
  }
  if (diff < 0) {
    alert('End date must be after start date.');
    return;
  }

  renderLoading();
  document.getElementById('date-display').textContent = `${formatDate(start)} — ${formatDate(end)}`;

  try {
    const data = await fetchNEOs(start, end);
    state.neos = parseNEOs(data);
    renderStats(state.neos);
    renderCards(state.neos);
    // Update orbit diagram
    OrbitDiagram.setNeos(state.neos);
    OrbitDiagram.start();
    document.getElementById('orbit-neo-count').textContent = Math.min(state.neos.length, 30);
  } catch (err) {
    renderError(err.message || 'Failed to contact NASA NeoWs API');
  }
}

// ── INIT ──
function init() {
  const today = todayISO();
  const weekAgo = offsetDate(-6);

  document.getElementById('date-start').value = weekAgo;
  document.getElementById('date-end').value = today;
  document.getElementById('date-display').textContent = `${formatDate(weekAgo)} — ${formatDate(today)}`;

  // Orbit diagram
  const orbitCanvas = document.getElementById('orbit-canvas');
  const orbitTooltip = document.getElementById('orbit-tooltip');
  OrbitDiagram.init(orbitCanvas, orbitTooltip);

  // Button
  document.getElementById('btn-fetch').addEventListener('click', loadData);

  // Quick range buttons
  document.querySelectorAll('[data-range]').forEach(btn => {
    btn.addEventListener('click', () => {
      const days = parseInt(btn.dataset.range);
      const start = offsetDate(-days + 1);
      const end = todayISO();
      document.getElementById('date-start').value = start;
      document.getElementById('date-end').value = end;
      loadData();
    });
  });

  // Modal close
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
  });

  // Load immediately
  loadData();
}

document.addEventListener('DOMContentLoaded', init);
