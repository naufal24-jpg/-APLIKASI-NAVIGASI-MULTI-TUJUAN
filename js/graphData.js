/**
 * js/graphData.js
 * Data Graph peta Staunton Island (pulau tengah Liberty City - GTA III: The Definitive Edition).
 * - NODES: 16 lokasi ikonik Staunton Island dengan koordinat tepat pada persimpangan peta (1300 x 2424).
 * - EDGES: 26 ruas jalan dua arah berbobot jarak (meter) + titik belokan jalan (via) agar garis GPS mengikuti aspal.
 */

const NODES = [
  { id: "stadium", name: "Liberty Stadium", district: "Aspatria", x: 595, y: 378, labelDx: 0, labelDy: -34 },
  { id: "rockford", name: "Carson Hospital", district: "Rockford", x: 955, y: 430, labelDx: 0, labelDy: -34 },
  { id: "campus", name: "Liberty Campus", district: "Liberty Campus", x: 595, y: 690, labelDx: -96, labelDy: 0 },
  { id: "fort_staunton", name: "Fort Staunton", district: "Fort Staunton", x: 745, y: 690, labelDx: 98, labelDy: 0 },
  { id: "safehouse", name: "Belleville Safehouse", district: "Belleville Park", x: 380, y: 895, labelDx: -102, labelDy: -34 },
  { id: "belleville_n", name: "Belleville North", district: "Belleville Park", x: 745, y: 895, labelDx: 96, labelDy: -32 },
  { id: "asuka_condo", name: "Asuka's Condo", district: "Newport", x: 1068, y: 895, labelDx: -14, labelDy: -36 },
  { id: "lift_bridge", name: "Shoreside Bridge", district: "Belleville Park", x: 415, y: 1145, labelDx: -115, labelDy: 0 },
  { id: "belleville", name: "Belleville Park", district: "Belleville Park", x: 615, y: 1190, labelDx: 0, labelDy: -34 },
  { id: "newport", name: "Pay 'n' Spray", district: "Newport", x: 918, y: 1190, labelDx: 106, labelDy: 0 },
  { id: "fire_station", name: "Fire Station", district: "Belleville Park", x: 415, y: 1425, labelDx: -95, labelDy: 0 },
  { id: "liberty_tree", name: "Liberty Tree HQ", district: "Bedford Point", x: 640, y: 1425, labelDx: 0, labelDy: 36 },
  { id: "callahan", name: "Callahan Bridge", district: "Newport", x: 918, y: 1425, labelDx: 112, labelDy: -32 },
  { id: "love_media", name: "Love Media", district: "Bedford Point", x: 292, y: 1898, labelDx: -6, labelDy: -36 },
  { id: "cathedral", name: "Bedford Cathedral", district: "Bedford Point", x: 535, y: 1898, labelDx: 0, labelDy: -36 },
  { id: "kenji_casino", name: "Kenji's Casino", district: "Torrington", x: 918, y: 1915, labelDx: 82, labelDy: 36 }
];

// Setiap ruas jalan bersifat dua arah (undirected weighted graph)
const EDGES = [
  { from: "stadium", to: "rockford", distance: 270, via: [[745, 390], [860, 400]] },
  { from: "stadium", to: "campus", distance: 230, via: [] },
  { from: "stadium", to: "safehouse", distance: 550, via: [[445, 390], [345, 460], [305, 575], [380, 710]] },
  { from: "rockford", to: "fort_staunton", distance: 310, via: [[885, 445], [860, 515], [745, 540]] },
  { from: "rockford", to: "asuka_condo", distance: 370, via: [[1025, 520], [1055, 690]] },
  { from: "campus", to: "fort_staunton", distance: 110, via: [] },
  { from: "campus", to: "safehouse", distance: 320, via: [[595, 895]] },
  { from: "fort_staunton", to: "belleville_n", distance: 150, via: [] },
  { from: "safehouse", to: "belleville_n", distance: 270, via: [[595, 895]] },
  { from: "safehouse", to: "lift_bridge", distance: 200, via: [[380, 1030], [415, 1075]] },
  { from: "belleville_n", to: "asuka_condo", distance: 240, via: [[918, 895]] },
  { from: "belleville_n", to: "belleville", distance: 260, via: [[710, 895], [615, 1105]] },
  { from: "asuka_condo", to: "newport", distance: 330, via: [[918, 895]] },
  { from: "asuka_condo", to: "callahan", distance: 520, via: [[955, 1130], [815, 1425]] },
  { from: "lift_bridge", to: "fire_station", distance: 210, via: [] },
  { from: "belleville", to: "liberty_tree", distance: 200, via: [[615, 1425]] },
  { from: "belleville", to: "newport", distance: 230, via: [[745, 1190]] },
  { from: "newport", to: "callahan", distance: 180, via: [] },
  { from: "fire_station", to: "liberty_tree", distance: 170, via: [[535, 1425]] },
  { from: "fire_station", to: "love_media", distance: 370, via: [[415, 1525], [340, 1690], [295, 1825]] },
  { from: "liberty_tree", to: "callahan", distance: 210, via: [[815, 1425]] },
  { from: "liberty_tree", to: "cathedral", distance: 430, via: [[535, 1425], [535, 1690]] },
  { from: "callahan", to: "kenji_casino", distance: 370, via: [] },
  { from: "love_media", to: "cathedral", distance: 180, via: [] },
  { from: "cathedral", to: "kenji_casino", distance: 290, via: [[682, 1915], [795, 1915]] },
  { from: "love_media", to: "kenji_casino", distance: 750, via: [[310, 2015], [400, 2095], [535, 2140], [745, 2135], [845, 2075], [805, 1990], [795, 1915]] }
];

