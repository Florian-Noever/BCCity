namespace FlorianNoever.CentralCity;

codeunit 60008 "CC City Json"
{
    Access = Internal;

    procedure SchemaVersion(): Integer
    begin
        exit(1);
    end;

    procedure OperationName(Operation: Enum "CC City Operation"): Text
    begin
        exit(Operation.Names().Get(Operation.Ordinals().IndexOf(Operation.AsInteger())));
    end;

    procedure StatusName(Status: Enum "CC City Event Status"): Text
    begin
        exit(Status.Names().Get(Status.Ordinals().IndexOf(Status.AsInteger())));
    end;

    procedure KindName(Kind: Enum "CC City Entity Kind"): Text
    begin
        exit(Kind.Names().Get(Kind.Ordinals().IndexOf(Kind.AsInteger())));
    end;

    procedure ModeName(Mode: Enum "CC City Mode"): Text
    begin
        exit(Mode.Names().Get(Mode.Ordinals().IndexOf(Mode.AsInteger())));
    end;

    procedure FormatId(Id: Guid): Text
    begin
        exit(DelChr(Format(Id), '=', '{}').ToLower());
    end;

    procedure FormatTimestamp(Value: DateTime): Text
    begin
        exit(Format(Value, 0, 9));
    end;

    procedure EntityRef(Kind: Enum "CC City Entity Kind"; Id: Guid; No: Code[20]) Ref: JsonObject
    begin
        Ref.Add('kind', KindName(Kind));
        if IsNullGuid(Id) then
            Ref.Add('id', '')
        else
            Ref.Add('id', FormatId(Id));
        Ref.Add('no', No);
    end;

    procedure RecordLink(TableNo: Integer; SystemId: Guid) Link: JsonObject
    begin
        Link.Add('tableNo', TableNo);
        Link.Add('systemId', FormatId(SystemId));
    end;

    procedure ErrorObject(Code: Text; Message: Text) Error: JsonObject
    begin
        Error.Add('code', Code);
        Error.Add('message', CopyStr(Message, 1, 500));
    end;
}
