import assert from 'node:assert/strict';
import test from 'node:test';
import { captureDemo } from './e2e/capture-demo.mjs';

test('hardware recording rejects software and unverifiable WebGL renderers', async () => {
  for (const [renderer, debug] of [
    ['ANGLE (Google, Vulkan (SwiftShader Device), SwiftShader driver)', { UNMASKED_RENDERER_WEBGL: 1 }],
    ['ANGLE (Mesa, llvmpipe (LLVM 19.1.7), OpenGL ES 3.2)', { UNMASKED_RENDERER_WEBGL: 1 }],
    ['WebKit WebGL', null],
  ]) {
    const gl = { getExtension: () => debug, getParameter: () => renderer };
    const canvas = { getContext: () => gl };
    const page = { locator: () => ({ evaluate: (capture, hardware) => capture(canvas, hardware) }) };
    await assert.rejects(captureDemo('unused', page, true), {
      message: `Hardware WebGL required, got renderer: ${renderer}`,
    });
  }
});
