namespace FlorianNoever.CentralCity;

codeunit 60005 "CC Feed Cursor"
{
    Access = Internal;

    var
        HighWaterMarks: Dictionary of [Text, Integer];
        OpenEntries: Dictionary of [Text, Text];
        OpenSince: Dictionary of [Text, DateTime];
        CursorVersionTok: Label '1', Locked = true;
        SourceSeparatorTok: Label '|', Locked = true;
        FieldSeparatorTok: Label '~', Locked = true;
        EntrySeparatorTok: Label ',', Locked = true;
        MaxOpenEntries: Integer;
        StallThresholdMs: Integer;

    procedure Parse(CursorText: Text): Boolean
    var
        Parts: List of [Text];
        Index: Integer;
    begin
        ClearState();
        if CursorText = '' then
            exit(false);
        Parts := CursorText.Split(SourceSeparatorTok);
        if Parts.Get(1) <> CursorVersionTok then
            exit(false);
        for Index := 2 to Parts.Count() do
            if not ParseSource(Parts.Get(Index)) then begin
                ClearState();
                exit(false);
            end;
        exit(true);
    end;

    procedure HasSource(SourceKey: Text): Boolean
    begin
        exit(HighWaterMarks.ContainsKey(SourceKey));
    end;

    procedure Start(SourceKey: Text; HighWaterMark: Integer)
    var
        NoEntries: List of [Integer];
    begin
        SetState(SourceKey, HighWaterMark, NoEntries);
    end;

    procedure GetHighWaterMark(SourceKey: Text): Integer
    begin
        if HighWaterMarks.ContainsKey(SourceKey) then
            exit(HighWaterMarks.Get(SourceKey));
        exit(0);
    end;

    procedure GetOpenEntries(SourceKey: Text; var Entries: List of [Integer])
    var
        EntryText: Text;
        EntryNo: Integer;
    begin
        Clear(Entries);
        if not OpenEntries.ContainsKey(SourceKey) then
            exit;
        if OpenEntries.Get(SourceKey) = '' then
            exit;
        foreach EntryText in OpenEntries.Get(SourceKey).Split(EntrySeparatorTok) do
            if Evaluate(EntryNo, EntryText) then
                Entries.Add(EntryNo);
    end;

    procedure SetState(SourceKey: Text; HighWaterMark: Integer; var Entries: List of [Integer])
    var
        EntryNo: Integer;
        Joined: TextBuilder;
        Kept: Integer;
    begin
        Kept := 0;
        HighWaterMarks.Set(SourceKey, HighWaterMark);
        foreach EntryNo in Entries do
            if Kept < GetMaxOpenEntries() then begin
                if Kept > 0 then
                    Joined.Append(EntrySeparatorTok);
                Joined.Append(Format(EntryNo, 0, 9));
                Kept += 1;
            end;
        OpenEntries.Set(SourceKey, Joined.ToText());
        if Kept = 0 then begin
            if OpenSince.ContainsKey(SourceKey) then
                OpenSince.Remove(SourceKey);
        end else
            if not OpenSince.ContainsKey(SourceKey) then
                OpenSince.Set(SourceKey, CurrentDateTime());
    end;

    procedure GetStall(var Since: DateTime; var Pending: Integer): Boolean
    var
        SourceKey: Text;
        Entries: List of [Integer];
        Oldest: DateTime;
    begin
        Pending := 0;
        Oldest := 0DT;
        foreach SourceKey in OpenSince.Keys() do
            if CurrentDateTime() - OpenSince.Get(SourceKey) >= GetStallThresholdMs() then begin
                GetOpenEntries(SourceKey, Entries);
                Pending += Entries.Count();
                if (Oldest = 0DT) or (OpenSince.Get(SourceKey) < Oldest) then
                    Oldest := OpenSince.Get(SourceKey);
            end;
        Since := Oldest;
        exit(Pending > 0);
    end;

    procedure ToText(): Text
    var
        Result: TextBuilder;
        SourceKey: Text;
        Since: Text;
    begin
        Result.Append(CursorVersionTok);
        foreach SourceKey in HighWaterMarks.Keys() do begin
            Since := '';
            if OpenSince.ContainsKey(SourceKey) then
                Since := Format(OpenSince.Get(SourceKey), 0, 9);
            Result.Append(SourceSeparatorTok);
            Result.Append(SourceKey);
            Result.Append(FieldSeparatorTok);
            Result.Append(Format(HighWaterMarks.Get(SourceKey), 0, 9));
            Result.Append(FieldSeparatorTok);
            Result.Append(Since);
            Result.Append(FieldSeparatorTok);
            if OpenEntries.ContainsKey(SourceKey) then
                Result.Append(OpenEntries.Get(SourceKey));
        end;
        exit(Result.ToText());
    end;

    local procedure ParseSource(SourceText: Text): Boolean
    var
        Fields: List of [Text];
        Entries: List of [Integer];
        SourceKey: Text;
        HighWaterMark: Integer;
    begin
        Fields := SourceText.Split(FieldSeparatorTok);
        if Fields.Count() <> 4 then
            exit(false);
        SourceKey := Fields.Get(1);
        if not IsValidSourceKey(SourceKey) then
            exit(false);
        if not Evaluate(HighWaterMark, Fields.Get(2)) then
            exit(false);
        if HighWaterMark < 0 then
            exit(false);
        if not ParseEntries(Fields.Get(4), Entries) then
            exit(false);
        SetState(SourceKey, HighWaterMark, Entries);
        exit(ParseOpenSince(SourceKey, Fields.Get(3), Entries.Count()));
    end;

    local procedure IsValidSourceKey(SourceKey: Text): Boolean
    begin
        if (StrLen(SourceKey) = 0) or (StrLen(SourceKey) > 10) then
            exit(false);
        exit(DelChr(SourceKey, '=', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') = '');
    end;

    local procedure ParseEntries(EntriesText: Text; var Entries: List of [Integer]): Boolean
    var
        EntryText: Text;
        EntryNo: Integer;
    begin
        if EntriesText = '' then
            exit(true);
        foreach EntryText in EntriesText.Split(EntrySeparatorTok) do begin
            if not Evaluate(EntryNo, EntryText) then
                exit(false);
            if (EntryNo <= 0) or (Entries.Count() >= GetMaxOpenEntries()) then
                exit(false);
            Entries.Add(EntryNo);
        end;
        exit(true);
    end;

    local procedure ParseOpenSince(SourceKey: Text; SinceText: Text; OpenCount: Integer): Boolean
    var
        Since: DateTime;
    begin
        if (SinceText = '') or (OpenCount = 0) then
            exit(true);
        if not Evaluate(Since, SinceText, 9) then
            exit(false);
        OpenSince.Set(SourceKey, Since);
        exit(true);
    end;

    local procedure ClearState()
    begin
        Clear(HighWaterMarks);
        Clear(OpenEntries);
        Clear(OpenSince);
    end;

    local procedure GetMaxOpenEntries(): Integer
    begin
        if MaxOpenEntries = 0 then
            MaxOpenEntries := 200;
        exit(MaxOpenEntries);
    end;

    local procedure GetStallThresholdMs(): Integer
    begin
        if StallThresholdMs = 0 then
            StallThresholdMs := 5000;
        exit(StallThresholdMs);
    end;
}
