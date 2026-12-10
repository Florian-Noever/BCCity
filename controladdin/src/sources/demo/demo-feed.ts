import { SCHEMA_VERSION, type CityEntity, type EntitySnapshot } from '../../contracts/dto';
import { createRandom, type Random } from '../../domain/random';
import type { CityFeed, FeedListener, FeedTimers } from '../city-feed';
import { createDemoCompany } from './demo-company';
import { DemoScript } from './demo-script';

const MIN_STORY_GAP_MS = 900;
const MAX_STORY_GAP_MS = 3200;

export class DemoFeed implements CityFeed {
    readonly #timers: FeedTimers;
    readonly #random: Random;
    readonly #entities: readonly CityEntity[];
    readonly #script: DemoScript;
    readonly #handles = new Set<number>();
    #listener: FeedListener | undefined;

    constructor(seed: number, timers: FeedTimers) {
        this.#timers = timers;
        this.#random = createRandom(seed);
        this.#entities = createDemoCompany(this.#random);
        this.#script = new DemoScript(this.#entities, this.#random);
    }

    start(listener: FeedListener): void {
        this.#listener = listener;
        const snapshot: EntitySnapshot = {
            schemaVersion: SCHEMA_VERSION,
            requestId: 'demo',
            part: 'Entities',
            entities: this.#entities,
            restricted: [],
            truncated: false,
        };
        listener.entities(snapshot);
        listener.status({ state: 'Demo' });
        this.#scheduleNextStory();
    }

    stop(): void {
        for (const handle of this.#handles) {
            this.#timers.clear(handle);
        }
        this.#handles.clear();
        this.#listener = undefined;
    }

    reconnect(): void {
        return undefined;
    }

    acceptSnapshot(): void {
        return undefined;
    }

    acceptBatch(): void {
        return undefined;
    }

    #scheduleNextStory(): void {
        this.#after(this.#random.int(MIN_STORY_GAP_MS, MAX_STORY_GAP_MS), () => {
            for (const step of this.#script.nextStory(Date.now())) {
                this.#after(step.delayMs, () => this.#listener?.events([step.event]));
            }
            this.#scheduleNextStory();
        });
    }

    #after(delayMs: number, action: () => void): void {
        const handle = this.#timers.set(() => {
            this.#handles.delete(handle);
            action();
        }, delayMs);
        this.#handles.add(handle);
    }
}
