namespace FlorianNoever.CentralCity;

codeunit 60014 "CC Incremental Reader"
{
    Access = Internal;

    procedure Read(SourceKey: Text; var Rows: RecordRef; DocumentNoFieldNo: Integer; var Cursor: Codeunit "CC Feed Cursor"; MinActiveRowVersion: BigInteger; MaxRows: Integer; Handler: Interface "CC Ledger Row Handler") HasMore: Boolean
    var
        StillOpen: List of [Integer];
        HighWaterMark: Integer;
    begin
        SelectLatestVersion(Rows.Number());
        Prepare(Rows);
        Rows.AddLoadFields(DocumentNoFieldNo, RowVersionFieldNo());
        RecheckOpenEntries(SourceKey, Rows, Cursor, MinActiveRowVersion, Handler, StillOpen);
        HighWaterMark := Cursor.GetHighWaterMark(SourceKey);
        HasMore := ReadNewEntries(Rows, DocumentNoFieldNo, MinActiveRowVersion, MaxRows, Handler, StillOpen, HighWaterMark);
        Cursor.SetState(SourceKey, HighWaterMark, StillOpen);
    end;

    procedure LatestEntryNo(var Rows: RecordRef): Integer
    begin
        Prepare(Rows);
        Rows.SetLoadFields(EntryNoField(Rows).Number());
        if Rows.FindLast() then
            exit(EntryNo(Rows));
        exit(0);
    end;

    local procedure Prepare(var Rows: RecordRef)
    begin
        Rows.ReadIsolation := IsolationLevel::ReadUncommitted;
        Rows.SecurityFiltering := SecurityFilter::Filtered;
    end;

    local procedure RecheckOpenEntries(SourceKey: Text; var Rows: RecordRef; var Cursor: Codeunit "CC Feed Cursor"; MinActiveRowVersion: BigInteger; Handler: Interface "CC Ledger Row Handler"; var StillOpen: List of [Integer])
    var
        Previous: List of [Integer];
        OpenEntryNo: Integer;
    begin
        Cursor.GetOpenEntries(SourceKey, Previous);
        foreach OpenEntryNo in Previous do begin
            EntryNoField(Rows).SetRange(OpenEntryNo);
            if Rows.FindFirst() then
                Dispatch(Rows, MinActiveRowVersion, Handler, StillOpen);
        end;
        EntryNoField(Rows).SetRange();
    end;

    local procedure ReadNewEntries(var Rows: RecordRef; DocumentNoFieldNo: Integer; MinActiveRowVersion: BigInteger; MaxRows: Integer; Handler: Interface "CC Ledger Row Handler"; var StillOpen: List of [Integer]; var HighWaterMark: Integer): Boolean
    var
        LastDocumentNo: Text;
        ReadRows: Integer;
    begin
        LastDocumentNo := '';
        ReadRows := 0;
        EntryNoField(Rows).SetFilter('>%1', HighWaterMark);
        if not Rows.FindSet() then
            exit(false);
        repeat
            if (ReadRows >= MaxRows) and (DocumentNo(Rows, DocumentNoFieldNo) <> LastDocumentNo) then
                exit(true);
            Dispatch(Rows, MinActiveRowVersion, Handler, StillOpen);
            HighWaterMark := EntryNo(Rows);
            LastDocumentNo := DocumentNo(Rows, DocumentNoFieldNo);
            ReadRows += 1;
        until Rows.Next() = 0;
        exit(false);
    end;

    local procedure Dispatch(var Rows: RecordRef; MinActiveRowVersion: BigInteger; Handler: Interface "CC Ledger Row Handler"; var StillOpen: List of [Integer])
    var
        RowVersion: BigInteger;
    begin
        RowVersion := Rows.Field(RowVersionFieldNo()).Value();
        if RowVersion < MinActiveRowVersion then
            Handler.Accept(Rows)
        else
            StillOpen.Add(EntryNo(Rows));
    end;

    local procedure EntryNoField(var Rows: RecordRef): FieldRef
    begin
        exit(Rows.KeyIndex(1).FieldIndex(1));
    end;

    local procedure EntryNo(var Rows: RecordRef): Integer
    begin
        exit(EntryNoField(Rows).Value());
    end;

    local procedure DocumentNo(var Rows: RecordRef; DocumentNoFieldNo: Integer): Text
    begin
        exit(Format(Rows.Field(DocumentNoFieldNo).Value()));
    end;

    local procedure RowVersionFieldNo(): Integer
    var
        CitySetup: Record "CC City Setup";
    begin
        exit(CitySetup.FieldNo(SystemRowVersion));
    end;
}
