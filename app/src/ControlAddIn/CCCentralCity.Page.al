namespace FlorianNoever.CentralCity;

page 60000 "CC Central City"
{
    Caption = 'Central City';
    PageType = UserControlHost;
    ApplicationArea = All;
    UsageCategory = Tasks;

    layout
    {
        area(Content)
        {
            usercontrol(City; "CC Central City")
            {
                trigger ControlReady()
                var
                    CityConfig: Codeunit "CC City Config";
                begin
                    CurrPage.City.Initialize(CityConfig.Build());
                end;

                trigger RequestEvents(Cursor: Text; RequestId: Text)
                var
                    FeedRunner: Codeunit "CC City Feed Runner";
                begin
                    CurrPage.City.ReceiveEvents(FeedRunner.GetBatch(Cursor, RequestId));
                end;

                trigger RequestSnapshot(Part: Text; RequestId: Text)
                var
                    SnapshotRunner: Codeunit "CC Snapshot Runner";
                begin
                    CurrPage.City.LoadSnapshot(SnapshotRunner.GetSnapshot(Part, RequestId));
                end;

                trigger OpenRecord(TableNo: Integer; SystemId: Text)
                var
                    CityNavigation: Codeunit "CC City Navigation";
                begin
                    CityNavigation.OpenRecord(TableNo, SystemId);
                end;

                trigger ClientError(Message: Text; Details: Text)
                var
                    CityTelemetry: Codeunit "CC City Telemetry";
                begin
                    CityTelemetry.LogClientError(Message, Details);
                end;
            }
        }
    }
}
