import { manhattan, tileFromKey, tileKey, type Tile } from '../layout/grid';
import { MinHeap } from './min-heap';

const NEIGHBOUR_OFFSETS: readonly Tile[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
];

export class RoadGraph {
    readonly #tiles: ReadonlySet<number>;
    readonly #closed = new Set<number>();

    constructor(tiles: Iterable<Tile>) {
        this.#tiles = new Set([...tiles].map(tileKey));
    }

    has(tile: Tile): boolean {
        return this.#tiles.has(tileKey(tile));
    }

    close(tile: Tile): void {
        this.#closed.add(tileKey(tile));
    }

    open(tile: Tile): void {
        this.#closed.delete(tileKey(tile));
    }

    isPassable(tile: Tile): boolean {
        const key = tileKey(tile);
        return this.#tiles.has(key) && !this.#closed.has(key);
    }

    neighbours(tile: Tile): Tile[] {
        return NEIGHBOUR_OFFSETS.map(offset => ({ x: tile.x + offset.x, y: tile.y + offset.y })).filter(next =>
            this.isPassable(next),
        );
    }

    findPath(from: Tile, to: Tile): Tile[] | undefined {
        if (!this.isPassable(from) || !this.isPassable(to)) {
            return undefined;
        }

        const goal = tileKey(to);
        const cameFrom = new Map<number, number>();
        const cost = new Map<number, number>([[tileKey(from), 0]]);
        const frontier = new MinHeap<Tile>();
        frontier.push(from, manhattan(from, to));

        for (let current = frontier.pop(); current !== undefined; current = frontier.pop()) {
            const currentKey = tileKey(current);
            if (currentKey === goal) {
                return reconstruct(cameFrom, currentKey);
            }
            const currentCost = cost.get(currentKey) ?? Number.POSITIVE_INFINITY;
            for (const next of this.neighbours(current)) {
                const nextKey = tileKey(next);
                const nextCost = currentCost + 1;
                if (nextCost < (cost.get(nextKey) ?? Number.POSITIVE_INFINITY)) {
                    cost.set(nextKey, nextCost);
                    cameFrom.set(nextKey, currentKey);
                    frontier.push(next, nextCost + manhattan(next, to));
                }
            }
        }
        return undefined;
    }
}

function reconstruct(cameFrom: ReadonlyMap<number, number>, goal: number): Tile[] {
    const path = [tileFromKey(goal)];
    for (let key = cameFrom.get(goal); key !== undefined; key = cameFrom.get(key)) {
        path.push(tileFromKey(key));
    }
    return path.reverse();
}
