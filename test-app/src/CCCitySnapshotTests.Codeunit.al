namespace FlorianNoever.CentralCity.Tests;

using FlorianNoever.CentralCity;
using Microsoft.Sales.Customer;
using System.TestLibraries.Utilities;

codeunit 60103 "CC City Snapshot Tests"
{
    Subtype = Test;

    var
        Assert: Codeunit "Library Assert";
        LibrarySales: Codeunit "Library - Sales";
        ContractShape: Codeunit "CC Contract Shape";

    [Test]
    procedure SnapshotListsCompanyAndNewCustomer()
    var
        Customer: Record Customer;
        CitySnapshot: Codeunit "CC City Snapshot";
        Snapshot: JsonObject;
    begin
        LibrarySales.CreateCustomer(Customer);

        Snapshot := CitySnapshot.GetEntities('snapshot');

        Assert.IsTrue(HasEntity(Snapshot, 'Company', ''), 'The town hall must be part of the city.');
        Assert.IsTrue(HasEntity(Snapshot, 'Customer', Customer."No."), 'A new customer must get a building.');
        ContractShape.AssertMatchesFixture('entity-snapshot.json', Snapshot);
    end;

    local procedure HasEntity(Snapshot: JsonObject; Kind: Text; No: Text): Boolean
    var
        Entities: JsonToken;
        Entity: JsonToken;
        Member: JsonToken;
    begin
        Snapshot.Get('entities', Entities);
        foreach Entity in Entities.AsArray() do begin
            Entity.AsObject().Get('kind', Member);
            if Member.AsValue().AsText() = Kind then begin
                if No = '' then
                    exit(true);
                Entity.AsObject().Get('no', Member);
                if Member.AsValue().AsText() = No then
                    exit(true);
            end;
        end;
        exit(false);
    end;
}
