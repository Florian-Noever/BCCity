export const CUSTOMER_TIERS = ['House', 'Shop', 'Highrise', 'Tower'] as const;
export type CustomerTier = (typeof CUSTOMER_TIERS)[number];

const MIN_REVENUE: Readonly<Record<CustomerTier, number>> = {
    House: 0,
    Shop: 25_000,
    Highrise: 250_000,
    Tower: 1_500_000,
};

export function customerTier(revenue: number | undefined): CustomerTier {
    const value = revenue ?? 0;
    return CUSTOMER_TIERS.findLast(tier => value >= MIN_REVENUE[tier]) ?? 'House';
}
