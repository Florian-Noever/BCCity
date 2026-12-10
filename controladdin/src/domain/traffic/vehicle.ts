import type { CityEvent } from '../../contracts/dto';
import type { VehicleKind } from './operation-visuals';
import type { Route, RouteSample } from './route';

export type VehiclePhase = 'Departing' | 'EnRoute' | 'Arriving' | 'Delivered' | 'BrokenDown' | 'Done';

export const PHASE_SECONDS = {
    Departing: 0.8,
    Arriving: 0.8,
    Delivered: 1.2,
    BrokenDown: 10,
} as const;

export interface VehicleInit {
    readonly kind: VehicleKind;
    readonly event: CityEvent;
    readonly route: Route;
    readonly travelSeconds: number;
}

export class Vehicle {
    readonly id: string;
    readonly kind: VehicleKind;
    readonly event: CityEvent;
    readonly route: Route;
    readonly speed: number;
    readonly #breakdownAt: number | undefined;
    #phase: VehiclePhase = 'Departing';
    #elapsed = 0;
    #travelled = 0;

    constructor(init: VehicleInit) {
        this.id = init.event.id;
        this.kind = init.kind;
        this.event = init.event;
        this.route = init.route;
        this.speed = init.route.length / Math.max(init.travelSeconds, 0.1);
        this.#breakdownAt = init.event.status === 'Failed' ? init.route.length * 0.55 : undefined;
    }

    get phase(): VehiclePhase {
        return this.#phase;
    }

    get phaseProgress(): number {
        switch (this.#phase) {
            case 'Departing':
            case 'Arriving':
            case 'Delivered':
            case 'BrokenDown':
                return Math.min(this.#elapsed / PHASE_SECONDS[this.#phase], 1);
            case 'EnRoute':
                return this.route.length === 0 ? 1 : this.#travelled / this.route.length;
            case 'Done':
                return 1;
        }
    }

    get isDone(): boolean {
        return this.#phase === 'Done';
    }

    sample(): RouteSample {
        return this.route.sample(this.#travelled);
    }

    step(deltaSeconds: number): void {
        this.#elapsed += deltaSeconds;
        switch (this.#phase) {
            case 'Departing':
                this.#advanceAfter(PHASE_SECONDS.Departing, 'EnRoute');
                break;
            case 'EnRoute':
                this.#drive(deltaSeconds);
                break;
            case 'Arriving':
                this.#advanceAfter(PHASE_SECONDS.Arriving, 'Delivered');
                break;
            case 'Delivered':
                this.#advanceAfter(PHASE_SECONDS.Delivered, 'Done');
                break;
            case 'BrokenDown':
                this.#advanceAfter(PHASE_SECONDS.BrokenDown, 'Done');
                break;
            case 'Done':
                break;
        }
    }

    #drive(deltaSeconds: number): void {
        this.#travelled += this.speed * deltaSeconds;
        if (this.#breakdownAt !== undefined && this.#travelled >= this.#breakdownAt) {
            this.#travelled = this.#breakdownAt;
            this.#enter('BrokenDown');
        } else if (this.#travelled >= this.route.length) {
            this.#travelled = this.route.length;
            this.#enter('Arriving');
        }
    }

    #advanceAfter(seconds: number, next: VehiclePhase): void {
        if (this.#elapsed >= seconds) {
            this.#enter(next);
        }
    }

    #enter(phase: VehiclePhase): void {
        this.#phase = phase;
        this.#elapsed = 0;
    }
}
