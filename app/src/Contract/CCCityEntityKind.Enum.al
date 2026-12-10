namespace FlorianNoever.CentralCity;

enum 60002 "CC City Entity Kind"
{
    Extensible = false;
    Caption = 'City Entity Kind';

    value(0; Company) { Caption = 'Company'; }
    value(1; Customer) { Caption = 'Customer'; }
    value(2; Vendor) { Caption = 'Vendor'; }
    value(3; Location) { Caption = 'Location'; }
    value(4; BankAccount) { Caption = 'Bank Account'; }
    value(5; PostOffice) { Caption = 'Post Office'; }
    value(6; PowerStation) { Caption = 'Power Station'; }
    value(7; RecyclingCenter) { Caption = 'Recycling Center'; }
    value(8; CargoTerminal) { Caption = 'Cargo Terminal'; }
}
