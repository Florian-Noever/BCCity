export interface GlbModel {
    readonly name: string;
    readonly positions: Float32Array<ArrayBuffer>;
    readonly colors: Uint8Array<ArrayBuffer>;
    readonly indices: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;
}

export class GlbError extends Error {
    constructor(message: string) {
        super(`Invalid GLB: ${message}`);
        this.name = 'GlbError';
    }
}

type JsonObject = Readonly<Record<string, unknown>>;
type ComponentReader = (view: DataView, offset: number) => number;

interface ComponentType {
    readonly bytes: number;
    readonly read: ComponentReader;
}

interface AccessorFormat {
    readonly type: 'SCALAR' | 'VEC3' | 'VEC4';
    readonly componentTypes: readonly number[];
    readonly normalized: boolean;
}

interface Accessor {
    readonly view: DataView;
    readonly stride: number;
    readonly count: number;
    readonly components: number;
    readonly componentType: number;
}

const GLB_MAGIC = 0x46546c67;
const GLB_VERSION = 2;
const HEADER_BYTES = 12;
const CHUNK_HEADER_BYTES = 8;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const TRIANGLES = 4;

const FLOAT = 5126;
const UNSIGNED_BYTE = 5121;
const UNSIGNED_SHORT = 5123;
const UNSIGNED_INT = 5125;

const COMPONENT_TYPES: ReadonlyMap<number, ComponentType> = new Map([
    [FLOAT, { bytes: 4, read: (view: DataView, offset: number) => view.getFloat32(offset, true) }],
    [UNSIGNED_BYTE, { bytes: 1, read: (view: DataView, offset: number) => view.getUint8(offset) }],
    [UNSIGNED_SHORT, { bytes: 2, read: (view: DataView, offset: number) => view.getUint16(offset, true) }],
    [UNSIGNED_INT, { bytes: 4, read: (view: DataView, offset: number) => view.getUint32(offset, true) }],
]);

const COMPONENT_COUNTS: Readonly<Record<AccessorFormat['type'], number>> = { SCALAR: 1, VEC3: 3, VEC4: 4 };

const POSITION_FORMAT: AccessorFormat = { type: 'VEC3', componentTypes: [FLOAT], normalized: false };
const COLOR_FORMAT: AccessorFormat = { type: 'VEC4', componentTypes: [UNSIGNED_BYTE], normalized: true };
const INDEX_FORMAT: AccessorFormat = {
    type: 'SCALAR',
    componentTypes: [UNSIGNED_SHORT, UNSIGNED_INT],
    normalized: false,
};

function isJsonObject(value: unknown): value is JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asObject(value: unknown, path: string): JsonObject {
    if (!isJsonObject(value)) {
        throw new GlbError(`${path} must be an object`);
    }
    return value;
}

function readArray(source: JsonObject, key: string, path: string): readonly unknown[] {
    const value = source[key];
    if (!Array.isArray(value)) {
        throw new GlbError(`${path}.${key} must be an array`);
    }
    return value;
}

function readIndex(source: JsonObject, key: string, path: string, fallback?: number): number {
    const value = source[key] ?? fallback;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
        throw new GlbError(`${path}.${key} must be a non-negative integer`);
    }
    return value;
}

function itemAt(items: readonly unknown[], index: number, path: string): JsonObject {
    return asObject(items[index], `${path}[${index}]`);
}

function splitChunks(bytes: Uint8Array): { readonly json: JsonObject; readonly bin: DataView } {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (
        bytes.byteLength < HEADER_BYTES ||
        view.getUint32(0, true) !== GLB_MAGIC ||
        view.getUint32(4, true) !== GLB_VERSION
    ) {
        throw new GlbError('not a glTF 2.0 binary');
    }
    const end = Math.min(view.getUint32(8, true), bytes.byteLength);
    let json: unknown;
    let bin: DataView | undefined;
    for (let offset = HEADER_BYTES; offset + CHUNK_HEADER_BYTES <= end;) {
        const length = view.getUint32(offset, true);
        const type = view.getUint32(offset + 4, true);
        const start = offset + CHUNK_HEADER_BYTES;
        if (start + length > end) {
            throw new GlbError('a chunk runs past the end of the file');
        }
        if (type === JSON_CHUNK) {
            json = JSON.parse(new TextDecoder().decode(bytes.subarray(start, start + length)));
        } else if (type === BIN_CHUNK) {
            bin = new DataView(bytes.buffer, bytes.byteOffset + start, length);
        }
        offset = start + length;
    }
    if (bin === undefined) {
        throw new GlbError('the binary chunk is missing');
    }
    return { json: asObject(json, 'json'), bin };
}

