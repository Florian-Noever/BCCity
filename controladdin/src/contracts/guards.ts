import {
    CITY_MODES,
    ENTITY_KINDS,
    EVENT_STATUSES,
    OPERATIONS,
    SCHEMA_VERSION,
    SNAPSHOT_PARTS,
    type CityConfig,
    type CityEntity,
    type CityEvent,
    type EntityRef,
    type EntitySnapshot,
    type EventBatch,
    type FeedError,
    type FeedStall,
    type PollIntervals,
    type RecordLink,
} from './dto';

export class ContractError extends Error {
    readonly path: string;

    constructor(path: string, message: string) {
        super(`${path}: ${message}`);
        this.name = 'ContractError';
        this.path = path;
    }
}

type JsonObject = Readonly<Record<string, unknown>>;

function isJsonObject(value: unknown): value is JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asObject(value: unknown, path: string): JsonObject {
    if (!isJsonObject(value)) {
        throw new ContractError(path, 'expected an object');
    }
    return value;
}

function readString(source: JsonObject, key: string, path: string): string {
    const value = source[key];
    if (typeof value !== 'string') {
        throw new ContractError(`${path}.${key}`, 'expected a string');
    }
    return value;
}

function readOptionalString(source: JsonObject, key: string, path: string): string | undefined {
    return source[key] === undefined || source[key] === '' ? undefined : readString(source, key, path);
}

function readNumber(source: JsonObject, key: string, path: string): number {
    const value = source[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new ContractError(`${path}.${key}`, 'expected a finite number');
    }
    return value;
}

function readOptionalNumber(source: JsonObject, key: string, path: string): number | undefined {
    return source[key] === undefined ? undefined : readNumber(source, key, path);
}

function readBoolean(source: JsonObject, key: string, path: string): boolean {
    const value = source[key];
    if (typeof value !== 'boolean') {
        throw new ContractError(`${path}.${key}`, 'expected a boolean');
    }
    return value;
}

function readOptionalBoolean(source: JsonObject, key: string, path: string): boolean | undefined {
    return source[key] === undefined ? undefined : readBoolean(source, key, path);
}

function readEnum<T extends string>(source: JsonObject, key: string, allowed: readonly T[], path: string): T {
    const value = readString(source, key, path);
    const match = allowed.find(candidate => candidate === value);
    if (match === undefined) {
        throw new ContractError(`${path}.${key}`, `unknown value '${value}'`);
    }
    return match;
}

function readArray(source: JsonObject, key: string, path: string): readonly unknown[] {
    const value = source[key];
    if (!Array.isArray(value)) {
        throw new ContractError(`${path}.${key}`, 'expected an array');
    }
    return value;
}

function readOptionalObject(source: JsonObject, key: string, path: string): JsonObject | undefined {
    return source[key] === undefined || source[key] === null ? undefined : asObject(source[key], `${path}.${key}`);
}

function optional<K extends string, V>(key: K, value: V | undefined): Partial<Record<K, V>> {
    return value === undefined ? {} : ({ [key]: value } as Record<K, V>);
}

function readSchemaVersion(source: JsonObject, path: string): number {
    const version = readNumber(source, 'schemaVersion', path);
    if (version !== SCHEMA_VERSION) {
        throw new ContractError(`${path}.schemaVersion`, `unsupported version ${version}, expected ${SCHEMA_VERSION}`);
    }
    return version;
}

function parseEntityRef(value: JsonObject | undefined, path: string): EntityRef | undefined {
    if (value === undefined) {
        return undefined;
    }
    return {
        kind: readEnum(value, 'kind', ENTITY_KINDS, path),
        id: readString(value, 'id', path),
        no: readString(value, 'no', path),
    };
}

function parseRecordLink(value: JsonObject | undefined, path: string): RecordLink | undefined {
    if (value === undefined) {
        return undefined;
    }
    return {
        tableNo: readNumber(value, 'tableNo', path),
        systemId: readString(value, 'systemId', path),
    };
}

function parseFeedError(value: JsonObject | undefined, path: string): FeedError | undefined {
    if (value === undefined) {
        return undefined;
    }
    return { code: readString(value, 'code', path), message: readString(value, 'message', path) };
}

