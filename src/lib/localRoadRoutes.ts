import {
  estimateDrivingSeconds,
  type ParcelLatLng,
  type RouteOption,
} from './routeTypes';

type NodeId = string;

type Graph = {
  nodes: Map<NodeId, ParcelLatLng>;
  adj: Map<NodeId, Array<{ to: NodeId; meters: number; along: ParcelLatLng[] }>>;
  /** Connected-component size for each node (for smart snapping). */
  componentSize: Map<NodeId, number>;
};

function haversineMeters(a: ParcelLatLng, b: ParcelLatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function lineLength(coords: ParcelLatLng[]): number {
  let sum = 0;
  for (let i = 1; i < coords.length; i++) {
    sum += haversineMeters(coords[i - 1], coords[i]);
  }
  return sum;
}

function eachLine(
  geom: GeoJSON.Geometry,
  visit: (coords: number[][]) => void,
) {
  if (geom.type === 'LineString') visit(geom.coordinates);
  else if (geom.type === 'MultiLineString') {
    for (const line of geom.coordinates) visit(line);
  }
}

/** Spatial hash cell ~11 m */
const CELL = 0.0001;
/** Merge / bridge junctions closer than this (meters). CIVIS gaps are often 30–60 m. */
const JOIN_M = 65;

function cellKey(lat: number, lng: number, dx = 0, dy = 0): string {
  return `${Math.round(lng / CELL) + dx}:${Math.round(lat / CELL) + dy}`;
}

/**
 * Build an undirected distance graph from CIVIS road centerlines.
 * Nearby endpoints are welded so crossing streets form one network.
 */
export function buildRoadGraph(roadsFC: GeoJSON.FeatureCollection): Graph {
  type RawEdge = { a: number; b: number; along: ParcelLatLng[]; meters: number };

  const points: ParcelLatLng[] = [];
  const rawEdges: RawEdge[] = [];

  const pushPoint = (p: ParcelLatLng) => {
    const i = points.length;
    points.push(p);
    return i;
  };

  for (const f of roadsFC.features) {
    if (!f.geometry) continue;
    eachLine(f.geometry, (raw) => {
      if (raw.length < 2) return;
      const pts: ParcelLatLng[] = raw.map(([lng, lat]) => ({ lat, lng }));
      let prev = pushPoint(pts[0]);
      for (let i = 1; i < pts.length; i++) {
        const cur = pushPoint(pts[i]);
        const along = [pts[i - 1], pts[i]];
        const meters = haversineMeters(pts[i - 1], pts[i]);
        if (meters > 0) rawEdges.push({ a: prev, b: cur, along, meters });
        prev = cur;
      }
    });
  }

  // Union-find: weld points within JOIN_M so broken junctions connect
  const parent = new Int32Array(points.length);
  for (let i = 0; i < points.length; i++) parent[i] = i;
  const find = (x: number): number => {
    let p = x;
    while (parent[p] !== p) p = parent[p];
    let c = x;
    while (c !== p) {
      const n = parent[c];
      parent[c] = p;
      c = n;
    }
    return p;
  };
  const unite = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  const buckets = new Map<string, number[]>();
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const kx = Math.round(p.lng / CELL);
    const ky = Math.round(p.lat / CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const key = `${kx + dx}:${ky + dy}`;
        const list = buckets.get(key);
        if (list) {
          for (const j of list) {
            if (haversineMeters(p, points[j]) <= JOIN_M) unite(i, j);
          }
        }
      }
    }
    const home = `${kx}:${ky}`;
    const homeList = buckets.get(home);
    if (homeList) homeList.push(i);
    else buckets.set(home, [i]);
  }

  // Representative coords = average of cluster
  const clusterSum = new Map<number, { lat: number; lng: number; n: number }>();
  for (let i = 0; i < points.length; i++) {
    const r = find(i);
    const s = clusterSum.get(r) ?? { lat: 0, lng: 0, n: 0 };
    s.lat += points[i].lat;
    s.lng += points[i].lng;
    s.n += 1;
    clusterSum.set(r, s);
  }

  const graph: Graph = {
    nodes: new Map(),
    adj: new Map(),
    componentSize: new Map(),
  };
  const idOf = (root: number): NodeId => {
    const id = String(root);
    if (!graph.nodes.has(id)) {
      const s = clusterSum.get(root)!;
      graph.nodes.set(id, { lat: s.lat / s.n, lng: s.lng / s.n });
    }
    return id;
  };

  const addEdge = (a: NodeId, b: NodeId, along: ParcelLatLng[], meters: number) => {
    if (a === b || !(meters > 0)) return;
    if (!graph.adj.has(a)) graph.adj.set(a, []);
    if (!graph.adj.has(b)) graph.adj.set(b, []);
    graph.adj.get(a)!.push({ to: b, meters, along });
    graph.adj.get(b)!.push({
      to: a,
      meters,
      along: [...along].reverse(),
    });
  };

  for (const e of rawEdges) {
    const a = idOf(find(e.a));
    const b = idOf(find(e.b));
    addEdge(a, b, e.along, e.meters);
  }

  // Bridge nearby components: connect roots that sit within JOIN_M but stayed apart
  // (handles gaps slightly over weld threshold via edge rather than identity)
  const roots = [...graph.nodes.keys()];
  const rootBuckets = new Map<string, string[]>();
  for (const id of roots) {
    const p = graph.nodes.get(id)!;
    const key = cellKey(p.lat, p.lng);
    const list = rootBuckets.get(key) ?? [];
    list.push(id);
    rootBuckets.set(key, list);
  }
  for (const id of roots) {
    const p = graph.nodes.get(id)!;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = rootBuckets.get(cellKey(p.lat, p.lng, dx, dy));
        if (!list) continue;
        for (const other of list) {
          if (other <= id) continue;
          const q = graph.nodes.get(other)!;
          const d = haversineMeters(p, q);
          if (d > 0 && d <= JOIN_M) addEdge(id, other, [p, q], d);
        }
      }
    }
  }

  // Precompute connected-component sizes once
  const seen = new Set<NodeId>();
  for (const start of graph.nodes.keys()) {
    if (seen.has(start)) continue;
    const stack = [start];
    const comp: NodeId[] = [];
    seen.add(start);
    while (stack.length) {
      const u = stack.pop()!;
      comp.push(u);
      for (const e of graph.adj.get(u) ?? []) {
        if (!seen.has(e.to)) {
          seen.add(e.to);
          stack.push(e.to);
        }
      }
    }
    for (const id of comp) graph.componentSize.set(id, comp.length);
  }

  return graph;
}

