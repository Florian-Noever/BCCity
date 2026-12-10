namespace FlorianNoever.CentralCity;

controladdin "CC Central City"
{
    StartupScript = 'src/ControlAddIn/dist/central-city.js';
    StyleSheets = 'src/ControlAddIn/dist/central-city.css';
    RequestedHeight = 640;
    MinimumHeight = 320;
    RequestedWidth = 960;
    MinimumWidth = 320;
    VerticalStretch = true;
    VerticalShrink = true;
    HorizontalStretch = true;
    HorizontalShrink = true;

    event ControlReady();
    event RequestEvents(Cursor: Text; RequestId: Text);
    event RequestSnapshot(Part: Text; RequestId: Text);
    event OpenRecord(TableNo: Integer; SystemId: Text);
    event ClientError(Message: Text; Details: Text);

    procedure Initialize(Config: JsonObject);
    procedure LoadSnapshot(Snapshot: JsonObject);
    procedure ReceiveEvents(Batch: JsonObject);
    procedure SetLogLevel(Level: Integer);
    procedure SetIncludeTimestamp(Value: Boolean);
}
