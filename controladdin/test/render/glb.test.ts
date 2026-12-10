import { describe, expect, it } from 'vitest';
import { MODEL_IDS } from '../../src/assets/generated/model-manifest';
import { GlbError, parseGlb, type GlbModel } from '../../src/render/glb';
import { readCityModels } from '../fixtures';

const models = parseGlb(readCityModels());

function bounds(model: GlbModel): { min: number[]; max: number[] } {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    model.positions.forEach((value, index) => {
        const axis = index % 3;
        min[axis] = Math.min(min[axis] ?? Infinity, value);
        max[axis] = Math.max(max[axis] ?? -Infinity, value);
    });
    return { min, max };
}

function glbWithChunks(...chunks: { type: number; data: Uint8Array }[]): Uint8Array {
    const length = 12 + chunks.reduce((sum, chunk) => sum + 8 + chunk.data.byteLength, 0);
    const bytes = new Uint8Array(length);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, 0x46546c67, true);
    view.setUint32(4, 2, true);
    view.setUint32(8, length, true);
    let offset = 12;
    for (const chunk of chunks) {
        view.setUint32(offset, chunk.data.byteLength, true);
        view.setUint32(offset + 4, chunk.type, true);
        bytes.set(chunk.data, offset + 8);
        offset += 8 + chunk.data.byteLength;
    }
    return bytes;
}

describe('parseGlb', () => {
    it('reads every model of the generated bundle in manifest order', () => {
        expect(models.map(model => model.name)).toStrictEqual([...MODEL_IDS]);
    });

    it.each(models)('reads $name as an indexed triangle list with one colour per vertex', model => {
        const vertexCount = model.positions.length / 3;

        expect(Number.isInteger(vertexCount)).toBe(true);
        expect(model.colors).toHaveLength(vertexCount * 4);
        expect(model.indices.length % 3).toBe(0);
        expect(Math.max(...model.indices)).toBeLessThan(vertexCount);
    });

    it.each(models)('centres $name on its tile and stands it on the ground', model => {
        const { min, max } = bounds(model);

        expect(min[1]).toBeCloseTo(0, 5);
        expect(Math.abs((min[0] ?? 0) + (max[0] ?? 0))).toBeLessThan(1e-3);
        expect(Math.abs((min[2] ?? 0) + (max[2] ?? 0))).toBeLessThan(1e-3);
        expect(Math.max(max[0] ?? 0, max[2] ?? 0)).toBeLessThanOrEqual(0.5 + 1e-3);
    });

    it('rejects data that is not a binary glTF', () => {
        expect(() => parseGlb(new TextEncoder().encode('{"asset":{}}'))).toThrow(new GlbError('not a glTF 2.0 binary'));
    });

    it('rejects a binary glTF without a binary chunk', () => {
        const json = new TextEncoder().encode('{"asset":{"version":"2.0"}}');

        expect(() => parseGlb(glbWithChunks({ type: 0x4e4f534a, data: json }))).toThrow(
            new GlbError('the binary chunk is missing'),
        );
    });
});
