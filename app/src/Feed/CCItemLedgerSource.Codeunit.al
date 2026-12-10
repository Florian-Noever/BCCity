namespace FlorianNoever.CentralCity;

using Microsoft.Inventory.Ledger;

codeunit 60006 "CC Item Ledger Source" implements "CC City Event Source", "CC Ledger Row Handler"
{
    Access = Internal;

    var
        TempGroupFirstEntry: Record "Item Ledger Entry" temporary;
        EntityRefs: Codeunit "CC Entity Refs";
        PostedDocuments: Codeunit "CC Posted Documents";
        CityJson: Codeunit "CC City Json";
        GroupFirstEntryNos: Dictionary of [Text, Integer];
        PreviewDocumentNoTok: Label '***', Locked = true;
        SourceKeyTok: Label 'IL', Locked = true;
        EventIdTok: Label 'IL-%1', Locked = true;
        GroupKeyTok: Label '%1|%2|%3|%4', Locked = true;

    procedure SourceKey(): Text
    begin
        exit(SourceKeyTok);
    end;

    procedure CanRead(): Boolean
    var
        ItemLedgerEntry: Record "Item Ledger Entry";
    begin
        exit(ItemLedgerEntry.ReadPermission());
    end;

    procedure LatestEntryNo(): Integer
    var
        IncrementalReader: Codeunit "CC Incremental Reader";
        Rows: RecordRef;
    begin
        Rows.Open(Database::"Item Ledger Entry");
        exit(IncrementalReader.LatestEntryNo(Rows));
    end;

    procedure Read(var Cursor: Codeunit "CC Feed Cursor"; MinActiveRowVersion: BigInteger; MaxRows: Integer; var Events: JsonArray) HasMore: Boolean
    var
        ItemLedgerEntry: Record "Item Ledger Entry";
        IncrementalReader: Codeunit "CC Incremental Reader";
        Rows: RecordRef;
    begin
        TempGroupFirstEntry.Reset();
        TempGroupFirstEntry.DeleteAll(false);
        Clear(GroupFirstEntryNos);
        Rows.Open(Database::"Item Ledger Entry");
        Rows.SetLoadFields(
            ItemLedgerEntry.FieldNo("Document Type"),
            ItemLedgerEntry.FieldNo("Location Code"),
            ItemLedgerEntry.FieldNo("Entry Type"),
            ItemLedgerEntry.FieldNo(Quantity),
            ItemLedgerEntry.FieldNo(Correction),
            ItemLedgerEntry.FieldNo("Drop Shipment"),
            ItemLedgerEntry.FieldNo("Order No."),
            ItemLedgerEntry.FieldNo("Source Type"),
            ItemLedgerEntry.FieldNo("Source No."));
        HasMore := IncrementalReader.Read(SourceKey(), Rows, ItemLedgerEntry.FieldNo("Document No."), Cursor, MinActiveRowVersion, MaxRows, this);
        if TempGroupFirstEntry.FindSet() then
            repeat
                AddEvent(TempGroupFirstEntry, Events);
            until TempGroupFirstEntry.Next() = 0;
    end;

    procedure Accept(var Row: RecordRef)
    var
        ItemLedgerEntry: Record "Item Ledger Entry";
    begin
        Row.SetTable(ItemLedgerEntry);
        if IsVisualized(ItemLedgerEntry) then
            Collect(ItemLedgerEntry);
    end;

    local procedure Collect(var ItemLedgerEntry: Record "Item Ledger Entry")
    var
        GroupKey: Text;
    begin
        GroupKey := StrSubstNo(GroupKeyTok, ItemLedgerEntry."Document No.", ItemLedgerEntry."Location Code", ItemLedgerEntry."Entry Type".AsInteger(), ItemLedgerEntry.Quantity > 0);
        if GroupFirstEntryNos.ContainsKey(GroupKey) then begin
            if TempGroupFirstEntry.Get(GroupFirstEntryNos.Get(GroupKey)) then begin
                TempGroupFirstEntry.Quantity += ItemLedgerEntry.Quantity;
                TempGroupFirstEntry.Modify(false);
            end;
            exit;
        end;
        GroupFirstEntryNos.Add(GroupKey, ItemLedgerEntry."Entry No.");
        TempGroupFirstEntry := ItemLedgerEntry;
        TempGroupFirstEntry.Insert(false);
    end;

    local procedure IsVisualized(var ItemLedgerEntry: Record "Item Ledger Entry"): Boolean
    begin
        if (ItemLedgerEntry."Document No." = PreviewDocumentNoTok) or ItemLedgerEntry.Correction then
            exit(false);
        case ItemLedgerEntry."Entry Type" of
            ItemLedgerEntry."Entry Type"::Purchase:
                exit(not ItemLedgerEntry."Drop Shipment");
            ItemLedgerEntry."Entry Type"::Transfer:
                exit(not EntityRefs.IsInTransit(ItemLedgerEntry."Location Code"));
            ItemLedgerEntry."Entry Type"::Sale,
            ItemLedgerEntry."Entry Type"::Output,
            ItemLedgerEntry."Entry Type"::"Assembly Output",
            ItemLedgerEntry."Entry Type"::"Positive Adjmt.",
            ItemLedgerEntry."Entry Type"::"Negative Adjmt.":
                exit(true);
        end;
        exit(false);
    end;

    local procedure AddEvent(var GroupFirstEntry: Record "Item Ledger Entry"; var Events: JsonArray)
    var
        CityEvent: JsonObject;
        RecordLink: JsonObject;
        Operation: Enum "CC City Operation";
        OrderNo: Code[20];
    begin
        if not PostedDocuments.FindItemDocument(GroupFirstEntry."Document Type", GroupFirstEntry."Document No.", RecordLink, OrderNo) then
            RecordLink := CityJson.RecordLink(Database::"Item Ledger Entry", GroupFirstEntry.SystemId);
        if GroupFirstEntry."Order No." <> '' then
            OrderNo := GroupFirstEntry."Order No.";
        if OrderNo = '' then
            OrderNo := GroupFirstEntry."Document No.";
        Operation := Classify(GroupFirstEntry);

        CityEvent.Add('id', StrSubstNo(EventIdTok, GroupFirstEntry."Entry No."));
        CityEvent.Add('storyKey', OrderNo);
        CityEvent.Add('occurredAt', CityJson.FormatTimestamp(GroupFirstEntry.SystemCreatedAt));
        CityEvent.Add('operation', CityJson.OperationName(Operation));
        CityEvent.Add('status', CityJson.StatusName("CC City Event Status"::Completed));
        AddParties(GroupFirstEntry, Operation, CityEvent);
        CityEvent.Add('record', RecordLink);
        CityEvent.Add('documentNo', GroupFirstEntry."Document No.");
        CityEvent.Add('quantity', Abs(GroupFirstEntry.Quantity));
        Events.Add(CityEvent);
    end;

    local procedure Classify(var ItemLedgerEntry: Record "Item Ledger Entry"): Enum "CC City Operation"
    begin
        case ItemLedgerEntry."Entry Type" of
            ItemLedgerEntry."Entry Type"::Sale:
                exit(ClassifySale(ItemLedgerEntry));
            ItemLedgerEntry."Entry Type"::Purchase:
                exit(Directed(ItemLedgerEntry, "CC City Operation"::PurchaseReceipt, "CC City Operation"::PurchaseReturnShipment));
            ItemLedgerEntry."Entry Type"::Transfer:
                exit(Directed(ItemLedgerEntry, "CC City Operation"::TransferReceipt, "CC City Operation"::TransferShipment));
            ItemLedgerEntry."Entry Type"::Output:
                exit("CC City Operation"::ProductionOutput);
            ItemLedgerEntry."Entry Type"::"Assembly Output":
                exit("CC City Operation"::AssemblyOutput);
        end;
        exit("CC City Operation"::InventoryAdjustment);
    end;

    local procedure ClassifySale(var ItemLedgerEntry: Record "Item Ledger Entry"): Enum "CC City Operation"
    begin
        if ItemLedgerEntry."Drop Shipment" then
            exit("CC City Operation"::DropShipment);
        exit(Directed(ItemLedgerEntry, "CC City Operation"::SalesReturnReceipt, "CC City Operation"::SalesShipment));
    end;

    local procedure Directed(var ItemLedgerEntry: Record "Item Ledger Entry"; Inbound: Enum "CC City Operation"; Outbound: Enum "CC City Operation"): Enum "CC City Operation"
    begin
        if ItemLedgerEntry.Quantity > 0 then
            exit(Inbound);
        exit(Outbound);
    end;

    local procedure AddParties(var ItemLedgerEntry: Record "Item Ledger Entry"; Operation: Enum "CC City Operation"; var CityEvent: JsonObject)
    var
        Warehouse: JsonObject;
        Partner: JsonObject;
        CargoTerminal: JsonObject;
    begin
        Warehouse := EntityRefs.Location(ItemLedgerEntry."Location Code");
        Partner := PartnerOf(ItemLedgerEntry);
        CargoTerminal := EntityRefs.Infrastructure("CC City Entity Kind"::CargoTerminal);
        case Operation of
            "CC City Operation"::SalesShipment,
            "CC City Operation"::PurchaseReturnShipment:
                AddRoute(CityEvent, Warehouse, Partner);
            "CC City Operation"::SalesReturnReceipt,
            "CC City Operation"::PurchaseReceipt:
                AddRoute(CityEvent, Partner, Warehouse);
            "CC City Operation"::DropShipment:
                AddRoute(CityEvent, EntityRefs.Vendor(''), Partner);
            "CC City Operation"::TransferShipment:
                AddRoute(CityEvent, Warehouse, CargoTerminal);
            "CC City Operation"::TransferReceipt:
                AddRoute(CityEvent, CargoTerminal, Warehouse);
            else
                AddRoute(CityEvent, Warehouse, Warehouse);
        end;
    end;

    local procedure PartnerOf(var ItemLedgerEntry: Record "Item Ledger Entry"): JsonObject
    var
        NoPartner: JsonObject;
    begin
        case ItemLedgerEntry."Source Type" of
            ItemLedgerEntry."Source Type"::Customer:
                exit(EntityRefs.Customer(ItemLedgerEntry."Source No."));
            ItemLedgerEntry."Source Type"::Vendor:
                exit(EntityRefs.Vendor(ItemLedgerEntry."Source No."));
        end;
        exit(NoPartner);
    end;

    local procedure AddRoute(var CityEvent: JsonObject; Source: JsonObject; Destination: JsonObject)
    begin
        if Source.Keys().Count() > 0 then
            CityEvent.Add('source', Source);
        if Destination.Keys().Count() > 0 then
            CityEvent.Add('destination', Destination);
    end;
}
