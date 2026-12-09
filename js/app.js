/**
 * js/app.js
 * Interaksi peta Staunton Island (GTA III: The Definitive Edition):
 * - Zoom & Pan peta radar seperti menu Pause GTA III Definitive Edition.
 * - Pasang/hapus waypoint lewat klik peta (snap ke persimpangan terdekat) atau dropdown.
 * - Gambar garis GPS melengkung mengikuti jalan aspal Staunton Island.
 * - Mode Sesuai Urutan, Otomatis (Greedy), Bandingkan, dan shortcut keyboard (G, R, +, -).
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const MAX_TARGETS = 6;
const BASE_VIEWBOX = { x: 80, y: 140, w: 1140, h: 2140 };

// State utama aplikasi
const state = {
  startId: null,
  targetIds: [],
  activeResult: null,
  showWeights: false,
  viewBox: { ...BASE_VIEWBOX },
  isDragging: false,
  dragMoved: false,
  dragStart: { x: 0, y: 0 },
  viewBoxStart: { ...BASE_VIEWBOX }
};

// Referensi DOM
const radarCanvasEl = document.getElementById("radar-canvas");
const mapSvg = document.getElementById("staunton-map");
const edgesLayer = document.getElementById("edges-layer");
const weightsLayer = document.getElementById("weights-layer");
const nodesLayer = document.getElementById("nodes-layer");
const routeSeqLayer = document.getElementById("route-sequential-layer");
const routeGreedyLayer = document.getElementById("route-greedy-layer");

const mapHintEl = document.getElementById("map-hint");
const hudWpCountEl = document.getElementById("hud-wp-count");
const hudDistanceEl = document.getElementById("hud-distance");
const toggleWeightsEl = document.getElementById("toggle-weights");

const btnZoomInEl = document.getElementById("btn-zoom-in");
const btnZoomOutEl = document.getElementById("btn-zoom-out");
const btnZoomFitEl = document.getElementById("btn-zoom-fit");

const nodeSelectEl = document.getElementById("node-select");
const btnAddNodeEl = document.getElementById("btn-add-node");
const btnPresetEl = document.getElementById("btn-preset");
const waypointListEl = document.getElementById("waypoint-list");

const btnRunSeqEl = document.getElementById("btn-run-seq");
const btnRunGreedyEl = document.getElementById("btn-run-greedy");
const btnCompareEl = document.getElementById("btn-compare");
const btnResetEl = document.getElementById("btn-reset");
const validationNoteEl = document.getElementById("validation-note");

const resultContainerEl = document.getElementById("result-container");
const algoTraceEl = document.getElementById("algo-trace-container");
const adjacencyWrapEl = document.getElementById("adjacency-table-wrap");

const tabSimulasiBtn = document.getElementById("tab-simulasi");
const tabAlgoritmaBtn = document.getElementById("tab-algoritma");
const panelSimulasiEl = document.getElementById("panel-simulasi");
const panelAlgoritmaEl = document.getElementById("panel-algoritma");

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

function formatDistance(meters) {
  const km = (meters / 1000).toFixed(2).replace(".", ",");
  return `${meters.toLocaleString("id-ID")} m (${km} km)`;
}

function applyViewBox() {
  const { x, y, w, h } = state.viewBox;
  mapSvg.setAttribute("viewBox", `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
}

function zoomMap(factor) {
  const minW = BASE_VIEWBOX.w * 0.42;
  const maxW = BASE_VIEWBOX.w;
  const newW = Math.min(maxW, Math.max(minW, state.viewBox.w * factor));
  const scale = newW / state.viewBox.w;
  const newH = state.viewBox.h * scale;

  const centerX = state.viewBox.x + state.viewBox.w / 2;
  const centerY = state.viewBox.y + state.viewBox.h / 2;

  state.viewBox.w = newW;
  state.viewBox.h = newH;
  state.viewBox.x = Math.min(BASE_VIEWBOX.x + BASE_VIEWBOX.w - newW, Math.max(BASE_VIEWBOX.x, centerX - newW / 2));
  state.viewBox.y = Math.min(BASE_VIEWBOX.y + BASE_VIEWBOX.h - newH, Math.max(BASE_VIEWBOX.y, centerY - newH / 2));
  applyViewBox();
}

function resetViewBox() {
  state.viewBox = { ...BASE_VIEWBOX };
  applyViewBox();
}

/**
 * Menggambar seluruh sisi Graph dan label bobot jarak (meter).
 */
