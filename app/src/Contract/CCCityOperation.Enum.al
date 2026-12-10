namespace FlorianNoever.CentralCity;

enum 60000 "CC City Operation"
{
    Extensible = false;
    Caption = 'City Operation';

    value(0; SalesShipment) { Caption = 'Sales Shipment'; }
    value(1; SalesReturnReceipt) { Caption = 'Sales Return Receipt'; }
    value(2; PurchaseReceipt) { Caption = 'Purchase Receipt'; }
    value(3; PurchaseReturnShipment) { Caption = 'Purchase Return Shipment'; }
    value(4; DropShipment) { Caption = 'Drop Shipment'; }
    value(5; TransferShipment) { Caption = 'Transfer Shipment'; }
    value(6; TransferReceipt) { Caption = 'Transfer Receipt'; }
    value(7; ProductionOutput) { Caption = 'Production Output'; }
    value(8; AssemblyOutput) { Caption = 'Assembly Output'; }
    value(9; InventoryAdjustment) { Caption = 'Inventory Adjustment'; }
    value(10; SalesInvoice) { Caption = 'Sales Invoice'; }
    value(11; SalesCreditMemo) { Caption = 'Sales Credit Memo'; }
    value(12; CustomerPayment) { Caption = 'Customer Payment'; }
    value(13; CustomerRefund) { Caption = 'Customer Refund'; }
    value(14; PurchaseInvoice) { Caption = 'Purchase Invoice'; }
    value(15; VendorPayment) { Caption = 'Vendor Payment'; }
    value(16; JobQueueRun) { Caption = 'Job Queue Run'; }
    value(17; EmailSend) { Caption = 'Email Send'; }
}
