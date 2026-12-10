import type { CityEvent } from '../contracts/dto';
import { element } from './dom';

const MAX_LINES = 6;

export class Ticker {
    readonly root = element('ol', 'cc-ticker');

    push(event: CityEvent): void {
        const line = element('li', `cc-ticker__line cc-ticker__line--${event.status.toLowerCase()}`, describe(event));
        this.root.prepend(line);
        while (this.root.childElementCount > MAX_LINES) {
            this.root.lastElementChild?.remove();
        }
    }
}

function describe(event: CityEvent): string {
    const words = event.operation.replace(/([a-z])([A-Z])/g, '$1 $2');
    const document = event.documentNo === undefined ? '' : ` ${event.documentNo}`;
    const target = event.destination?.no ?? event.source?.no;
    const party = target === undefined ? '' : ` → ${target}`;
    const failed = event.status === 'Failed' ? ' (failed)' : '';
    return `${words}${document}${party}${failed}`;
}
