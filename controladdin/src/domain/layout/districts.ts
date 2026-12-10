import type { EntityKind } from '../../contracts/dto';

export const DISTRICTS = ['Civic', 'Commercial', 'Industrial', 'Warehouse'] as const;
export type District = (typeof DISTRICTS)[number];

interface DistrictRule {
    readonly district: District;
    readonly order: number;
}

const KIND_RULES: Readonly<Record<EntityKind, DistrictRule>> = {
    Company: { district: 'Civic', order: 0 },
    PostOffice: { district: 'Civic', order: 1 },
    RecyclingCenter: { district: 'Civic', order: 2 },
    BankAccount: { district: 'Civic', order: 3 },
    Customer: { district: 'Commercial', order: 0 },
    PowerStation: { district: 'Industrial', order: 0 },
    Vendor: { district: 'Industrial', order: 1 },
    CargoTerminal: { district: 'Warehouse', order: 0 },
    Location: { district: 'Warehouse', order: 1 },
};

export function districtOf(kind: EntityKind): District {
    return KIND_RULES[kind].district;
}

export function districtOrder(kind: EntityKind): number {
    return KIND_RULES[kind].order;
}

export function blockBelongsTo(district: District, ring: number, angleDegrees: number, civicRings: number): boolean {
    if (district === 'Civic') {
        return ring <= civicRings;
    }
    if (ring <= civicRings) {
        return false;
    }
    switch (district) {
        case 'Commercial':
            return angleDegrees > -90 && angleDegrees <= 90;
        case 'Industrial':
            return angleDegrees > 90;
        case 'Warehouse':
            return angleDegrees <= -90;
    }
}
