import { SCHEMA_VERSION, type CityConfig } from '../contracts/dto';
import type { CityHost, HostListener } from './city-host';

const STANDALONE_CONFIG: CityConfig = {
    schemaVersion: SCHEMA_VERSION,
    mode: 'Demo',
    companyName: 'CRONUS Demo City',
    sandbox: true,
    minAnimationSeconds: 6,
    maxVehicles: 150,
    poll: { busyMs: 3000, idleMs: 12_000, hiddenMs: 45_000 },
};

export class StandaloneHost implements CityHost {
    readonly isBusinessCentral = false;

    connect(listener: HostListener): void {
        queueMicrotask(() => {
            listener.initialize(STANDALONE_CONFIG);
        });
    }

    requestEvents(): void {
        throw new Error('The standalone host has no Business Central feed.');
    }

    requestSnapshot(): void {
        throw new Error('The standalone host has no Business Central feed.');
    }

    openRecord(): void {
        return undefined;
    }

    reportError(message: string, details: string): void {
        console.error(message, details);
    }
}