function renderGraphOverlay() {
  edgesLayer.innerHTML = "";
  weightsLayer.innerHTML = "";

  for (const edge of EDGES) {
    const pts = getEdgePoints(edge.from, edge.to);
    const pointsAttr = pts.map(([px, py]) => `${px},${py}`).join(" ");

    edgesLayer.appendChild(createSvgEl("polyline", {
      points: pointsAttr,
      class: "graph-edge-line"
    }));

    const mid = getEdgeMidpoint(edge);
    weightsLayer.appendChild(createSvgEl("rect", {
      x: mid.x - 36,
      y: mid.y - 16,
      width: 72,
      height: 32,
      rx: 4,
      class: "weight-pill"
    }));

    const label = createSvgEl("text", {
      x: mid.x,
      y: mid.y,
      class: "weight-text"
    });
    label.textContent = `${edge.distance}m`;
    weightsLayer.appendChild(label);
  }

  edgesLayer.classList.toggle("is-hidden", !state.showWeights);
  weightsLayer.classList.toggle("is-hidden", !state.showWeights);
}

/**
 * Menggambar 16 blip lokasi Staunton Island di atas peta.
 */
function renderNodes() {
  nodesLayer.innerHTML = "";

  for (const node of NODES) {
    const isStart = state.startId === node.id;
    const targetIdx = state.targetIds.indexOf(node.id);
    const isTarget = targetIdx !== -1;

    const group = createSvgEl("g", {
      class: `node-group${isStart ? " is-start" : ""}${isTarget ? " is-target" : ""}`,
      tabindex: "0",
      role: "button",
      "aria-label": `${node.name}, ${node.district}${isStart ? ", titik awal" : isTarget ? `, tujuan ke-${targetIdx + 1}` : ""}`,
      "data-node-id": node.id
    });

    // Area klik yang lega
    group.appendChild(createSvgEl("circle", {
      cx: node.x,
      cy: node.y,
      r: 34,
      class: "node-hit-area"
    }));

    // Pin blip ala radar GTA III Definitive Edition
    group.appendChild(createSvgEl("circle", {
      cx: node.x,
      cy: node.y,
      r: isStart || isTarget ? 22 : 15,
      class: "node-ring"
    }));

    if (isStart || isTarget) {
      const badge = createSvgEl("text", {
        x: node.x,
        y: node.y,
        class: "node-badge-text"
      });
      badge.textContent = isStart ? "S" : String(targetIdx + 1);
      group.appendChild(badge);
    }

    // Label nama lokasi
    const lx = node.x + (node.labelDx || 0);
    const ly = node.y + (node.labelDy || -34);
    const labelW = Math.max(130, node.name.length * 12.2 + 24);

    group.appendChild(createSvgEl("rect", {
      x: lx - labelW / 2,
      y: ly - 16,
      width: labelW,
      height: 32,
      rx: 3,
      class: "node-label-bg"
    }));

    const labelText = createSvgEl("text", {
      x: lx,
      y: ly,
      class: "node-label-text"
    });
    labelText.textContent = node.name;
    group.appendChild(labelText);

    group.addEventListener("click", (event) => {
      event.stopPropagation();
      if (state.dragMoved) return;
      toggleWaypoint(node.id, false);
    });

    group.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggleWaypoint(node.id, false);
      }
    });

    nodesLayer.appendChild(group);
  }
}

/**
 * Mengubah deretan ID simpul (fullPath) menjadi deretan koordinat jalan lengkap [x, y].
 */
function buildRoutePolyline(nodeIds) {
  if (!nodeIds || nodeIds.length < 2) return "";
  const allPoints = [];

  for (let i = 0; i < nodeIds.length - 1; i++) {
    const segPts = getEdgePoints(nodeIds[i], nodeIds[i + 1]);
    if (i === 0) {
      allPoints.push(...segPts);
    } else {
      allPoints.push(...segPts.slice(1));
    }
  }

  return allPoints.map(([x, y]) => `${x},${y}`).join(" ");
}

/**
 * Menggambar garis rute GPS di atas jalan aspal Staunton Island.
 */
