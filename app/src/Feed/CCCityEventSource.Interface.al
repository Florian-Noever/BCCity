namespace FlorianNoever.CentralCity;

interface "CC City Event Source"
{
    Access = Internal;

    procedure SourceKey(): Text;
    procedure CanRead(): Boolean;
    procedure LatestEntryNo(): Integer;
    procedure Read(var Cursor: Codeunit "CC Feed Cursor"; MinActiveRowVersion: BigInteger; MaxRows: Integer; var Events: JsonArray): Boolean;
}