const NODE_MAP = Object.fromEntries(NODES.map((node) => [node.id, node]));

// Peta lookup sisi berdasarkan pasangan simpul (untuk gambar lekukan jalan)
const EDGE_LOOKUP = {};
for (const edge of EDGES) {
  EDGE_LOOKUP[`${edge.from}|${edge.to}`] = { edge, reverse: false };
  EDGE_LOOKUP[`${edge.to}|${edge.from}`] = { edge, reverse: true };
}

/**
 * Membangun struktur data Adjacency List dari daftar NODES dan EDGES.
 * Contoh: { safehouse: [{ to: "campus", weight: 320 }, ...], ... }
 */
function buildAdjacencyList(nodes, edges) {
  const graph = {};

  for (const node of nodes) {
    graph[node.id] = [];
  }

  for (const edge of edges) {
    graph[edge.from].push({ to: edge.to, weight: edge.distance });
    graph[edge.to].push({ to: edge.from, weight: edge.distance });
  }

  return graph;
}

/**
 * Mengembalikan deretan titik [x, y] sepanjang ruas jalan dari fromId ke toId
 * agar garis rute GPS melengkung mengikuti jalan aspal Staunton Island.
 */
function getEdgePoints(fromId, toId) {
  const entry = EDGE_LOOKUP[`${fromId}|${toId}`];
  const fromNode = NODE_MAP[fromId];
  const toNode = NODE_MAP[toId];
  if (!entry) return [[fromNode.x, fromNode.y], [toNode.x, toNode.y]];

  const via = entry.reverse ? [...entry.edge.via].reverse() : entry.edge.via;
  return [[fromNode.x, fromNode.y], ...via, [toNode.x, toNode.y]];
}

/**
 * Mencari titik tengah visual dari sebuah ruas jalan (untuk menempatkan label bobot meter).
 */
function getEdgeMidpoint(edge) {
  const pts = [[NODE_MAP[edge.from].x, NODE_MAP[edge.from].y], ...edge.via, [NODE_MAP[edge.to].x, NODE_MAP[edge.to].y]];
  let total = 0;
  const lengths = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    lengths.push(len);
    total += len;
  }
  const half = total / 2;
  let acc = 0;
  for (let i = 0; i < lengths.length; i++) {
    if (acc + lengths[i] >= half) {
      const t = lengths[i] === 0 ? 0 : (half - acc) / lengths[i];
      return {
        x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t,
        y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t
      };
    }
    acc += lengths[i];
  }
  return { x: pts[0][0], y: pts[0][1] };
}

/**
 * Mencari simpul jalan terdekat dari koordinat klik (x, y) di peta Staunton Island.
 */
function findNearestNode(x, y) {
  let nearest = null;
  let minPixelDistance = Infinity;

  for (const node of NODES) {
    const dist = Math.hypot(node.x - x, node.y - y);
    if (dist < minPixelDistance) {
      minPixelDistance = dist;
      nearest = node;
    }
  }

  return { node: nearest, pixelDistance: minPixelDistance };
}

const STAUNTON_GRAPH = buildAdjacencyList(NODES, EDGES);
