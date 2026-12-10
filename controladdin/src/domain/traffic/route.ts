import type { Tile } from '../layout/grid';

export interface Point {
    readonly x: number;
    readonly y: number;
}

export interface RouteSample {
    readonly position: Point;
    readonly heading: number;
}

export const LANE_OFFSET = 0.18;

export class Route {
    readonly points: readonly Point[];
    readonly length: number;
    readonly #cumulative: readonly number[];

    constructor(points: readonly Point[]) {
        if (points.length < 2) {
            throw new Error('A route needs at least two points.');
        }
        this.points = points;
        const cumulative = [0];
        for (let index = 1; index < points.length; index++) {
            cumulative.push(
                (cumulative[index - 1] ?? 0) + distance(pointAt(points, index - 1), pointAt(points, index)),
            );
        }
        this.#cumulative = cumulative;
        this.length = cumulative[cumulative.length - 1] ?? 0;
    }

    sample(travelled: number): RouteSample {
        const target = Math.min(Math.max(travelled, 0), this.length);
        let segment = 1;
        while (segment < this.points.length - 1 && (this.#cumulative[segment] ?? 0) < target) {
            segment++;
        }
        const start = pointAt(this.points, segment - 1);
        const end = pointAt(this.points, segment);
        const startDistance = this.#cumulative[segment - 1] ?? 0;
        const segmentLength = (this.#cumulative[segment] ?? 0) - startDistance;
        const t = segmentLength === 0 ? 0 : (target - startDistance) / segmentLength;
        return {
            position: { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t },
            heading: Math.atan2(end.x - start.x, end.y - start.y),
        };
    }
}

export function routeThroughTiles(tiles: readonly Tile[], laneOffset = LANE_OFFSET): Route {
    return new Route(offsetPolyline(simplify(tiles), laneOffset));
}

function simplify(tiles: readonly Point[]): Point[] {
    const result: Point[] = [];
    for (const tile of tiles) {
        const last = result[result.length - 1];
        const beforeLast = result[result.length - 2];
        if (last?.x === tile.x && last.y === tile.y) {
            continue;
        }
        if (last !== undefined && beforeLast !== undefined && isCollinear(beforeLast, last, tile)) {
            result[result.length - 1] = tile;
        } else {
            result.push(tile);
        }
    }
    return result;
}

function offsetPolyline(points: readonly Point[], offset: number): Point[] {
    const result: Point[] = [];
    for (let index = 0; index < points.length; index++) {
        const point = pointAt(points, index);
        const incoming = index > 0 ? rightNormal(pointAt(points, index - 1), point) : undefined;
        const outgoing = index < points.length - 1 ? rightNormal(point, pointAt(points, index + 1)) : undefined;
        if (incoming !== undefined && outgoing !== undefined && isOpposite(incoming, outgoing)) {
            result.push(shift(point, incoming, offset), shift(point, outgoing, offset));
            continue;
        }
        const normal = combine(incoming, outgoing);
        result.push(shift(point, normal, offset));
    }
    return result;
}

function rightNormal(from: Point, to: Point): Point {
    const length = distance(from, to);
    return length === 0 ? { x: 0, y: 0 } : { x: -(to.y - from.y) / length, y: (to.x - from.x) / length };
}

function combine(a: Point | undefined, b: Point | undefined): Point {
    if (a === undefined) {
        return b ?? { x: 0, y: 0 };
    }
    if (b === undefined) {
        return a;
    }
    return { x: a.x + b.x, y: a.y + b.y };
}

function isOpposite(a: Point, b: Point): boolean {
    return a.x === -b.x && a.y === -b.y;
}

function shift(point: Point, normal: Point, offset: number): Point {
    return { x: point.x + normal.x * offset, y: point.y + normal.y * offset };
}

function isCollinear(a: Point, b: Point, c: Point): boolean {
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
    return cross === 0 && dot > 0;
}

function distance(a: Point, b: Point): number {
    return Math.hypot(b.x - a.x, b.y - a.y);
}

function pointAt(points: readonly Point[], index: number): Point {
    const point = points[index];
    if (point === undefined) {
        throw new RangeError(`Route point ${index} is out of range.`);
    }
    return point;
}
