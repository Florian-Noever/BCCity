namespace FlorianNoever.CentralCity;

using Microsoft.Finance.GeneralLedger.Journal;
using Microsoft.Inventory.Ledger;
using Microsoft.Inventory.Transfer;
using Microsoft.Purchases.History;
using Microsoft.Sales.History;

codeunit 60013 "CC Posted Documents"
{
    Access = Internal;

    var
        CityJson: Codeunit "CC City Json";
        ItemDocumentTables: Dictionary of [Integer, Integer];
        SalesDocumentTables: Dictionary of [Integer, Integer];
        OrderNoFields: Dictionary of [Integer, Integer];

    procedure FindItemDocument(DocumentType: Enum "Item Ledger Document Type"; DocumentNo: Code[20]; var RecordLink: JsonObject; var OrderNo: Code[20]): Boolean
    var
        TableNo: Integer;
    begin
        EnsureMappings();
        if not ItemDocumentTables.Get(DocumentType.AsInteger(), TableNo) then
            exit(false);
        exit(Find(TableNo, DocumentNo, RecordLink, OrderNo));
    end;

    procedure FindSalesDocument(DocumentType: Enum "Gen. Journal Document Type"; DocumentNo: Code[20]; var RecordLink: JsonObject; var OrderNo: Code[20]): Boolean
    var
        TableNo: Integer;
    begin
        EnsureMappings();
        if not SalesDocumentTables.Get(DocumentType.AsInteger(), TableNo) then
            exit(false);
        exit(Find(TableNo, DocumentNo, RecordLink, OrderNo));
    end;

    procedure IsDocumentTable(TableNo: Integer): Boolean
    begin
        EnsureMappings();
        exit(OrderNoFields.ContainsKey(TableNo));
    end;

    local procedure Find(TableNo: Integer; DocumentNo: Code[20]; var RecordLink: JsonObject; var OrderNo: Code[20]): Boolean
    var
        Document: RecordRef;
        SystemId: Guid;
        OrderNoFieldNo: Integer;
    begin
        Document.Open(TableNo);
        if not Document.ReadPermission() then
            exit(false);
        OrderNoFieldNo := OrderNoFields.Get(TableNo);
        Document.SecurityFiltering := SecurityFilter::Filtered;
        Document.SetLoadFields(OrderNoFieldNo);
        Document.KeyIndex(1).FieldIndex(1).SetRange(DocumentNo);
        if not Document.FindFirst() then
            exit(false);
        SystemId := Document.Field(Document.SystemIdNo()).Value();
        OrderNo := Document.Field(OrderNoFieldNo).Value();
        RecordLink := CityJson.RecordLink(TableNo, SystemId);
        exit(true);
    end;

    local procedure EnsureMappings()
    var
        SalesShipmentHeader: Record "Sales Shipment Header";
        ReturnReceiptHeader: Record "Return Receipt Header";
        SalesInvoiceHeader: Record "Sales Invoice Header";
        SalesCrMemoHeader: Record "Sales Cr.Memo Header";
        PurchRcptHeader: Record "Purch. Rcpt. Header";
        ReturnShipmentHeader: Record "Return Shipment Header";
        TransferShipmentHeader: Record "Transfer Shipment Header";
        TransferReceiptHeader: Record "Transfer Receipt Header";
        ItemDocumentType: Enum "Item Ledger Document Type";
        GenJournalDocumentType: Enum "Gen. Journal Document Type";
    begin
        if OrderNoFields.Count() > 0 then
            exit;
        OrderNoFields.Add(Database::"Sales Shipment Header", SalesShipmentHeader.FieldNo("Order No."));
        OrderNoFields.Add(Database::"Return Receipt Header", ReturnReceiptHeader.FieldNo("Return Order No."));
        OrderNoFields.Add(Database::"Sales Invoice Header", SalesInvoiceHeader.FieldNo("Order No."));
        OrderNoFields.Add(Database::"Sales Cr.Memo Header", SalesCrMemoHeader.FieldNo("Return Order No."));
        OrderNoFields.Add(Database::"Purch. Rcpt. Header", PurchRcptHeader.FieldNo("Order No."));
        OrderNoFields.Add(Database::"Return Shipment Header", ReturnShipmentHeader.FieldNo("Return Order No."));
        OrderNoFields.Add(Database::"Transfer Shipment Header", TransferShipmentHeader.FieldNo("Transfer Order No."));
        OrderNoFields.Add(Database::"Transfer Receipt Header", TransferReceiptHeader.FieldNo("Transfer Order No."));

        ItemDocumentTables.Add(ItemDocumentType::"Sales Shipment".AsInteger(), Database::"Sales Shipment Header");
        ItemDocumentTables.Add(ItemDocumentType::"Sales Return Receipt".AsInteger(), Database::"Return Receipt Header");
        ItemDocumentTables.Add(ItemDocumentType::"Sales Invoice".AsInteger(), Database::"Sales Invoice Header");
        ItemDocumentTables.Add(ItemDocumentType::"Sales Credit Memo".AsInteger(), Database::"Sales Cr.Memo Header");
        ItemDocumentTables.Add(ItemDocumentType::"Purchase Receipt".AsInteger(), Database::"Purch. Rcpt. Header");
        ItemDocumentTables.Add(ItemDocumentType::"Purchase Return Shipment".AsInteger(), Database::"Return Shipment Header");
        ItemDocumentTables.Add(ItemDocumentType::"Transfer Shipment".AsInteger(), Database::"Transfer Shipment Header");
        ItemDocumentTables.Add(ItemDocumentType::"Transfer Receipt".AsInteger(), Database::"Transfer Receipt Header");

        SalesDocumentTables.Add(GenJournalDocumentType::Invoice.AsInteger(), Database::"Sales Invoice Header");
        SalesDocumentTables.Add(GenJournalDocumentType::"Credit Memo".AsInteger(), Database::"Sales Cr.Memo Header");
    end;
}
