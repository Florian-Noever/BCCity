export const AL_EVENTS = ['ControlReady', 'RequestEvents', 'RequestSnapshot', 'OpenRecord', 'ClientError'] as const;
export type AlEvent = (typeof AL_EVENTS)[number];

export const AL_PROCEDURES = [
    'Initialize',
    'LoadSnapshot',
    'ReceiveEvents',
    'SetLogLevel',
    'SetIncludeTimestamp',
] as const;
