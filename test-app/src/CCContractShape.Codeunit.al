namespace FlorianNoever.CentralCity.Tests;

using System.TestLibraries.Utilities;

codeunit 60100 "CC Contract Shape"
{
    var
        Assert: Codeunit "Library Assert";
        UnknownMemberErr: Label '%1 is not part of the contract fixture.', Locked = true;
        TypeMismatchErr: Label '%1 has the JSON type %2 but the contract fixture uses %3.', Locked = true;
        MemberPathTok: Label '%1.%2', Locked = true;
        ElementPathTok: Label '%1[%2]', Locked = true;

    procedure LoadFixture(Name: Text) Fixture: JsonObject
    begin
        Fixture.ReadFrom(NavApp.GetResourceAsText(Name));
    end;

    procedure AssertMatchesFixture(FixtureName: Text; Actual: JsonObject)
    begin
        AssertMatches(LoadFixture(FixtureName).AsToken(), Actual.AsToken(), FixtureName);
    end;

    procedure AssertMatches(Expected: JsonToken; Actual: JsonToken; Path: Text)
    var
        ExpectedType: Text;
        ActualType: Text;
    begin
        ExpectedType := JsonType(Expected);
        ActualType := JsonType(Actual);
        Assert.AreEqual(ExpectedType, ActualType, StrSubstNo(TypeMismatchErr, Path, ActualType, ExpectedType));
        if Actual.IsObject() then
            AssertObjectMatches(Expected.AsObject(), Actual.AsObject(), Path);
        if Actual.IsArray() then
            AssertArrayMatches(Expected.AsArray(), Actual.AsArray(), Path);
    end;

    local procedure AssertObjectMatches(Expected: JsonObject; Actual: JsonObject; Path: Text)
    var
        ExpectedMember: JsonToken;
        ActualMember: JsonToken;
        Name: Text;
    begin
        foreach Name in Actual.Keys() do begin
            Assert.IsTrue(Expected.Get(Name, ExpectedMember), StrSubstNo(UnknownMemberErr, StrSubstNo(MemberPathTok, Path, Name)));
            Actual.Get(Name, ActualMember);
            AssertMatches(ExpectedMember, ActualMember, StrSubstNo(MemberPathTok, Path, Name));
        end;
    end;

    local procedure AssertArrayMatches(Expected: JsonArray; Actual: JsonArray; Path: Text)
    var
        Template: JsonToken;
        Element: JsonToken;
        Index: Integer;
    begin
        Index := 0;
        if not ElementTemplate(Expected, Template) then
            exit;
        foreach Element in Actual do begin
            AssertMatches(Template, Element, StrSubstNo(ElementPathTok, Path, Index));
            Index += 1;
        end;
    end;

    local procedure ElementTemplate(Expected: JsonArray; var Template: JsonToken): Boolean
    var
        Union: JsonObject;
        Element: JsonToken;
        Member: JsonToken;
        Name: Text;
    begin
        if not Expected.Get(0, Template) then
            exit(false);
        if not Template.IsObject() then
            exit(true);
        foreach Element in Expected do
            foreach Name in Element.AsObject().Keys() do
                if not Union.Contains(Name) then begin
                    Element.AsObject().Get(Name, Member);
                    Union.Add(Name, Member);
                end;
        Template := Union.AsToken();
        exit(true);
    end;

    local procedure JsonType(Token: JsonToken): Text
    var
        Raw: Text;
    begin
        if Token.IsObject() then
            exit('object');
        if Token.IsArray() then
            exit('array');
        if Token.AsValue().IsNull() then
            exit('null');
        Token.WriteTo(Raw);
        if Raw.StartsWith('"') then
            exit('string');
        if (Raw = 'true') or (Raw = 'false') then
            exit('boolean');
        exit('number');
    end;
}
