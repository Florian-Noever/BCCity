export interface Random {
    next(): number;
    int(minInclusive: number, maxExclusive: number): number;
    pick<T>(items: readonly T[]): T;
    chance(probability: number): boolean;
}

export function hashString(text: string): number {
    let hash = 0x811c9dc5;
    for (let index = 0; index < text.length; index++) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

export function createRandom(seed: number): Random {
    let state = seed >>> 0;

    const next = (): number => {
        state = (state + 0x6d2b79f5) >>> 0;
        let mixed = state;
        mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };

    return {
        next,
        int: (minInclusive, maxExclusive) => minInclusive + Math.floor(next() * (maxExclusive - minInclusive)),
        pick: items => {
            const item = items[Math.floor(next() * items.length)];
            if (item === undefined) {
                throw new Error('Cannot pick from an empty list.');
            }
            return item;
        },
        chance: probability => next() < probability,
    };
}
