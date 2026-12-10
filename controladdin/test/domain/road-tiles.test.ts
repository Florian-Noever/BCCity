import { describe, expect, it } from 'vitest';
import { DIRECTIONS, turnCounterClockwise, type Direction, type Tile } from '../../src/domain/layout/grid';
import { autotileRoads, roadPlacement, type RoadPiece } from '../../src/domain/roads/road-tiles';

const KENNEY_OPENINGS: Readonly<Record<RoadPiece, readonly Direction[]>> = {
    Straight: ['West', 'East'],
    Bend: ['West', 'South'],
    Junction: ['West', 'East', 'South'],
    Crossroad: ['North', 'East', 'South', 'West'],
    End: ['East'],
};

function turned(openings: readonly Direction[], quarterTurns: number): Set<Direction> {
    let result = [...openings];
    for (let turn = 0; turn < quarterTurns; turn++) {
        result = result.map(turnCounterClockwise);
    }
    return new Set(result);
}

const OPENING_SETS = Array.from({ length: 15 }, (_, index) => ({
    openings: DIRECTIONS.filter((_direction, bit) => ((index + 1) & (1 << bit)) !== 0),
}));

describe('roadPlacement', () => {
    it.each(OPENING_SETS)('turns a road piece so that it opens to $openings', ({ openings }) => {
        const placement = roadPlacement(openings);

        expect(turned(KENNEY_OPENINGS[placement.piece], placement.quarterTurns)).toStrictEqual(new Set(openings));
    });

    it('uses straight pieces for through roads', () => {
        expect(roadPlacement(['North', 'South'])).toStrictEqual({ piece: 'Straight', quarterTurns: 1 });
    });

    it('falls back to a crossroad for an isolated tile', () => {
        expect(roadPlacement([])).toStrictEqual({ piece: 'Crossroad', quarterTurns: 0 });
    });
});

describe('autotileRoads', () => {
    it('derives each piece from the neighbouring road tiles', () => {
        const plus: Tile[] = [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 },
        ];

        expect(autotileRoads(plus)).toStrictEqual([
            { tile: { x: 0, y: 0 }, piece: 'Crossroad', quarterTurns: 0 },
            { tile: { x: 1, y: 0 }, piece: 'End', quarterTurns: 2 },
            { tile: { x: -1, y: 0 }, piece: 'End', quarterTurns: 0 },
            { tile: { x: 0, y: 1 }, piece: 'End', quarterTurns: 1 },
            { tile: { x: 0, y: -1 }, piece: 'End', quarterTurns: 3 },
        ]);
    });
});