function renderRoutes() {
  routeSeqLayer.innerHTML = "";
  routeGreedyLayer.innerHTML = "";

  if (!state.activeResult) return;

  const drawGreedy = (fullPath) => {
    const pts = buildRoutePolyline(fullPath);
    if (!pts) return;
    routeGreedyLayer.appendChild(createSvgEl("polyline", { points: pts, class: "route-line-greedy-casing" }));
    routeGreedyLayer.appendChild(createSvgEl("polyline", { points: pts, class: "route-line-greedy" }));
  };

  const drawSeq = (fullPath, isCompare) => {
    const pts = buildRoutePolyline(fullPath);
    if (!pts) return;
    routeSeqLayer.appendChild(createSvgEl("polyline", {
      points: pts,
      class: `route-line-seq${isCompare ? " is-compare" : ""}`
    }));
  };

  if (state.activeResult.type === "sequential") {
    drawSeq(state.activeResult.sequential.fullPath, false);
  } else if (state.activeResult.type === "greedy") {
    drawGreedy(state.activeResult.greedy.fullPath);
  } else if (state.activeResult.type === "compare") {
    drawGreedy(state.activeResult.greedy.fullPath);
    drawSeq(state.activeResult.sequential.fullPath, true);
  }
}

/**
 * Menambah atau menghapus waypoint.
 */
function toggleWaypoint(nodeId, wasSnapped) {
  const node = NODE_MAP[nodeId];
  if (!node) return;

  if (state.startId === nodeId) {
    state.startId = null;
    clearResults();
    updateUI(`START WAYPOINT "${node.name.toUpperCase()}" DIHAPUS`);
    return;
  }

  const idx = state.targetIds.indexOf(nodeId);
  if (idx !== -1) {
    state.targetIds.splice(idx, 1);
    clearResults();
    updateUI(`TUJUAN "${node.name.toUpperCase()}" DIHAPUS`);
    return;
  }

  if (state.startId === null) {
    state.startId = nodeId;
    clearResults();
    const tag = wasSnapped ? "SNAP JALAN TERDEKAT - START: " : "START WAYPOINT: ";
    updateUI(`${tag}${node.name.toUpperCase()} (${node.district.toUpperCase()})`);
    return;
  }

  if (state.targetIds.length >= MAX_TARGETS) {
    updateUI(`MAKSIMAL ${MAX_TARGETS} TITIK TUJUAN AGAR RUTE TETAP RINGKAS`);
    return;
  }

  state.targetIds.push(nodeId);
  clearResults();
  const tag = wasSnapped ? "SNAP JALAN TERDEKAT - TUJUAN #" : "TUJUAN #";
  updateUI(`${tag}${state.targetIds.length}: ${node.name.toUpperCase()}`);
}

function clearResults() {
  state.activeResult = null;
  renderRoutes();
  renderResultsPanel();
  renderAlgoTrace();
  updateHudReadout();
  updateSelectedModeStyle();
}

function populateDropdown() {
  for (const node of NODES) {
    const opt = document.createElement("option");
    opt.value = node.id;
    opt.textContent = `${node.name} (${node.district})`;
    nodeSelectEl.appendChild(opt);
  }
}

function renderWaypointList() {
  waypointListEl.innerHTML = "";

  if (!state.startId && state.targetIds.length === 0) {
    const empty = document.createElement("div");
    empty.className = "waypoint-empty";
    empty.textContent = "Belum ada waypoint. Klik peta Staunton Island atau pilih lokasi dari dropdown.";
    waypointListEl.appendChild(empty);
    return;
  }

  if (state.startId) {
    waypointListEl.appendChild(createWaypointRow(state.startId, "START", "wp-badge-start"));
  }

  state.targetIds.forEach((id, i) => {
    waypointListEl.appendChild(createWaypointRow(id, `#${i + 1}`, "wp-badge-target"));
  });
}

function createWaypointRow(nodeId, badgeText, badgeClass) {
  const node = NODE_MAP[nodeId];
  const row = document.createElement("div");
  row.className = "waypoint-row";

  const info = document.createElement("div");
  info.className = "waypoint-info";

  const badge = document.createElement("span");
  badge.className = `wp-badge ${badgeClass}`;
  badge.textContent = badgeText;

  const textWrap = document.createElement("div");
  const nameEl = document.createElement("span");
  nameEl.className = "wp-name";
  nameEl.textContent = node.name;

  const distEl = document.createElement("span");
  distEl.className = "wp-district";
  distEl.textContent = node.district;

  textWrap.appendChild(nameEl);
  textWrap.appendChild(distEl);
  info.appendChild(badge);
  info.appendChild(textWrap);

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "btn-remove";
  removeBtn.setAttribute("aria-label", `Hapus ${node.name}`);
  removeBtn.textContent = "x";
  removeBtn.addEventListener("click", () => toggleWaypoint(nodeId, false));

  row.appendChild(info);
  row.appendChild(removeBtn);
  return row;
}

