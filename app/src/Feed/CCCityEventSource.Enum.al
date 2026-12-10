namespace FlorianNoever.CentralCity;

enum 60004 "CC City Event Source" implements "CC City Event Source"
{
    Extensible = false;
    Access = Internal;
    Caption = 'City Event Source';

    value(0; ItemLedger)
    {
        Caption = 'Item Ledger';
        Implementation = "CC City Event Source" = "CC Item Ledger Source";
    }
    value(1; CustomerLedger)
    {
        Caption = 'Customer Ledger';
        Implementation = "CC City Event Source" = "CC Cust. Ledger Source";
    }
}
