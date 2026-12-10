namespace FlorianNoever.CentralCity;

enum 60001 "CC City Event Status"
{
    Extensible = false;
    Caption = 'City Event Status';

    value(0; Queued) { Caption = 'Queued'; }
    value(1; Started) { Caption = 'Started'; }
    value(2; Completed) { Caption = 'Completed'; }
    value(3; Failed) { Caption = 'Failed'; }
    value(4; Retrying) { Caption = 'Retrying'; }
    value(5; Cancelled) { Caption = 'Cancelled'; }
}