function updateActionButtons() {
  const isReady = state.startId !== null && state.targetIds.length >= 2;
  btnRunSeqEl.disabled = !isReady;
  btnRunGreedyEl.disabled = !isReady;
  btnCompareEl.disabled = !isReady;

  if (!state.startId) {
    validationNoteEl.textContent = "Langkah 1: Pilih 1 titik awal di peta Staunton Island.";
  } else if (state.targetIds.length < 2) {
    validationNoteEl.textContent = `Langkah 2: Tambah minimal ${2 - state.targetIds.length} titik tujuan lagi.`;
  } else {
    validationNoteEl.textContent = "Siap dijalankan: pilih mode navigasi di atas.";
  }
}

function updateSelectedModeStyle() {
  const activeType = state.activeResult ? state.activeResult.type : null;
  btnRunSeqEl.classList.toggle("is-selected", activeType === "sequential");
  btnRunGreedyEl.classList.toggle("is-selected", activeType === "greedy");
  btnCompareEl.classList.toggle("is-selected", activeType === "compare");
}

function updateHudReadout() {
  const totalWp = (state.startId ? 1 : 0) + state.targetIds.length;
  hudWpCountEl.textContent = String(totalWp);

  if (!state.activeResult) {
    hudDistanceEl.textContent = "0 m";
    return;
  }

  if (state.activeResult.type === "sequential") {
    hudDistanceEl.textContent = `${state.activeResult.sequential.totalDistance.toLocaleString("id-ID")} m`;
  } else if (state.activeResult.type === "greedy") {
    hudDistanceEl.textContent = `${state.activeResult.greedy.totalDistance.toLocaleString("id-ID")} m`;
  } else {
    const grd = state.activeResult.greedy.totalDistance.toLocaleString("id-ID");
    hudDistanceEl.textContent = `${grd} m (GREEDY)`;
  }
}

function buildSegmentsHTML(heading, result) {
  const items = result.segments.map((seg, idx) => {
    const fromName = NODE_MAP[seg.from].name;
    const toName = NODE_MAP[seg.to].name;
    const viaNames = seg.path.map((id) => NODE_MAP[id].name).join(" -> ");
    return `
      <li class="segment-item">
        <div class="segment-top">
          <span>Ruas ${idx + 1}: ${fromName} -> ${toName}</span>
          <span class="segment-dist">${seg.distance} m</span>
        </div>
        <div class="segment-via">Via Dijkstra: ${viaNames}</div>
      </li>
    `;
  }).join("");

  return `
    <h3 class="segment-heading">${heading}</h3>
    <ul class="segment-list">${items}</ul>
  `;
}

