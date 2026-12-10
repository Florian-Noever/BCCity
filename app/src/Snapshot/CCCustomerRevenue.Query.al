namespace FlorianNoever.CentralCity;

using Microsoft.Sales.Receivables;

query 60000 "CC Customer Revenue"
{
    QueryType = Normal;
    Access = Internal;
    Caption = 'Central City Customer Revenue';
    DataAccessIntent = ReadOnly;

    elements
    {
        dataitem(CustLedgerEntry; "Cust. Ledger Entry")
        {
            column(CustomerNo; "Customer No.") { }
            column(SalesLCY; "Sales (LCY)")
            {
                Method = Sum;
            }
            filter(PostingDate; "Posting Date") { }
        }
    }
}
