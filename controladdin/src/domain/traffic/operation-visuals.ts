import type { EntityKind, Operation } from '../../contracts/dto';

export type VehicleKind =
    'DeliveryTruck' | 'Flatbed' | 'Courier' | 'Armoured' | 'PostalVan' | 'MaintenanceVan' | 'Forklift';

export interface OperationVisual {
    readonly vehicle: VehicleKind;
    readonly from: EntityKind;
    readonly to: EntityKind;
}

export const OPERATION_VISUALS: Readonly<Record<Operation, OperationVisual>> = {
    SalesShipment: { vehicle: 'DeliveryTruck', from: 'Location', to: 'Customer' },
    SalesReturnReceipt: { vehicle: 'DeliveryTruck', from: 'Customer', to: 'Location' },
    PurchaseReceipt: { vehicle: 'DeliveryTruck', from: 'Vendor', to: 'Location' },
    PurchaseReturnShipment: { vehicle: 'DeliveryTruck', from: 'Location', to: 'Vendor' },
    DropShipment: { vehicle: 'DeliveryTruck', from: 'Vendor', to: 'Customer' },
    TransferShipment: { vehicle: 'Flatbed', from: 'Location', to: 'CargoTerminal' },
    TransferReceipt: { vehicle: 'Flatbed', from: 'CargoTerminal', to: 'Location' },
    ProductionOutput: { vehicle: 'Forklift', from: 'Location', to: 'Location' },
    AssemblyOutput: { vehicle: 'Forklift', from: 'Location', to: 'Location' },
    InventoryAdjustment: { vehicle: 'Forklift', from: 'Location', to: 'Location' },
    SalesInvoice: { vehicle: 'Courier', from: 'Company', to: 'Customer' },
    SalesCreditMemo: { vehicle: 'Courier', from: 'RecyclingCenter', to: 'Customer' },
    CustomerPayment: { vehicle: 'Armoured', from: 'Customer', to: 'BankAccount' },
    CustomerRefund: { vehicle: 'Armoured', from: 'BankAccount', to: 'Customer' },
    PurchaseInvoice: { vehicle: 'Courier', from: 'Vendor', to: 'Company' },
    VendorPayment: { vehicle: 'Armoured', from: 'BankAccount', to: 'Vendor' },
    JobQueueRun: { vehicle: 'MaintenanceVan', from: 'PowerStation', to: 'Company' },
    EmailSend: { vehicle: 'PostalVan', from: 'PostOffice', to: 'Company' },
};
