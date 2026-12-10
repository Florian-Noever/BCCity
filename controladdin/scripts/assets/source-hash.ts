import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ASSET_SOURCES = ['assets/kenney', 'scripts/assets', 'scripts/build-assets.ts'];
const BAKE_INPUTS = new Set(['.glb', '.png', '.ts']);

function listFiles(root: string, relative: string): string[] {
    return readdirSync(path.join(root, relative), { withFileTypes: true }).flatMap(entry => {
        const child = path.posix.join(relative, entry.name);
        return entry.isDirectory() ? listFiles(root, child) : [child];
    });
}

export function computeSourceHash(projectRoot: string): string {
    const hash = createHash('sha256');
    const files = ASSET_SOURCES.flatMap(source =>
        BAKE_INPUTS.has(path.extname(source)) ? [source] : listFiles(projectRoot, source),
    )
        .filter(file => BAKE_INPUTS.has(path.extname(file)))
        .sort();
    for (const file of files) {
        hash.update(file);
        hash.update('\0');
        hash.update(readFileSync(path.join(projectRoot, file)));
        hash.update('\0');
    }
    return hash.digest('hex');
}
