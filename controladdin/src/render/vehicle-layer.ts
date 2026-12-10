import { Color, Euler, Matrix4, Quaternion, Vector3, type BatchedMesh, type Material } from 'three';
import type { Vehicle } from '../domain/traffic/vehicle';
import { ModelGeometries } from './model-batch';
import { vehicleModel, vehicleModels } from './model-catalog';
import type { ModelLibrary } from './model-library';
import { BROKEN_DOWN_TINT, NEUTRAL_TINT } from './palette';

const ROAD_SURFACE_HEIGHT = 0.01;
const BROKEN_DOWN_ROLL = 0.35;
const HAZARD_BLINKS_PER_SECOND = 3;

export class VehicleLayer {
    readonly #geometries: ModelGeometries;
    readonly #capacity: number;
    readonly #instanceIds: number[] = [];
    readonly #matrix = new Matrix4();
    readonly #position = new Vector3();
    readonly #rotation = new Quaternion();
    readonly #euler = new Euler();
    readonly #scale = new Vector3();
    readonly #tint = new Color();

    constructor(library: ModelLibrary, material: Material, capacity: number) {
        this.#geometries = new ModelGeometries(library, vehicleModels(), capacity, material);
        this.#capacity = capacity;
        this.mesh.castShadow = true;
    }

    get mesh(): BatchedMesh {
        return this.#geometries.mesh;
    }

    update(vehicles: Iterable<Vehicle>, timeSeconds: number): void {
        let index = 0;
        for (const vehicle of vehicles) {
            if (index >= this.#capacity) {
                break;
            }
            this.#place(this.#instanceAt(index), vehicle, timeSeconds);
            index++;
        }
        for (const instanceId of this.#instanceIds.slice(index)) {
            this.mesh.setVisibleAt(instanceId, false);
        }
    }

    dispose(): void {
        this.mesh.dispose();
    }

    #instanceAt(index: number): number {
        const existing = this.#instanceIds[index];
        if (existing !== undefined) {
            return existing;
        }
        const instanceId = this.mesh.addInstance(this.#geometries.idOf(vehicleModel('Courier')));
        this.#instanceIds.push(instanceId);
        return instanceId;
    }

    #place(instanceId: number, vehicle: Vehicle, timeSeconds: number): void {
        const { position, heading } = vehicle.sample();
        this.#euler.set(0, heading, vehicle.phase === 'BrokenDown' ? BROKEN_DOWN_ROLL : 0);
        this.#matrix.compose(
            this.#position.set(position.x, ROAD_SURFACE_HEIGHT, position.y),
            this.#rotation.setFromEuler(this.#euler),
            this.#scale.setScalar(vehicleScale(vehicle)),
        );
        const hazardOn = vehicle.phase === 'BrokenDown' && Math.floor(timeSeconds * HAZARD_BLINKS_PER_SECOND) % 2 === 0;
        this.mesh
            .setGeometryIdAt(instanceId, this.#geometries.idOf(vehicleModel(vehicle.kind)))
            .setMatrixAt(instanceId, this.#matrix)
            .setVisibleAt(instanceId, true);
        this.mesh.setColorAt(instanceId, this.#tint.set(hazardOn ? BROKEN_DOWN_TINT : NEUTRAL_TINT));
    }
}

function vehicleScale(vehicle: Vehicle): number {
    switch (vehicle.phase) {
        case 'Departing':
            return 0.2 + 0.8 * vehicle.phaseProgress;
        case 'Delivered':
            return 1 - vehicle.phaseProgress;
        case 'EnRoute':
        case 'Arriving':
        case 'BrokenDown':
            return 1;
        case 'Done':
            return 0;
    }
}
