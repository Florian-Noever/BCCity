export class MinHeap<T> {
    readonly #items: T[] = [];
    readonly #priorities: number[] = [];

    get size(): number {
        return this.#items.length;
    }

    push(item: T, priority: number): void {
        this.#items.push(item);
        this.#priorities.push(priority);
        this.#siftUp(this.#items.length - 1);
    }

    pop(): T | undefined {
        const top = this.#items[0];
        const lastItem = this.#items.pop();
        const lastPriority = this.#priorities.pop();
        if (this.#items.length > 0 && lastItem !== undefined && lastPriority !== undefined) {
            this.#items[0] = lastItem;
            this.#priorities[0] = lastPriority;
            this.#siftDown(0);
        }
        return top;
    }

    #siftUp(start: number): void {
        let index = start;
        while (index > 0) {
            const parent = (index - 1) >> 1;
            if (this.#priority(parent) <= this.#priority(index)) {
                return;
            }
            this.#swap(index, parent);
            index = parent;
        }
    }

    #siftDown(start: number): void {
        let index = start;
        for (;;) {
            const left = index * 2 + 1;
            const right = left + 1;
            let smallest = index;
            if (left < this.#items.length && this.#priority(left) < this.#priority(smallest)) {
                smallest = left;
            }
            if (right < this.#items.length && this.#priority(right) < this.#priority(smallest)) {
                smallest = right;
            }
            if (smallest === index) {
                return;
            }
            this.#swap(index, smallest);
            index = smallest;
        }
    }

    #priority(index: number): number {
        return this.#priorities[index] ?? Number.POSITIVE_INFINITY;
    }

    #swap(a: number, b: number): void {
        const items = this.#items;
        const priorities = this.#priorities;
        [items[a], items[b]] = [items[b] as T, items[a] as T];
        [priorities[a], priorities[b]] = [this.#priority(b), this.#priority(a)];
    }
}
