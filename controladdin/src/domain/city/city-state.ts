import type { CityEntity, EntityKind, EntityRef } from '../../contracts/dto';
import { buildCityLayout, entityKey, type CityLayout, type Plot } from '../layout/city-layout';
import { tileKey, type Tile } from '../layout/grid';
import { RoadGraph } from '../roads/road-graph';

const ROUTE_CACHE_SIZE = 2048;
const INFRASTRUCTURE_CREATED_AT = '1900-01-01T00:00:00.000Z';

const INFRASTRUCTURE: readonly Pick<CityEntity, 'kind' | 'no' | 'name'>[] = [
    { kind: 'Company', no: 'COMPANY', name: 'Town Hall' },
    { kind: 'PostOffice', no: 'POST', name: 'Post Office' },
    { kind: 'PowerStation', no: 'POWER', name: 'Power Station' },
    { kind: 'RecyclingCenter', no: 'RECYCLING', name: 'Recycling Center' },
    { kind: 'CargoTerminal', no: 'CARGO', name: 'Cargo Terminal' },
];

function withInfrastructure(entities: readonly CityEntity[]): CityEntity[] {
    const kinds = new Set(entities.map(entity => entity.kind));
    const missing = INFRASTRUCTURE.filter(item => !kinds.has(item.kind)).map(item => ({
        ...item,
        id: `infrastructure-${item.no.toLowerCase()}`,
        createdAt: INFRASTRUCTURE_CREATED_AT,
    }));
    return [...missing, ...entities];
}

export class CityState {
    readonly layout: CityLayout;
    readonly roads: RoadGraph;
    readonly #byKey = new Map<string, Plot>();
    readonly #byNo = new Map<string, Plot>();
    readonly #byTile = new Map<number, Plot>();
    readonly #firstOfKind = new Map<EntityKind, Plot>();
    readonly #routes = new Map<string, Tile[] | undefined>();

    constructor(entities: readonly CityEntity[]) {
        this.layout = buildCityLayout(withInfrastructure(entities));
        this.roads = new RoadGraph(this.layout.roads);
        for (const plot of this.layout.plots) {
            this.#byKey.set(entityKey(plot.entity), plot);
            this.#byNo.set(`${plot.entity.kind}#${plot.entity.no}`, plot);
            this.#byTile.set(tileKey(plot.lot.tile), plot);
            if (!this.#firstOfKind.has(plot.entity.kind)) {
                this.#firstOfKind.set(plot.entity.kind, plot);
            }
        }
    }

    get plots(): readonly Plot[] {
        return this.layout.plots;
    }

    resolve(ref: EntityRef | undefined, fallbackKind: EntityKind): Plot | undefined {
        const exact = ref === undefined ? undefined : this.#find(ref);
        return exact ?? this.#firstOfKind.get(ref?.kind ?? fallbackKind) ?? this.#firstOfKind.get('Company');
    }

    plotAt(tile: Tile): Plot | undefined {
        return this.#byTile.get(tileKey(tile));
    }

    findRoute(from: Tile, to: Tile): readonly Tile[] | undefined {
        const key = `${tileKey(from)}>${tileKey(to)}`;
        if (!this.#routes.has(key)) {
            this.#routes.set(key, this.roads.findPath(from, to));
            if (this.#routes.size > ROUTE_CACHE_SIZE) {
                const oldest = this.#routes.keys().next();
                if (oldest.done !== true) {
                    this.#routes.delete(oldest.value);
                }
            }
        }
        return this.#routes.get(key);
    }

    #find(ref: EntityRef): Plot | undefined {
        return this.#byKey.get(entityKey(ref)) ?? this.#byNo.get(`${ref.kind}#${ref.no}`);
    }
}
