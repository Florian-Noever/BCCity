namespace FlorianNoever.CentralCity;

codeunit 60000 "CC City Install"
{
    Subtype = Install;
    Access = Internal;

    trigger OnInstallAppPerCompany()
    var
        CitySetup: Record "CC City Setup";
    begin
        if not CitySetup.Get() then begin
            CitySetup.Init();
            CitySetup.Insert(true);
        end;
    end;
}
