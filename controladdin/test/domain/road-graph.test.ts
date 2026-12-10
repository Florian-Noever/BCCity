import { describe, expect, it } from 'vitest';
import type { Tile } from '../../src/domain/layout/grid';
import { RoadGraph } from '../../src/domain/roads/road-graph';

function grid(size: number): Tile[] {
    return Array.from({ length: size * size }, (_, index) => ({ x: index % size, y: Math.floor(index / size) }));
}

describe('RoadGraph', () => {
    it('finds a shortest path on an open grid', () => {
        const path = new RoadGraph(grid(6)).findPath({ x: 0, y: 0 }, { x: 5, y: 3 });

        expect(path).toHaveLength(9);
        expect(path?.[0]).toStrictEqual({ x: 0, y: 0 });
        expect(path?.at(-1)).toStrictEqual({ x: 5, y: 3 });
    });

    it('detours around closed tiles and reopens them', () => {
        const road = [0, 1, 2, 3, 4].map(x => ({ x, y: 0 }));
        const bypass = [
            { x: 1, y: 1 },
            { x: 2, y: 1 },
            { x: 3, y: 1 },
        ];
        const graph = new RoadGraph([...road, ...bypass]);

        graph.close({ x: 2, y: 0 });
        expect(graph.findPath({ x: 0, y: 0 }, { x: 4, y: 0 })).toContainEqual({ x: 2, y: 1 });

        graph.open({ x: 2, y: 0 });
        expect(graph.findPath({ x: 0, y: 0 }, { x: 4, y: 0 })).toHaveLength(5);
    });

    it('returns undefined when the target is unreachable', () => {
        const graph = new RoadGraph([
            { x: 0, y: 0 },
            { x: 5, y: 5 },
        ]);

        expect(graph.findPath({ x: 0, y: 0 }, { x: 5, y: 5 })).toBeUndefined();
    });
});
