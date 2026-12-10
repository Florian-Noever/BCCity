import type { CityEntity } from '../../contracts/dto';
import { DISTRICTS, blockBelongsTo, districtOf, districtOrder, type District } from './districts';
import { BLOCK_PITCH, LOTS_PER_BLOCK_SIDE, isRoadTile, type Direction, type Tile } from './grid';

export interface Lot {
    readonly tile: Tile;
    readonly access: Tile;
    readonly facing: Direction;
    readonly district: District;
}

export interface Plot {
    readonly entity: CityEntity;
    readonly lot: Lot;
}

export interface CityLayout {
    readonly plots: readonly Plot[];
    readonly roads: readonly Tile[];
    readonly parks: readonly Tile[];
    readonly rings: number;
    readonly center: Tile;
}

interface Block {
    readonly bx: number;
    readonly by: number;
    readonly ring: number;
    readonly angle: number;
}

const LOTS_PER_BLOCK = LOTS_PER_BLOCK_SIDE * LOTS_PER_BLOCK_SIDE;
const MAX_RINGS = 64;

export function entityKey(entity: Pick<CityEntity, 'kind' | 'id'>): string {
    return `${entity.kind}:${entity.id}`;
}

function blocksInRing(ring: number): Block[] {
    if (ring === 0) {
        return [{ bx: 0, by: 0, ring: 0, angle: 0 }];
    }
    const blocks: Block[] = [];
    for (let bx = -ring; bx <= ring; bx++) {
        for (let by = -ring; by <= ring; by++) {
            if (Math.max(Math.abs(bx), Math.abs(by)) === ring) {
                blocks.push({ bx, by, ring, angle: (Math.atan2(by, bx) * 180) / Math.PI });
            }
        }
    }
    return blocks.sort((a, b) => normalizeAngle(a.angle) - normalizeAngle(b.angle));
}

function normalizeAngle(angle: number): number {
    return angle < 0 ? angle + 360 : angle;
}

function lotsInBlock(block: Block, district: District): Lot[] {
    const lots: Lot[] = [];
    for (let ly = 0; ly < LOTS_PER_BLOCK_SIDE; ly++) {
        for (let lx = 0; lx < LOTS_PER_BLOCK_SIDE; lx++) {
            const tile = { x: block.bx * BLOCK_PITCH + 1 + lx, y: block.by * BLOCK_PITCH + 1 + ly };
            const facesNorth = ly === 0;
            lots.push({
                tile,
                access: { x: tile.x, y: facesNorth ? tile.y - 1 : tile.y + 1 },
                facing: facesNorth ? 'North' : 'South',
                district,
            });
        }
    }
    return lots;
}

function civicRingsFor(civicCount: number): number {
    let rings = 0;
    let capacity = LOTS_PER_BLOCK;
    while (capacity < civicCount && rings < MAX_RINGS) {
        rings++;
        capacity += blocksInRing(rings).length * LOTS_PER_BLOCK;
    }
    return Math.max(1, rings);
}

function compareEntities(a: CityEntity, b: CityEntity): number {
    const byOrder = districtOrder(a.kind) - districtOrder(b.kind);
    if (byOrder !== 0) {
        return byOrder;
    }
    const byCreation = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    if (byCreation !== 0 && !Number.isNaN(byCreation)) {
        return byCreation;
    }
    if (a.id === b.id) {
        return 0;
    }
    return a.id < b.id ? -1 : 1;
}

function placeDistrict(district: District, entities: readonly CityEntity[], civicRings: number): Plot[] {
    const plots: Plot[] = [];
    const queue = [...entities].sort(compareEntities);
    for (let ring = 0; ring <= MAX_RINGS && plots.length < queue.length; ring++) {
        for (const block of blocksInRing(ring)) {
            if (!blockBelongsTo(district, block.ring, block.angle, civicRings)) {
                continue;
            }
            for (const lot of lotsInBlock(block, district)) {
                const entity = queue[plots.length];
                if (entity === undefined) {
                    return plots;
                }
                plots.push({ entity, lot });
            }
        }
    }
    return plots;
}

function ringOfTile(tile: Tile): number {
    const bx = Math.floor((tile.x - 1) / BLOCK_PITCH);
    const by = Math.floor((tile.y - 1) / BLOCK_PITCH);
    return Math.max(Math.abs(bx), Math.abs(by));
}

export function buildCityLayout(entities: readonly CityEntity[]): CityLayout {
    const byDistrict = new Map<District, CityEntity[]>(DISTRICTS.map(district => [district, []]));
    for (const entity of entities) {
        byDistrict.get(districtOf(entity.kind))?.push(entity);
    }

    const civicRings = civicRingsFor(byDistrict.get('Civic')?.length ?? 0);
    const plots = DISTRICTS.flatMap(district => placeDistrict(district, byDistrict.get(district) ?? [], civicRings));
    const rings = Math.max(civicRings, ...plots.map(plot => ringOfTile(plot.lot.tile)));

    const occupied = new Set(plots.map(plot => `${plot.lot.tile.x},${plot.lot.tile.y}`));
    const roads: Tile[] = [];
    const parks: Tile[] = [];
    const min = -rings * BLOCK_PITCH;
    const max = (rings + 1) * BLOCK_PITCH;
    for (let x = min; x <= max; x++) {
        for (let y = min; y <= max; y++) {
            const tile = { x, y };
            if (isRoadTile(tile)) {
                roads.push(tile);
            } else if (!occupied.has(`${x},${y}`)) {
                parks.push(tile);
            }
        }
    }

    return { plots, roads, parks, rings, center: { x: (min + max) / 2, y: (min + max) / 2 } };
}
