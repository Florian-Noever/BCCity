import type { CityConfig, CityEvent, EntitySnapshot, RecordLink } from '../contracts/dto';
import { CityState } from '../domain/city/city-state';
import { hashString } from '../domain/random';
import { TrafficSimulation } from '../domain/traffic/traffic-simulation';
import type { CityHost } from '../host/city-host';
import { CityRenderer } from '../render/city-renderer';
import { BcFeed } from '../sources/bc-feed';
import { browserTimers, type CityFeed, type FeedListener } from '../sources/city-feed';
import { DemoFeed } from '../sources/demo/demo-feed';
import { element } from '../ui/dom';
import { Hud } from '../ui/hud';
import { InfoPanel } from '../ui/info-panel';
import { Ticker } from '../ui/ticker';
import { FrameLoop } from './frame-loop';

const TOAST_MS = 2500;

export class CityApp {
    readonly #root: HTMLElement;
    readonly #host: CityHost;
    readonly #hud: Hud;
    readonly #ticker = new Ticker();
    readonly #info: InfoPanel;
    readonly #loop: FrameLoop;
    #renderer: CityRenderer | undefined;
    #feed: CityFeed | undefined;
    #config: CityConfig | undefined;
    #traffic: TrafficSimulation | undefined;
    #eventCount = 0;

    constructor(root: HTMLElement, host: CityHost) {
        this.#root = root;
        this.#host = host;
        this.#hud = new Hud(() => this.#feed?.reconnect());
        this.#info = new InfoPanel(record => {
            this.#openRecord(record);
        });
        this.#loop = new FrameLoop(
            deltaSeconds => this.#traffic?.step(deltaSeconds),
            timeSeconds => {
                this.#renderer?.render(this.#traffic?.vehicles ?? [], timeSeconds);
                this.#hud.setCounts(this.#traffic?.vehicleCount ?? 0, this.#eventCount);
            },
        );
        root.append(this.#hud.root, this.#info.root, this.#ticker.root);
    }

    start(): void {
        this.#host.connect({
            initialize: config => {
                this.#initialize(config);
            },
            snapshot: snapshot => this.#feed?.acceptSnapshot(snapshot),
            events: batch => this.#feed?.acceptBatch(batch),
            closed: () => {
                this.dispose();
            },
        });
    }

    dispose(): void {
        this.#feed?.stop();
        this.#loop.stop();
        this.#renderer?.dispose();
    }

    #initialize(config: CityConfig): void {
        this.#feed?.stop();
        this.#config = config;
        this.#hud.setCompany(config.companyName, config.mode, config.sandbox);
        if (this.#renderer === undefined) {
            this.#renderer = new CityRenderer(this.#root, config.maxVehicles);
            this.#renderer.canvas.addEventListener('click', this.#onCanvasClick);
        }
        const listener: FeedListener = {
            entities: snapshot => {
                this.#loadCity(snapshot);
            },
            events: events => {
                this.#dispatch(events);
            },
            status: status => {
                this.#hud.setStatus(status);
            },
        };
        this.#feed =
            config.mode === 'Demo'
                ? new DemoFeed(hashString(config.companyName), browserTimers)
                : new BcFeed(this.#host, config.poll, browserTimers);
        this.#feed.start(listener);
        this.#loop.start();
    }

    #loadCity(snapshot: EntitySnapshot): void {
        const config = this.#config;
        if (config === undefined) {
            return;
        }
        const city = new CityState(snapshot.entities);
        this.#traffic = new TrafficSimulation(city, {
            minAnimationSeconds: config.minAnimationSeconds,
            maxVehicles: config.maxVehicles,
        });
        this.#renderer?.setCity(city);
        this.#info.hide();
    }

    #dispatch(events: readonly CityEvent[]): void {
        for (const event of events) {
            this.#eventCount++;
            this.#traffic?.dispatch(event);
            this.#ticker.push(event);
        }
    }

    #openRecord(record: RecordLink): void {
        if (this.#host.isBusinessCentral) {
            this.#host.openRecord(record);
            return;
        }
        const toast = element('div', 'cc-toast', 'Opening records works inside Business Central.');
        this.#root.append(toast);
        window.setTimeout(() => {
            toast.remove();
        }, TOAST_MS);
    }

    readonly #onCanvasClick = (event: MouseEvent): void => {
        const plot = this.#renderer?.pickPlot(event.clientX, event.clientY);
        if (plot === undefined) {
            this.#info.hide();
        } else {
            this.#info.show(plot);
        }
    };
}
