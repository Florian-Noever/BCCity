export interface Tile {
    readonly x: number;
    readonly y: number;
}

export const DIRECTIONS = ['North', 'East', 'South', 'West'] as const;
export type Direction = (typeof DIRECTIONS)[number];

const DIRECTION_OFFSETS: Readonly<Record<Direction, Tile>> = {
    North: { x: 0, y: -1 },
    East: { x: 1, y: 0 },
    South: { x: 0, y: 1 },
    West: { x: -1, y: 0 },
};

const COUNTER_CLOCKWISE: Readonly<Record<Direction, Direction>> = {
    North: 'West',
    West: 'South',
    South: 'East',
    East: 'North',
};

export const LOTS_PER_BLOCK_SIDE = 2;
export const BLOCK_PITCH = LOTS_PER_BLOCK_SIDE + 1;

const KEY_OFFSET = 32768;
const KEY_RANGE = 65536;

export function tileKey(tile: Tile): number {
    return (tile.x + KEY_OFFSET) * KEY_RANGE + (tile.y + KEY_OFFSET);
}

export function tileFromKey(key: number): Tile {
    return { x: Math.floor(key / KEY_RANGE) - KEY_OFFSET, y: (key % KEY_RANGE) - KEY_OFFSET };
}

export function manhattan(a: Tile, b: Tile): number {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function isRoadTile(tile: Tile): boolean {
    return mod(tile.x, BLOCK_PITCH) === 0 || mod(tile.y, BLOCK_PITCH) === 0;
}

export function neighbour(tile: Tile, direction: Direction): Tile {
    const offset = DIRECTION_OFFSETS[direction];
    return { x: tile.x + offset.x, y: tile.y + offset.y };
}

export function turnCounterClockwise(direction: Direction): Direction {
    return COUNTER_CLOCKWISE[direction];
}

export function quarterTurnAngle(quarterTurns: number): number {
    return (quarterTurns * Math.PI) / 2;
}

export function directionAngle(direction: Direction): number {
    switch (direction) {
        case 'North':
            return Math.PI;
        case 'East':
            return Math.PI / 2;
        case 'South':
            return 0;
        case 'West':
            return -Math.PI / 2;
    }
}

function mod(value: number, divisor: number): number {
    return ((value % divisor) + divisor) % divisor;
}
