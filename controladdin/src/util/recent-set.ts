export class RecentSet<T> {
    readonly #capacity: number;
    readonly #items = new Set<T>();

    constructor(capacity: number) {
        this.#capacity = capacity;
    }

    has(item: T): boolean {
        return this.#items.has(item);
    }

    add(item: T): void {
        this.#items.delete(item);
        this.#items.add(item);
        if (this.#items.size > this.#capacity) {
            const oldest = this.#items.values().next();
            if (oldest.done !== true) {
                this.#items.delete(oldest.value);
            }
        }
    }
}
