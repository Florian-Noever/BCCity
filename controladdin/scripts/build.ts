import * as esbuild from 'esbuild';
import path from 'node:path';
import { parseArgs } from 'node:util';

const root = path.resolve(import.meta.dirname, '..');
const productionOutDir = path.resolve(root, '..', 'app', 'src', 'ControlAddIn', 'dist');
const devOutDir = path.join(root, 'dev', 'build');
const bundleBudgetBytes = 4 * 1024 * 1024;

const { values: args } = parseArgs({
    options: {
        watch: { type: 'boolean', default: false },
        serve: { type: 'boolean', default: false },
        port: { type: 'string', default: '5173' },
    },
});

const isDev = args.watch || args.serve;

function createOptions(outdir: string) {
    const entryPoints: Record<string, string> = { 'central-city': path.join(root, 'src', 'startup.ts') };
    if (args.serve) {
        entryPoints['fake-nav-host'] = path.join(root, 'dev', 'fake-nav-host.ts');
    }

    return {
        entryPoints,
        outdir,
        bundle: true,
        format: 'iife',
        platform: 'browser',
        target: 'es2023',
        keepNames: true,
        loader: { '.glb': 'binary' },
        minify: !isDev,
        sourcemap: isDev ? 'inline' : false,
        legalComments: isDev ? 'inline' : 'eof',
        metafile: true,
        logLevel: isDev ? 'info' : 'warning',
        banner: args.serve
            ? { js: "new EventSource('/esbuild').addEventListener('change', () => location.reload());" }
            : {},
        footer: isDev ? {} : { js: '//# sourceURL=central-city.js' },
    } satisfies esbuild.BuildOptions;
}

function assertWithinBudget(metafile: esbuild.Metafile): void {
    for (const [file, output] of Object.entries(metafile.outputs)) {
        const kib = (output.bytes / 1024).toFixed(1);
        console.log(`${path.relative(root, file)}  ${kib} KiB`);
        if (file.endsWith('.js') && output.bytes > bundleBudgetBytes) {
            throw new Error(`${file} exceeds the bundle budget of ${bundleBudgetBytes} bytes.`);
        }
    }
}

if (args.serve) {
    const context = await esbuild.context(createOptions(devOutDir));
    await context.watch();
    const { hosts, port } = await context.serve({ servedir: path.join(root, 'dev'), port: Number(args.port) });
    console.log(`Central City dev server: ${hosts.map(host => `http://${host}:${port}/`).join(', ')}`);
} else if (args.watch) {
    const context = await esbuild.context(createOptions(productionOutDir));
    await context.watch();
} else {
    const result = await esbuild.build(createOptions(productionOutDir));
    assertWithinBudget(result.metafile);
}
