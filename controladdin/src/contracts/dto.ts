export const SCHEMA_VERSION = 1;

export const CITY_MODES = ['Live', 'Demo'] as const;
export type CityMode = (typeof CITY_MODES)[number];

export const ENTITY_KINDS = [
    'Company',
    'Customer',
    'Vendor',
    'Location',
    'BankAccount',
    'PostOffice',
    'PowerStation',
    'RecyclingCenter',
    'CargoTerminal',
] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];

export const OPERATIONS = [
    'SalesShipment',
    'SalesReturnReceipt',
    'PurchaseReceipt',
    'PurchaseReturnShipment',
    'DropShipment',
    'TransferShipment',
    'TransferReceipt',
    'ProductionOutput',
    'AssemblyOutput',
    'InventoryAdjustment',
    'SalesInvoice',
    'SalesCreditMemo',
    'CustomerPayment',
    'CustomerRefund',
    'PurchaseInvoice',
    'VendorPayment',
    'JobQueueRun',
    'EmailSend',
] as const;
export type Operation = (typeof OPERATIONS)[number];

export const EVENT_STATUSES = ['Queued', 'Started', 'Completed', 'Failed', 'Retrying', 'Cancelled'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const SNAPSHOT_PARTS = ['Entities'] as const;
export type SnapshotPartName = (typeof SNAPSHOT_PARTS)[number];

export interface EntityRef {
    readonly kind: EntityKind;
    readonly id: string;
    readonly no: string;
}

export interface RecordLink {
    readonly tableNo: number;
    readonly systemId: string;
}

export interface CityEvent {
    readonly id: string;
    readonly storyKey: string;
    readonly occurredAt: string;
    readonly operation: Operation;
    readonly status: EventStatus;
    readonly source?: EntityRef;
    readonly destination?: EntityRef;
    readonly record?: RecordLink;
    readonly documentNo?: string;
    readonly quantity?: number;
    readonly amount?: number;
}

export interface FeedStall {
    readonly since: string;
    readonly pending: number;
}

export interface FeedError {
    readonly code: string;
    readonly message: string;
}

export interface EventBatch {
    readonly schemaVersion: number;
    readonly requestId: string;
    readonly cursor: string;
    readonly events: readonly CityEvent[];
    readonly hasMore: boolean;
    readonly stall?: FeedStall;
    readonly error?: FeedError;
}

export interface CityEntity {
    readonly kind: EntityKind;
    readonly id: string;
    readonly no: string;
    readonly name: string;
    readonly createdAt: string;
    readonly revenue?: number;
    readonly blocked?: boolean;
    readonly record?: RecordLink;
}

export interface EntitySnapshot {
    readonly schemaVersion: number;
    readonly requestId: string;
    readonly part: SnapshotPartName;
    readonly entities: readonly CityEntity[];
    readonly restricted: readonly EntityKind[];
    readonly truncated: boolean;
    readonly error?: FeedError;
}

export interface PollIntervals {
    readonly busyMs: number;
    readonly idleMs: number;
    readonly hiddenMs: number;
}

export interface CityConfig {
    readonly schemaVersion: number;
    readonly mode: CityMode;
    readonly companyName: string;
    readonly sandbox: boolean;
    readonly minAnimationSeconds: number;
    readonly maxVehicles: number;
    readonly poll: PollIntervals;
}
