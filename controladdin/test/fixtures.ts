import { readFileSync } from 'node:fs';
import path from 'node:path';

export const projectRoot = path.resolve(import.meta.dirname, '..');
export const repositoryRoot = path.resolve(projectRoot, '..');

export function readFixture(name: string): unknown {
    return JSON.parse(readFileSync(path.join(repositoryRoot, 'test-app', 'fixtures', name), 'utf8'));
}

export function readCityModels(): Uint8Array {
    return readFileSync(path.join(projectRoot, 'src', 'assets', 'generated', 'city-models.glb'));
}