/**
 * Snap to the nearest useful road node: prefer a well-connected junction
 * over a tiny disconnected stub that happens to sit closer to the parcel.
 */
function nearestNode(
  graph: Graph,
  point: ParcelLatLng,
  maxMeters = 280,
): { id: NodeId; dist: number } | null {
  const candidates: Array<{ id: NodeId; dist: number }> = [];
  for (const [id, p] of graph.nodes) {
    const d = haversineMeters(point, p);
    if (d <= maxMeters) candidates.push({ id, dist: d });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.dist - b.dist);

  let best = candidates[0];
  let bestScore = Number.POSITIVE_INFINITY;
  for (const c of candidates.slice(0, 24)) {
    const size = graph.componentSize.get(c.id) ?? 1;
    const score = c.dist + (size < 20 ? 400 : size < 200 ? 80 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/**
 * Dijkstra shortest path by road meters on the local centerline graph.
 */
export function shortestLocalRoadRoute(
  graph: Graph,
  origin: ParcelLatLng,
  destination: ParcelLatLng,
): RouteOption | null {
  if (!graph.nodes.size) return null;

  const start = nearestNode(graph, origin);
  const end = nearestNode(graph, destination);
  if (!start || !end) return null;

  if (start.id === end.id) {
    const a = graph.nodes.get(start.id)!;
    const path = [
      { lat: origin.lat, lng: origin.lng },
      a,
      { lat: destination.lat, lng: destination.lng },
    ];
    const distanceMeters = lineLength(path);
    return {
      id: 'primary',
      label: 'Primary (shortest)',
      path,
      distanceMeters,
      durationSeconds: estimateDrivingSeconds(distanceMeters),
      roadNames: [],
    };
  }

  const dist = new Map<NodeId, number>();
  const prev = new Map<NodeId, { from: NodeId; along: ParcelLatLng[] }>();
  const pq: Array<{ id: NodeId; d: number }> = [];

  dist.set(start.id, 0);
  pq.push({ id: start.id, d: 0 });

  while (pq.length) {
    let bestI = 0;
    for (let i = 1; i < pq.length; i++) {
      if (pq[i].d < pq[bestI].d) bestI = i;
    }
    const { id: u, d: du } = pq.splice(bestI, 1)[0];
    if (du !== dist.get(u)) continue;
    if (u === end.id) break;

    for (const edge of graph.adj.get(u) ?? []) {
      const nd = du + edge.meters;
      if (nd < (dist.get(edge.to) ?? Number.POSITIVE_INFINITY)) {
        dist.set(edge.to, nd);
        prev.set(edge.to, { from: u, along: edge.along });
        pq.push({ id: edge.to, d: nd });
      }
    }
  }

  if (!dist.has(end.id)) return null;

  const segments: ParcelLatLng[][] = [];
  let cur: NodeId | undefined = end.id;
  while (cur && cur !== start.id) {
    const step = prev.get(cur);
    if (!step) break;
    segments.push(step.along);
    cur = step.from;
  }
  segments.reverse();

  const path: ParcelLatLng[] = [{ lat: origin.lat, lng: origin.lng }];
  for (const seg of segments) {
    for (const p of seg) {
      const last = path[path.length - 1];
      if (
        !last ||
        Math.abs(last.lat - p.lat) > 1e-9 ||
        Math.abs(last.lng - p.lng) > 1e-9
      ) {
        path.push(p);
      }
    }
  }
  path.push({ lat: destination.lat, lng: destination.lng });
  if (path.length < 2) return null;

  const distanceMeters =
    dist.get(end.id)! + start.dist + end.dist;

  return {
    id: 'primary',
    label: 'Primary (shortest)',
    path,
    distanceMeters,
    durationSeconds: estimateDrivingSeconds(distanceMeters),
    roadNames: [],
  };
}

let cachedKey = '';
let cachedGraph: Graph | null = null;

export function getRoadGraph(roadsFC: GeoJSON.FeatureCollection): Graph {
  const key = `v2-${JOIN_M}-${roadsFC.features.length}`;
  if (cachedGraph && cachedKey === key) return cachedGraph;
  cachedGraph = buildRoadGraph(roadsFC);
  cachedKey = key;
  return cachedGraph;
}
