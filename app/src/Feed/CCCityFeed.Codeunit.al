namespace FlorianNoever.CentralCity;

codeunit 60003 "CC City Feed"
{
    Access = Internal;

    procedure GetBatch(CursorText: Text; RequestId: Text): JsonObject
    begin
        exit(GetBatchAt(CursorText, RequestId, Database.MinimumActiveRowVersion()));
    end;

    procedure GetBatchAt(CursorText: Text; RequestId: Text; MinActiveRowVersion: BigInteger) Batch: JsonObject
    var
        CitySetup: Record "CC City Setup";
        Cursor: Codeunit "CC Feed Cursor";
        CityJson: Codeunit "CC City Json";
        Events: JsonArray;
        Resumed: Boolean;
        HasMore: Boolean;
    begin
        CitySetup.GetOrDefault();
        Resumed := Cursor.Parse(CursorText);
        HasMore := ReadSources(Cursor, Resumed, MinActiveRowVersion, CitySetup."Max. Rows per Poll", Events);

        Batch.Add('schemaVersion', CityJson.SchemaVersion());
        Batch.Add('requestId', RequestId);
        Batch.Add('cursor', Cursor.ToText());
        Batch.Add('events', Events);
        Batch.Add('hasMore', HasMore);
        AddStall(Cursor, Batch);
    end;

    local procedure ReadSources(var Cursor: Codeunit "CC Feed Cursor"; Resumed: Boolean; MinActiveRowVersion: BigInteger; MaxRows: Integer; var Events: JsonArray) HasMore: Boolean
    var
        Ordinal: Integer;
    begin
        HasMore := false;
        foreach Ordinal in Enum::"CC City Event Source".Ordinals() do
            if ReadSource(Enum::"CC City Event Source".FromInteger(Ordinal), Cursor, Resumed, MinActiveRowVersion, MaxRows, Events) then
                HasMore := true;
    end;

    local procedure ReadSource(Source: Interface "CC City Event Source"; var Cursor: Codeunit "CC Feed Cursor"; Resumed: Boolean; MinActiveRowVersion: BigInteger; MaxRows: Integer; var Events: JsonArray): Boolean
    begin
        if not Source.CanRead() then
            exit(false);
        if Resumed and Cursor.HasSource(Source.SourceKey()) then
            exit(Source.Read(Cursor, MinActiveRowVersion, MaxRows, Events));
        Cursor.Start(Source.SourceKey(), Source.LatestEntryNo());
        exit(false);
    end;

    local procedure AddStall(var Cursor: Codeunit "CC Feed Cursor"; var Batch: JsonObject)
    var
        CityJson: Codeunit "CC City Json";
        Stall: JsonObject;
        Since: DateTime;
        Pending: Integer;
    begin
        if not Cursor.GetStall(Since, Pending) then
            exit;
        Stall.Add('since', CityJson.FormatTimestamp(Since));
        Stall.Add('pending', Pending);
        Batch.Add('stall', Stall);
    end;
}
