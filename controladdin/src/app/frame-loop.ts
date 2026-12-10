const FIXED_STEP_SECONDS = 1 / 60;
const MAX_FRAME_SECONDS = 0.25;

export class FrameLoop {
    readonly #step: (deltaSeconds: number) => void;
    readonly #render: (timeSeconds: number) => void;
    #handle: number | undefined;
    #last = 0;
    #accumulator = 0;
    #time = 0;

    constructor(step: (deltaSeconds: number) => void, render: (timeSeconds: number) => void) {
        this.#step = step;
        this.#render = render;
    }

    start(): void {
        if (this.#handle !== undefined) {
            return;
        }
        this.#last = performance.now();
        this.#handle = requestAnimationFrame(this.#frame);
    }

    stop(): void {
        if (this.#handle !== undefined) {
            cancelAnimationFrame(this.#handle);
            this.#handle = undefined;
        }
    }

    readonly #frame = (now: number): void => {
        this.#accumulator += Math.min((now - this.#last) / 1000, MAX_FRAME_SECONDS);
        this.#last = now;
        while (this.#accumulator >= FIXED_STEP_SECONDS) {
            this.#step(FIXED_STEP_SECONDS);
            this.#time += FIXED_STEP_SECONDS;
            this.#accumulator -= FIXED_STEP_SECONDS;
        }
        this.#render(this.#time);
        this.#handle = requestAnimationFrame(this.#frame);
    };
}
