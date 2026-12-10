namespace FlorianNoever.CentralCity;

permissionset 60001 "CC CITY ADMIN"
{
    Caption = 'Central City - Admin', MaxLength = 30;
    Assignable = true;
    IncludedPermissionSets = "CC CITY VIEW";

    Permissions =
        tabledata "CC City Setup" = RIMD,
        page "CC City Setup" = X,
        codeunit "CC City Install" = X;
}
