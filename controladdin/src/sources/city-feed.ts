import type { CityEvent, EntitySnapshot, EventBatch, FeedStall } from '../contracts/dto';

export type FeedState = 'Connecting' | 'Live' | 'Stalled' | 'Retrying' | 'Offline' | 'Demo';

export interface FeedStatus {
    readonly state: FeedState;
    readonly detail?: string;
    readonly stall?: FeedStall;
}

export interface FeedListener {
    entities(snapshot: EntitySnapshot): void;
    events(events: readonly CityEvent[]): void;
    status(status: FeedStatus): void;
}

export interface CityFeed {
    start(listener: FeedListener): void;
    stop(): void;
    reconnect(): void;
    acceptSnapshot(snapshot: EntitySnapshot): void;
    acceptBatch(batch: EventBatch): void;
}

export interface FeedTimers {
    set(callback: () => void, delayMs: number): number;
    clear(handle: number): void;
    now(): number;
    isHidden(): boolean;
}

export const browserTimers: FeedTimers = {
    set: (callback, delayMs) => window.setTimeout(callback, delayMs),
    clear: handle => {
        window.clearTimeout(handle);
    },
    now: () => performance.now(),
    isHidden: () => document.visibilityState === 'hidden',
};
