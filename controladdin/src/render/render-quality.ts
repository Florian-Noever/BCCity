export interface RenderQuality {
    readonly antialias: boolean;
    readonly shadows: boolean;
    readonly maxPixelRatio: number;
}

const FULL_QUALITY: RenderQuality = { antialias: true, shadows: true, maxPixelRatio: 2 };
const SOFTWARE_QUALITY: RenderQuality = { antialias: false, shadows: false, maxPixelRatio: 1 };
const SOFTWARE_RENDERERS = /swiftshader|llvmpipe|softpipe|software|basic render/i;

function rendererName(): string {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl === null) {
        return '';
    }
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name: unknown = info === null ? '' : gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return typeof name === 'string' ? name : '';
}

export function detectRenderQuality(): RenderQuality {
    return SOFTWARE_RENDERERS.test(rendererName()) ? SOFTWARE_QUALITY : FULL_QUALITY;
}
