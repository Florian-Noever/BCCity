namespace FlorianNoever.CentralCity;

using Microsoft.Bank.Ledger;
using Microsoft.Finance.GeneralLedger.Journal;
using Microsoft.Sales.Receivables;

codeunit 60007 "CC Cust. Ledger Source" implements "CC City Event Source", "CC Ledger Row Handler"
{
    Access = Internal;

    var
        EntityRefs: Codeunit "CC Entity Refs";
        PostedDocuments: Codeunit "CC Posted Documents";
        CityJson: Codeunit "CC City Json";
        Collected: JsonArray;
        SourceKeyTok: Label 'CL', Locked = true;
        EventIdTok: Label 'CL-%1', Locked = true;

    procedure SourceKey(): Text
    begin
        exit(SourceKeyTok);
    end;

    procedure CanRead(): Boolean
    var
        DetailedCustLedgEntry: Record "Detailed Cust. Ledg. Entry";
    begin
        exit(DetailedCustLedgEntry.ReadPermission());
    end;

    procedure LatestEntryNo(): Integer
    var
        IncrementalReader: Codeunit "CC Incremental Reader";
        Rows: RecordRef;
    begin
        Rows.Open(Database::"Detailed Cust. Ledg. Entry");
        exit(IncrementalReader.LatestEntryNo(Rows));
    end;

    procedure Read(var Cursor: Codeunit "CC Feed Cursor"; MinActiveRowVersion: BigInteger; MaxRows: Integer; var Events: JsonArray) HasMore: Boolean
    var
        DetailedCustLedgEntry: Record "Detailed Cust. Ledg. Entry";
        IncrementalReader: Codeunit "CC Incremental Reader";
        Rows: RecordRef;
        CityEvent: JsonToken;
    begin
        Clear(Collected);
        Rows.Open(Database::"Detailed Cust. Ledg. Entry");
        Rows.Field(DetailedCustLedgEntry.FieldNo("Entry Type")).SetRange(DetailedCustLedgEntry."Entry Type"::"Initial Entry");
        Rows.SetLoadFields(
            DetailedCustLedgEntry.FieldNo("Entry Type"),
            DetailedCustLedgEntry.FieldNo("Document Type"),
            DetailedCustLedgEntry.FieldNo("Posting Date"),
            DetailedCustLedgEntry.FieldNo("Transaction No."),
            DetailedCustLedgEntry.FieldNo("Customer No."),
            DetailedCustLedgEntry.FieldNo("Cust. Ledger Entry No."),
            DetailedCustLedgEntry.FieldNo("Amount (LCY)"));
        HasMore := IncrementalReader.Read(SourceKey(), Rows, DetailedCustLedgEntry.FieldNo("Document No."), Cursor, MinActiveRowVersion, MaxRows, this);
        foreach CityEvent in Collected do
            Events.Add(CityEvent);
    end;

    procedure Accept(var Row: RecordRef)
    var
        DetailedCustLedgEntry: Record "Detailed Cust. Ledg. Entry";
        Operation: Enum "CC City Operation";
    begin
        Row.SetTable(DetailedCustLedgEntry);
        if TryClassify(DetailedCustLedgEntry."Document Type", Operation) then
            Collected.Add(BuildEvent(DetailedCustLedgEntry, Operation));
    end;

    local procedure BuildEvent(var DetailedCustLedgEntry: Record "Detailed Cust. Ledg. Entry"; Operation: Enum "CC City Operation") CityEvent: JsonObject
    var
        RecordLink: JsonObject;
        OrderNo: Code[20];
        HasRecord: Boolean;
    begin
        HasRecord := PostedDocuments.FindSalesDocument(DetailedCustLedgEntry."Document Type", DetailedCustLedgEntry."Document No.", RecordLink, OrderNo);
        if not HasRecord then
            HasRecord := FindLedgerEntryLink(DetailedCustLedgEntry, RecordLink);
        if OrderNo = '' then
            OrderNo := DetailedCustLedgEntry."Document No.";

        CityEvent.Add('id', StrSubstNo(EventIdTok, DetailedCustLedgEntry."Entry No."));
        CityEvent.Add('storyKey', OrderNo);
        CityEvent.Add('occurredAt', CityJson.FormatTimestamp(DetailedCustLedgEntry.SystemCreatedAt));
        CityEvent.Add('operation', CityJson.OperationName(Operation));
        CityEvent.Add('status', CityJson.StatusName("CC City Event Status"::Completed));
        AddParties(DetailedCustLedgEntry, Operation, CityEvent);
        if HasRecord then
            CityEvent.Add('record', RecordLink);
        CityEvent.Add('documentNo', DetailedCustLedgEntry."Document No.");
        CityEvent.Add('amount', Abs(DetailedCustLedgEntry."Amount (LCY)"));
    end;

    local procedure TryClassify(DocumentType: Enum "Gen. Journal Document Type"; var Operation: Enum "CC City Operation"): Boolean
    begin
        case DocumentType of
            DocumentType::Invoice:
                Operation := "CC City Operation"::SalesInvoice;
            DocumentType::"Credit Memo":
                Operation := "CC City Operation"::SalesCreditMemo;
            DocumentType::Payment:
                Operation := "CC City Operation"::CustomerPayment;
            DocumentType::Refund:
                Operation := "CC City Operation"::CustomerRefund;
            else
                exit(false);
        end;
        exit(true);
    end;

    local procedure AddParties(var DetailedCustLedgEntry: Record "Detailed Cust. Ledg. Entry"; Operation: Enum "CC City Operation"; var CityEvent: JsonObject)
    var
        Customer: JsonObject;
        Bank: JsonObject;
    begin
        Customer := EntityRefs.Customer(DetailedCustLedgEntry."Customer No.");
        case Operation of
            "CC City Operation"::CustomerPayment:
                begin
                    CityEvent.Add('source', Customer);
                    if FindBank(DetailedCustLedgEntry, Bank) then
                        CityEvent.Add('destination', Bank);
                end;
            "CC City Operation"::CustomerRefund:
                begin
                    if FindBank(DetailedCustLedgEntry, Bank) then
                        CityEvent.Add('source', Bank);
                    CityEvent.Add('destination', Customer);
                end;
            else
                CityEvent.Add('destination', Customer);
        end;
    end;

    local procedure FindBank(var DetailedCustLedgEntry: Record "Detailed Cust. Ledg. Entry"; var Bank: JsonObject): Boolean
    var
        BankAccountLedgerEntry: Record "Bank Account Ledger Entry";
    begin
        if not BankAccountLedgerEntry.ReadPermission() then
            exit(false);
        BankAccountLedgerEntry.ReadIsolation := IsolationLevel::ReadUncommitted;
        BankAccountLedgerEntry.SecurityFiltering := SecurityFilter::Filtered;
        BankAccountLedgerEntry.SetLoadFields("Bank Account No.");
        BankAccountLedgerEntry.SetRange("Document No.", DetailedCustLedgEntry."Document No.");
        BankAccountLedgerEntry.SetRange("Posting Date", DetailedCustLedgEntry."Posting Date");
        BankAccountLedgerEntry.SetRange("Transaction No.", DetailedCustLedgEntry."Transaction No.");
        if not BankAccountLedgerEntry.FindFirst() then
            exit(false);
        Bank := EntityRefs.BankAccount(BankAccountLedgerEntry."Bank Account No.");
        exit(true);
    end;

    local procedure FindLedgerEntryLink(var DetailedCustLedgEntry: Record "Detailed Cust. Ledg. Entry"; var RecordLink: JsonObject): Boolean
    var
        CustLedgerEntry: Record "Cust. Ledger Entry";
    begin
        if not CustLedgerEntry.ReadPermission() then
            exit(false);
        CustLedgerEntry.ReadIsolation := IsolationLevel::ReadUncommitted;
        CustLedgerEntry.SecurityFiltering := SecurityFilter::Filtered;
        CustLedgerEntry.SetLoadFields("Entry No.");
        if not CustLedgerEntry.Get(DetailedCustLedgEntry."Cust. Ledger Entry No.") then
            exit(false);
        RecordLink := CityJson.RecordLink(Database::"Cust. Ledger Entry", CustLedgerEntry.SystemId);
        exit(true);
    end;
}
