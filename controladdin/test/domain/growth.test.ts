import { describe, expect, it } from 'vitest';
import { customerTier } from '../../src/domain/city/growth';

describe('customerTier', () => {
    it.each([
        { revenue: undefined, tier: 'House' },
        { revenue: -500, tier: 'House' },
        { revenue: 24_999, tier: 'House' },
        { revenue: 25_000, tier: 'Shop' },
        { revenue: 249_999, tier: 'Shop' },
        { revenue: 250_000, tier: 'Highrise' },
        { revenue: 1_500_000, tier: 'Tower' },
        { revenue: 9e12, tier: 'Tower' },
    ])('builds a $tier for a revenue of $revenue', ({ revenue, tier }) => {
        expect(customerTier(revenue)).toBe(tier);
    });
});
