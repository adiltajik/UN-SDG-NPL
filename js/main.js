const YEARS = window.nplMeta.years;
const DEFAULT_YEAR = window.nplMeta.defaultYear;
const BREAKS = window.nplMeta.breaks;
const CLASS_DEFS = [
  { key: '0-5', label: '0–5%', color: '#fff3bf', predicate: v => v !== null && v < 5 },
  { key: '5-10', label: '5–10%', color: '#fdae6b', predicate: v => v !== null && v >= 5 && v < 10 },
  { key: '10-15', label: '10–15%', color: '#fd8d3c', predicate: v => v !== null && v >= 10 && v < 15 },
  { key: '15-30', label: '15–30%', color: '#ef6548', predicate: v => v !== null && v >= 15 && v < 30 },
  { key: '30-60', label: '30–60%', color: '#b30000', predicate: v => v !== null && v >= 30 },
  { key: 'no-data', label: 'No data', color: '#bdbdbd', predicate: v => v === null }
];

const REGION_BOUNDS = {
  world: [[-55, -180], [78, 180]],
  africa: [[-36, -25], [38, 55]],
  americas: [[-58, -170], [75, -30]],
  asia: [[-12, 25], [78, 180]],
  europe: [[34, -15], [72, 45]],
  oceania: [[-48, 110], [5, 180]]
};

let currentYear = DEFAULT_YEAR;
let activeFilter = 'all';
let selectedLayer = null;
let hoveredLayer = null;
let countryLayer;
let map;

const ui = {
  yearSlider: document.getElementById('yearSlider'),
  yearLabel: document.getElementById('yearLabel'),
  countrySearch: document.getElementById('countrySearch'),
  countryList: document.getElementById('countryList'),
  goToCountry: document.getElementById('goToCountry'),
  resetView: document.getElementById('resetView'),
  clearSelection: document.getElementById('clearSelection'),
  coverageBadge: document.getElementById('coverageBadge'),
  statHighestValue: document.getElementById('statHighestValue'),
  statHighestCountry: document.getElementById('statHighestCountry'),
  statLowestValue: document.getElementById('statLowestValue'),
  statLowestCountry: document.getElementById('statLowestCountry'),
  statAverage: document.getElementById('statAverage'),
  statNoData: document.getElementById('statNoData'),
  classFilters: document.getElementById('classFilters'),
  resetFilter: document.getElementById('resetFilter'),
  selectionEmpty: document.getElementById('selectionEmpty'),
  selectionDetails: document.getElementById('selectionDetails'),
  selectedName: document.getElementById('selectedName'),
  selectedMeta: document.getElementById('selectedMeta'),
  selectedYear: document.getElementById('selectedYear'),
  selectedValue: document.getElementById('selectedValue'),
  selectedClass: document.getElementById('selectedClass'),
  selectedYearsCount: document.getElementById('selectedYearsCount'),
  selectedMin: document.getElementById('selectedMin'),
  selectedMax: document.getElementById('selectedMax'),
  trendNote: document.getElementById('trendNote'),
  trendChart: document.getElementById('trendChart')
};

function valueKey(year) {
  return `y${year}`;
}

function getValue(feature, year = currentYear) {
  const raw = feature.properties[valueKey(year)];
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
}

function classifyValue(value) {
  const match = CLASS_DEFS.find(def => def.predicate(value));
  return match || CLASS_DEFS[CLASS_DEFS.length - 1];
}

function formatValue(value) {
  return value === null ? 'No data' : `${value.toFixed(2)}%`;
}

function featureStyle(feature) {
  const value = getValue(feature);
  const cls = classifyValue(value);
  const visible = activeFilter === 'all' || activeFilter === cls.key;
  return {
    color: visible ? '#475569' : '#cbd5e1',
    weight: 0.7,
    opacity: 1,
    fillColor: cls.color,
    fillOpacity: visible ? 0.88 : 0.18
  };
}

