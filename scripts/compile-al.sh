#!/usr/bin/env bash
set -euo pipefail

usage() {
    echo "usage: $(basename "$0") <bc-major> [lowest|highest]" >&2
    exit 2
}

[[ $# -ge 1 && $# -le 2 ]] || usage
BC_MAJOR=$1
PREFER=${2:-lowest}
[[ $BC_MAJOR =~ ^[0-9]+$ ]] || usage
[[ $PREFER == lowest || $PREFER == highest ]] || usage

COMPILER_VERSION=${AL_COMPILER_VERSION:-18.1.43.24897}
ALCOPS_VERSION=${ALCOPS_VERSION:-1.4.1}

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
COMPILER=$ROOT/.altool/compiler-$COMPILER_VERSION
ALCOPS=$ROOT/.altool/alcops-$ALCOPS_VERSION
SYMBOLS=$ROOT/.alpackages/bc$BC_MAJOR-$PREFER
OUTPUT=$ROOT/.output/bc$BC_MAJOR-$PREFER

toolchain() {
    python3 -I "$ROOT/scripts/al-toolchain.py" "$@"
}

if [[ ! -f $ROOT/app/src/ControlAddIn/dist/central-city.js ]]; then
    echo "The control add-in bundle is missing. Run: (cd controladdin && npm ci && npm run build)" >&2
    exit 1
fi

if [[ ! -f $COMPILER/alc.dll ]]; then
    rm -rf "$COMPILER"
    toolchain compiler --version "$COMPILER_VERSION" --out "$COMPILER"
fi

if [[ ! -f $ALCOPS/ALCops.LinterCop.dll ]]; then
    rm -rf "$ALCOPS"
    toolchain analyzers --version "$ALCOPS_VERSION" --out "$ALCOPS"
fi

if [[ ! -f $SYMBOLS/.complete ]]; then
    rm -rf "$SYMBOLS"
    toolchain symbols --bc "$BC_MAJOR" --prefer "$PREFER" --out "$SYMBOLS" \
        --package Microsoft.Application.symbols \
        --package Microsoft.LibraryAssert.symbols.dd0be2ea-f733-4d65-bb34-a28f4624fb14 \
        --package Microsoft.Tests-TestLibraries.symbols.5d86850b-0d76-4eca-bd7b-951ad998e997
    touch "$SYMBOLS/.complete"
fi

ANALYZERS=(
    "/analyzer:$COMPILER/Microsoft.Dynamics.Nav.CodeCop.dll"
    "/analyzer:$COMPILER/Microsoft.Dynamics.Nav.UICop.dll"
    "/analyzer:$COMPILER/Microsoft.Dynamics.Nav.PerTenantExtensionCop.dll"
    "/analyzer:$ALCOPS/ALCops.Common.dll"
    "/analyzer:$ALCOPS/ALCops.LinterCop.dll"
    "/analyzer:$ALCOPS/ALCops.PlatformCop.dll"
    "/analyzer:$ALCOPS/ALCops.ApplicationCop.dll"
)

compile() {
    local project=$1 cache=$2 out=$3 ruleset=$4
    echo "Compiling $(basename "$project") against Business Central $BC_MAJOR ($PREFER symbols)"
    dotnet "$COMPILER/alc.dll" \
        "/project:$project" \
        "/packagecachepath:$cache" \
        "/out:$out" \
        "/errorlog:${out%.app}.errorlog.json" \
        "/ruleset:$ruleset" \
        "${ANALYZERS[@]}" \
        /warnaserror+ \
        /parallel+
}

rm -rf "$OUTPUT"
mkdir -p "$OUTPUT/test-cache"
compile "$ROOT/app" "$SYMBOLS" "$OUTPUT/CentralCity.app" "$ROOT/app/CentralCity.ruleset.json"

ln -s "$SYMBOLS"/*.app "$OUTPUT/test-cache/"
cp "$OUTPUT/CentralCity.app" "$OUTPUT/test-cache/"
compile "$ROOT/test-app" "$OUTPUT/test-cache" "$OUTPUT/CentralCityTests.app" "$ROOT/test-app/CentralCityTests.ruleset.json"

echo "Built $OUTPUT/CentralCity.app and $OUTPUT/CentralCityTests.app"
