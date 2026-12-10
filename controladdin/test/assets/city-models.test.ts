import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { computeSourceHash } from '../../scripts/assets/source-hash';
import { MODEL_GLB_HASH, MODEL_SOURCE_HASH } from '../../src/assets/generated/model-manifest';
import { projectRoot, readCityModels } from '../fixtures';

describe('generated city models', () => {
    it('were baked from the current Kenney sources and bake scripts', () => {
        expect(computeSourceHash(projectRoot), 'stale city models: run npm run assets').toBe(MODEL_SOURCE_HASH);
    });

    it('match the committed GLB', () => {
        expect(createHash('sha256').update(readCityModels()).digest('hex')).toBe(MODEL_GLB_HASH);
    });
});
