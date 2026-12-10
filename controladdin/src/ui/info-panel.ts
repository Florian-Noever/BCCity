import type { RecordLink } from '../contracts/dto';
import type { Plot } from '../domain/layout/city-layout';
import { element } from './dom';

const KIND_LABELS: Readonly<Record<Plot['entity']['kind'], string>> = {
    Company: 'Town hall',
    Customer: 'Customer',
    Vendor: 'Vendor',
    Location: 'Warehouse',
    BankAccount: 'Bank',
    PostOffice: 'Post office',
    PowerStation: 'Power station',
    RecyclingCenter: 'Recycling center',
    CargoTerminal: 'Cargo terminal',
};

export class InfoPanel {
    readonly root = element('aside', 'cc-info');
    readonly #onOpen: (record: RecordLink) => void;

    constructor(onOpen: (record: RecordLink) => void) {
        this.#onOpen = onOpen;
        this.root.hidden = true;
    }

    show(plot: Plot): void {
        const { entity } = plot;
        const close = element('button', 'cc-info__close', '×');
        close.type = 'button';
        close.setAttribute('aria-label', 'Close');
        close.addEventListener('click', () => {
            this.hide();
        });

        const facts = element('dl', 'cc-info__facts');
        facts.append(element('dt', '', 'No.'), element('dd', '', entity.no));
        if (entity.revenue !== undefined) {
            facts.append(element('dt', '', 'Revenue'), element('dd', '', entity.revenue.toLocaleString()));
        }
        if (entity.blocked === true) {
            facts.append(element('dt', '', 'Status'), element('dd', '', 'Blocked'));
        }

        this.root.replaceChildren(
            close,
            element('p', 'cc-info__kind', KIND_LABELS[entity.kind]),
            element('h2', 'cc-info__name', entity.name),
            facts,
        );
        const record = entity.record;
        if (record !== undefined) {
            const open = element('button', 'cc-button', 'Open in Business Central');
            open.type = 'button';
            open.addEventListener('click', () => {
                this.#onOpen(record);
            });
            this.root.append(open);
        }
        this.root.hidden = false;
    }

    hide(): void {
        this.root.hidden = true;
    }
}
