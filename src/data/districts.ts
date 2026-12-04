// Neon Harbour — a fictional neon port city. Four original districts.
// Nothing here is a real place, and nothing is borrowed from any other game.

export interface District {
  id: string;
  name: string;
  tagline: string;
  /** Centre of the district in world coordinates. */
  cx: number;
  cy: number;
  /** Roof / accent palette used for buildings in this district. */
  palette: number[];
  glow: string;
}

export const WORLD_W = 3200;
export const WORLD_H = 2400;
export const ROAD_SPACING = 400;
export const ROAD_WIDTH = 150;

export const DISTRICTS: District[] = [
  {
    id: 'coral-quay',
    name: 'Coral Quay',
    tagline: 'The docks — salt air, cranes, and fish crates at dawn.',
    cx: 800,
    cy: 600,
    palette: [0x2a4d6e, 0x35597f, 0x1f3a52, 0x3d6b8f],
    glow: '#38bdf8',
  },
  {
    id: 'lantern-market',
    name: 'Lantern Market',
    tagline: 'Night market — food stalls, neon signs, always hungry.',
    cx: 2400,
    cy: 600,
    palette: [0x6e2a4d, 0x7f3559, 0x52203a, 0x8f3d6b],
    glow: '#ff2d78',
  },
  {
    id: 'foundry-row',
    name: 'Foundry Row',
    tagline: 'Workshops and warehouses — forklifts, sparks, shortcuts.',
    cx: 800,
    cy: 1800,
    palette: [0x4d4a2a, 0x5f5a35, 0x3a3720, 0x6b653d],
    glow: '#ffd166',
  },
  {
    id: 'gull-point',
    name: 'Gull Point',
    tagline: 'The quiet end of town — apartments, parks, sea breeze.',
    cx: 2400,
    cy: 1800,
    palette: [0x2a6e4d, 0x355f7f, 0x1f523a, 0x3d8f6b],
    glow: '#7cfc00',
  },
];

export function districtAt(x: number, y: number): District {
  const midX = WORLD_W / 2;
  const midY = WORLD_H / 2;
  if (x < midX && y < midY) return DISTRICTS[0];
  if (x >= midX && y < midY) return DISTRICTS[1];
  if (x < midX && y >= midY) return DISTRICTS[2];
  return DISTRICTS[3];
}

/** Named landmarks placed on road intersections — pickup / drop-off points. */
export interface Landmark {
  id: string;
  name: string;
  x: number;
  y: number;
  district: string;
}

export const LANDMARKS: Landmark[] = [
  { id: 'dock-gate', name: 'Dock Gate 7', x: 600, y: 600, district: 'coral-quay' },
  { id: 'fish-hall', name: 'Fish Hall', x: 1000, y: 200, district: 'coral-quay' },
  { id: 'crane-yard', name: 'Crane Yard', x: 200, y: 1000, district: 'coral-quay' },
  { id: 'ferry-pier', name: 'Ferry Pier', x: 1400, y: 200, district: 'coral-quay' },
  { id: 'noodle-alley', name: 'Noodle Alley', x: 2200, y: 600, district: 'lantern-market' },
  { id: 'lantern-square', name: 'Lantern Square', x: 2600, y: 200, district: 'lantern-market' },
  { id: 'spice-stall', name: 'Spice Stall Row', x: 3000, y: 1000, district: 'lantern-market' },
  { id: 'tea-house', name: 'Tea House', x: 1800, y: 1000, district: 'lantern-market' },
  { id: 'weld-shop', name: 'Weld Shop', x: 600, y: 1800, district: 'foundry-row' },
  { id: 'parts-depot', name: 'Parts Depot', x: 1000, y: 2200, district: 'foundry-row' },
  { id: 'old-factory', name: 'Old Factory', x: 200, y: 1400, district: 'foundry-row' },
  { id: 'scrap-yard', name: 'Scrap Yard', x: 1400, y: 2200, district: 'foundry-row' },
  { id: 'gull-park', name: 'Gull Park', x: 2200, y: 1800, district: 'gull-point' },
  { id: 'seaview-flats', name: 'Seaview Flats', x: 2600, y: 2200, district: 'gull-point' },
  { id: 'library', name: 'Harbour Library', x: 3000, y: 1400, district: 'gull-point' },
  { id: 'clinic', name: 'Gull Clinic', x: 1800, y: 1400, district: 'gull-point' },
  { id: 'central-plaza', name: 'Central Plaza', x: 1400, y: 1000, district: 'lantern-market' },
  { id: 'harbour-bridge', name: 'Harbour Bridge', x: 1800, y: 600, district: 'coral-quay' },
];

export function landmarkById(id: string): Landmark {
  return LANDMARKS.find((l) => l.id === id) ?? LANDMARKS[0];
}
