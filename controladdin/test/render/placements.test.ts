import { describe, expect, it } from 'vitest';
import { MODEL_IDS } from '../../src/assets/generated/model-manifest';
import { ENTITY_KINDS, type CityEntity } from '../../src/contracts/dto';
import type { Tile } from '../../src/domain/layout/grid';
import type { VehicleKind } from '../../src/domain/traffic/operation-visuals';
import { buildingModel, vehicleModel, vehicleModels } from '../../src/render/model-catalog';
import { outskirtTiles, roadPlacements, sceneryPlacements } from '../../src/render/placements';

const VEHICLE_KINDS: readonly VehicleKind[] = [
    'DeliveryTruck',
    'Flatbed',
    'Courier',
    'Armoured',
    'PostalVan',
    'MaintenanceVan',
    'Forklift',
];

function entity(overrides: Partial<CityEntity> & Pick<CityEntity, 'kind'>): CityEntity {
    return {
        id: 'b3f6e1de-0000-4000-8000-000000000001',
        no: 'NO1',
        name: 'Name',
        createdAt: '2026-01-01',
        ...overrides,
    };
}

describe('buildingModel', () => {
    it.each(ENTITY_KINDS)('gives a %s a bundled model', kind => {
        expect(MODEL_IDS).toContain(buildingModel(entity({ kind })));
    });

    it('grows customers with their revenue', () => {
        expect(buildingModel(entity({ kind: 'Customer' }))).toMatch(/^house-/);
        expect(buildingModel(entity({ kind: 'Customer', revenue: 80_000 }))).toMatch(/^shop-/);
        expect(buildingModel(entity({ kind: 'Customer', revenue: 600_000 }))).toMatch(/^highrise-/);
        expect(buildingModel(entity({ kind: 'Customer', revenue: 4_000_000 }))).toMatch(/^tower-/);
    });

    it('picks the same variant for the same record', () => {
        const vendor = entity({ kind: 'Vendor', id: 'c0ffee00-1111-4222-8333-444455556666' });

        expect(buildingModel(vendor)).toBe(buildingModel({ ...vendor, name: 'Renamed' }));
    });
});

describe('vehicle models', () => {
    it.each(VEHICLE_KINDS)('gives a %s a bundled model', kind => {
        expect(MODEL_IDS).toContain(vehicleModel(kind));
    });

    it('lists each vehicle model once', () => {
        expect(vehicleModels()).toHaveLength(VEHICLE_KINDS.length);
    });
});

describe('placements', () => {
    it('turns road models by quarter turns', () => {
        const roads: Tile[] = [
            { x: 0, y: -1 },
            { x: 0, y: 0 },
            { x: 0, y: 1 },
        ];

        expect(roadPlacements(roads).map(placement => [placement.model, placement.yaw])).toStrictEqual([
            ['road-end', (3 * Math.PI) / 2],
            ['road-straight', Math.PI / 2],
            ['road-end', Math.PI / 2],
        ]);
    });

    it('surrounds the road network with a belt of outskirt tiles', () => {
        const roads: Tile[] = [
            { x: 0, y: 0 },
            { x: 2, y: 2 },
        ];

        expect(outskirtTiles(roads, 1)).toHaveLength(5 * 5 - 3 * 3);
        expect(outskirtTiles([], 1)).toStrictEqual([]);
    });

    it('plants the same scenery for the same tiles, inside each tile', () => {
        const parks = Array.from({ length: 40 }, (_, index) => ({ x: index % 8, y: Math.floor(index / 8) }));
        const scenery = sceneryPlacements(parks, []);

        expect(sceneryPlacements(parks, [])).toStrictEqual(scenery);
        expect(scenery.length).toBeGreaterThan(0);
        for (const placement of scenery) {
            expect(['tree-large', 'tree-small', 'planter']).toContain(placement.model);
            expect(
                parks.some(tile => Math.abs(tile.x - placement.x) < 0.5 && Math.abs(tile.y - placement.z) < 0.5),
            ).toBe(true);
        }
    });
});
