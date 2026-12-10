namespace FlorianNoever.CentralCity;

codeunit 60011 "CC Snapshot Runner"
{
    Access = Internal;

    var
        RequestedPart: Text;
        RequestedId: Text;
        Result: JsonObject;
        EntitiesPartTok: Label 'Entities', Locked = true;
        SnapshotFailedTok: Label 'SnapshotFailed', Locked = true;
        UnknownPartErr: Label 'Unknown snapshot part %1.', Comment = '%1 = requested part';

    trigger OnRun()
    var
        CitySnapshot: Codeunit "CC City Snapshot";
    begin
        if RequestedPart <> EntitiesPartTok then
            Error(UnknownPartErr, CopyStr(RequestedPart, 1, 50));
        Result := CitySnapshot.GetEntities(RequestedId);
    end;

    procedure GetSnapshot(Part: Text; RequestId: Text) Snapshot: JsonObject
    var
        SnapshotRunner: Codeunit "CC Snapshot Runner";
        CityJson: Codeunit "CC City Json";
        NoItems: JsonArray;
    begin
        SnapshotRunner.SetRequest(Part, RequestId);
        if SnapshotRunner.Run() then
            exit(SnapshotRunner.GetResult());

        Snapshot.Add('schemaVersion', CityJson.SchemaVersion());
        Snapshot.Add('requestId', RequestId);
        Snapshot.Add('part', EntitiesPartTok);
        Snapshot.Add('entities', NoItems);
        Snapshot.Add('restricted', NoItems);
        Snapshot.Add('truncated', false);
        Snapshot.Add('error', CityJson.ErrorObject(SnapshotFailedTok, GetLastErrorText()));
    end;

    procedure SetRequest(Part: Text; RequestId: Text)
    begin
        RequestedPart := Part;
        RequestedId := RequestId;
    end;

    procedure GetResult(): JsonObject
    begin
        exit(Result);
    end;
}
