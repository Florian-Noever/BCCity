import { SCHEMA_VERSION, type CityConfig, type CityEvent } from '../src/contracts/dto';
import { createRandom } from '../src/domain/random';
import { createDemoCompany } from '../src/sources/demo/demo-company';
import { DemoScript } from '../src/sources/demo/demo-script';

const params = new URLSearchParams(location.search);
const BATCH_SIZE = 50;

function numberParam(name: string, fallback: number): number {
    const value = Number(params.get(name) ?? Number.NaN);
    return Number.isFinite(value) ? value : fallback;
}

function callProcedure(name: string, payload: unknown): void {
    const procedure: unknown = Reflect.get(window, name);
    if (typeof procedure !== 'function') {
        throw new Error(`Procedure ${name} is not registered.`);
    }
    Reflect.apply(procedure, window, [payload]);
}

function installFakeHost(): void {
    const latencyMs = numberParam('latency', 120);
    const errorRate = numberParam('errorRate', 0);
    const random = createRandom(42);
    const entities = createDemoCompany(random);
    const script = new DemoScript(entities, random);
    const log: CityEvent[] = [];

    window.setInterval(() => {
        for (const step of script.nextStory(Date.now())) {
            window.setTimeout(() => log.push(step.event), step.delayMs);
        }
    }, 1800);

    const config: CityConfig = {
        schemaVersion: SCHEMA_VERSION,
        mode: 'Live',
        companyName: 'CRONUS (fake BC host)',
        sandbox: true,
        minAnimationSeconds: 6,
        maxVehicles: 150,
        poll: { busyMs: 1500, idleMs: 4000, hiddenMs: 20_000 },
    };

    const respond = (name: string, args: readonly unknown[]): void => {
        const requestId = typeof args[1] === 'string' ? args[1] : '';
        const failed = random.chance(errorRate);
        const error = failed ? { error: { code: 'Simulated', message: 'Simulated server error' } } : {};
        switch (name) {
            case 'ControlReady':
                callProcedure('Initialize', config);
                break;
            case 'RequestSnapshot':
                callProcedure('LoadSnapshot', {
                    schemaVersion: SCHEMA_VERSION,
                    requestId,
                    part: 'Entities',
                    entities,
                    restricted: [],
                    truncated: false,
                    ...error,
                });
                break;
            case 'RequestEvents': {
                const requested = Number(args[0]);
                const from = args[0] === '' || !Number.isInteger(requested) ? log.length : requested;
                const events = failed ? [] : log.slice(from, from + BATCH_SIZE);
                const cursor = from + events.length;
                callProcedure('ReceiveEvents', {
                    schemaVersion: SCHEMA_VERSION,
                    requestId,
                    cursor: String(failed ? from : cursor),
                    events,
                    hasMore: cursor < log.length,
                    ...error,
                });
                break;
            }
            default:
                console.warn(`[fake BC] ${name}`, args);
        }
    };

    const environment = {
        UserName: 'DEV',
        CompanyName: 'CRONUS',
        DeviceCategory: 0,
        Platform: 1,
        UserInteractionMode: 0,
        Busy: false,
        OnBusyChanged: undefined,
        OnClosed: undefined,
    };

    window.Microsoft = {
        Dynamics: {
            NAV: {
                GetEnvironment: () => environment,
                InvokeExtensibilityMethod: (name, args, _skipIfBusy, onSuccess) => {
                    window.setTimeout(() => {
                        respond(name, args);
                        onSuccess?.();
                    }, latencyMs);
                },
                GetImageResource: name => name,
                OpenWindow: url => {
                    window.open(url);
                },
            },
        },
    };
}

if (params.get('host') === 'bc') {
    installFakeHost();
}
