import type { EntitySnapshot, EventBatch, PollIntervals } from '../contracts/dto';
import type { CityHost } from '../host/city-host';
import type { CityFeed, FeedListener, FeedTimers } from './city-feed';

export const WATCHDOG_MS = 60_000;
export const MAX_FAILURES = 6;
const BASE_BACKOFF_MS = 3_000;
const MAX_BACKOFF_MS = 60_000;
const ACTIVITY_WINDOW_MS = 60_000;

type Pending = { readonly kind: 'Snapshot' | 'Events'; readonly requestId: string } | undefined;

export class BcFeed implements CityFeed {
    readonly #host: CityHost;
    readonly #poll: PollIntervals;
    readonly #timers: FeedTimers;
    readonly #sessionId = Math.random().toString(36).slice(2, 8);
    #listener: FeedListener | undefined;
    #pending: Pending;
    #cursor = '';
    #hasSnapshot = false;
    #sequence = 0;
    #failures = 0;
    #lastActivity = Number.NEGATIVE_INFINITY;
    #timer: number | undefined;
    #watchdog: number | undefined;
    #stopped = true;

    constructor(host: CityHost, poll: PollIntervals, timers: FeedTimers) {
        this.#host = host;
        this.#poll = poll;
        this.#timers = timers;
    }

    start(listener: FeedListener): void {
        this.#listener = listener;
        this.#stopped = false;
        listener.status({ state: 'Connecting' });
        this.#requestSnapshot();
    }

    stop(): void {
        this.#stopped = true;
        this.#pending = undefined;
        this.#clearTimers();
    }

    reconnect(): void {
        this.#failures = 0;
        this.#stopped = false;
        this.#clearTimers();
        this.#listener?.status({ state: 'Connecting' });
        this.#retry();
    }

    acceptSnapshot(snapshot: EntitySnapshot): void {
        if (!this.#settle('Snapshot', snapshot.requestId)) {
            return;
        }
        if (snapshot.error !== undefined) {
            this.#fail(snapshot.error.message);
            return;
        }
        this.#failures = 0;
        this.#hasSnapshot = true;
        this.#listener?.entities(snapshot);
        this.#requestEvents();
    }

    acceptBatch(batch: EventBatch): void {
        if (!this.#settle('Events', batch.requestId)) {
            return;
        }
        if (batch.error !== undefined) {
            this.#fail(batch.error.message);
            return;
        }
        this.#failures = 0;
        this.#cursor = batch.cursor;
        if (batch.events.length > 0) {
            this.#lastActivity = this.#timers.now();
            this.#listener?.events(batch.events);
        }
        this.#listener?.status(
            batch.stall === undefined ? { state: 'Live' } : { state: 'Stalled', stall: batch.stall },
        );
        this.#schedule(batch.hasMore ? 0 : this.#nextInterval(), () => {
            this.#requestEvents();
        });
    }

    #settle(kind: 'Snapshot' | 'Events', requestId: string): boolean {
        if (this.#stopped || this.#pending?.kind !== kind || this.#pending.requestId !== requestId) {
            return false;
        }
        this.#pending = undefined;
        if (this.#watchdog !== undefined) {
            this.#timers.clear(this.#watchdog);
            this.#watchdog = undefined;
        }
        return true;
    }

    #requestSnapshot(): void {
        const requestId = this.#begin('Snapshot');
        this.#host.requestSnapshot('Entities', requestId);
    }

    #requestEvents(): void {
        const requestId = this.#begin('Events');
        this.#host.requestEvents(this.#cursor, requestId);
    }

    #begin(kind: 'Snapshot' | 'Events'): string {
        this.#sequence++;
        const requestId = `${this.#sessionId}-${this.#sequence}`;
        this.#pending = { kind, requestId };
        this.#watchdog = this.#timers.set(() => {
            this.#watchdog = undefined;
            this.#pending = undefined;
            this.#fail('No response from Business Central.');
        }, WATCHDOG_MS);
        return requestId;
    }

    #fail(detail: string): void {
        this.#failures++;
        if (this.#failures >= MAX_FAILURES) {
            this.#stopped = true;
            this.#clearTimers();
            this.#listener?.status({ state: 'Offline', detail });
            return;
        }
        this.#listener?.status({ state: 'Retrying', detail });
        const delay = Math.min(BASE_BACKOFF_MS * 2 ** (this.#failures - 1), MAX_BACKOFF_MS);
        this.#schedule(delay, () => {
            this.#retry();
        });
    }

    #retry(): void {
        if (this.#hasSnapshot) {
            this.#requestEvents();
        } else {
            this.#requestSnapshot();
        }
    }

    #nextInterval(): number {
        if (this.#timers.isHidden()) {
            return this.#poll.hiddenMs;
        }
        const recentlyActive = this.#timers.now() - this.#lastActivity < ACTIVITY_WINDOW_MS;
        return recentlyActive ? this.#poll.busyMs : this.#poll.idleMs;
    }

    #schedule(delayMs: number, action: () => void): void {
        if (this.#stopped) {
            return;
        }
        if (this.#timer !== undefined) {
            this.#timers.clear(this.#timer);
        }
        this.#timer = this.#timers.set(() => {
            this.#timer = undefined;
            if (!this.#stopped) {
                action();
            }
        }, delayMs);
    }

    #clearTimers(): void {
        for (const handle of [this.#timer, this.#watchdog]) {
            if (handle !== undefined) {
                this.#timers.clear(handle);
            }
        }
        this.#timer = undefined;
        this.#watchdog = undefined;
    }
}