function renderResultsPanel() {
  if (!state.activeResult) {
    resultContainerEl.innerHTML = `
      <div class="empty-brief">
        <p class="empty-title">BELUM ADA RUTE AKTIF</p>
        <p class="empty-desc">
          Pilih 1 titik awal dan minimal 2 titik tujuan di peta Staunton Island, lalu jalankan mode navigasi di panel kiri atau tekan "CONTOH MISI".
        </p>
      </div>
    `;
    return;
  }

  if (state.activeResult.type === "sequential") {
    const seq = state.activeResult.sequential;
    const orderText = seq.order.map((id) => NODE_MAP[id].name).join(" -> ");
    resultContainerEl.innerHTML = `
      <div class="result-summary mode-seq">
        <div class="summary-label">MODE: SESUAI URUTAN</div>
        <div class="summary-distance">${formatDistance(seq.totalDistance)}</div>
        <p class="order-flow"><strong>Urutan:</strong> ${orderText}</p>
      </div>
      ${buildSegmentsHTML("RINCIAN RUAS (SESUAI URUTAN)", seq)}
    `;
    return;
  }

  if (state.activeResult.type === "greedy") {
    const grd = state.activeResult.greedy;
    const orderText = grd.order.map((id) => NODE_MAP[id].name).join(" -> ");
    resultContainerEl.innerHTML = `
      <div class="result-summary mode-greedy">
        <div class="summary-label">MODE: OTOMATIS (GREEDY GPS)</div>
        <div class="summary-distance">${formatDistance(grd.totalDistance)}</div>
        <p class="order-flow"><strong>Urutan:</strong> ${orderText}</p>
      </div>
      ${buildSegmentsHTML("RINCIAN RUAS (OTOMATIS GREEDY)", grd)}
    `;
    return;
  }

  const seq = state.activeResult.sequential;
  const grd = state.activeResult.greedy;
  const diff = seq.totalDistance - grd.totalDistance;

  let bannerText = "Kedua metode menghasilkan total jarak yang sama.";
  if (diff > 0) {
    const pct = ((diff / seq.totalDistance) * 100).toFixed(1).replace(".", ",");
    bannerText = `Greedy GPS lebih hemat ${diff.toLocaleString("id-ID")} m (${pct}% lebih pendek) dibanding urutan awal.`;
  } else if (diff < 0) {
    bannerText = `Urutan pilihan kamu ${Math.abs(diff).toLocaleString("id-ID")} m lebih pendek dari Greedy (Nearest Neighbor bersifat heuristik lokal).`;
  }

  const seqOrder = seq.order.map((id) => NODE_MAP[id].name).join(" -> ");
  const grdOrder = grd.order.map((id) => NODE_MAP[id].name).join(" -> ");

  resultContainerEl.innerHTML = `
    <div class="compare-banner">${bannerText}</div>
    <div class="compare-grid">
      <div class="result-summary mode-seq">
        <div class="summary-label">SESUAI URUTAN</div>
        <div class="summary-distance">${formatDistance(seq.totalDistance)}</div>
        <p class="order-flow">${seqOrder}</p>
      </div>
      <div class="result-summary mode-greedy">
        <div class="summary-label">OTOMATIS (GREEDY)</div>
        <div class="summary-distance">${formatDistance(grd.totalDistance)}</div>
        <p class="order-flow">${grdOrder}</p>
      </div>
    </div>
    ${buildSegmentsHTML("RINCIAN RUAS: OTOMATIS (GREEDY)", grd)}
    ${buildSegmentsHTML("RINCIAN RUAS: SESUAI URUTAN", seq)}
  `;
}

function renderAlgoTrace() {
  const greedyData = state.activeResult && state.activeResult.greedy;
  if (!greedyData || !greedyData.trace || greedyData.trace.length === 0) {
    algoTraceEl.innerHTML = `
      <div class="empty-brief">
        <p class="empty-title">BELUM ADA LOG PERHITUNGAN GREEDY</p>
        <p class="empty-desc">
          Jalankan "OTOMATIS (GREEDY)" atau "BANDINGKAN KEDUANYA" di tab MAP untuk melihat keputusan pemilihan titik terdekat langkah demi langkah.
        </p>
      </div>
    `;
    return;
  }

  const stepsHtml = greedyData.trace.map((item) => {
    const fromName = NODE_MAP[item.from].name;
    const chosenName = NODE_MAP[item.chosen].name;
    const candidates = item.candidates
      .map((c) => `${NODE_MAP[c.id].name} (${c.distance} m)`)
      .join(", ");

    return `
      <li class="trace-step">
        <div>
          Langkah ${item.step}: Dari <strong>${fromName}</strong>, pilih tujuan terdekat:
          <strong>${chosenName} (${item.chosenDistance} m)</strong>
        </div>
        <div class="trace-candidates">Jarak kandidat via Dijkstra: ${candidates}</div>
      </li>
    `;
  }).join("");

  algoTraceEl.innerHTML = `<ol class="trace-list">${stepsHtml}</ol>`;
}

