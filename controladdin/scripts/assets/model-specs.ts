export type Kit = 'car-kit' | 'city-kit-commercial' | 'city-kit-industrial' | 'city-kit-roads' | 'city-kit-suburban';

export interface ModelSpec {
    readonly id: string;
    readonly kit: Kit;
    readonly file: string;
    readonly footprint?: number;
    readonly scale?: number;
    readonly yawQuarterTurns?: number;
    readonly palette?: string;
    readonly swatches?: Readonly<Record<number, number>>;
}

const BUILDING_FOOTPRINT = 0.84;
const CIVIC_FOOTPRINT = 0.92;
const VEHICLE_SCALE = 0.2;
const TREE_SCALE = 0.9;
const POSTAL_SWATCHES = { 11: 25 };

function building(id: string, kit: Kit, file: string, palette?: string): ModelSpec {
    return palette === undefined
        ? { id, kit, file, footprint: BUILDING_FOOTPRINT }
        : { id, kit, file, footprint: BUILDING_FOOTPRINT, palette };
}

function civic(id: string, kit: Kit, file: string): ModelSpec {
    return { id, kit, file, footprint: CIVIC_FOOTPRINT };
}

function vehicle(id: string, file: string, swatches?: Readonly<Record<number, number>>): ModelSpec {
    return swatches === undefined
        ? { id, kit: 'car-kit', file, scale: VEHICLE_SCALE }
        : { id, kit: 'car-kit', file, scale: VEHICLE_SCALE, swatches };
}

function road(id: string, file: string): ModelSpec {
    return { id, kit: 'city-kit-roads', file, scale: 1 };
}

export const MODEL_SPECS: readonly ModelSpec[] = [
    building('house-a', 'city-kit-suburban', 'building-type-a'),
    building('house-b', 'city-kit-suburban', 'building-type-c', 'variation-a'),
    building('house-c', 'city-kit-suburban', 'building-type-g', 'variation-b'),
    building('house-d', 'city-kit-suburban', 'building-type-k'),
    building('house-e', 'city-kit-suburban', 'building-type-m', 'variation-a'),
    building('house-f', 'city-kit-suburban', 'building-type-o', 'variation-b'),
    building('shop-a', 'city-kit-commercial', 'building-a'),
    building('shop-b', 'city-kit-commercial', 'building-b', 'variation-a'),
    building('shop-c', 'city-kit-commercial', 'building-c', 'variation-b'),
    building('shop-d', 'city-kit-commercial', 'building-d'),
    building('shop-e', 'city-kit-commercial', 'building-f', 'variation-a'),
    building('shop-f', 'city-kit-commercial', 'building-g', 'variation-b'),
    building('shop-g', 'city-kit-commercial', 'building-h'),
    building('highrise-a', 'city-kit-commercial', 'building-i'),
    building('highrise-b', 'city-kit-commercial', 'building-skyscraper-a'),
    building('highrise-c', 'city-kit-commercial', 'building-skyscraper-c'),
    building('tower-a', 'city-kit-commercial', 'building-skyscraper-b'),
    building('tower-b', 'city-kit-commercial', 'building-skyscraper-d'),
    building('tower-c', 'city-kit-commercial', 'building-skyscraper-e'),
    building('factory-a', 'city-kit-industrial', 'building-b'),
    building('factory-b', 'city-kit-industrial', 'building-c'),
    building('factory-c', 'city-kit-industrial', 'building-e', 'variation-a'),
    building('factory-d', 'city-kit-industrial', 'building-f'),
    building('factory-e', 'city-kit-industrial', 'building-m', 'variation-a'),
    building('factory-f', 'city-kit-industrial', 'building-n'),
    building('warehouse-a', 'city-kit-industrial', 'building-h'),
    building('warehouse-b', 'city-kit-industrial', 'building-i', 'variation-a'),
    building('warehouse-c', 'city-kit-industrial', 'building-j'),
    building('warehouse-d', 'city-kit-industrial', 'building-k', 'variation-a'),
    civic('town-hall', 'city-kit-commercial', 'building-l'),
    civic('bank', 'city-kit-commercial', 'building-m'),
    civic('post-office', 'city-kit-commercial', 'building-e'),
    civic('power-station', 'city-kit-industrial', 'building-l'),
    civic('recycling-center', 'city-kit-industrial', 'building-r'),
    civic('cargo-terminal', 'city-kit-industrial', 'building-q'),
    { id: 'tree-large', kit: 'city-kit-suburban', file: 'tree-large', scale: TREE_SCALE },
    { id: 'tree-small', kit: 'city-kit-suburban', file: 'tree-small', scale: TREE_SCALE },
    { id: 'planter', kit: 'city-kit-suburban', file: 'planter', scale: 1 },
    vehicle('delivery-truck', 'delivery'),
    vehicle('flatbed-truck', 'delivery-flat'),
    vehicle('courier-car', 'sedan'),
    vehicle('armoured-van', 'van'),
    vehicle('postal-van', 'delivery', POSTAL_SWATCHES),
    vehicle('maintenance-pickup', 'truck'),
    vehicle('loader', 'tractor-shovel'),
    road('road-straight', 'road-straight'),
    road('road-crossroad', 'road-crossroad'),
    road('road-junction', 'road-intersection'),
    road('road-bend', 'road-bend'),
    road('road-end', 'road-end'),
];
