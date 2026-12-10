import type { ModelId } from '../assets/generated/model-manifest';
import type { Plot } from '../domain/layout/city-layout';
import { directionAngle, quarterTurnAngle, tileKey, type Tile } from '../domain/layout/grid';
import { createRandom, type Random } from '../domain/random';
import { autotileRoads } from '../domain/roads/road-tiles';
import { buildingModel, roadModel } from './model-catalog';

export interface ModelPlacement {
    readonly model: ModelId;
    readonly x: number;
    readonly z: number;
    readonly yaw: number;
    readonly scale: number;
}

interface Planting {
    readonly lawnShare: number;
    readonly planterShare: number;
}

const TREES: readonly ModelId[] = ['tree-large', 'tree-small'];
const MAX_TREES_PER_TILE = 3;
const TREE_SPREAD = 0.68;
const PARK_PLANTING: Planting = { lawnShare: 0.3, planterShare: 0.12 };
const FOREST_PLANTING: Planting = { lawnShare: 0.15, planterShare: 0 };

export function roadPlacements(roads: readonly Tile[]): ModelPlacement[] {
    return autotileRoads(roads).map(road => ({
        model: roadModel(road.piece),
        x: road.tile.x,
        z: road.tile.y,
        yaw: quarterTurnAngle(road.quarterTurns),
        scale: 1,
    }));
}

export function buildingPlacements(plots: readonly Plot[]): ModelPlacement[] {
    return plots.map(plot => ({
        model: buildingModel(plot.entity),
        x: plot.lot.tile.x,
        z: plot.lot.tile.y,
        yaw: directionAngle(plot.lot.facing),
        scale: 1,
    }));
}

export function sceneryPlacements(parks: readonly Tile[], outskirts: readonly Tile[]): ModelPlacement[] {
    return [
        ...parks.flatMap(tile => plant(tile, PARK_PLANTING)),
        ...outskirts.flatMap(tile => plant(tile, FOREST_PLANTING)),
    ];
}

export function outskirtTiles(roads: readonly Tile[], width: number): Tile[] {
    if (roads.length === 0) {
        return [];
    }
    let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const tile of roads) {
        minX = Math.min(minX, tile.x);
        maxX = Math.max(maxX, tile.x);
        minY = Math.min(minY, tile.y);
        maxY = Math.max(maxY, tile.y);
    }
    const tiles: Tile[] = [];
    for (let x = minX - width; x <= maxX + width; x++) {
        for (let y = minY - width; y <= maxY + width; y++) {
            if (x < minX || x > maxX || y < minY || y > maxY) {
                tiles.push({ x, y });
            }
        }
    }
    return tiles;
}

function plant(tile: Tile, planting: Planting): ModelPlacement[] {
    const random = createRandom(tileKey(tile));
    const roll = random.next();
    if (roll < planting.lawnShare) {
        return [];
    }
    if (roll < planting.lawnShare + planting.planterShare) {
        return [{ model: 'planter', x: tile.x, z: tile.y, yaw: quarterTurnAngle(random.int(0, 4)), scale: 1 }];
    }
    return Array.from({ length: random.int(1, MAX_TREES_PER_TILE + 1) }, () => tree(tile, random));
}

function tree(tile: Tile, random: Random): ModelPlacement {
    return {
        model: random.pick(TREES),
        x: tile.x + (random.next() - 0.5) * TREE_SPREAD,
        z: tile.y + (random.next() - 0.5) * TREE_SPREAD,
        yaw: random.next() * Math.PI * 2,
        scale: 0.8 + random.next() * 0.4,
    };
}
