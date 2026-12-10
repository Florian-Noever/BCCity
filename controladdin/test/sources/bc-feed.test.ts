import { describe, expect, it } from 'vitest';
import {
    SCHEMA_VERSION,
    type CityEvent,
    type EntitySnapshot,
    type EventBatch,
    type FeedError,
} from '../../src/contracts/dto';
import type { CityHost } from '../../src/host/city-host';
import { BcFeed, MAX_FAILURES, WATCHDOG_MS } from '../../src/sources/bc-feed';
import type { FeedStatus, FeedTimers } from '../../src/sources/city-feed';

class FakeTimers implements FeedTimers {
    hidden = false;
    #now = 0;
    #next = 1;
    readonly #timers = new Map<number, { at: number; callback: () => void }>();

    set(callback: () => void, delayMs: number): number {
        const handle = this.#next++;
        this.#timers.set(handle, { at: this.#now + delayMs, callback });
        return handle;
    }

    clear(handle: number): void {
        this.#timers.delete(handle);
    }

    now(): number {
        return this.#now;
    }

    isHidden(): boolean {
        return this.hidden;
    }

    advance(ms: number): void {
        const target = this.#now + ms;
        for (;;) {
            const due = [...this.#timers.entries()]
                .filter(([, timer]) => timer.at <= target)
                .sort(([, a], [, b]) => a.at - b.at)[0];
            if (due === undefined) {
                break;
            }
            this.#timers.delete(due[0]);
            this.#now = due[1].at;
            due[1].callback();
        }
        this.#now = target;
    }
}

class RecordingHost implements CityHost {
    readonly isBusinessCentral = true;
    readonly requests: { kind: 'Snapshot' | 'Events'; cursor: string; requestId: string }[] = [];

    connect(): void {
        return undefined;
    }

    requestEvents(cursor: string, requestId: string): void {
        this.requests.push({ kind: 'Events', cursor, requestId });
    }

    requestSnapshot(_part: string, requestId: string): void {
        this.requests.push({ kind: 'Snapshot', cursor: '', requestId });
    }

    openRecord(): void {
        return undefined;
    }

    reportError(): void {
        return undefined;
    }

