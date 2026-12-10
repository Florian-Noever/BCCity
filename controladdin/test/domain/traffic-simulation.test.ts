import { describe, expect, it } from 'vitest';
import type { CityEntity, CityEvent, EventStatus } from '../../src/contracts/dto';
import { CityState } from '../../src/domain/city/city-state';
import { TrafficSimulation } from '../../src/domain/traffic/traffic-simulation';

const customer: CityEntity = {
    kind: 'Customer',
    id: 'c-1',
    no: 'C1',
    name: 'Adatum',
    createdAt: '2024-01-01T00:00:00Z',
};
const warehouse: CityEntity = {
    kind: 'Location',
    id: 'l-1',
    no: 'BLUE',
    name: 'Blue',
    createdAt: '2024-01-01T00:00:00Z',
};

function shipment(id: string, status: EventStatus = 'Completed'): CityEvent {
    return {
        id,
        storyKey: `story-${id}`,
        occurredAt: '2026-12-10T09:00:00Z',
        operation: 'SalesShipment',
        status,
        source: { kind: 'Location', id: 'l-1', no: 'BLUE' },
        destination: { kind: 'Customer', id: 'c-1', no: 'C1' },
    };
}

function simulation(maxVehicles = 10): TrafficSimulation {
    return new TrafficSimulation(new CityState([customer, warehouse]), { minAnimationSeconds: 6, maxVehicles });
}

function run(traffic: TrafficSimulation, seconds: number): void {
    for (let elapsed = 0; elapsed < seconds; elapsed += 1 / 60) {
        traffic.step(1 / 60);
    }
}

describe('TrafficSimulation', () => {
    it('drives a vehicle through its lifecycle and removes it when done', () => {
        const traffic = simulation();

        expect(traffic.dispatch(shipment('e-1'))).toBe('Spawned');
        const [vehicle] = [...traffic.vehicles];
        expect(vehicle?.kind).toBe('DeliveryTruck');

        run(traffic, 3);
        expect(vehicle?.phase).toBe('EnRoute');

        run(traffic, 40);
        expect(traffic.vehicleCount).toBe(0);
    });

    it('takes at least the minimum animation time', () => {
        const traffic = simulation();
        traffic.dispatch(shipment('e-1'));

        run(traffic, 5.5);
        expect(traffic.vehicleCount).toBe(1);
    });

    it('ignores duplicate events', () => {
        const traffic = simulation();

        expect(traffic.dispatch(shipment('e-1'))).toBe('Spawned');
        expect(traffic.dispatch(shipment('e-1'))).toBe('Duplicate');
        expect(traffic.vehicleCount).toBe(1);
    });

    it('caps normal traffic but always admits failures', () => {
        const traffic = simulation(1);
        traffic.dispatch(shipment('e-1'));

        expect(traffic.dispatch(shipment('e-2'))).toBe('Capped');
        expect(traffic.dispatch(shipment('e-3', 'Failed'))).toBe('Spawned');
        expect(traffic.cappedCount).toBe(1);
    });

    it('breaks a failed delivery down on the way', () => {
        const traffic = simulation();
        traffic.dispatch(shipment('e-1', 'Failed'));
        const [vehicle] = [...traffic.vehicles];

        run(traffic, 12);
        expect(vehicle?.phase).toBe('BrokenDown');
    });

    it('falls back to the town hall for unknown parties', () => {
        const traffic = simulation();
        const event: CityEvent = {
            ...shipment('e-1'),
            destination: { kind: 'Customer', id: 'unknown', no: 'X' },
        };

        expect(traffic.dispatch(event)).toBe('Spawned');
    });
});
