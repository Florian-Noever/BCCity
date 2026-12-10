namespace FlorianNoever.CentralCity;

codeunit 60004 "CC City Feed Runner"
{
    Access = Internal;

    var
        RequestedCursor: Text;
        RequestedId: Text;
        Result: JsonObject;
        FeedFailedTok: Label 'FeedFailed', Locked = true;

    trigger OnRun()
    var
        CityFeed: Codeunit "CC City Feed";
    begin
        Result := CityFeed.GetBatch(RequestedCursor, RequestedId);
    end;

    procedure GetBatch(Cursor: Text; RequestId: Text) Batch: JsonObject
    var
        FeedRunner: Codeunit "CC City Feed Runner";
        CityJson: Codeunit "CC City Json";
        NoEvents: JsonArray;
    begin
        FeedRunner.SetRequest(Cursor, RequestId);
        if FeedRunner.Run() then
            exit(FeedRunner.GetResult());

        Batch.Add('schemaVersion', CityJson.SchemaVersion());
        Batch.Add('requestId', RequestId);
        Batch.Add('cursor', Cursor);
        Batch.Add('events', NoEvents);
        Batch.Add('hasMore', false);
        Batch.Add('error', CityJson.ErrorObject(FeedFailedTok, GetLastErrorText()));
    end;

    procedure SetRequest(Cursor: Text; RequestId: Text)
    begin
        RequestedCursor := Cursor;
        RequestedId := RequestId;
    end;

    procedure GetResult(): JsonObject
    begin
        exit(Result);
    end;
}
