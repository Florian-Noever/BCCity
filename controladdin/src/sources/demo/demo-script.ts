import type { CityEntity, CityEvent, EntityKind, EntityRef, EventStatus, Operation } from '../../contracts/dto';
import type { Random } from '../../domain/random';
import { OPERATION_VISUALS } from '../../domain/traffic/operation-visuals';
import { uuid } from './demo-company';

export interface ScheduledEvent {
    readonly delayMs: number;
    readonly event: CityEvent;
}

interface StoryStep {
    readonly operation: Operation;
    readonly delayMs: number;
}

interface Story {
    readonly weight: number;
    readonly steps: readonly StoryStep[];
}

const STORIES: readonly Story[] = [
    {
        weight: 20,
        steps: [
            { operation: 'SalesShipment', delayMs: 0 },
            { operation: 'SalesInvoice', delayMs: 2500 },
            { operation: 'EmailSend', delayMs: 4000 },
        ],
    },
    { weight: 10, steps: [{ operation: 'CustomerPayment', delayMs: 0 }] },
    {
        weight: 9,
        steps: [
            { operation: 'PurchaseReceipt', delayMs: 0 },
            { operation: 'PurchaseInvoice', delayMs: 3000 },
        ],
    },
    { weight: 6, steps: [{ operation: 'VendorPayment', delayMs: 0 }] },
    { weight: 7, steps: [{ operation: 'JobQueueRun', delayMs: 0 }] },
    { weight: 5, steps: [{ operation: 'EmailSend', delayMs: 0 }] },
    {
        weight: 3,
        steps: [
            { operation: 'TransferShipment', delayMs: 0 },
            { operation: 'TransferReceipt', delayMs: 7000 },
        ],
    },
    {
        weight: 2,
        steps: [
            { operation: 'SalesReturnReceipt', delayMs: 0 },
            { operation: 'SalesCreditMemo', delayMs: 2500 },
        ],
    },
    { weight: 2, steps: [{ operation: 'ProductionOutput', delayMs: 0 }] },
    { weight: 1, steps: [{ operation: 'InventoryAdjustment', delayMs: 0 }] },
    { weight: 1, steps: [{ operation: 'DropShipment', delayMs: 0 }] },
    { weight: 1, steps: [{ operation: 'PurchaseReturnShipment', delayMs: 0 }] },
    { weight: 1, steps: [{ operation: 'CustomerRefund', delayMs: 0 }] },
    { weight: 1, steps: [{ operation: 'AssemblyOutput', delayMs: 0 }] },
];

const FAILURE_RATE: Partial<Record<Operation, number>> = { JobQueueRun: 0.12, EmailSend: 0.08 };

const DOCUMENT_PREFIX: Partial<Record<Operation, string>> = {
    SalesShipment: 'S-SHPT',
    SalesInvoice: 'S-INV',
    SalesCreditMemo: 'S-CR',
    PurchaseReceipt: 'P-RCPT',
    PurchaseInvoice: 'P-INV',
    TransferShipment: 'T-SHPT',
    TransferReceipt: 'T-RCPT',
};

export class DemoScript {
    readonly #random: Random;
    readonly #byKind = new Map<EntityKind, CityEntity[]>();
    readonly #totalWeight = STORIES.reduce((sum, story) => sum + story.weight, 0);
    #documentNo = 100_000;

    constructor(entities: readonly CityEntity[], random: Random) {
        this.#random = random;
        for (const entity of entities) {
            const list = this.#byKind.get(entity.kind) ?? [];
            list.push(entity);
            this.#byKind.set(entity.kind, list);
        }
    }

    nextStory(now: number): ScheduledEvent[] {
        const story = this.#pickStory();
        const storyKey = `story-${uuid(this.#random)}`;
        const customer = this.#pickRef('Customer');
        const vendor = this.#pickRef('Vendor');
        const location = this.#pickRef('Location');
        return story.steps.map(step => ({
            delayMs: step.delayMs,
            event: this.#event(step.operation, storyKey, now + step.delayMs, { customer, vendor, location }),
        }));
    }

    #event(
        operation: Operation,
        storyKey: string,
        occurredAt: number,
        parties: Readonly<Record<'customer' | 'vendor' | 'location', EntityRef | undefined>>,
    ): CityEvent {
        const visual = OPERATION_VISUALS[operation];
        const source = this.#partyFor(visual.from, parties);
        const destination = this.#partyFor(visual.to, parties);
        const prefix = DOCUMENT_PREFIX[operation];
        const status: EventStatus = this.#random.chance(FAILURE_RATE[operation] ?? 0) ? 'Failed' : 'Completed';
        return {
            id: uuid(this.#random),
            storyKey,
            occurredAt: new Date(occurredAt).toISOString(),
            operation,
            status,
            ...(source === undefined ? {} : { source }),
            ...(destination === undefined ? {} : { destination }),
            ...(prefix === undefined ? {} : { documentNo: `${prefix}${this.#documentNo++}` }),
            quantity: this.#random.int(1, 40),
            amount: Math.round(this.#random.next() * 25_000 * 100) / 100,
        };
    }

    #partyFor(
        kind: EntityKind,
        parties: Readonly<Record<'customer' | 'vendor' | 'location', EntityRef | undefined>>,
    ): EntityRef | undefined {
        switch (kind) {
            case 'Customer':
                return parties.customer;
            case 'Vendor':
                return parties.vendor;
            case 'Location':
                return parties.location;
            default:
                return this.#pickRef(kind);
        }
    }

    #pickStory(): Story {
        let ticket = this.#random.next() * this.#totalWeight;
        for (const story of STORIES) {
            ticket -= story.weight;
            if (ticket <= 0) {
                return story;
            }
        }
        return this.#random.pick(STORIES);
    }

    #pickRef(kind: EntityKind): EntityRef | undefined {
        const candidates = this.#byKind.get(kind);
        if (candidates === undefined || candidates.length === 0) {
            return undefined;
        }
        const entity = this.#random.pick(candidates);
        return { kind: entity.kind, id: entity.id, no: entity.no };
    }
}
