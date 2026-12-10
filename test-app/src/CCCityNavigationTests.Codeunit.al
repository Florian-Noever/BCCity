namespace FlorianNoever.CentralCity.Tests;

using FlorianNoever.CentralCity;
using Microsoft.Finance.GeneralLedger.Ledger;
using Microsoft.Sales.Customer;
using Microsoft.Sales.History;
using System.Security.AccessControl;
using System.TestLibraries.Utilities;

codeunit 60104 "CC City Navigation Tests"
{
    Subtype = Test;

    var
        Assert: Codeunit "Library Assert";
        CityNavigation: Codeunit "CC City Navigation";

    [Test]
    procedure CityRecordsAreNavigable()
    begin
        Assert.IsTrue(CityNavigation.IsNavigable(Database::Customer), 'Customers');
        Assert.IsTrue(CityNavigation.IsNavigable(Database::"Sales Shipment Header"), 'Posted shipments');
        Assert.IsTrue(CityNavigation.IsNavigable(Database::"Sales Invoice Header"), 'Posted invoices');
    end;

    [Test]
    procedure OtherTablesAreNotNavigable()
    begin
        Assert.IsFalse(CityNavigation.IsNavigable(Database::"G/L Entry"), 'G/L entries');
        Assert.IsFalse(CityNavigation.IsNavigable(Database::User), 'Users');
        Assert.IsFalse(CityNavigation.IsNavigable(0), 'Table 0');
    end;

    [Test]
    procedure InvalidRequestsAreIgnored()
    begin
        CityNavigation.OpenRecord(Database::User, '00000000-0000-0000-0000-000000000000');
        CityNavigation.OpenRecord(Database::Customer, 'not-a-guid');
        CityNavigation.OpenRecord(Database::Customer, '6f260e3d-2b98-4fc9-b647-c0fc532414be');
    end;
}
