import { describe, expect, it } from 'vitest';
import type { CityEntity, EntityKind } from '../../src/contracts/dto';
import { buildCityLayout } from '../../src/domain/layout/city-layout';
import { isRoadTile } from '../../src/domain/layout/grid';
import { RoadGraph } from '../../src/domain/roads/road-graph';

function entity(kind: EntityKind, index: number): CityEntity {
    return {
        kind,
        id: `${kind}-${String(index).padStart(4, '0')}`,
        no: `${kind.slice(0, 3).toUpperCase()}${index}`,
        name: `${kind} ${index}`,
        createdAt: new Date(Date.UTC(2020, 0, 1 + index)).toISOString(),
    };
}

function company(customers: number, vendors: number, locations: number): CityEntity[] {
    return [
        entity('Company', 0),
        ...Array.from({ length: customers }, (_, index) => entity('Customer', index)),
        ...Array.from({ length: vendors }, (_, index) => entity('Vendor', index)),
        ...Array.from({ length: locations }, (_, index) => entity('Location', index)),
    ];
}

describe('buildCityLayout', () => {
    it('places every entity on its own non-road lot', () => {
        const layout = buildCityLayout(company(120, 30, 5));
        const tiles = layout.plots.map(plot => `${plot.lot.tile.x},${plot.lot.tile.y}`);

        expect(layout.plots).toHaveLength(156);
        expect(new Set(tiles).size).toBe(tiles.length);
        expect(layout.plots.every(plot => !isRoadTile(plot.lot.tile))).toBe(true);
    });

    it('gives every lot an access tile on a connected road network', () => {
        const layout = buildCityLayout(company(60, 20, 4));
        const roads = new RoadGraph(layout.roads);
        const [first, ...others] = layout.plots;

        expect(first).toBeDefined();
        for (const plot of others) {
            expect(roads.findPath(first?.lot.access ?? plot.lot.access, plot.lot.access)).toBeDefined();
        }
    });

    it('puts the town hall in the centre block and districts in their sectors', () => {
        const layout = buildCityLayout(company(40, 10, 3));
        const townHall = layout.plots.find(plot => plot.entity.kind === 'Company');
        const vendors = layout.plots.filter(plot => plot.entity.kind === 'Vendor');
        const customers = layout.plots.filter(plot => plot.entity.kind === 'Customer');

        expect(townHall?.lot.tile).toStrictEqual({ x: 1, y: 1 });
        expect(vendors.every(plot => plot.lot.district === 'Industrial' && plot.lot.tile.x < 0)).toBe(true);
        expect(customers.every(plot => plot.lot.district === 'Commercial' && plot.lot.tile.x > 0)).toBe(true);
    });

    it('keeps existing plots stable when newer entities are added', () => {
        const before = buildCityLayout(company(30, 5, 2));
        const after = buildCityLayout([...company(30, 5, 2), entity('Customer', 500)]);
        const position = (layout: typeof before, id: string): unknown =>
            layout.plots.find(plot => plot.entity.id === id)?.lot.tile;

        for (const plot of before.plots) {
            expect(position(after, plot.entity.id)).toStrictEqual(plot.lot.tile);
        }
    });

    it('is independent of the input order', () => {
        const entities = company(25, 6, 2);
        const shuffled = [...entities].reverse();

        expect(
            buildCityLayout(shuffled)
                .plots.map(plot => plot.entity.id)
                .sort(),
        ).toStrictEqual(
            buildCityLayout(entities)
                .plots.map(plot => plot.entity.id)
                .sort(),
        );
        expect(buildCityLayout(shuffled).plots.map(plot => plot.lot.tile)).toStrictEqual(
            buildCityLayout(entities).plots.map(plot => plot.lot.tile),
        );
    });
});
