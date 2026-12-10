import { describe, expect, it } from 'vitest';
import { LANE_OFFSET, Route, routeThroughTiles } from '../../src/domain/traffic/route';

describe('Route', () => {
    it('samples positions and headings along the polyline', () => {
        const route = new Route([
            { x: 0, y: 0 },
            { x: 2, y: 0 },
            { x: 2, y: 2 },
        ]);

        expect(route.length).toBe(4);
        expect(route.sample(1).position).toStrictEqual({ x: 1, y: 0 });
        expect(route.sample(1).heading).toBeCloseTo(Math.PI / 2);
        expect(route.sample(3).position).toStrictEqual({ x: 2, y: 1 });
        expect(route.sample(99).position).toStrictEqual({ x: 2, y: 2 });
    });

    it('drives on the right-hand lane', () => {
        const eastbound = routeThroughTiles([
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 2, y: 0 },
        ]);

        expect(eastbound.points).toStrictEqual([
            { x: 0, y: LANE_OFFSET },
            { x: 2, y: LANE_OFFSET },
        ]);
    });

    it('keeps both lanes of a U-turn instead of collapsing it', () => {
        const route = routeThroughTiles([
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 0, y: 0 },
        ]);

        expect(route.points).toHaveLength(4);
        expect(route.length).toBeGreaterThan(2);
    });

    it('requires at least two points', () => {
        expect(() => new Route([{ x: 0, y: 0 }])).toThrow('A route needs at least two points.');
    });
});
