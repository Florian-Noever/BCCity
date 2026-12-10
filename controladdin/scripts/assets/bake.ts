import { Primitive, type Accessor, type Document, type mat4, type Material, type Node } from '@gltf-transform/core';
import type { Transform } from '@gltf-transform/extensions';
import { decode, type DecodedPng } from 'fast-png';

export interface Colormap {
    readonly width: number;
    readonly height: number;
    readonly rgb: Uint8Array;
}

export interface BakeOptions {
    readonly colormap: Colormap | undefined;
    readonly swatches: Readonly<Record<number, number>>;
    readonly yawQuarterTurns: number;
    readonly footprint: number | undefined;
    readonly scale: number;
}

export interface BakedModel {
    readonly positions: Float32Array<ArrayBuffer>;
    readonly colors: Uint8Array<ArrayBuffer>;
    readonly indices: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;
    readonly sourceVertices: number;
    readonly size: readonly [number, number, number];
}

interface Soup {
    readonly positions: number[];
    readonly colors: number[];
}

interface UvMapping {
    readonly attribute: string;
    readonly transform: (uv: readonly number[]) => readonly number[];
}

const SWATCH_COLUMNS = 8;
const SWATCH_ROWS = 4;
const WELD_PRECISION = 1e4;

export function decodeColormap(bytes: Uint8Array): Colormap {
    const png = decode(bytes);
    if (png.depth !== 8) {
        throw new Error(`Unsupported colormap bit depth ${png.depth}.`);
    }
    const rgb = new Uint8Array(png.width * png.height * 3);
    for (let pixel = 0; pixel < png.width * png.height; pixel++) {
        rgb.set(pixelAt(png, pixel), pixel * 3);
    }
    return { width: png.width, height: png.height, rgb };
}

function pixelAt(png: DecodedPng, pixel: number): readonly [number, number, number] {
    if (png.palette !== undefined) {
        const entry = png.palette[png.data[pixel] ?? 0];
        if (entry === undefined) {
            throw new Error(`Palette index out of range at pixel ${pixel}.`);
        }
        return [entry[0] ?? 0, entry[1] ?? 0, entry[2] ?? 0];
    }
    const base = pixel * png.channels;
    const first = png.data[base] ?? 0;
    if (png.channels < 3) {
        return [first, first, first];
    }
    return [first, png.data[base + 1] ?? 0, png.data[base + 2] ?? 0];
}

export function bakeModel(document: Document, options: BakeOptions): BakedModel {
    const soup: Soup = { positions: [], colors: [] };
    for (const scene of document.getRoot().listScenes()) {
        scene.traverse(node => {
            collectNode(node, options, soup);
        });
    }
    if (soup.positions.length === 0) {
        throw new Error('The model has no triangles.');
    }
    rotateQuarterTurns(soup.positions, options.yawQuarterTurns);
    const size = normalize(soup.positions, options);
    const welded = weld(soup);
    return { ...welded, sourceVertices: soup.positions.length / 3, size };
}

function collectNode(node: Node, options: BakeOptions, soup: Soup): void {
    const mesh = node.getMesh();
    if (mesh === null) {
        return;
    }
    const matrix = node.getWorldMatrix();
    const mirrored = determinant3(matrix) < 0;
    for (const primitive of mesh.listPrimitives()) {
        collectPrimitive(primitive, matrix, mirrored, options, soup);
    }
}

function collectPrimitive(primitive: Primitive, matrix: mat4, mirrored: boolean, options: BakeOptions, soup: Soup): void {
    if (primitive.getMode() !== Primitive.Mode['TRIANGLES']) {
        throw new Error(`Unsupported primitive mode ${primitive.getMode()}.`);
    }
    const position = primitive.getAttribute('POSITION');
    if (position === null) {
        throw new Error('Primitive without POSITION.');
    }
    const material = primitive.getMaterial();
    const mapping = uvMapping(material);
    const uv = primitive.getAttribute(mapping.attribute);
    const factor = material?.getBaseColorFactor() ?? [1, 1, 1, 1];
    const corners = cornerIndices(primitive.getIndices(), position.getCount());
    const point: number[] = [0, 0, 0];
    const coordinate: number[] = [0, 0];
    for (let triangle = 0; triangle < corners.length; triangle += 3) {
        const order = mirrored ? [0, 2, 1] : [0, 1, 2];
        for (const offset of order) {
            const vertex = corners[triangle + offset] ?? 0;
            position.getElement(vertex, point);
            soup.positions.push(...transformPoint(matrix, point));
            if (uv !== null) {
                uv.getElement(vertex, coordinate);
            }
            soup.colors.push(...vertexColor(options, mapping.transform(coordinate), factor));
        }
    }
}

function uvMapping(material: Material | null): UvMapping {
    const textureInfo = material?.getBaseColorTextureInfo() ?? null;
    const transform = textureInfo?.getExtension<Transform>('KHR_texture_transform') ?? null;
    const texCoord = transform?.getTexCoord() ?? textureInfo?.getTexCoord() ?? 0;
    if (transform === null) {
        return { attribute: `TEXCOORD_${texCoord}`, transform: uv => uv };
    }
    const [offsetU, offsetV] = transform.getOffset();
    const [scaleU, scaleV] = transform.getScale();
    const cos = Math.cos(transform.getRotation());
    const sin = Math.sin(transform.getRotation());
    return {
        attribute: `TEXCOORD_${texCoord}`,
        transform: ([u = 0, v = 0]) => [
            offsetU + cos * scaleU * u - sin * scaleV * v,
            offsetV + sin * scaleU * u + cos * scaleV * v,
        ],
    };
}

