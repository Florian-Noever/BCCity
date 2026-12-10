import ALHelper from '@floriannoever/bc-controladdin-helper';
import ALLogger from '@floriannoever/bc-controladdin-helper/ALLogger';
import type { RecordLink, SnapshotPartName } from '../contracts/dto';
import { parseCityConfig, parseEntitySnapshot, parseEventBatch } from '../contracts/guards';
import { AL_PROCEDURES, type AlEvent } from './al-contract';
import type { CityHost, HostListener } from './city-host';

const ERROR_REPORT_INTERVAL_MS = 30_000;
const MAX_ERROR_DETAILS_LENGTH = 2000;

export class BcHost implements CityHost {
    readonly isBusinessCentral = true;
    #lastErrorReport = Number.NEGATIVE_INFINITY;

    connect(listener: HostListener): void {
        const initialize = (config: unknown): void => {
            this.#guard('Initialize', () => {
                listener.initialize(parseCityConfig(config));
            });
        };
        const loadSnapshot = (part: unknown): void => {
            this.#guard('LoadSnapshot', () => {
                listener.snapshot(parseEntitySnapshot(part));
            });
        };
        const receiveEvents = (batch: unknown): void => {
            this.#guard('ReceiveEvents', () => {
                listener.events(parseEventBatch(batch));
            });
        };

        ALHelper.makeFunctionAccessible(initialize);
        ALHelper.makeFunctionAccessible(loadSnapshot);
        ALHelper.makeFunctionAccessible(receiveEvents);
        ALLogger.init();
        assertProceduresRegistered();

        ALHelper.onClosed(() => {
            listener.closed();
        });
        this.#invoke('ControlReady');
    }

    requestEvents(cursor: string, requestId: string): void {
        this.#invoke('RequestEvents', cursor, requestId);
    }

    requestSnapshot(part: SnapshotPartName, requestId: string): void {
        this.#invoke('RequestSnapshot', part, requestId);
    }

    openRecord(record: RecordLink): void {
        this.#invoke('OpenRecord', record.tableNo, record.systemId);
    }

    reportError(message: string, details: string): void {
        const now = Date.now();
        if (now - this.#lastErrorReport < ERROR_REPORT_INTERVAL_MS) {
            return;
        }
        this.#lastErrorReport = now;
        this.#invoke('ClientError', message, details.slice(0, MAX_ERROR_DETAILS_LENGTH));
    }

    #invoke(event: AlEvent, ...args: unknown[]): void {
        ALHelper.invokeEvent(event, ...args);
    }

    #guard(procedure: string, action: () => void): void {
        try {
            action();
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            ALLogger.error('BcHost', `${procedure} failed: ${message}`, error);
            this.reportError(`${procedure} failed`, message);
        }
    }
}

function assertProceduresRegistered(): void {
    const missing = AL_PROCEDURES.filter(name => typeof Reflect.get(window, name) !== 'function');
    if (missing.length > 0) {
        throw new Error(`Control add-in procedures are not registered: ${missing.join(', ')}`);
    }
}
