namespace FlorianNoever.CentralCity.Tests;

using FlorianNoever.CentralCity;
using System.TestLibraries.Utilities;

codeunit 60101 "CC Feed Cursor Tests"
{
    Subtype = Test;

    var
        Assert: Codeunit "Library Assert";

    [Test]
    procedure EmptyCursorStartsFresh()
    var
        Cursor: Codeunit "CC Feed Cursor";
    begin
        Assert.IsFalse(Cursor.Parse(''), 'An empty cursor must not resume.');
        Assert.IsFalse(Cursor.HasSource('IL'), 'A fresh cursor must not know any source.');
    end;

    [Test]
    procedure RoundTripKeepsHighWaterMarksAndOpenEntries()
    var
        Cursor: Codeunit "CC Feed Cursor";
        Resumed: Codeunit "CC Feed Cursor";
        Open: List of [Integer];
        Restored: List of [Integer];
    begin
        Open.Add(8);
        Open.Add(9);
        Cursor.Start('IL', 42);
        Cursor.SetState('CL', 7, Open);

        Assert.IsTrue(Resumed.Parse(Cursor.ToText()), 'A cursor written by the feed must parse.');
        Assert.AreEqual(42, Resumed.GetHighWaterMark('IL'), 'Item ledger high-water mark');
        Assert.AreEqual(7, Resumed.GetHighWaterMark('CL'), 'Customer ledger high-water mark');
        Resumed.GetOpenEntries('CL', Restored);
        Assert.AreEqual(2, Restored.Count(), 'Open customer ledger entries');
        Assert.AreEqual(8, Restored.Get(1), 'First open entry');
        Assert.AreEqual(9, Restored.Get(2), 'Second open entry');
    end;

    [Test]
    procedure TamperedCursorsAreRejected()
    begin
        AssertRejected('2|IL~1~~');
        AssertRejected('1|IL~abc~~');
        AssertRejected('1|IL~-1~~');
        AssertRejected('1|il~1~~');
        AssertRejected('1|IL~1~~0');
        AssertRejected('1|IL~1~~5,x');
        AssertRejected('1|IL~1~');
        AssertRejected('1|SOURCEKEYTOOLONG~1~~');
    end;

    [Test]
    procedure OpenEntriesAreCapped()
    var
        Cursor: Codeunit "CC Feed Cursor";
        Open: List of [Integer];
        Kept: List of [Integer];
        EntryNo: Integer;
    begin
        for EntryNo := 1 to 250 do
            Open.Add(EntryNo);
        Cursor.SetState('IL', 250, Open);
        Cursor.GetOpenEntries('IL', Kept);
        Assert.AreEqual(200, Kept.Count(), 'The cursor must cap the open set.');
    end;

    [Test]
    procedure FreshOpenEntriesAreNotAStall()
    var
        Cursor: Codeunit "CC Feed Cursor";
        Open: List of [Integer];
        Since: DateTime;
        Pending: Integer;
    begin
        Open.Add(1);
        Cursor.SetState('IL', 1, Open);
        Assert.IsFalse(Cursor.GetStall(Since, Pending), 'Entries that just became open must not be reported as a stall.');
    end;

    local procedure AssertRejected(CursorText: Text)
    var
        Cursor: Codeunit "CC Feed Cursor";
    begin
        Assert.IsFalse(Cursor.Parse(CursorText), CursorText);
        Assert.IsFalse(Cursor.HasSource('IL'), CursorText);
    end;
}