function cornerIndices(indices: Accessor | null, count: number): ArrayLike<number> {
    const array = indices?.getArray();
    if (array !== null && array !== undefined) {
        return array;
    }
    return Array.from({ length: count }, (_, index) => index);
}

function vertexColor(options: BakeOptions, coordinate: readonly number[], factor: readonly number[]): number[] {
    const srgb = sample(options, coordinate);
    return [0, 1, 2].map(channel => toUnorm8(srgbToLinear((srgb[channel] ?? 0) / 255) * (factor[channel] ?? 1)));
}

function sample(options: BakeOptions, coordinate: readonly number[]): ArrayLike<number> {
    const colormap = options.colormap;
    if (colormap === undefined) {
        return [255, 255, 255];
    }
    let u = fraction(coordinate[0] ?? 0);
    let v = fraction(coordinate[1] ?? 0);
    const column = Math.min(SWATCH_COLUMNS - 1, Math.floor(u * SWATCH_COLUMNS));
    const row = Math.min(SWATCH_ROWS - 1, Math.floor(v * SWATCH_ROWS));
    const target = options.swatches[row * SWATCH_COLUMNS + column];
    if (target !== undefined) {
        u += ((target % SWATCH_COLUMNS) - column) / SWATCH_COLUMNS;
        v += (Math.floor(target / SWATCH_COLUMNS) - row) / SWATCH_ROWS;
    }
    const x = Math.min(colormap.width - 1, Math.floor(u * colormap.width));
    const y = Math.min(colormap.height - 1, Math.floor(v * colormap.height));
    const offset = (y * colormap.width + x) * 3;
    return colormap.rgb.subarray(offset, offset + 3);
}

function fraction(value: number): number {
    return value - Math.floor(value);
}

function srgbToLinear(value: number): number {
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function toUnorm8(value: number): number {
    return Math.round(Math.min(1, Math.max(0, value)) * 255);
}

function transformPoint(matrix: mat4, point: readonly number[]): [number, number, number] {
    const [x = 0, y = 0, z = 0] = point;
    return [
        matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
        matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
        matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14],
    ];
}

function determinant3(matrix: mat4): number {
    return (
        matrix[0] * (matrix[5] * matrix[10] - matrix[9] * matrix[6]) -
        matrix[4] * (matrix[1] * matrix[10] - matrix[9] * matrix[2]) +
        matrix[8] * (matrix[1] * matrix[6] - matrix[5] * matrix[2])
    );
}

function rotateQuarterTurns(positions: number[], quarterTurns: number): void {
    const turns = ((quarterTurns % 4) + 4) % 4;
    for (let turn = 0; turn < turns; turn++) {
        for (let index = 0; index < positions.length; index += 3) {
            const x = positions[index] ?? 0;
            const z = positions[index + 2] ?? 0;
            positions[index] = z;
            positions[index + 2] = -x;
        }
    }
}

function normalize(positions: number[], options: BakeOptions): [number, number, number] {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let index = 0; index < positions.length; index++) {
        const axis = index % 3;
        const value = positions[index] ?? 0;
        min[axis] = Math.min(min[axis] ?? Infinity, value);
        max[axis] = Math.max(max[axis] ?? -Infinity, value);
    }
    const [minX = 0, minY = 0, minZ = 0] = min;
    const [maxX = 0, maxY = 0, maxZ = 0] = max;
    const scale =
        options.footprint === undefined ? options.scale : options.footprint / Math.max(maxX - minX, maxZ - minZ);
    const offset = [(minX + maxX) / 2, minY, (minZ + maxZ) / 2];
    for (let index = 0; index < positions.length; index++) {
        positions[index] = ((positions[index] ?? 0) - (offset[index % 3] ?? 0)) * scale;
    }
    return [(maxX - minX) * scale, (maxY - minY) * scale, (maxZ - minZ) * scale];
}

function weld(soup: Soup): Pick<BakedModel, 'positions' | 'colors' | 'indices'> {
    const lookup = new Map<string, number>();
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const corners = soup.positions.length / 3;
    for (let triangle = 0; triangle < corners; triangle += 3) {
        const welded = [0, 1, 2].map(corner => vertexIndex(soup, triangle + corner, lookup, positions, colors));
        const [a, b, c] = welded;
        if (a !== b && b !== c && a !== c) {
            indices.push(...welded);
        }
    }
    const vertexCount = positions.length / 3;
    return {
        positions: new Float32Array(positions),
        colors: new Uint8Array(colors),
        indices: vertexCount <= 0xffff ? new Uint16Array(indices) : new Uint32Array(indices),
    };
}

function vertexIndex(soup: Soup, corner: number, lookup: Map<string, number>, positions: number[], colors: number[]): number {
    const point = soup.positions.slice(corner * 3, corner * 3 + 3).map(value => Math.round(value * WELD_PRECISION));
    const color = soup.colors.slice(corner * 3, corner * 3 + 3);
    const key = `${point.join(',')}|${color.join(',')}`;
    const existing = lookup.get(key);
    if (existing !== undefined) {
        return existing;
    }
    const index = positions.length / 3;
    lookup.set(key, index);
    positions.push(...point.map(value => value / WELD_PRECISION));
    colors.push(...color, 255);
    return index;
}
