import { DIRECTIONS, neighbour, tileKey, turnCounterClockwise, type Direction, type Tile } from '../layout/grid';

export const ROAD_PIECES = ['Straight', 'Bend', 'Junction', 'Crossroad', 'End'] as const;
export type RoadPiece = (typeof ROAD_PIECES)[number];

export interface RoadPlacement {
    readonly piece: RoadPiece;
    readonly quarterTurns: number;
}

export interface RoadTile extends RoadPlacement {
    readonly tile: Tile;
}

const UNTURNED_OPENINGS: Readonly<Record<RoadPiece, readonly Direction[]>> = {
    Straight: ['West', 'East'],
    Bend: ['West', 'South'],
    Junction: ['West', 'East', 'South'],
    Crossroad: ['North', 'East', 'South', 'West'],
    End: ['East'],
};

const ISOLATED: RoadPlacement = { piece: 'Crossroad', quarterTurns: 0 };

function openingMask(openings: Iterable<Direction>): number {
    let mask = 0;
    for (const direction of openings) {
        mask |= 1 << DIRECTIONS.indexOf(direction);
    }
    return mask;
}

function placementsByMask(): ReadonlyMap<number, RoadPlacement> {
    const placements = new Map<number, RoadPlacement>();
    for (const piece of ROAD_PIECES) {
        let openings = UNTURNED_OPENINGS[piece];
        for (let quarterTurns = 0; quarterTurns < 4; quarterTurns++) {
            const mask = openingMask(openings);
            if (!placements.has(mask)) {
                placements.set(mask, { piece, quarterTurns });
            }
            openings = openings.map(turnCounterClockwise);
        }
    }
    return placements;
}

const PLACEMENTS = placementsByMask();

export function roadPlacement(openings: Iterable<Direction>): RoadPlacement {
    return PLACEMENTS.get(openingMask(openings)) ?? ISOLATED;
}

export function autotileRoads(roads: readonly Tile[]): RoadTile[] {
    const keys = new Set(roads.map(tileKey));
    return roads.map(tile => ({
        tile,
        ...roadPlacement(DIRECTIONS.filter(direction => keys.has(tileKey(neighbour(tile, direction))))),
    }));
}