function styleSelected(layer) {
  layer.setStyle({
    color: '#111827',
    weight: 2.1,
    fillOpacity: 0.95
  });
  if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
    layer.bringToFront();
  }
}

function styleHovered(layer) {
  layer.setStyle({
    color: '#0f172a',
    weight: 1.8,
    fillOpacity: 0.98
  });
  if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
    layer.bringToFront();
  }
}

function resetFeatureStyle(layer) {
  if (selectedLayer && layer === selectedLayer) {
    styleSelected(layer);
    return;
  }
  countryLayer.resetStyle(layer);
}

function tooltipHtml(feature) {
  const value = getValue(feature);
  const cls = classifyValue(value);
  return `
    <div class="info-tooltip">
      <strong>${feature.properties.country}</strong>
      <div>NPL (${currentYear}): ${formatValue(value)}</div>
      <div>Class: ${cls.label}</div>
    </div>
  `;
}

function countrySeries(feature) {
  return YEARS.map(year => ({ year, value: getValue(feature, year) })).filter(d => d.value !== null);
}

function describeExtremes(series) {
  if (!series.length) return { min: null, max: null };
  const min = series.reduce((a, b) => (a.value < b.value ? a : b));
  const max = series.reduce((a, b) => (a.value > b.value ? a : b));
  return { min, max };
}

function updateSelection(feature) {
  const value = getValue(feature);
  const cls = classifyValue(value);
  const series = countrySeries(feature);
  const extremes = describeExtremes(series);

  ui.selectionEmpty.classList.add('hidden');
  ui.selectionDetails.classList.remove('hidden');
  ui.selectedName.textContent = feature.properties.country;
  ui.selectedMeta.textContent = feature.properties.iso2 ? `ISO: ${feature.properties.iso2}` : 'No ISO code available';
  ui.selectedYear.textContent = currentYear;
  ui.selectedValue.textContent = formatValue(value);
  ui.selectedClass.textContent = cls.label;
  ui.selectedYearsCount.textContent = `${series.length}`;
  ui.selectedMin.textContent = extremes.min ? `${extremes.min.year}: ${formatValue(extremes.min.value)}` : 'No series';
  ui.selectedMax.textContent = extremes.max ? `${extremes.max.year}: ${formatValue(extremes.max.value)}` : 'No series';
  ui.trendNote.textContent = series.length ? `${series.length} annual values` : 'No time series available';
  renderTrendChart(series);
}

function clearSelection() {
  if (selectedLayer) {
    countryLayer.resetStyle(selectedLayer);
    selectedLayer = null;
  }
  ui.selectionEmpty.classList.remove('hidden');
  ui.selectionDetails.classList.add('hidden');
  ui.trendChart.innerHTML = '<div class="trend-placeholder">Select a country to show its 2000–2024 series.</div>';
}

