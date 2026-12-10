declare module '*.css';

declare module '*.glb' {
    const content: Uint8Array<ArrayBuffer>;
    export default content;
}
