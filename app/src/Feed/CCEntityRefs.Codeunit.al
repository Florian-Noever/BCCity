namespace FlorianNoever.CentralCity;

using Microsoft.Bank.BankAccount;
using Microsoft.Inventory.Location;
using Microsoft.Purchases.Vendor;
using Microsoft.Sales.Customer;

codeunit 60009 "CC Entity Refs"
{
    Access = Internal;

    var
        CityJson: Codeunit "CC City Json";
        SystemIds: Dictionary of [Text, Guid];
        InTransitLocations: Dictionary of [Code[10], Boolean];
        CacheKeyTok: Label '%1|%2', Locked = true;

    procedure Customer(No: Code[20]): JsonObject
    begin
        exit(Ref("CC City Entity Kind"::Customer, Database::Customer, No));
    end;

    procedure Vendor(No: Code[20]): JsonObject
    begin
        exit(Ref("CC City Entity Kind"::Vendor, Database::Vendor, No));
    end;

    procedure Location(Code: Code[10]): JsonObject
    begin
        exit(Ref("CC City Entity Kind"::Location, Database::Location, Code));
    end;

    procedure BankAccount(No: Code[20]): JsonObject
    begin
        exit(Ref("CC City Entity Kind"::BankAccount, Database::"Bank Account", No));
    end;

    procedure Infrastructure(Kind: Enum "CC City Entity Kind"): JsonObject
    var
        NoId: Guid;
    begin
        exit(CityJson.EntityRef(Kind, NoId, ''));
    end;

    procedure IsInTransit(Code: Code[10]): Boolean
    var
        LocationRec: Record Location;
        InTransit: Boolean;
    begin
        if Code = '' then
            exit(false);
        if InTransitLocations.Get(Code, InTransit) then
            exit(InTransit);
        if LocationRec.ReadPermission() then begin
            LocationRec.SecurityFiltering := SecurityFilter::Filtered;
            LocationRec.SetLoadFields("Use As In-Transit");
            if LocationRec.Get(Code) then
                InTransit := LocationRec."Use As In-Transit";
        end;
        InTransitLocations.Add(Code, InTransit);
        exit(InTransit);
    end;

    local procedure Ref(Kind: Enum "CC City Entity Kind"; TableNo: Integer; No: Code[20]): JsonObject
    var
        CacheKey: Text;
        Id: Guid;
    begin
        CacheKey := StrSubstNo(CacheKeyTok, TableNo, No);
        if not SystemIds.Get(CacheKey, Id) then begin
            Id := FindSystemId(TableNo, No);
            SystemIds.Add(CacheKey, Id);
        end;
        exit(CityJson.EntityRef(Kind, Id, No));
    end;

    local procedure FindSystemId(TableNo: Integer; No: Code[20]): Guid
    var
        Entity: RecordRef;
        KeyField: FieldRef;
        Id: Guid;
    begin
        if No = '' then
            exit(Id);
        Entity.Open(TableNo);
        if not Entity.ReadPermission() then
            exit(Id);
        Entity.SecurityFiltering := SecurityFilter::Filtered;
        KeyField := Entity.KeyIndex(1).FieldIndex(1);
        Entity.SetLoadFields(KeyField.Number());
        KeyField.SetRange(No);
        if Entity.FindFirst() then
            Id := Entity.Field(Entity.SystemIdNo()).Value();
        exit(Id);
    end;
}