function renderTrendChart(series) {
  if (!series.length) {
    ui.trendChart.innerHTML = '<div class="trend-placeholder">No time series available for this country.</div>';
    return;
  }

  const width = 300;
  const height = 140;
  const margin = { top: 18, right: 12, bottom: 24, left: 34 };
  const values = series.map(d => d.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const yMin = minVal === maxVal ? Math.max(0, minVal - 1) : Math.max(0, minVal - (maxVal - minVal) * 0.15);
  const yMax = minVal === maxVal ? maxVal + 1 : maxVal + (maxVal - minVal) * 0.15;
  const xScale = year => margin.left + ((year - YEARS[0]) / (YEARS[YEARS.length - 1] - YEARS[0])) * (width - margin.left - margin.right);
  const yScale = value => height - margin.bottom - ((value - yMin) / (yMax - yMin || 1)) * (height - margin.top - margin.bottom);

  const points = series.map(d => `${xScale(d.year)},${yScale(d.value)}`).join(' ');
  const firstYear = series[0].year;
  const lastYear = series[series.length - 1].year;

  const circles = [series[0], series[series.length - 1]].map(d =>
    `<circle class="sparkline-point" cx="${xScale(d.year)}" cy="${yScale(d.value)}" r="4"></circle>`
  ).join('');

  ui.trendChart.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="140" aria-label="Country trend chart">
      <line class="sparkline-axis" x1="${margin.left}" y1="${height - margin.bottom}" x2="${width - margin.right}" y2="${height - margin.bottom}"></line>
      <line class="sparkline-axis" x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${height - margin.bottom}"></line>
      <polyline class="sparkline-line" points="${points}"></polyline>
      ${circles}
      <text class="sparkline-label" x="${margin.left}" y="${height - 6}" text-anchor="start">${firstYear}</text>
      <text class="sparkline-label" x="${width - margin.right}" y="${height - 6}" text-anchor="end">${lastYear}</text>
      <text class="sparkline-label" x="${margin.left - 6}" y="${yScale(maxVal)}" text-anchor="end">${maxVal.toFixed(1)}%</text>
      <text class="sparkline-label" x="${margin.left - 6}" y="${yScale(minVal)}" text-anchor="end">${minVal.toFixed(1)}%</text>
    </svg>
  `;
}

function updateGlobalSummary() {
  const values = [];
  let noDataCount = 0;

  window.worldNplData.features.forEach(feature => {
    const value = getValue(feature);
    if (value === null) {
      noDataCount += 1;
    } else {
      values.push({ country: feature.properties.country, value });
    }
  });

  values.sort((a, b) => a.value - b.value);
  const avg = values.length ? values.reduce((sum, d) => sum + d.value, 0) / values.length : null;
  const lowest = values[0] || null;
  const highest = values[values.length - 1] || null;

  ui.coverageBadge.textContent = `${values.length} countries with data`;
  ui.statHighestValue.textContent = highest ? formatValue(highest.value) : '—';
  ui.statHighestCountry.textContent = highest ? highest.country : '—';
  ui.statLowestValue.textContent = lowest ? formatValue(lowest.value) : '—';
  ui.statLowestCountry.textContent = lowest ? lowest.country : '—';
  ui.statAverage.textContent = avg !== null ? `${avg.toFixed(2)}%` : '—';
  ui.statNoData.textContent = `${noDataCount}`;
}

function refreshLayerStyles() {
  countryLayer.setStyle(featureStyle);
  if (selectedLayer) styleSelected(selectedLayer);
}

function flyToCountry(name) {
  const targetLayer = countryLayer.getLayers().find(layer => layer.feature.properties.country.toLowerCase() === name.toLowerCase());
  if (!targetLayer) return false;
  map.fitBounds(targetLayer.getBounds(), { padding: [26, 26], maxZoom: 4.5 });
  selectLayer(targetLayer);
  return true;
}

function selectLayer(layer) {
  if (selectedLayer && selectedLayer !== layer) {
    countryLayer.resetStyle(selectedLayer);
  }
  selectedLayer = layer;
  styleSelected(layer);
  updateSelection(layer.feature);
}

function updateSelectedIfAny() {
  if (selectedLayer) {
    updateSelection(selectedLayer.feature);
  }
}

function buildClassFilters() {
  const fragment = document.createDocumentFragment();
  CLASS_DEFS.forEach(def => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip filter-chip';
    btn.dataset.filter = def.key;
    btn.innerHTML = `<span class="legend-swatch" style="background:${def.color}"></span>${def.label}`;
    btn.addEventListener('click', () => {
      activeFilter = def.key;
      document.querySelectorAll('.filter-chip').forEach(el => el.classList.toggle('active', el.dataset.filter === activeFilter));
      refreshLayerStyles();
    });
    fragment.appendChild(btn);
  });
  ui.classFilters.appendChild(fragment);
}

function buildCountryList() {
  const names = window.worldNplData.features.map(f => f.properties.country).sort((a, b) => a.localeCompare(b));
  names.forEach(name => {
    const option = document.createElement('option');
    option.value = name;
    ui.countryList.appendChild(option);
  });
}

function addLegendControl() {
  const legend = L.control({ position: 'bottomright' });
  legend.onAdd = function () {
    const div = L.DomUtil.create('div', 'legend-control');
    div.innerHTML = '<h4>NPL (%)</h4>' + CLASS_DEFS.map(def => `
      <div class="legend-row">
        <span class="legend-swatch" style="background:${def.color}"></span>
        <span>${def.label}</span>
      </div>
    `).join('');
    return div;
  };
  legend.addTo(map);
}

function setActiveRegionButton(region) {
  document.querySelectorAll('#regionButtons .chip').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.region === region);
  });
}

function attachRegionHandlers() {
  document.querySelectorAll('#regionButtons .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const region = btn.dataset.region;
      setActiveRegionButton(region);
      map.fitBounds(REGION_BOUNDS[region], { padding: [10, 10] });
    });
  });
}

function initMap() {
  map = L.map('map', {
    zoomControl: false,
    minZoom: 2,
    maxZoom: 7,
    worldCopyJump: true,
    preferCanvas: true
  });

  map.fitBounds(REGION_BOUNDS.world);

  L.control.zoom({ position: 'topright' }).addTo(map);
  L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);

  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 19
  }).addTo(map);

  const note = L.control({ position: 'topright' });
  note.onAdd = function () {
    const div = L.DomUtil.create('div', 'map-note');
    div.innerHTML = `
      <h2>Map focus</h2>
      <p>Default view is 2021 to match the original static map. Use the year slider to explore the full 2000–2024 series.</p>
    `;
    return div;
  };
  note.addTo(map);

  countryLayer = L.geoJSON(window.worldNplData, {
    style: featureStyle,
    onEachFeature(feature, layer) {
      layer.on({
        mouseover(e) {
          hoveredLayer = e.target;
          styleHovered(e.target);
          e.target.bindTooltip(tooltipHtml(feature), { sticky: true, direction: 'auto' }).openTooltip();
        },
        mouseout(e) {
          hoveredLayer = null;
          e.target.closeTooltip();
          resetFeatureStyle(e.target);
        },
        click(e) {
          map.fitBounds(e.target.getBounds(), { padding: [20, 20], maxZoom: 5 });
          selectLayer(e.target);
        }
      });
    }
  }).addTo(map);

  addLegendControl();
}

function bindEvents() {
  ui.yearSlider.addEventListener('input', e => {
    currentYear = Number(e.target.value);
    ui.yearLabel.textContent = currentYear;
    refreshLayerStyles();
    updateGlobalSummary();
    updateSelectedIfAny();
  });

  ui.goToCountry.addEventListener('click', () => {
    const ok = flyToCountry(ui.countrySearch.value.trim());
    if (!ok && ui.countrySearch.value.trim()) {
      alert('Country not found in the map dataset.');
    }
  });

  ui.countrySearch.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      ui.goToCountry.click();
    }
  });

  ui.resetView.addEventListener('click', () => {
    setActiveRegionButton('world');
    map.fitBounds(REGION_BOUNDS.world, { padding: [10, 10] });
  });

  ui.clearSelection.addEventListener('click', clearSelection);
  ui.resetFilter.addEventListener('click', () => {
    activeFilter = 'all';
    document.querySelectorAll('.filter-chip').forEach(el => el.classList.remove('active'));
    refreshLayerStyles();
  });

  attachRegionHandlers();
}

function init() {
  ui.yearSlider.min = YEARS[0];
  ui.yearSlider.max = YEARS[YEARS.length - 1];
  ui.yearSlider.value = DEFAULT_YEAR;
  ui.yearLabel.textContent = DEFAULT_YEAR;
  buildCountryList();
  buildClassFilters();
  initMap();
  bindEvents();
  updateGlobalSummary();
  clearSelection();
}

init();