function renderAdjacencyTable() {
  const rows = NODES.map((node) => {
    const neighbors = STAUNTON_GRAPH[node.id]
      .map((edge) => `<code>${NODE_MAP[edge.to].name}: ${edge.weight}m</code>`)
      .join(" ");

    return `
      <tr>
        <td><strong>${node.name}</strong></td>
        <td>${node.district}</td>
        <td>${neighbors}</td>
      </tr>
    `;
  }).join("");

  adjacencyWrapEl.innerHTML = `
    <table class="adj-table">
      <thead>
        <tr>
          <th>Simpul (Lokasi)</th>
          <th>Distrik</th>
          <th>Tetangga &amp; Bobot Jalan</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function updateUI(hintText) {
  if (hintText) {
    mapHintEl.textContent = hintText;
  }
  renderNodes();
  renderWaypointList();
  updateActionButtons();
  updateHudReadout();
  updateSelectedModeStyle();
}

/**
 * Mengonversi klik layar menjadi koordinat SVG sesuai rasio preserveAspectRatio="xMidYMid meet".
 */
function getSvgPoint(event) {
  const rect = mapSvg.getBoundingClientRect();
  const vb = state.viewBox;
  const scale = Math.min(rect.width / vb.w, rect.height / vb.h);
  const renderedW = vb.w * scale;
  const renderedH = vb.h * scale;
  const offsetX = rect.left + (rect.width - renderedW) / 2;
  const offsetY = rect.top + (rect.height - renderedH) / 2;

  return {
    x: vb.x + (event.clientX - offsetX) / scale,
    y: vb.y + (event.clientY - offsetY) / scale
  };
}

function switchTab(target) {
  const isSim = target === "simulasi";
  tabSimulasiBtn.classList.toggle("is-active", isSim);
  tabAlgoritmaBtn.classList.toggle("is-active", !isSim);
  tabSimulasiBtn.setAttribute("aria-selected", String(isSim));
  tabAlgoritmaBtn.setAttribute("aria-selected", String(!isSim));
  panelSimulasiEl.classList.toggle("is-hidden", !isSim);
  panelAlgoritmaEl.classList.toggle("is-hidden", isSim);
}

// =========================================================
// Event Listeners (Klik, Snap, Zoom, Pan, Keyboard)
// =========================================================

mapSvg.addEventListener("click", (event) => {
  if (state.dragMoved) {
    state.dragMoved = false;
    return;
  }
  const { x, y } = getSvgPoint(event);
  const { node, pixelDistance } = findNearestNode(x, y);

  if (!node || pixelDistance > 220) {
    mapHintEl.textContent = "KLIK DI AREA DARATAN STAUNTON ISLAND UNTUK MELETAKKAN WAYPOINT";
    return;
  }
  toggleWaypoint(node.id, true);
});

// Pan (drag peta saat di-zoom)
radarCanvasEl.addEventListener("mousedown", (event) => {
  if (event.button !== 0 || state.viewBox.w >= BASE_VIEWBOX.w - 1) return;
  state.isDragging = true;
  state.dragMoved = false;
  state.dragStart = { x: event.clientX, y: event.clientY };
  state.viewBoxStart = { ...state.viewBox };
  radarCanvasEl.classList.add("is-dragging");
});

window.addEventListener("mousemove", (event) => {
  if (!state.isDragging) return;
  const dxPx = event.clientX - state.dragStart.x;
  const dyPx = event.clientY - state.dragStart.y;
  if (Math.hypot(dxPx, dyPx) > 4) state.dragMoved = true;

  const rect = mapSvg.getBoundingClientRect();
  const scale = Math.min(rect.width / state.viewBox.w, rect.height / state.viewBox.h);
  const nextX = state.viewBoxStart.x - dxPx / scale;
  const nextY = state.viewBoxStart.y - dyPx / scale;

  state.viewBox.x = Math.min(BASE_VIEWBOX.x + BASE_VIEWBOX.w - state.viewBox.w, Math.max(BASE_VIEWBOX.x, nextX));
  state.viewBox.y = Math.min(BASE_VIEWBOX.y + BASE_VIEWBOX.h - state.viewBox.h, Math.max(BASE_VIEWBOX.y, nextY));
  applyViewBox();
});

window.addEventListener("mouseup", () => {
  if (!state.isDragging) return;
  state.isDragging = false;
  radarCanvasEl.classList.remove("is-dragging");
});

// Zoom pakai tombol & scroll mouse
btnZoomInEl.addEventListener("click", () => zoomMap(0.78));
btnZoomOutEl.addEventListener("click", () => zoomMap(1.28));
btnZoomFitEl.addEventListener("click", resetViewBox);

radarCanvasEl.addEventListener("wheel", (event) => {
  event.preventDefault();
  zoomMap(event.deltaY < 0 ? 0.85 : 1.18);
}, { passive: false });

toggleWeightsEl.addEventListener("change", () => {
  state.showWeights = toggleWeightsEl.checked;
  edgesLayer.classList.toggle("is-hidden", !state.showWeights);
  weightsLayer.classList.toggle("is-hidden", !state.showWeights);
});

btnAddNodeEl.addEventListener("click", () => {
  const selectedId = nodeSelectEl.value;
  if (!selectedId) {
    mapHintEl.textContent = "PILIH SALAH SATU LOKASI DI DAFTAR TERLEBIH DAHULU";
    return;
  }
  toggleWaypoint(selectedId, false);
  nodeSelectEl.value = "";
});

// Contoh Misi Staunton Island (zig-zag utara-selatan agar penghematan Greedy sangat kontras)
btnPresetEl.addEventListener("click", () => {
  state.startId = "safehouse";
  state.targetIds = ["kenji_casino", "stadium", "callahan", "love_media"];
  const sequential = runSequentialRoute(STAUNTON_GRAPH, state.startId, state.targetIds);
  const greedy = runGreedyRoute(STAUNTON_GRAPH, state.startId, state.targetIds);
  state.activeResult = { type: "compare", sequential, greedy };

  updateUI("CONTOH MISI STAUNTON DIMUAT: BANDINGKAN SESUAI URUTAN VS GREEDY GPS");
  renderRoutes();
  renderResultsPanel();
  renderAlgoTrace();
});

btnRunSeqEl.addEventListener("click", () => {
  const sequential = runSequentialRoute(STAUNTON_GRAPH, state.startId, state.targetIds);
  state.activeResult = { type: "sequential", sequential };
  mapHintEl.textContent = `SESUAI URUTAN: ${formatDistance(sequential.totalDistance).toUpperCase()}`;
  renderRoutes();
  renderResultsPanel();
  renderAlgoTrace();
  updateHudReadout();
  updateSelectedModeStyle();
});

btnRunGreedyEl.addEventListener("click", () => {
  const greedy = runGreedyRoute(STAUNTON_GRAPH, state.startId, state.targetIds);
  state.activeResult = { type: "greedy", greedy };
  mapHintEl.textContent = `OTOMATIS (GREEDY GPS): ${formatDistance(greedy.totalDistance).toUpperCase()}`;
  renderRoutes();
  renderResultsPanel();
  renderAlgoTrace();
  updateHudReadout();
  updateSelectedModeStyle();
});

btnCompareEl.addEventListener("click", () => {
  const sequential = runSequentialRoute(STAUNTON_GRAPH, state.startId, state.targetIds);
  const greedy = runGreedyRoute(STAUNTON_GRAPH, state.startId, state.targetIds);
  state.activeResult = { type: "compare", sequential, greedy };
  mapHintEl.textContent = "PERBANDINGAN AKTIF: GARIS UNGU = GREEDY GPS, GARIS EMAS PUTUS-PUTUS = SESUAI URUTAN";
  renderRoutes();
  renderResultsPanel();
  renderAlgoTrace();
  updateHudReadout();
  updateSelectedModeStyle();
});

btnResetEl.addEventListener("click", () => {
  state.startId = null;
  state.targetIds = [];
  clearResults();
  updateUI("WAYPOINT DIRESET. KLIK PETA UNTUK MENENTUKAN TITIK AWAL BARU");
});

tabSimulasiBtn.addEventListener("click", () => switchTab("simulasi"));
tabAlgoritmaBtn.addEventListener("click", () => switchTab("algoritma"));

// Shortcut keyboard ala Pause Menu GTA III
window.addEventListener("keydown", (event) => {
  if (event.target && (event.target.tagName === "SELECT" || event.target.tagName === "INPUT")) return;
  const key = event.key.toLowerCase();
  if (key === "g") {
    toggleWeightsEl.checked = !toggleWeightsEl.checked;
    toggleWeightsEl.dispatchEvent(new Event("change"));
  } else if (key === "r") {
    btnResetEl.click();
  } else if (event.key === "+" || event.key === "=") {
    zoomMap(0.82);
  } else if (event.key === "-") {
    zoomMap(1.22);
  }
});

// Inisialisasi Awal
populateDropdown();
renderGraphOverlay();
renderAdjacencyTable();
renderAlgoTrace();
updateUI("KLIK PETA UNTUK MENENTUKAN TITIK AWAL (START WAYPOINT)");
