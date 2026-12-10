namespace FlorianNoever.CentralCity;

using System.Environment;

codeunit 60001 "CC City Config"
{
    Access = Internal;

    procedure Build() Config: JsonObject
    var
        CitySetup: Record "CC City Setup";
        EnvironmentInformation: Codeunit "Environment Information";
        CityJson: Codeunit "CC City Json";
        Poll: JsonObject;
    begin
        CitySetup.GetOrDefault();
        Poll.Add('busyMs', CitySetup."Busy Poll Interval (ms)");
        Poll.Add('idleMs', CitySetup."Idle Poll Interval (ms)");
        Poll.Add('hiddenMs', CitySetup."Hidden Poll Interval (ms)");

        Config.Add('schemaVersion', CityJson.SchemaVersion());
        Config.Add('mode', CityJson.ModeName(CitySetup.Mode));
        Config.Add('companyName', CompanyProperty.DisplayName());
        Config.Add('sandbox', EnvironmentInformation.IsSandbox());
        Config.Add('minAnimationSeconds', CitySetup."Min. Animation Seconds");
        Config.Add('maxVehicles', CitySetup."Max. Vehicles");
        Config.Add('poll', Poll);
    end;
}
