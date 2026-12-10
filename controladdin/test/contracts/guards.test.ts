import { describe, expect, it } from 'vitest';
import { ContractError, parseCityConfig, parseEntitySnapshot, parseEventBatch } from '../../src/contracts/guards';
import { readFixture } from '../fixtures';

describe('contract guards', () => {
    it('parses the event batch fixture', () => {
        const batch = parseEventBatch(readFixture('event-batch.json'));

        expect(batch.events).toHaveLength(2);
        expect(batch.events[0]?.operation).toBe('SalesShipment');
        expect(batch.events[1]?.amount).toBe(4218.5);
        expect(batch.stall).toStrictEqual({ since: '2026-12-10T09:14:40.000Z', pending: 3 });
    });

    it('parses the entity snapshot fixture', () => {
        const snapshot = parseEntitySnapshot(readFixture('entity-snapshot.json'));

        expect(snapshot.entities.map(entity => entity.kind)).toStrictEqual(['Company', 'Customer', 'Location']);
        expect(snapshot.restricted).toStrictEqual(['Vendor']);
    });

    it('parses the config fixture', () => {
        expect(parseCityConfig(readFixture('city-config.json')).poll.busyMs).toBe(3000);
    });

    it('omits absent optional fields instead of setting them to undefined', () => {
        const batch = parseEventBatch(readFixture('event-batch.json'));

        expect(Object.hasOwn(batch.events[1] ?? {}, 'source')).toBe(false);
        expect(Object.hasOwn(batch, 'error')).toBe(false);
    });

    it('rejects an unknown operation with the failing path', () => {
        const batch = structuredClone(readFixture('event-batch.json')) as { events: { operation: string }[] };
        batch.events[1] = { ...batch.events[1], operation: 'Teleport' };

        expect(() => parseEventBatch(batch)).toThrow(
            new ContractError('batch.events[1].operation', "unknown value 'Teleport'"),
        );
    });

    it('rejects an unsupported schema version', () => {
        expect(() => parseCityConfig({ schemaVersion: 2 })).toThrow('unsupported version 2');
    });
});
