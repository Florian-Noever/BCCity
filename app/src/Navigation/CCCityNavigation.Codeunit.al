namespace FlorianNoever.CentralCity;

using Microsoft.Bank.BankAccount;
using Microsoft.Foundation.Company;
using Microsoft.Inventory.Ledger;
using Microsoft.Inventory.Location;
using Microsoft.Purchases.Vendor;
using Microsoft.Sales.Customer;
using Microsoft.Sales.Receivables;
using Microsoft.Utilities;

codeunit 60010 "CC City Navigation"
{
    Access = Internal;

    procedure OpenRecord(TableNo: Integer; SystemIdText: Text)
    var
        PageManagement: Codeunit "Page Management";
        Target: RecordRef;
        Id: Guid;
    begin
        if not IsNavigable(TableNo) then
            exit;
        if not Evaluate(Id, SystemIdText) then
            exit;
        Target.Open(TableNo);
        if not Target.ReadPermission() then
            exit;
        Target.SecurityFiltering := SecurityFilter::Filtered;
        if not Target.GetBySystemId(Id) then
            exit;
        PageManagement.PageRun(Target);
    end;

    procedure IsNavigable(TableNo: Integer): Boolean
    var
        PostedDocuments: Codeunit "CC Posted Documents";
    begin
        if PostedDocuments.IsDocumentTable(TableNo) then
            exit(true);
        exit(TableNo in [
            Database::Customer,
            Database::Vendor,
            Database::Location,
            Database::"Bank Account",
            Database::"Company Information",
            Database::"Item Ledger Entry",
            Database::"Cust. Ledger Entry"]);
    end;
}
