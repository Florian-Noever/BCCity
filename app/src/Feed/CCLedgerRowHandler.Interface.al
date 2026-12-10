namespace FlorianNoever.CentralCity;

interface "CC Ledger Row Handler"
{
    Access = Internal;

    procedure Accept(var Row: RecordRef);
}
