import { BatchedMesh, Matrix4, Vector3, type Material } from 'three';
import type { ModelId } from '../assets/generated/model-manifest';
import type { ModelLibrary } from './model-library';
import type { ModelPlacement } from './placements';

export interface ModelBatch {
    readonly mesh: BatchedMesh;
    readonly instanceIds: readonly number[];
}

export class ModelGeometries {
    readonly mesh: BatchedMesh;
    readonly #ids: ReadonlyMap<ModelId, number>;

    constructor(library: ModelLibrary, models: readonly ModelId[], maxInstances: number, material: Material) {
        const { vertexCount, indexCount } = library.measure(models);
        this.mesh = new BatchedMesh(
            Math.max(maxInstances, 1),
            Math.max(vertexCount, 1),
            Math.max(indexCount, 1),
            material,
        );
        this.#ids = new Map(
            models.map(model => {
                const geometry = library.geometry(model);
                const geometryId = this.mesh.addGeometry(geometry);
                geometry.dispose();
                return [model, geometryId];
            }),
        );
    }

    idOf(model: ModelId): number {
        const geometryId = this.#ids.get(model);
        if (geometryId === undefined) {
            throw new Error(`The model ${model} is not part of this batch.`);
        }
        return geometryId;
    }
}

const scale = new Vector3();

function placementMatrix(placement: ModelPlacement, target: Matrix4): Matrix4 {
    return target
        .makeRotationY(placement.yaw)
        .scale(scale.setScalar(placement.scale))
        .setPosition(placement.x, 0, placement.z);
}

export function createModelBatch(
    library: ModelLibrary,
    placements: readonly ModelPlacement[],
    material: Material,
): ModelBatch {
    const geometries = new ModelGeometries(
        library,
        [...new Set(placements.map(placement => placement.model))],
        placements.length,
        material,
    );
    const matrix = new Matrix4();
    const instanceIds = placements.map(placement => {
        const instanceId = geometries.mesh.addInstance(geometries.idOf(placement.model));
        geometries.mesh.setMatrixAt(instanceId, placementMatrix(placement, matrix));
        return instanceId;
    });
    return { mesh: geometries.mesh, instanceIds };
}
