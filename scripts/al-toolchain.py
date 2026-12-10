#!/usr/bin/env python3
import argparse
import io
import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ElementTree
import zipfile
from pathlib import Path

NUGET_ORG = 'https://api.nuget.org/v3-flatcontainer/'
MS_SYMBOLS = 'https://dynamicssmb2.pkgs.visualstudio.com/DynamicsBCPublicFeeds/_packaging/MSSymbols/nuget/v3/index.json'
COMPILER_PACKAGE = 'microsoft.dynamics.businesscentral.development.tools'
ANALYZER_PACKAGE = 'alcops.analyzers'
TARGET_FRAMEWORK = 'net8.0'


def download(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=300) as response:
        return response.read()


def parse_version(text: str) -> tuple[int, ...]:
    return tuple(int(part) for part in re.findall(r'\d+', text.split('-')[0]))


def parse_range(text: str) -> tuple[tuple[int, ...], bool, tuple[int, ...] | None, bool]:
    text = text.strip()
    if not text.startswith(('[', '(')):
        return parse_version(text), True, None, False
    lower, upper = text[1:-1].split(',')
    return (
        parse_version(lower) if lower.strip() else (0,),
        text.startswith('['),
        parse_version(upper) if upper.strip() else None,
        text.endswith(']'),
    )


def satisfies(version: tuple[int, ...], version_range: tuple[tuple[int, ...], bool, tuple[int, ...] | None, bool]) -> bool:
    lower, lower_inclusive, upper, upper_inclusive = version_range
    above = version >= lower if lower_inclusive else version > lower
    below = upper is None or (version <= upper if upper_inclusive else version < upper)
    return above and below


def package_base_address(service_index: str) -> str:
    index = json.loads(download(service_index))
    return next(resource['@id'] for resource in index['resources'] if resource['@type'].startswith('PackageBaseAddress'))


def fetch_package(base: str, package_id: str, version: str) -> zipfile.ZipFile:
    key, ver = package_id.lower(), version.lower()
    return zipfile.ZipFile(io.BytesIO(download(f'{base}{key}/{ver}/{key}.{ver}.nupkg')))


def extract_folder(package: zipfile.ZipFile, prefix: str, out: Path) -> int:
    count = 0
    for name in package.namelist():
        if name.startswith(prefix) and not name.endswith('/'):
            target = out / name[len(prefix):]
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(package.read(name))
            count += 1
    return count


def nuspec_dependencies(package: zipfile.ZipFile) -> list[tuple[str, str]]:
    nuspec = next(name for name in package.namelist() if name.endswith('.nuspec'))
    root = ElementTree.fromstring(package.read(nuspec))
    return [
        (element.attrib['id'], element.attrib.get('version', '0.0'))
        for element in root.iter()
        if element.tag.endswith('dependency')
    ]


def resolve_symbols(base: str, package_id: str, version_range: str, prefer: str, out: Path, seen: set[str]) -> None:
    key = package_id.lower()
    if key in seen:
        return
    seen.add(key)
    versions = json.loads(download(f'{base}{key}/index.json'))['versions']
    wanted = parse_range(version_range)
    candidates = sorted(
        (version for version in versions if '-' not in version and satisfies(parse_version(version), wanted)),
        key=parse_version,
    )
    if not candidates:
        sys.exit(f'No version of {package_id} matches {version_range}')
    version = candidates[0] if prefer == 'lowest' else candidates[-1]
    package = fetch_package(base, package_id, version)
    for name in package.namelist():
        if name.endswith('.app'):
            (out / Path(name).name).write_bytes(package.read(name))
    print(f'  {package_id} {version}')
    for dependency_id, dependency_range in nuspec_dependencies(package):
        resolve_symbols(base, dependency_id, dependency_range, prefer, out, seen)


def command_symbols(args: argparse.Namespace) -> None:
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    base = package_base_address(MS_SYMBOLS)
    version_range = f'[{args.bc}.0.0.0,{args.bc + 1}.0.0.0)'
    print(f'Symbols for Business Central {args.bc} ({args.prefer}) -> {out}')
    seen: set[str] = set()
    for package_id in args.package:
        resolve_symbols(base, package_id, version_range, args.prefer, out, seen)


def command_compiler(args: argparse.Namespace) -> None:
    package = fetch_package(NUGET_ORG, COMPILER_PACKAGE, args.version)
    count = extract_folder(package, f'tools/{TARGET_FRAMEWORK}/any/', Path(args.out))
    print(f'AL compiler {args.version}: {count} files -> {args.out}')


def command_analyzers(args: argparse.Namespace) -> None:
    package = fetch_package(NUGET_ORG, ANALYZER_PACKAGE, args.version)
    count = extract_folder(package, f'lib/{TARGET_FRAMEWORK}/', Path(args.out))
    print(f'ALCops {args.version}: {count} files -> {args.out}')


def main() -> None:
    parser = argparse.ArgumentParser(description='Fetch the AL compiler, ALCops analyzers and Business Central symbols.')
    commands = parser.add_subparsers(required=True)

    symbols = commands.add_parser('symbols')
    symbols.add_argument('--bc', type=int, required=True)
    symbols.add_argument('--prefer', choices=['lowest', 'highest'], default='lowest')
    symbols.add_argument('--out', required=True)
    symbols.add_argument('--package', action='append', required=True)
    symbols.set_defaults(handler=command_symbols)

    compiler = commands.add_parser('compiler')
    compiler.add_argument('--version', required=True)
    compiler.add_argument('--out', required=True)
    compiler.set_defaults(handler=command_compiler)

    analyzers = commands.add_parser('analyzers')
    analyzers.add_argument('--version', required=True)
    analyzers.add_argument('--out', required=True)
    analyzers.set_defaults(handler=command_analyzers)

    args = parser.parse_args()
    args.handler(args)


if __name__ == '__main__':
    main()
