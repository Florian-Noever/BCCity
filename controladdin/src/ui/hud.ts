import type { CityMode } from '../contracts/dto';
import type { FeedStatus } from '../sources/city-feed';
import { element } from './dom';

const STATE_LABELS: Readonly<Record<FeedStatus['state'], string>> = {
    Connecting: 'Connecting…',
    Live: 'Live',
    Stalled: 'Waiting for open transactions',
    Retrying: 'Reconnecting…',
    Offline: 'Offline',
    Demo: 'Demo mode',
};

export class Hud {
    readonly root = element('section', 'cc-hud');
    readonly #title = element('h1', 'cc-hud__title');
    readonly #badges = element('div', 'cc-hud__badges');
    readonly #status = element('div', 'cc-hud__status');
    readonly #counts = element('div', 'cc-hud__counts');
    readonly #reconnect = element('button', 'cc-button', 'Reconnect');

    constructor(onReconnect: () => void) {
        this.#reconnect.type = 'button';
        this.#reconnect.hidden = true;
        this.#reconnect.addEventListener('click', onReconnect);
        this.root.append(this.#title, this.#badges, this.#status, this.#counts, this.#reconnect);
    }

    setCompany(name: string, mode: CityMode, sandbox: boolean): void {
        this.#title.textContent = name;
        this.#badges.replaceChildren(
            element('span', `cc-badge cc-badge--${mode.toLowerCase()}`, mode === 'Live' ? 'LIVE' : 'DEMO'),
            ...(sandbox ? [element('span', 'cc-badge cc-badge--sandbox', 'SANDBOX')] : []),
        );
    }

    setStatus(status: FeedStatus): void {
        this.#status.dataset['state'] = status.state;
        const pending = status.stall === undefined ? '' : ` (${status.stall.pending} pending)`;
        const detail = status.detail === undefined ? '' : ` – ${status.detail}`;
        this.#status.textContent = `${STATE_LABELS[status.state]}${pending}${detail}`;
        this.#reconnect.hidden = status.state !== 'Offline';
    }

    setCounts(vehicles: number, events: number): void {
        this.#counts.textContent = `${vehicles} vehicles · ${events} events`;
    }
}
