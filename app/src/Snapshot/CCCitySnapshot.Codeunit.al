namespace FlorianNoever.CentralCity;

using Microsoft.Bank.BankAccount;
using Microsoft.Foundation.Company;
using Microsoft.Inventory.Location;
using Microsoft.Purchases.Vendor;
using Microsoft.Sales.Customer;
using Microsoft.Sales.Receivables;

codeunit 60002 "CC City Snapshot"
{
    Access = Internal;

    var
        CityJson: Codeunit "CC City Json";
        EntitiesPartTok: Label 'Entities', Locked = true;
        CompanyNoTok: Label 'COMPANY', Locked = true;

    procedure GetEntities(RequestId: Text) Snapshot: JsonObject
    var
        Entities: JsonArray;
        Restricted: JsonArray;
        Truncated: Boolean;
    begin
        AddCompany(Entities);
        AddCustomers(Entities, Restricted, Truncated);
        AddVendors(Entities, Restricted, Truncated);
        AddLocations(Entities, Restricted, Truncated);
        AddBankAccounts(Entities, Restricted, Truncated);

        Snapshot.Add('schemaVersion', CityJson.SchemaVersion());
        Snapshot.Add('requestId', RequestId);
        Snapshot.Add('part', EntitiesPartTok);
        Snapshot.Add('entities', Entities);
        Snapshot.Add('restricted', Restricted);
        Snapshot.Add('truncated', Truncated);
    end;

    local procedure AddCompany(var Entities: JsonArray)
    var
        CompanyInformation: Record "Company Information";
    begin
        if not CompanyInformation.ReadPermission() then
            exit;
        CompanyInformation.SecurityFiltering := SecurityFilter::Filtered;
        CompanyInformation.SetLoadFields(Name);
        if not CompanyInformation.Get() then
            exit;
        Entities.Add(Entity("CC City Entity Kind"::Company, CompanyInformation.SystemId, CompanyNoTok, CompanyInformation.Name, CompanyInformation.SystemCreatedAt, Database::"Company Information"));
    end;

    local procedure AddCustomers(var Entities: JsonArray; var Restricted: JsonArray; var Truncated: Boolean)
    var
        Customer: Record Customer;
        Revenue: Dictionary of [Code[20], Decimal];
        CustomerEntity: JsonObject;
        Added: Integer;
        CustomerRevenue: Decimal;
    begin
        Added := 0;
        if not Customer.ReadPermission() then begin
            Restricted.Add(CityJson.KindName("CC City Entity Kind"::Customer));
            exit;
        end;
        Customer.SecurityFiltering := SecurityFilter::Filtered;
        LoadCustomerRevenue(Revenue);
        Customer.SetLoadFields("No.", Name, Blocked);
        if Customer.FindSet() then
            repeat
                if Added >= MaxEntitiesPerKind() then begin
                    Truncated := true;
                    exit;
                end;
                CustomerEntity := Entity("CC City Entity Kind"::Customer, Customer.SystemId, Customer."No.", Customer.Name, Customer.SystemCreatedAt, Database::Customer);
                if Revenue.Get(Customer."No.", CustomerRevenue) then
                    CustomerEntity.Add('revenue', CustomerRevenue);
                CustomerEntity.Add('blocked', Customer.Blocked <> Customer.Blocked::" ");
                Entities.Add(CustomerEntity);
                Added += 1;
            until Customer.Next() = 0;
    end;

    local procedure AddVendors(var Entities: JsonArray; var Restricted: JsonArray; var Truncated: Boolean)
    var
        Vendor: Record Vendor;
        Added: Integer;
    begin
        Added := 0;
        if not Vendor.ReadPermission() then begin
            Restricted.Add(CityJson.KindName("CC City Entity Kind"::Vendor));
            exit;
        end;
        Vendor.SecurityFiltering := SecurityFilter::Filtered;
        Vendor.SetLoadFields("No.", Name);
        if Vendor.FindSet() then
            repeat
                if Added >= MaxEntitiesPerKind() then begin
                    Truncated := true;
                    exit;
                end;
                Entities.Add(Entity("CC City Entity Kind"::Vendor, Vendor.SystemId, Vendor."No.", Vendor.Name, Vendor.SystemCreatedAt, Database::Vendor));
                Added += 1;
            until Vendor.Next() = 0;
    end;

    local procedure AddLocations(var Entities: JsonArray; var Restricted: JsonArray; var Truncated: Boolean)
    var
        Location: Record Location;
        Added: Integer;
    begin
        Added := 0;
        if not Location.ReadPermission() then begin
            Restricted.Add(CityJson.KindName("CC City Entity Kind"::Location));
            exit;
        end;
        Location.SecurityFiltering := SecurityFilter::Filtered;
        Location.SetLoadFields(Code, Name);
        Location.SetRange("Use As In-Transit", false);
        if Location.FindSet() then
            repeat
                if Added >= MaxEntitiesPerKind() then begin
                    Truncated := true;
                    exit;
                end;
                Entities.Add(Entity("CC City Entity Kind"::Location, Location.SystemId, Location.Code, Location.Name, Location.SystemCreatedAt, Database::Location));
                Added += 1;
            until Location.Next() = 0;
    end;

    local procedure AddBankAccounts(var Entities: JsonArray; var Restricted: JsonArray; var Truncated: Boolean)
    var
        BankAccount: Record "Bank Account";
        Added: Integer;
    begin
        Added := 0;
        if not BankAccount.ReadPermission() then begin
            Restricted.Add(CityJson.KindName("CC City Entity Kind"::BankAccount));
            exit;
        end;
        BankAccount.SecurityFiltering := SecurityFilter::Filtered;
        BankAccount.SetLoadFields("No.", Name);
        if BankAccount.FindSet() then
            repeat
                if Added >= MaxEntitiesPerKind() then begin
                    Truncated := true;
                    exit;
                end;
                Entities.Add(Entity("CC City Entity Kind"::BankAccount, BankAccount.SystemId, BankAccount."No.", BankAccount.Name, BankAccount.SystemCreatedAt, Database::"Bank Account"));
                Added += 1;
            until BankAccount.Next() = 0;
    end;

    local procedure LoadCustomerRevenue(var Revenue: Dictionary of [Code[20], Decimal])
    var
        CustLedgerEntry: Record "Cust. Ledger Entry";
        CustomerRevenue: Query "CC Customer Revenue";
    begin
        if not CustLedgerEntry.ReadPermission() then
            exit;
        CustomerRevenue.SetFilter(PostingDate, '>=%1', CalcDate('<-12M>', Today()));
        if not CustomerRevenue.Open() then
            exit;
        while CustomerRevenue.Read() do
            if CustomerRevenue.SalesLCY > 0 then
                Revenue.Set(CustomerRevenue.CustomerNo, CustomerRevenue.SalesLCY);
        CustomerRevenue.Close();
    end;

    local procedure Entity(Kind: Enum "CC City Entity Kind"; Id: Guid; No: Code[20]; Name: Text; CreatedAt: DateTime; TableNo: Integer) Result: JsonObject
    begin
        Result.Add('kind', CityJson.KindName(Kind));
        Result.Add('id', CityJson.FormatId(Id));
        Result.Add('no', No);
        Result.Add('name', Name);
        Result.Add('createdAt', CityJson.FormatTimestamp(CreatedAt));
        Result.Add('record', CityJson.RecordLink(TableNo, Id));
    end;

    local procedure MaxEntitiesPerKind(): Integer
    begin
        exit(3000);
    end;
}
