namespace FlorianNoever.CentralCity;

codeunit 60012 "CC City Telemetry"
{
    Access = Internal;

    var
        ClientErrorTok: Label 'CC0001', Locked = true;
        ClientErrorMsg: Label 'Central City client error: %1', Comment = '%1 = error message', Locked = true;

    procedure LogClientError(Message: Text; Details: Text)
    var
        Dimensions: Dictionary of [Text, Text];
    begin
        Dimensions.Add('details', CopyStr(Details, 1, 2000));
        Session.LogMessage(ClientErrorTok, StrSubstNo(ClientErrorMsg, CopyStr(Message, 1, 250)), Verbosity::Warning, DataClassification::SystemMetadata, TelemetryScope::ExtensionPublisher, Dimensions);
    end;
}
