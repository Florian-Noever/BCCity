namespace FlorianNoever.CentralCity.Tests;

using FlorianNoever.CentralCity;
using System.TestLibraries.Utilities;

codeunit 60105 "CC Runner Tests"
{
    Subtype = Test;

    var
        Assert: Codeunit "Library Assert";
        ContractShape: Codeunit "CC Contract Shape";

    [Test]
    procedure SnapshotRunnerAnswersUnknownPartsWithAnError()
    var
        SnapshotRunner: Codeunit "CC Snapshot Runner";
        Snapshot: JsonObject;
    begin
        Snapshot := SnapshotRunner.GetSnapshot('Weather', 'unknown-part');

        Assert.IsTrue(Snapshot.Contains('error'), 'An unknown part must be answered with an error, not a dialog.');
    end;

    [Test]
    procedure SnapshotRunnerReturnsEntities()
    var
        SnapshotRunner: Codeunit "CC Snapshot Runner";
        Snapshot: JsonObject;
    begin
        Snapshot := SnapshotRunner.GetSnapshot('Entities', 'entities');

        Assert.IsFalse(Snapshot.Contains('error'), 'A readable company must not report an error.');
        ContractShape.AssertMatchesFixture('entity-snapshot.json', Snapshot);
    end;

    [Test]
    procedure FeedRunnerHandsOutACursor()
    var
        FeedRunner: Codeunit "CC City Feed Runner";
        Batch: JsonObject;
        Cursor: JsonToken;
    begin
        Batch := FeedRunner.GetBatch('', 'runner');

        Assert.IsFalse(Batch.Contains('error'), 'The first poll must not fail.');
        Batch.Get('cursor', Cursor);
        Assert.AreNotEqual('', Cursor.AsValue().AsText(), 'The first poll must hand out a cursor.');
    end;
}
