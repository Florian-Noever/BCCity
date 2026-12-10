import { Document, NodeIO } from '@gltf-transform/core';
import { KHRTextureTransform } from '@gltf-transform/extensions';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bakeModel, decodeColormap, type BakedModel, type Colormap } from './assets/bake.ts';
import { MODEL_SPECS, type ModelSpec } from './assets/model-specs.ts';
import { computeSourceHash } from './assets/source-hash.ts';

const projectRoot = path.resolve(import.meta.dirname, '..');
const kenneyRoot = path.join(projectRoot, 'assets', 'kenney');
const outputDir = path.join(projectRoot, 'src', 'assets', 'generated');
const io = new NodeIO().registerExtensions([KHRTextureTransform]);
const colormaps = new Map<string, Colormap>();

function colormapFor(spec: ModelSpec): Colormap {
    const file = path.join(kenneyRoot, spec.kit, 'Textures', `${spec.palette ?? 'colormap'}.png`);
    let colormap = colormaps.get(file);
    if (colormap === undefined) {
        colormap = decodeColormap(readFileSync(file));
        colormaps.set(file, colormap);
    }
    return colormap;
}

async function bake(spec: ModelSpec): Promise<BakedModel> {
    const source = await io.read(path.join(kenneyRoot, spec.kit, `${spec.file}.glb`));
    return bakeModel(source, {
        colormap: colormapFor(spec),
        swatches: spec.swatches ?? {},
        yawQuarterTurns: spec.yawQuarterTurns ?? 0,
        footprint: spec.footprint,
        scale: spec.scale ?? 1,
    });
}

function addModel(document: Document, spec: ModelSpec, model: BakedModel): void {
    const buffer = document.getRoot().listBuffers()[0] ?? document.createBuffer();
    const material = document.getRoot().listMaterials()[0] ?? document.createMaterial('city');
    const primitive = document
        .createPrimitive()
        .setAttribute(
            'POSITION',
            document.createAccessor(`${spec.id}-position`).setType('VEC3').setArray(model.positions).setBuffer(buffer),
        )
        .setAttribute(
            'COLOR_0',
            document
                .createAccessor(`${spec.id}-color`)
                .setType('VEC4')
                .setArray(model.colors)
                .setNormalized(true)
                .setBuffer(buffer),
        )
        .setIndices(
            document.createAccessor(`${spec.id}-indices`).setType('SCALAR').setArray(model.indices).setBuffer(buffer),
        )
        .setMaterial(material);
    const node = document.createNode(spec.id).setMesh(document.createMesh(spec.id).addPrimitive(primitive));
    const scene = document.getRoot().listScenes()[0] ?? document.createScene('city');
    scene.addChild(node);
}

function manifestSource(ids: readonly string[], sourceHash: string, glbHash: string): string {
    const lines = ids.map(id => `    '${id}',`).join('\n');
    return `export const MODEL_IDS = [\n${lines}\n] as const;\n\nexport type ModelId = (typeof MODEL_IDS)[number];\n\nexport const MODEL_SOURCE_HASH = '${sourceHash}';\n\nexport const MODEL_GLB_HASH = '${glbHash}';\n`;
}

const document = new Document();
document.createBuffer();
document.createMaterial('city').setRoughnessFactor(1).setMetallicFactor(0);
document.createScene('city');

let vertices = 0;
let sourceVertices = 0;
for (const spec of MODEL_SPECS) {
    const model = await bake(spec);
    addModel(document, spec, model);
    vertices += model.positions.length / 3;
    sourceVertices += model.sourceVertices;
    const [width, height, depth] = model.size.map(value => value.toFixed(2));
    console.log(
        `${spec.id.padEnd(20)} ${String(model.positions.length / 3).padStart(6)} vertices ${String(model.indices.length / 3).padStart(6)} triangles  ${width} x ${height} x ${depth}`,
    );
}

const glb = await io.writeBinary(document);
const glbHash = createHash('sha256').update(glb).digest('hex');
mkdirSync(outputDir, { recursive: true });
writeFileSync(path.join(outputDir, 'city-models.glb'), glb);
writeFileSync(
    path.join(outputDir, 'model-manifest.ts'),
    manifestSource(
        MODEL_SPECS.map(spec => spec.id),
        computeSourceHash(projectRoot),
        glbHash,
    ),
);
console.log(
    `\n${MODEL_SPECS.length} models, ${vertices} vertices (welded from ${sourceVertices} corners), ${(glb.byteLength / 1024).toFixed(1)} KiB GLB`,
);
