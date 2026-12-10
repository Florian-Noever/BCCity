import type { CityEntity } from '../contracts/dto';

export const NEUTRAL_TINT = '#ffffff';
export const BROKEN_DOWN_TINT = '#ff4b4b';
export const GROUND_COLOR = '#a7c48a';
export const SKY_COLOR = '#cfe3ea';

const BLOCKED_TINT = '#ff8f8f';

export function buildingTint(entity: CityEntity): string {
    return entity.blocked === true ? BLOCKED_TINT : NEUTRAL_TINT;
}
