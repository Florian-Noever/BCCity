import { BufferAttribute, BufferGeometry } from 'three';
import { MODEL_IDS, type ModelId } from '../assets/generated/model-manifest';
import type { GlbModel } from './glb';

export interface ModelSize {
    readonly vertexCount: number;
    readonly indexCount: number;
}

export class ModelLibrary {
    readonly #models: ReadonlyMap<ModelId, GlbModel>;

    constructor(models: readonly GlbModel[]) {
        const byName = new Map(models.map(model => [model.name, model]));
        const resolved = new Map<ModelId, GlbModel>();
        for (const id of MODEL_IDS) {
            const model = byName.get(id);
            if (model !== undefined) {
                resolved.set(id, model);
            }
        }
        const missing = MODEL_IDS.filter(id => !resolved.has(id));
        if (missing.length > 0) {
            throw new Error(`The city model bundle lacks ${missing.join(', ')}.`);
        }
        this.#models = resolved;
    }

    geometry(id: ModelId): BufferGeometry {
        const model = this.#model(id);
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new BufferAttribute(model.positions, 3));
        geometry.setAttribute('color', new BufferAttribute(model.colors, 4, true));
        geometry.setIndex(new BufferAttribute(model.indices, 1));
        return geometry;
    }

    measure(ids: Iterable<ModelId>): ModelSize {
        let vertexCount = 0;
        let indexCount = 0;
        for (const id of ids) {
            const model = this.#model(id);
            vertexCount += model.positions.length / 3;
            indexCount += model.indices.length;
        }
        return { vertexCount, indexCount };
    }

    #model(id: ModelId): GlbModel {
        const model = this.#models.get(id);
        if (model === undefined) {
            throw new Error(`Unknown city model ${id}.`);
        }
        return model;
    }
}