class GlbReader {
    readonly #accessors: readonly unknown[];
    readonly #bufferViews: readonly unknown[];
    readonly #bin: DataView;

    constructor(json: JsonObject, bin: DataView) {
        this.#accessors = readArray(json, 'accessors', 'json');
        this.#bufferViews = readArray(json, 'bufferViews', 'json');
        this.#bin = bin;
    }

    floats(index: number, format: AccessorFormat): Float32Array<ArrayBuffer> {
        const accessor = this.#accessor(index, format);
        return copyComponents(accessor, new Float32Array(accessor.count * accessor.components));
    }

    bytes(index: number, format: AccessorFormat): Uint8Array<ArrayBuffer> {
        const accessor = this.#accessor(index, format);
        return copyComponents(accessor, new Uint8Array(accessor.count * accessor.components));
    }

    indices(index: number): Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer> {
        const accessor = this.#accessor(index, INDEX_FORMAT);
        const target =
            accessor.componentType === UNSIGNED_SHORT
                ? new Uint16Array(accessor.count)
                : new Uint32Array(accessor.count);
        return copyComponents(accessor, target);
    }

    #accessor(index: number, format: AccessorFormat): Accessor {
        const path = `accessors[${index}]`;
        const accessor = itemAt(this.#accessors, index, 'accessors');
        const componentType = readIndex(accessor, 'componentType', path);
        const component = COMPONENT_TYPES.get(componentType);
        if (
            accessor['type'] !== format.type ||
            component === undefined ||
            !format.componentTypes.includes(componentType) ||
            (accessor['normalized'] === true) !== format.normalized
        ) {
            throw new GlbError(`${path} does not have the expected ${format.type} layout`);
        }
        const bufferView = itemAt(this.#bufferViews, readIndex(accessor, 'bufferView', path), 'bufferViews');
        const components = COMPONENT_COUNTS[format.type];
        const elementBytes = component.bytes * components;
        const stride = readIndex(bufferView, 'byteStride', path, elementBytes);
        const count = readIndex(accessor, 'count', path);
        const start = readIndex(bufferView, 'byteOffset', path, 0) + readIndex(accessor, 'byteOffset', path, 0);
        const length = count === 0 ? 0 : (count - 1) * stride + elementBytes;
        if (start + length > this.#bin.byteLength) {
            throw new GlbError(`${path} reads past the binary chunk`);
        }
        const view = new DataView(this.#bin.buffer, this.#bin.byteOffset + start, length);
        return { view, stride, count, components, componentType };
    }
}

function copyComponents<T extends Float32Array | Uint8Array | Uint16Array | Uint32Array>(
    accessor: Accessor,
    target: T,
): T {
    const component = COMPONENT_TYPES.get(accessor.componentType);
    if (component === undefined) {
        throw new GlbError(`unsupported component type ${accessor.componentType}`);
    }
    for (let element = 0; element < accessor.count; element++) {
        for (let index = 0; index < accessor.components; index++) {
            target[element * accessor.components + index] = component.read(
                accessor.view,
                element * accessor.stride + index * component.bytes,
            );
        }
    }
    return target;
}

function readModel(reader: GlbReader, name: string, mesh: JsonObject, path: string): GlbModel {
    const primitives = readArray(mesh, 'primitives', path);
    if (primitives.length !== 1) {
        throw new GlbError(`${path} must have exactly one primitive`);
    }
    const primitive = itemAt(primitives, 0, `${path}.primitives`);
    const attributes = asObject(primitive['attributes'], `${path}.primitives[0].attributes`);
    if (readIndex(primitive, 'mode', path, TRIANGLES) !== TRIANGLES) {
        throw new GlbError(`${path} must be a triangle list`);
    }
    return {
        name,
        positions: reader.floats(readIndex(attributes, 'POSITION', path), POSITION_FORMAT),
        colors: reader.bytes(readIndex(attributes, 'COLOR_0', path), COLOR_FORMAT),
        indices: reader.indices(readIndex(primitive, 'indices', path)),
    };
}

export function parseGlb(bytes: Uint8Array): GlbModel[] {
    const { json, bin } = splitChunks(bytes);
    const reader = new GlbReader(json, bin);
    const meshes = readArray(json, 'meshes', 'json');
    return readArray(json, 'nodes', 'json').flatMap((value, index) => {
        const node = asObject(value, `nodes[${index}]`);
        if (node['mesh'] === undefined) {
            return [];
        }
        const name = node['name'];
        if (typeof name !== 'string') {
            throw new GlbError(`nodes[${index}] has no name`);
        }
        const meshIndex = readIndex(node, 'mesh', `nodes[${index}]`);
        return [readModel(reader, name, itemAt(meshes, meshIndex, 'meshes'), `meshes[${meshIndex}]`)];
    });
}