    get last(): { kind: 'Snapshot' | 'Events'; cursor: string; requestId: string } {
        const request = this.requests.at(-1);
        if (request === undefined) {
            throw new Error('No request was made.');
        }
        return request;
    }
}

const POLL = { busyMs: 3000, idleMs: 12_000, hiddenMs: 45_000 };

function snapshot(requestId: string, error?: FeedError): EntitySnapshot {
    return {
        schemaVersion: SCHEMA_VERSION,
        requestId,
        part: 'Entities',
        entities: [],
        restricted: [],
        truncated: false,
        ...(error === undefined ? {} : { error }),
    };
}

function batch(requestId: string, cursor: string, events: CityEvent[] = [], hasMore = false): EventBatch {
    return { schemaVersion: SCHEMA_VERSION, requestId, cursor, events, hasMore };
}

const event: CityEvent = {
    id: 'e-1',
    storyKey: 's-1',
    occurredAt: '2026-12-10T09:00:00Z',
    operation: 'SalesInvoice',
    status: 'Completed',
};

function setup(): {
    feed: BcFeed;
    host: RecordingHost;
    timers: FakeTimers;
    statuses: FeedStatus[];
    events: CityEvent[];
} {
    const host = new RecordingHost();
    const timers = new FakeTimers();
    const statuses: FeedStatus[] = [];
    const events: CityEvent[] = [];
    const feed = new BcFeed(host, POLL, timers);
    feed.start({
        entities: () => undefined,
        events: received => events.push(...received),
        status: status => statuses.push(status),
    });
    return { feed, host, timers, statuses, events };
}

describe('BcFeed', () => {
    it('loads the snapshot first and then chains event polls from each response', () => {
        const { feed, host, timers, events } = setup();
        expect(host.last.kind).toBe('Snapshot');

        feed.acceptSnapshot(snapshot(host.last.requestId));
        expect(host.last).toMatchObject({ kind: 'Events', cursor: '' });

        feed.acceptBatch(batch(host.last.requestId, 'c1', [event]));
        expect(events).toStrictEqual([event]);
        expect(host.requests).toHaveLength(2);

        timers.advance(POLL.busyMs);
        expect(host.last).toMatchObject({ kind: 'Events', cursor: 'c1' });
    });

    it('polls immediately while the server reports more events', () => {
        const { feed, host, timers } = setup();
        feed.acceptSnapshot(snapshot(host.last.requestId));
        feed.acceptBatch(batch(host.last.requestId, 'c1', [], true));

        timers.advance(0);
        expect(host.last).toMatchObject({ kind: 'Events', cursor: 'c1' });
    });

    it('uses the idle and hidden intervals when nothing happens', () => {
        const { feed, host, timers } = setup();
        feed.acceptSnapshot(snapshot(host.last.requestId));
        feed.acceptBatch(batch(host.last.requestId, 'c1'));

        timers.advance(POLL.idleMs - 1);
        expect(host.requests).toHaveLength(2);
        timers.advance(1);
        expect(host.requests).toHaveLength(3);

        timers.hidden = true;
        feed.acceptBatch(batch(host.last.requestId, 'c2'));
        timers.advance(POLL.idleMs);
        expect(host.requests).toHaveLength(3);
        timers.advance(POLL.hiddenMs - POLL.idleMs);
        expect(host.requests).toHaveLength(4);
    });

    it('ignores stale and unknown responses', () => {
        const { feed, host, events } = setup();
        feed.acceptSnapshot(snapshot(host.last.requestId));
        const current = host.last.requestId;

        feed.acceptBatch(batch('someone-else', 'c9', [event]));
        expect(events).toStrictEqual([]);

        feed.acceptBatch(batch(current, 'c1', [event]));
        feed.acceptBatch(batch(current, 'c1', [event]));
        expect(events).toHaveLength(1);
    });

    it('backs off after errors and goes offline after repeated failures', () => {
        const { feed, host, timers, statuses } = setup();

        for (let attempt = 1; attempt < MAX_FAILURES; attempt++) {
            feed.acceptSnapshot(snapshot(host.last.requestId, { code: 'Boom', message: 'Server error' }));
            expect(statuses.at(-1)?.state).toBe('Retrying');
            timers.advance(60_000);
            expect(host.requests).toHaveLength(attempt + 1);
        }
        feed.acceptSnapshot(snapshot(host.last.requestId, { code: 'Boom', message: 'Server error' }));

        expect(statuses.at(-1)).toStrictEqual({ state: 'Offline', detail: 'Server error' });
        timers.advance(600_000);
        expect(host.requests).toHaveLength(MAX_FAILURES);

        feed.reconnect();
        expect(host.requests).toHaveLength(MAX_FAILURES + 1);
        expect(statuses.at(-1)?.state).toBe('Connecting');
    });

    it('retries when Business Central does not answer', () => {
        const { host, timers, statuses } = setup();

        timers.advance(WATCHDOG_MS);
        expect(statuses.at(-1)).toStrictEqual({ state: 'Retrying', detail: 'No response from Business Central.' });

        timers.advance(3000);
        expect(host.requests).toHaveLength(2);
        expect(host.last.kind).toBe('Snapshot');
    });

    it('reports stalls from the server', () => {
        const { feed, host, statuses } = setup();
        feed.acceptSnapshot(snapshot(host.last.requestId));
        feed.acceptBatch({ ...batch(host.last.requestId, 'c1'), stall: { since: '2026-12-10T09:00:00Z', pending: 4 } });

        expect(statuses.at(-1)).toStrictEqual({
            state: 'Stalled',
            stall: { since: '2026-12-10T09:00:00Z', pending: 4 },
        });
    });
});
