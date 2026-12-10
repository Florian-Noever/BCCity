namespace FlorianNoever.CentralCity.Tests;

using FlorianNoever.CentralCity;
using Microsoft.Sales.Document;
using System.TestLibraries.Utilities;

codeunit 60102 "CC City Feed Tests"
{
    Subtype = Test;

    var
        Assert: Codeunit "Library Assert";
        LibrarySales: Codeunit "Library - Sales";
        LibraryRandom: Codeunit "Library - Random";
        ContractShape: Codeunit "CC Contract Shape";
        CityFeed: Codeunit "CC City Feed";

    [Test]
    procedure FirstPollStartsAtTheLatestEntry()
    var
        Batch: JsonObject;
    begin
        Batch := CityFeed.GetBatch('', 'first-poll');

        Assert.AreEqual('first-poll', TextMember(Batch, 'requestId'), 'The request id must be echoed.');
        Assert.AreEqual(0, Events(Batch).Count(), 'The first poll must not replay history.');
        Assert.AreNotEqual('', TextMember(Batch, 'cursor'), 'The first poll must hand out a cursor.');
        ContractShape.AssertMatchesFixture('event-batch.json', Batch);
    end;

    [Test]
    procedure ShipAndInvoiceTellOneStory()
    var
        SalesHeader: Record "Sales Header";
        Batch: JsonObject;
        Cursor: Text;
        OrderNo: Code[20];
        CustomerNo: Code[20];
    begin
        Cursor := StartCursor();
        CreateSalesOrder(SalesHeader);
        OrderNo := SalesHeader."No.";
        CustomerNo := SalesHeader."Sell-to Customer No.";
        LibrarySales.PostSalesDocument(SalesHeader, true, true);

        Batch := CityFeed.GetBatchAt(Cursor, 'after-posting', Database.LastUsedRowVersion() + 1);

        AssertEvent(Batch, 'SalesShipment', OrderNo, CustomerNo);
        AssertEvent(Batch, 'SalesInvoice', OrderNo, CustomerNo);
        ContractShape.AssertMatchesFixture('event-batch.json', Batch);
    end;

    [Test]
    procedure UncommittedPostingStaysOpen()
    var
        SalesHeader: Record "Sales Header";
        Resumed: Codeunit "CC Feed Cursor";
        Batch: JsonObject;
        Open: List of [Integer];
        Cursor: Text;
    begin
        Cursor := StartCursor();
        CreateSalesOrder(SalesHeader);
        LibrarySales.PostSalesDocument(SalesHeader, true, true);

        Batch := CityFeed.GetBatch(Cursor, 'inside-transaction');

        Assert.AreEqual(0, Events(Batch).Count(), 'Rows of an open transaction must never be emitted.');
        Assert.IsTrue(Resumed.Parse(TextMember(Batch, 'cursor')), 'The cursor must stay valid.');
        Resumed.GetOpenEntries('IL', Open);
        Assert.AreNotEqual(0, Open.Count(), 'Uncommitted item ledger rows must stay open.');
    end;

    local procedure StartCursor(): Text
    begin
        exit(TextMember(CityFeed.GetBatch('', 'start'), 'cursor'));
    end;

    local procedure CreateSalesOrder(var SalesHeader: Record "Sales Header")
    var
        SalesLine: Record "Sales Line";
    begin
        LibrarySales.CreateSalesDocumentWithItem(SalesHeader, SalesLine, SalesHeader."Document Type"::Order, '', '', LibraryRandom.RandInt(10), '', WorkDate());
    end;

    local procedure AssertEvent(Batch: JsonObject; Operation: Text; StoryKey: Text; CustomerNo: Text)
    var
        CityEvent: JsonToken;
        Destination: JsonToken;
    begin
        foreach CityEvent in Events(Batch) do
            if TextMember(CityEvent.AsObject(), 'operation') = Operation then begin
                Assert.AreEqual(StoryKey, TextMember(CityEvent.AsObject(), 'storyKey'), Operation + ' story key');
                Assert.AreEqual('Completed', TextMember(CityEvent.AsObject(), 'status'), Operation + ' status');
                CityEvent.AsObject().Get('destination', Destination);
                Assert.AreEqual(CustomerNo, TextMember(Destination.AsObject(), 'no'), Operation + ' destination');
                exit;
            end;
        Assert.Fail('Missing ' + Operation + ' event.');
    end;

    local procedure Events(Batch: JsonObject): JsonArray
    var
        Member: JsonToken;
    begin
        Batch.Get('events', Member);
        exit(Member.AsArray());
    end;

    local procedure TextMember(Source: JsonObject; Name: Text): Text
    var
        Member: JsonToken;
    begin
        Source.Get(Name, Member);
        exit(Member.AsValue().AsText());
    end;
}
