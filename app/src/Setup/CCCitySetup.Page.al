namespace FlorianNoever.CentralCity;

page 60001 "CC City Setup"
{
    Caption = 'Central City Setup';
    PageType = Card;
    ApplicationArea = All;
    UsageCategory = Administration;
    SourceTable = "CC City Setup";
    InsertAllowed = false;
    DeleteAllowed = false;

    layout
    {
        area(Content)
        {
            group(General)
            {
                Caption = 'General';

                field(Mode; Rec.Mode) { }
                field(MinAnimationSeconds; Rec."Min. Animation Seconds") { }
                field(MaxVehicles; Rec."Max. Vehicles") { }
            }
            group(Polling)
            {
                Caption = 'Polling';

                field(BusyPollInterval; Rec."Busy Poll Interval (ms)") { }
                field(IdlePollInterval; Rec."Idle Poll Interval (ms)") { }
                field(HiddenPollInterval; Rec."Hidden Poll Interval (ms)") { }
                field(MaxRowsPerPoll; Rec."Max. Rows per Poll") { }
            }
        }
    }

    trigger OnOpenPage()
    begin
        Rec.Reset();
        if not Rec.Get() then begin
            Rec.Init();
            Rec.Insert(true);
        end;
    end;
}