function parseFeedStall(value: JsonObject | undefined, path: string): FeedStall | undefined {
    if (value === undefined) {
        return undefined;
    }
    return { since: readString(value, 'since', path), pending: readNumber(value, 'pending', path) };
}

function parseCityEvent(value: unknown, path = 'event'): CityEvent {
    const source = asObject(value, path);
    return {
        id: readString(source, 'id', path),
        storyKey: readString(source, 'storyKey', path),
        occurredAt: readString(source, 'occurredAt', path),
        operation: readEnum(source, 'operation', OPERATIONS, path),
        status: readEnum(source, 'status', EVENT_STATUSES, path),
        ...optional('source', parseEntityRef(readOptionalObject(source, 'source', path), `${path}.source`)),
        ...optional(
            'destination',
            parseEntityRef(readOptionalObject(source, 'destination', path), `${path}.destination`),
        ),
        ...optional('record', parseRecordLink(readOptionalObject(source, 'record', path), `${path}.record`)),
        ...optional('documentNo', readOptionalString(source, 'documentNo', path)),
        ...optional('quantity', readOptionalNumber(source, 'quantity', path)),
        ...optional('amount', readOptionalNumber(source, 'amount', path)),
    };
}

export function parseEventBatch(value: unknown, path = 'batch'): EventBatch {
    const source = asObject(value, path);
    return {
        schemaVersion: readSchemaVersion(source, path),
        requestId: readString(source, 'requestId', path),
        cursor: readString(source, 'cursor', path),
        events: readArray(source, 'events', path).map((event, index) =>
            parseCityEvent(event, `${path}.events[${index}]`),
        ),
        hasMore: readBoolean(source, 'hasMore', path),
        ...optional('stall', parseFeedStall(readOptionalObject(source, 'stall', path), `${path}.stall`)),
        ...optional('error', parseFeedError(readOptionalObject(source, 'error', path), `${path}.error`)),
    };
}

function parseCityEntity(value: unknown, path = 'entity'): CityEntity {
    const source = asObject(value, path);
    return {
        kind: readEnum(source, 'kind', ENTITY_KINDS, path),
        id: readString(source, 'id', path),
        no: readString(source, 'no', path),
        name: readString(source, 'name', path),
        createdAt: readString(source, 'createdAt', path),
        ...optional('revenue', readOptionalNumber(source, 'revenue', path)),
        ...optional('blocked', readOptionalBoolean(source, 'blocked', path)),
        ...optional('record', parseRecordLink(readOptionalObject(source, 'record', path), `${path}.record`)),
    };
}

export function parseEntitySnapshot(value: unknown, path = 'snapshot'): EntitySnapshot {
    const source = asObject(value, path);
    return {
        schemaVersion: readSchemaVersion(source, path),
        requestId: readString(source, 'requestId', path),
        part: readEnum(source, 'part', SNAPSHOT_PARTS, path),
        entities: readArray(source, 'entities', path).map((entity, index) =>
            parseCityEntity(entity, `${path}.entities[${index}]`),
        ),
        restricted: readArray(source, 'restricted', path).map((kind, index) =>
            readEnum({ kind }, 'kind', ENTITY_KINDS, `${path}.restricted[${index}]`),
        ),
        truncated: readBoolean(source, 'truncated', path),
        ...optional('error', parseFeedError(readOptionalObject(source, 'error', path), `${path}.error`)),
    };
}

function parsePollIntervals(value: unknown, path: string): PollIntervals {
    const source = asObject(value, path);
    return {
        busyMs: readNumber(source, 'busyMs', path),
        idleMs: readNumber(source, 'idleMs', path),
        hiddenMs: readNumber(source, 'hiddenMs', path),
    };
}

export function parseCityConfig(value: unknown, path = 'config'): CityConfig {
    const source = asObject(value, path);
    return {
        schemaVersion: readSchemaVersion(source, path),
        mode: readEnum(source, 'mode', CITY_MODES, path),
        companyName: readString(source, 'companyName', path),
        sandbox: readBoolean(source, 'sandbox', path),
        minAnimationSeconds: readNumber(source, 'minAnimationSeconds', path),
        maxVehicles: readNumber(source, 'maxVehicles', path),
        poll: parsePollIntervals(source['poll'], `${path}.poll`),
    };
}
