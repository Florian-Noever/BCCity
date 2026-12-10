namespace FlorianNoever.CentralCity;

table 60000 "CC City Setup"
{
    Caption = 'Central City Setup';
    DataClassification = CustomerContent;
    DataPerCompany = true;

    fields
    {
        field(1; "Primary Key"; Code[10])
        {
            Caption = 'Primary Key';
            AllowInCustomizations = Never;
        }
        field(2; Mode; Enum "CC City Mode")
        {
            Caption = 'Mode';
            ToolTip = 'Specifies whether the city shows live Business Central activity or simulated demo traffic.';
            InitValue = Live;
        }
        field(3; "Min. Animation Seconds"; Integer)
        {
            Caption = 'Min. Animation Seconds';
            ToolTip = 'Specifies the minimum number of seconds a vehicle animation lasts, so that short operations stay visible.';
            InitValue = 6;
            MinValue = 1;
            MaxValue = 60;
        }
        field(4; "Max. Vehicles"; Integer)
        {
            Caption = 'Max. Vehicles';
            ToolTip = 'Specifies the maximum number of vehicles on the streets at the same time. Failures are always shown.';
            InitValue = 150;
            MinValue = 10;
            MaxValue = 1000;
        }
        field(5; "Busy Poll Interval (ms)"; Integer)
        {
            Caption = 'Busy Poll Interval (ms)';
            ToolTip = 'Specifies how often the city asks for new events while there is activity.';
            InitValue = 3000;
            MinValue = 1000;
        }
        field(6; "Idle Poll Interval (ms)"; Integer)
        {
            Caption = 'Idle Poll Interval (ms)';
            ToolTip = 'Specifies how often the city asks for new events when nothing has happened for a minute.';
            InitValue = 12000;
            MinValue = 1000;
        }
        field(7; "Hidden Poll Interval (ms)"; Integer)
        {
            Caption = 'Hidden Poll Interval (ms)';
            ToolTip = 'Specifies how often the city asks for new events while the browser tab is hidden.';
            InitValue = 45000;
            MinValue = 5000;
        }
        field(8; "Max. Rows per Poll"; Integer)
        {
            Caption = 'Max. Rows per Poll';
            ToolTip = 'Specifies the maximum number of log rows read per source and poll.';
            InitValue = 200;
            MinValue = 10;
            MaxValue = 5000;
        }
    }

    keys
    {
        key(PK; "Primary Key")
        {
            Clustered = true;
        }
    }

    procedure GetOrDefault()
    begin
        if not Get() then
            Init();
    end;
}
