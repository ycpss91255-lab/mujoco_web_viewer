import assert from 'node:assert/strict';
import test from 'node:test';
import { PNG } from 'pngjs';
import { BoxGeometry, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, PlaneGeometry, RepeatWrapping } from 'three';
import { textureCoordinates, textureMap } from '../apps/scene-only/texture.js';
import { connect } from '../packages/mj-core/index.mjs';
import { startFake } from './fake-server.mjs';

async function compiledGeoms(t, assets, geoms, files, settings = '') {
  const fake = await startFake({ files, model: `<mujoco>
    ${settings}
    <asset>${assets}</asset>
    <worldbody>
      ${geoms}
      <body><joint type="hinge"/><geom type="sphere" size=".1"/></body>
      <body mocap="true"><geom type="sphere" size=".1"/></body>
    </worldbody>
  </mujoco>` });
  t.after(() => fake.close());
  return new Promise((resolve, reject) => {
    const stop = connect({
      origin: fake.origin, onModel: resolve,
      onStatus(status, detail) {
        if (status === 'error') reject(new Error(detail));
      },
    });
    t.after(stop);
  });
}

test('maps compiled 2D texture bytes and material settings to the floor', { timeout: 8000 }, async t => {
  const [floor] = await compiledGeoms(t, `
    <texture name="floor" type="2d" builtin="checker" width="2" height="2" rgb1="0 0 0" rgb2="1 1 1"/>
    <material name="ground" texture="floor" texrepeat="2 3" texuniform="true" rgba=".25 .5 .75 1"/>
  `, '<geom type="plane" size="4 6 .1" material="ground"/>');
  assert.deepEqual(Array.from(floor.rgba), [.25, .5, .75, 1]);
  assert.deepEqual(Array.from(floor.texture.repeat), [2, 3]);
  assert.equal(floor.texture.uniform, true);
  assert.equal(floor.texture.width, 2);
  assert.equal(floor.texture.height, 2);
  assert.equal(floor.texture.channels, 3);
  const pixels = Array.from(floor.texture.data);
  assert.equal(pixels.length, 12);
  assert.deepEqual(pixels.slice(0, 3), pixels.slice(9, 12));
  assert.deepEqual(pixels.slice(3, 6), pixels.slice(6, 9));
  assert.notDeepEqual(pixels.slice(0, 3), pixels.slice(3, 6));
});

test('uses the compiled pixels for gradient, marked flat, and PNG textures', { timeout: 8000 }, async t => {
  const png = new PNG({ width: 2, height: 2 });
  const colors = [
    255, 0, 0, 255, 0, 255, 0, 255,
    0, 0, 255, 255, 255, 255, 0, 255,
  ];
  png.data.set(colors);
  const [gradient, flat, file] = await compiledGeoms(t, `
    <texture name="gradient" type="2d" builtin="gradient" width="8" height="8" rgb1="0 0 0" rgb2="1 1 1"/>
    <texture name="flat" type="2d" builtin="flat" width="4" height="4" rgb1="1 0 0" mark="edge" markrgb="0 1 0"/>
    <texture name="file" type="2d" file="color.png"/>
    <material name="gradient" texture="gradient" texuniform="true"/>
    <material name="flat" texture="flat"/>
    <material name="file" texture="file" texuniform="true"/>
  `, `
    <geom type="plane" size="4 6 .1" material="gradient"/>
    <geom type="plane" size="4 6 .1" material="flat"/>
    <geom type="plane" size="4 6 .1" material="file" rgba=".25 .75 .5 1"/>
  `, { 'color.png': PNG.sync.write(png) });
  assert.ok(new Set(gradient.texture.data).size > 2);
  assert.deepEqual(Array.from(flat.texture.data.slice(0, 3)), [0, 255, 0]);
  assert.deepEqual(Array.from(flat.texture.data.slice(15, 18)), [255, 0, 0]);
  assert.deepEqual([gradient.texture.uniform, flat.texture.uniform, file.texture.uniform], [true, false, true]);
  assert.deepEqual(Array.from(file.rgba), [.25, .75, .5, 1]);
  const map = textureMap(file.texture);
  t.after(() => map.dispose());
  assert.deepEqual(Array.from(map.image.data), colors);
  assert.equal(file.texture.srgb, false);
  assert.equal(map.flipY, false);
  for (const [type, shape] of [['plane', new PlaneGeometry(8, 12)], ['box', new BoxGeometry(8, 12, 2)]]) {
    t.after(() => shape.dispose());
    textureCoordinates(shape, { type, size: [4, 6, 1], texture: { ...file.texture, uniform: false } });
    const uv = shape.getAttribute('uv');
    const position = shape.getAttribute('position');
    const normal = shape.getAttribute('normal');
    for (let i = 0; i < uv.count; i++) {
      if (normal.getZ(i) !== 1) continue;
      assert.equal(uv.getX(i), position.getX(i) < 0 ? 0 : 1);
      assert.equal(uv.getY(i), position.getY(i) > 0 ? 0 : 1);
    }
  }
});

test('scales finite plane repeats and anchors infinite plane UVs in world units', () => {
  for (const [size, uniform, expected] of [
    [[4, 6], false, [0, 0, 2, 0, 0, 3, 2, 3]],
    [[4, 6], true, [0, 0, 8, 0, 0, 18, 8, 18]],
    [[0, 6], true, [-50.5, -.5, 49.5, -.5, -50.5, 17.5, 49.5, 17.5]],
  ]) {
    const shape = new PlaneGeometry(2 * (size[0] || 50), 2 * size[1]);
    textureCoordinates(shape, { type: 'plane', size, texture: { repeat: [2, 3], uniform } });
    assert.deepEqual(Array.from(shape.getAttribute('uv').array), expected);
    shape.dispose();
  }
});

test('filters repeated file texture bytes before converting the sampled color', () => {
  const map = textureMap({ data: new Uint8Array(12), width: 2, height: 2, channels: 3 });
  assert.equal(map.colorSpace, NoColorSpace);
  assert.equal(map.wrapS, RepeatWrapping);
  assert.equal(map.wrapT, RepeatWrapping);
  assert.equal(map.magFilter, LinearFilter);
  assert.equal(map.minFilter, LinearMipmapLinearFilter);
  assert.equal(map.generateMipmaps, true);
  map.dispose();
});

test('sizes unlimited plane axes from the compiled visual far distance', { timeout: 8000 }, async t => {
  const [infinite, strip, finite] = await compiledGeoms(t, '', `
    <geom type="plane" size="0 0 .1"/>
    <geom type="plane" size="0 6 .1"/>
    <geom type="plane" size="4 6 .1"/>
  `, undefined, '<statistic extent="8"/><visual><map zfar="25"/></visual>');
  const halfExtent = 210 + 420 / 198;
  assert.deepEqual(infinite.planeHalfExtents, [halfExtent, halfExtent]);
  assert.deepEqual(strip.planeHalfExtents, [halfExtent, 6]);
  assert.deepEqual(finite.planeHalfExtents, [4, 6]);
});

test('uses MuJoCo headlight terms for textured floors without authored lights', { timeout: 8000 }, async t => {
  const [floor] = await compiledGeoms(t, `
    <texture name="checker" type="2d" builtin="checker" width="2" height="2"/>
    <material name="ground" texture="checker"/>
  `, '<geom type="plane" size="4 6 .1" material="ground"/>');
  assert.deepEqual(floor.headlight, {
    ambient: Array(3).fill(Math.fround(.1)),
    diffuse: Array(3).fill(Math.fround(.4)),
  });
});
