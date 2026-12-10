namespace FlorianNoever.CentralCity;

permissionset 60000 "CC CITY VIEW"
{
    Caption = 'Central City - View', MaxLength = 30;
    Assignable = true;

    Permissions =
        table "CC City Setup" = X,
        tabledata "CC City Setup" = R,
        page "CC Central City" = X,
        codeunit "CC City Config" = X,
        codeunit "CC City Snapshot" = X,
        codeunit "CC City Feed" = X,
        codeunit "CC City Feed Runner" = X,
        codeunit "CC Feed Cursor" = X,
        codeunit "CC Item Ledger Source" = X,
        codeunit "CC Cust. Ledger Source" = X,
        codeunit "CC City Json" = X,
        codeunit "CC Entity Refs" = X,
        codeunit "CC City Navigation" = X,
        codeunit "CC Snapshot Runner" = X,
        codeunit "CC City Telemetry" = X,
        codeunit "CC Posted Documents" = X,
        codeunit "CC Incremental Reader" = X,
        query "CC Customer Revenue" = X;
}
