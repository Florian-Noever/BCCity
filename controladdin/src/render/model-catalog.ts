import type { ModelId } from '../assets/generated/model-manifest';
import type { CityEntity, EntityKind } from '../contracts/dto';
import { customerTier, type CustomerTier } from '../domain/city/growth';
import { hashString } from '../domain/random';
import type { RoadPiece } from '../domain/roads/road-tiles';
import type { VehicleKind } from '../domain/traffic/operation-visuals';

type Variants = readonly [ModelId, ...ModelId[]];

const CUSTOMER_MODELS: Readonly<Record<CustomerTier, Variants>> = {
    House: ['house-a', 'house-b', 'house-c', 'house-d', 'house-e', 'house-f'],
    Shop: ['shop-a', 'shop-b', 'shop-c', 'shop-d', 'shop-e', 'shop-f', 'shop-g'],
    Highrise: ['highrise-a', 'highrise-b', 'highrise-c'],
    Tower: ['tower-a', 'tower-b', 'tower-c'],
};

const KIND_MODELS: Readonly<Record<Exclude<EntityKind, 'Customer'>, Variants>> = {
    Company: ['town-hall'],
    BankAccount: ['bank'],
    PostOffice: ['post-office'],
    PowerStation: ['power-station'],
    RecyclingCenter: ['recycling-center'],
    CargoTerminal: ['cargo-terminal'],
    Vendor: ['factory-a', 'factory-b', 'factory-c', 'factory-d', 'factory-e', 'factory-f'],
    Location: ['warehouse-a', 'warehouse-b', 'warehouse-c', 'warehouse-d'],
};

const VEHICLE_MODELS: Readonly<Record<VehicleKind, ModelId>> = {
    DeliveryTruck: 'delivery-truck',
    Flatbed: 'flatbed-truck',
    Courier: 'courier-car',
    Armoured: 'armoured-van',
    PostalVan: 'postal-van',
    MaintenanceVan: 'maintenance-pickup',
    Forklift: 'loader',
};

const ROAD_MODELS: Readonly<Record<RoadPiece, ModelId>> = {
    Straight: 'road-straight',
    Bend: 'road-bend',
    Junction: 'road-junction',
    Crossroad: 'road-crossroad',
    End: 'road-end',
};

export function buildingModel(entity: CityEntity): ModelId {
    const variants =
        entity.kind === 'Customer' ? CUSTOMER_MODELS[customerTier(entity.revenue)] : KIND_MODELS[entity.kind];
    return variants[hashString(entity.id) % variants.length] ?? variants[0];
}

export function vehicleModel(kind: VehicleKind): ModelId {
    return VEHICLE_MODELS[kind];
}

export function vehicleModels(): ModelId[] {
    return [...new Set(Object.values(VEHICLE_MODELS))];
}

export function roadModel(piece: RoadPiece): ModelId {
    return ROAD_MODELS[piece];
}
