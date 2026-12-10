import type { CityEvent } from '../../contracts/dto';
import { RecentSet } from '../../util/recent-set';
import type { CityState } from '../city/city-state';
import type { Plot } from '../layout/city-layout';
import type { Tile } from '../layout/grid';
import { OPERATION_VISUALS } from './operation-visuals';
import { routeThroughTiles, type Route } from './route';
import { PHASE_SECONDS, Vehicle } from './vehicle';

export interface TrafficOptions {
    readonly minAnimationSeconds: number;
    readonly maxVehicles: number;
    readonly cruiseSpeed?: number;
    readonly maxTravelSeconds?: number;
}

export type DispatchOutcome = 'Spawned' | 'Duplicate' | 'Capped' | 'Unroutable';

const DEFAULT_CRUISE_SPEED = 2.5;
const DEFAULT_MAX_TRAVEL_SECONDS = 24;
const REMEMBERED_EVENTS = 4096;

export class TrafficSimulation {
    readonly #city: CityState;
    readonly #options: Required<TrafficOptions>;
    readonly #vehicles = new Map<string, Vehicle>();
    readonly #seen = new RecentSet<string>(REMEMBERED_EVENTS);
    #capped = 0;

    constructor(city: CityState, options: TrafficOptions) {
        this.#city = city;
        this.#options = {
            cruiseSpeed: DEFAULT_CRUISE_SPEED,
            maxTravelSeconds: DEFAULT_MAX_TRAVEL_SECONDS,
            ...options,
        };
    }

    get vehicles(): Iterable<Vehicle> {
        return this.#vehicles.values();
    }

    get vehicleCount(): number {
        return this.#vehicles.size;
    }

    get cappedCount(): number {
        return this.#capped;
    }

    dispatch(event: CityEvent): DispatchOutcome {
        if (this.#seen.has(event.id)) {
            return 'Duplicate';
        }
        this.#seen.add(event.id);

        if (this.#vehicles.size >= this.#options.maxVehicles && event.status !== 'Failed') {
            this.#capped++;
            return 'Capped';
        }

        const visual = OPERATION_VISUALS[event.operation];
        const from = this.#city.resolve(event.source, visual.from);
        const to = this.#city.resolve(event.destination, visual.to);
        const route = from === undefined || to === undefined ? undefined : this.#routeBetween(from, to);
        if (route === undefined) {
            return 'Unroutable';
        }

        this.#vehicles.set(
            event.id,
            new Vehicle({ kind: visual.vehicle, event, route, travelSeconds: this.#travelSeconds(route) }),
        );
        return 'Spawned';
    }

    step(deltaSeconds: number): void {
        for (const [id, vehicle] of this.#vehicles) {
            vehicle.step(deltaSeconds);
            if (vehicle.isDone) {
                this.#vehicles.delete(id);
            }
        }
    }

    #routeBetween(from: Plot, to: Plot): Route | undefined {
        if (from === to) {
            return this.#loopAround(from);
        }
        const path = this.#city.findRoute(from.lot.access, to.lot.access);
        return path === undefined ? undefined : routeThroughTiles([from.lot.tile, ...path, to.lot.tile]);
    }

    #loopAround(plot: Plot): Route | undefined {
        const access = plot.lot.access;
        const turn = this.#city.roads.neighbours(access)[0];
        if (turn === undefined) {
            return undefined;
        }
        const tiles: Tile[] = [plot.lot.tile, access, turn, access, plot.lot.tile];
        return routeThroughTiles(tiles);
    }

    #travelSeconds(route: Route): number {
        const overhead = PHASE_SECONDS.Departing + PHASE_SECONDS.Arriving + PHASE_SECONDS.Delivered;
        const minimum = Math.max(this.#options.minAnimationSeconds - overhead, 1);
        return Math.min(Math.max(route.length / this.#options.cruiseSpeed, minimum), this.#options.maxTravelSeconds);
    }
}
