/**
 * js/algorithms.js
 * Implementasi murni algoritma navigasi untuk SDAA (EC234303):
 * 1. dijkstra()           : Mencari rute jalan terpendek antara dua simpul di Graph.
 * 2. runSequentialRoute() : Mode 1 - Mengunjungi tujuan sesuai urutan klik pengguna.
 * 3. runGreedyRoute()     : Mode 2 - Otomatis memilih tujuan terdekat dari posisi saat ini.
 */

/**
 * Algoritma Dijkstra
 * Menghitung jalur terpendek dari startId ke endId pada graph berbobot non-negatif.
 * Mengembalikan { distance: number, path: string[] }.
 */
function dijkstra(graph, startId, endId) {
  const distances = {};
  const previous = {};
  const visited = new Set();

  // Inisialisasi jarak awal semua simpul = tak hingga, kecuali titik awal = 0
  for (const nodeId of Object.keys(graph)) {
    distances[nodeId] = Infinity;
    previous[nodeId] = null;
  }
  distances[startId] = 0;

  while (visited.size < Object.keys(graph).length) {
    // Pilih simpul yang belum dikunjungi dengan jarak sementara paling kecil
    let currentId = null;
    let smallestDist = Infinity;

    for (const nodeId of Object.keys(distances)) {
      if (!visited.has(nodeId) && distances[nodeId] < smallestDist) {
        smallestDist = distances[nodeId];
        currentId = nodeId;
      }
    }

    // Berhenti jika tidak ada simpul yang bisa dijangkau atau sudah sampai tujuan
    if (currentId === null || currentId === endId) {
      break;
    }

    visited.add(currentId);

    // Relaksasi sisi (edge) ke seluruh tetangga dari currentId
    for (const neighbor of graph[currentId]) {
      if (visited.has(neighbor.to)) continue;

      const newDistance = distances[currentId] + neighbor.weight;
      if (newDistance < distances[neighbor.to]) {
        distances[neighbor.to] = newDistance;
        previous[neighbor.to] = currentId;
      }
    }
  }

  // Rekonstruksi jalur dari endId mundur ke startId
  const path = [];
  let step = endId;
  while (step !== null) {
    path.unshift(step);
    step = previous[step];
  }

  if (path[0] !== startId) {
    return { distance: Infinity, path: [] };
  }

  return {
    distance: distances[endId],
    path
  };
}

/**
 * Mode 1: Sesuai Urutan (Sequential)
 * Mengunjungi titik tujuan persis sesuai urutan yang dimasukkan pengguna.
 * Setiap perpindahan antar titik tetap menggunakan Dijkstra agar melewati jalan terpendek.
 */
function runSequentialRoute(graph, startId, targetIds) {
  const order = [startId, ...targetIds];
  const segments = [];
  const fullPath = [startId];
  let totalDistance = 0;

  for (let i = 0; i < order.length - 1; i++) {
    const fromId = order[i];
    const toId = order[i + 1];
    const shortest = dijkstra(graph, fromId, toId);

    segments.push({
      from: fromId,
      to: toId,
      distance: shortest.distance,
      path: shortest.path
    });

    totalDistance += shortest.distance;
    fullPath.push(...shortest.path.slice(1));
  }

  return {
    mode: "sequential",
    order,
    segments,
    totalDistance,
    fullPath
  };
}

/**
 * Mode 2: Otomatis (Greedy Algorithm - Nearest Neighbor)
 * Mengabaikan urutan input pengguna.
 * Dari posisi saat ini, selalu menuju titik tujuan yang jarak Dijkstra-nya paling dekat,
 * lalu mengulangi dari titik tersebut hingga semua tujuan selesai dikunjungi.
 */
function runGreedyRoute(graph, startId, targetIds) {
  let currentId = startId;
  const unvisited = [...targetIds];
  const order = [startId];
  const segments = [];
  const fullPath = [startId];
  const trace = [];
  let totalDistance = 0;

  let stepNumber = 1;
  while (unvisited.length > 0) {
    let bestCandidate = null;
    const candidatesLog = [];

    for (const candidateId of unvisited) {
      const result = dijkstra(graph, currentId, candidateId);
      candidatesLog.push({
        id: candidateId,
        distance: result.distance
      });

      if (!bestCandidate || result.distance < bestCandidate.distance) {
        bestCandidate = {
          id: candidateId,
          distance: result.distance,
          path: result.path
        };
      }
    }

    trace.push({
      step: stepNumber,
      from: currentId,
      chosen: bestCandidate.id,
      chosenDistance: bestCandidate.distance,
      candidates: candidatesLog
    });

    segments.push({
      from: currentId,
      to: bestCandidate.id,
      distance: bestCandidate.distance,
      path: bestCandidate.path
    });

    order.push(bestCandidate.id);
    totalDistance += bestCandidate.distance;
    fullPath.push(...bestCandidate.path.slice(1));

    currentId = bestCandidate.id;
    const chosenIndex = unvisited.indexOf(bestCandidate.id);
    unvisited.splice(chosenIndex, 1);
    stepNumber += 1;
  }

  return {
    mode: "greedy",
    order,
    segments,
    totalDistance,
    fullPath,
    trace
  };
}
