import type { CityEntity, EntityKind } from '../../contracts/dto';
import type { Random } from '../../domain/random';

export interface DemoCompanySize {
    readonly customers: number;
    readonly vendors: number;
    readonly locations: number;
    readonly bankAccounts: number;
}

const DEFAULT_DEMO_SIZE: DemoCompanySize = { customers: 72, vendors: 20, locations: 4, bankAccounts: 3 };

const TABLE_NO: Partial<Record<EntityKind, number>> = {
    Company: 79,
    Customer: 18,
    Vendor: 23,
    Location: 14,
    BankAccount: 270,
};

const CUSTOMER_PREFIXES = [
    'Adatum',
    'Trey',
    'Alpine',
    'Relecloud',
    'Coho',
    'Fabrikam',
    'Litware',
    'Northwind',
    'Tailspin',
    'Wingtip',
    'Contoso',
    'Margie',
];
const CUSTOMER_SUFFIXES = [
    'Corporation',
    'Research',
    'Ski House',
    'Winery',
    'Travel',
    'Toys',
    'Traders',
    'Outlet',
    'Design',
    'Studios',
    'Foods',
    'Labs',
];
const VENDOR_PREFIXES = [
    'First Up',
    'Fabrikam',
    'Graphic',
    'Wide World',
    'Proseware',
    'Lucerne',
    'Humongous',
    'Blue Yonder',
];
const VENDOR_SUFFIXES = [
    'Consultants',
    'Manufacturing',
    'Design Institute',
    'Importers',
    'Supplies',
    'Publishing',
    'Industries',
    'Metals',
];
const LOCATION_NAMES = ['Main Warehouse', 'East Depot', 'West Hub', 'Harbour Store', 'North Yard', 'South Annex'];
const BANK_NAMES = ['World Wide Bank', 'Giro Bank', 'Savings Union', 'Merchant Trust', 'City Credit'];

const FIRST_CREATED = Date.parse('2016-01-04T08:00:00.000Z');
const DAY_MS = 86_400_000;

export function createDemoCompany(random: Random, size: DemoCompanySize = DEFAULT_DEMO_SIZE): CityEntity[] {
    const entities: CityEntity[] = [entity(random, 'Company', 'CRONUS', 'CRONUS International Ltd.', 0)];
    for (let index = 0; index < size.customers; index++) {
        const name = `${random.pick(CUSTOMER_PREFIXES)} ${random.pick(CUSTOMER_SUFFIXES)}`;
        entities.push({
            ...entity(random, 'Customer', `C${pad(index + 1)}`, name, 20 + index * 45),
            revenue: Math.round(10 ** (3 + random.next() * 3.6)),
            ...(random.chance(0.04) ? { blocked: true } : {}),
        });
    }
    for (let index = 0; index < size.vendors; index++) {
        const name = `${random.pick(VENDOR_PREFIXES)} ${random.pick(VENDOR_SUFFIXES)}`;
        entities.push(entity(random, 'Vendor', `V${pad(index + 1)}`, name, 10 + index * 120));
    }
    for (let index = 0; index < size.locations; index++) {
        const name = LOCATION_NAMES[index % LOCATION_NAMES.length] ?? 'Warehouse';
        entities.push(entity(random, 'Location', `LOC${index + 1}`, name, index * 400));
    }
    for (let index = 0; index < size.bankAccounts; index++) {
        const name = BANK_NAMES[index % BANK_NAMES.length] ?? 'Bank';
        entities.push(entity(random, 'BankAccount', `BANK${index + 1}`, name, index * 600));
    }
    return entities;
}

function entity(random: Random, kind: EntityKind, no: string, name: string, dayOffset: number): CityEntity {
    const id = uuid(random);
    const tableNo = TABLE_NO[kind];
    return {
        kind,
        id,
        no,
        name,
        createdAt: new Date(FIRST_CREATED + dayOffset * DAY_MS + random.int(0, DAY_MS)).toISOString(),
        ...(tableNo === undefined ? {} : { record: { tableNo, systemId: id } }),
    };
}

function pad(value: number): string {
    return String(value).padStart(5, '0');
}

export function uuid(random: Random): string {
    const hex = Array.from({ length: 32 }, () => random.int(0, 16).toString(16));
    hex[12] = '4';
    hex[16] = (random.int(0, 4) + 8).toString(16);
    const text = hex.join('');
    return `${text.slice(0, 8)}-${text.slice(8, 12)}-${text.slice(12, 16)}-${text.slice(16, 20)}-${text.slice(20)}`;
}
