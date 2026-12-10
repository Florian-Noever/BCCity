import type { CityConfig, EntitySnapshot, EventBatch, RecordLink, SnapshotPartName } from '../contracts/dto';

export interface HostListener {
    initialize(config: CityConfig): void;
    snapshot(snapshot: EntitySnapshot): void;
    events(batch: EventBatch): void;
    closed(): void;
}

export interface CityHost {
    readonly isBusinessCentral: boolean;
    connect(listener: HostListener): void;
    requestEvents(cursor: string, requestId: string): void;
    requestSnapshot(part: SnapshotPartName, requestId: string): void;
    openRecord(record: RecordLink): void;
    reportError(message: string, details: string): void;
}

export function isBusinessCentral(): boolean {
    return window.Microsoft?.Dynamics?.NAV !== undefined;
}
