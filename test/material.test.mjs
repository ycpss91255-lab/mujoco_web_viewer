import assert from 'node:assert/strict';
import test from 'node:test';
import { PNG } from 'pngjs';
import { BoxGeometry, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, PlaneGeometry, RepeatWrapping } from 'three';
import * as textures from '../apps/scene-only/texture.js';
import { connect } from '../packages/mj-core/index.mjs';
import { startFake } from './fake-server.mjs';

const { planeGeometry, textureCoordinates, textureMap } = textures;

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
      onStatus(status) {
        if (status === 'disconnected') reject(new Error('Disconnected before model load'));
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
    specular: [.25, .25, .25],
    shininess: 64,
  });
});

test('maps headlight specular and shininess per textured plane', { timeout: 8000 }, async t => {
  const [glossy, matte] = await compiledGeoms(t, `
    <texture name="checker" type="2d" builtin="checker" width="2" height="2"/>
    <material name="glossy" texture="checker" specular=".5" shininess=".25"/>
    <material name="matte" texture="checker" specular="0" shininess="0"/>
  `, `
    <geom type="plane" size="4 6 .1" material="glossy"/>
    <geom type="plane" size="4 6 .1" material="matte"/>
  `, undefined, '<visual><headlight specular=".25 .5 .75"/></visual>');
  assert.deepEqual(glossy.headlight.specular, [.125, .25, .375]);
  assert.equal(glossy.headlight.shininess, 32);
  assert.deepEqual(matte.headlight.specular, [0, 0, 0]);
  assert.equal(matte.headlight.shininess, 0);
});

test('samples plane highlights on the native grid with padded edges', () => {
  const shape = planeGeometry([2.5, 0, 1], [2.5, 100], { specular: [.25, .25, .25] });
  const { position, uv } = shape.attributes;
  assert.equal(position.count, 5 * 201);
  assert.deepEqual(Array.from({ length: 5 }, (_, i) => position.getX(i)), [-2.5, -2, 0, 2, 2.5]);
  assert.equal(position.getY(5 * 100), 0);
  assert.equal(uv.getX(1), Math.fround(.1));
  shape.dispose();
});

test('lights plain planes with material or geom defaults without a texture', { timeout: 8000 }, async t => {
  const [custom, plain] = await compiledGeoms(t, '<material name="ground" rgba=".6 .5 .4 1" specular=".75" shininess=".125"/>', `
    <geom type="plane" size="6 6 .1" material="ground"/>
    <geom type="plane" size="6 6 .1" rgba=".3 .5 .7 1"/>
  `, undefined, '<visual><headlight specular=".25 .5 .75"/></visual>');
  assert.deepEqual(custom.headlight.specular, [.1875, .375, .5625]);
  assert.equal(custom.headlight.shininess, 16);
  assert.deepEqual(plain.headlight.specular, [.125, .25, .375]);
  assert.equal(plain.headlight.shininess, 64);
});

test('lights boxes and capsules with geom and material defaults', async t => {
  const [box, capsule] = await compiledGeoms(t, '<material name="m" rgba=".25 .5 .75 1" specular=".25" shininess=".125"/>', `
    <geom type="box" size=".2 .2 .2" material="m"/>
    <geom type="capsule" size=".1 .2" rgba=".75 .25 .5 1"/>
  `, undefined, '<visual><headlight specular=".25 .5 .75"/></visual>');
  assert.deepEqual(Array.from(box.rgba), [.25, .5, .75, 1]);
  assert.deepEqual(box.headlight.specular, [.0625, .125, .1875]);
  assert.equal(box.headlight.shininess, 16);
  assert.deepEqual(capsule.headlight.specular, [.125, .25, .375]);
  assert.equal(capsule.headlight.shininess, 64);
});

test('adds active directional and spot lights alongside the headlight', async t => {
  const [floor] = await compiledGeoms(t, '', `
    <light type="directional" diffuse=".5 .25 0" castshadow="false"/>
    <light type="spot" attenuation="1 2 3" cutoff="30" exponent="4" ambient=".25 0 0" specular="0 .5 1"/>
    <light active="false"/>
    <light type="point"/>
    <geom type="plane" size="3 3 .1"/>
  `);
  assert.equal(floor.lights.length, 2);
  const [sun, spot] = floor.lights;
  assert.equal(sun.directional, true);
  assert.equal(sun.castshadow, false);
  assert.deepEqual(sun.diffuse, [.5, .25, 0]);
  assert.equal(spot.directional, false);
  assert.equal(spot.castshadow, true);
  assert.deepEqual(spot.attenuation, [1, 2, 3]);
  assert.equal(spot.cutoff, 30);
  assert.equal(spot.exponent, 4);
  assert.deepEqual(spot.ambient, [.25, 0, 0]);
  assert.deepEqual(spot.specular, [0, .5, 1]);
  assert.ok(floor.headlight.diffuse[0] > 0);
});

test('reserves fallback ambient for scenes without supported lights', async t => {
  const settings = '<visual><headlight active="0"/></visual>';
  const plane = '<geom type="plane" size="2 2 .1"/>';
  const [lit] = await compiledGeoms(t, '', '<light/>' + plane, undefined, settings);
  const [dark] = await compiledGeoms(t, '', plane, undefined, settings);
  assert.deepEqual(lit.headlight.ambient, [0, 0, 0]);
  assert.deepEqual(dark.headlight.ambient, [.3, .3, .3]);
});

test('uses the first compiled skybox and leaves empty backgrounds black', async t => {
  const [geom] = await compiledGeoms(t, `
    <texture type="skybox" builtin="flat" width="4" height="24" rgb1="1 0 0" rgb2="1 0 0"/>
  `, '');
  assert.equal(geom.skybox.width, 4);
  assert.equal(geom.skybox.data.length, 6 * 4 * 4 * 3);
  assert.deepEqual(Array.from(geom.skybox.data.slice(0, 3)), [255, 0, 0]);
  assert.equal(textures.skyboxMap(null).getHex(), 0);
});

test('snaps infinite plane lighting grids to whole texture periods', async t => {
  const [floor] = await compiledGeoms(t, '<material name="m" texrepeat="5 5"/>',
    '<geom type="plane" size="0 3 .1" material="m"/>');
  assert.deepEqual(floor.planeSteps, [.8, 0]);
  const mesh = new Mesh();
  mesh.position.set(1, 2, 0);
  mesh.rotateZ(Math.PI / 2);
  mesh.updateMatrix();
  textures.centerPlane(mesh, floor.planeSteps, mesh.position.clone().set(4, -.3, 3));
  assert.ok(Math.abs(mesh.matrixWorld.elements[13] + .4) < 1e-6);
  assert.ok(Math.abs(mesh.matrixWorld.elements[12] - 1) < 1e-6);
});

test('adds plane material emission to the tinted ambient term', { timeout: 8000 }, async t => {
  const [glowing, plain] = await compiledGeoms(t, '<material name="ground" emission=".5"/>', `
    <geom type="plane" size="6 6 .1" material="ground"/>
    <geom type="plane" size="6 6 .1"/>
  `, undefined, '<visual><headlight ambient=".125 .25 .5"/></visual>');
  assert.deepEqual(glowing.headlight.ambient, [.625, .75, 1]);
  assert.deepEqual(plain.headlight.ambient, [.125, .25, .5]);
});

test('blends transparent geoms twice with unshadowed lights while casting from both sides', async t => {
  const [box] = await compiledGeoms(t, '', `
    <light pos="0 0 4" cutoff="50"/>
    <geom type="box" size=".6 .6 .3" rgba=".2 .8 .3 .5"/>
  `);
  const mesh = textures.litMesh(new BoxGeometry(), box, null, box.lights);
  assert.equal(mesh.castShadow, true);
  assert.equal(mesh.material.shadowSide, DoubleSide);
  assert.equal(mesh.material.depthWrite, false);
  assert.equal(mesh.material.uniforms.opacity.value, .5);
  assert.equal(mesh.material.uniforms.depth0, undefined);
  assert.equal(mesh.material.uniforms.light0.value.cutoff, 50);
  assert.equal(mesh.children[0].material, mesh.material);
  assert.ok(mesh.renderOrder < mesh.children[0].renderOrder);
});

test('uses compiled box subdivisions for vertex lighting', async t => {
  const [box] = await compiledGeoms(t, '', '<geom type="box" size=".6 .6 .3"/>',
    undefined, '<visual><quality numquads="6"/></visual>');
  assert.equal(box.numquads, 6);
});

test('splits plane cells along the native upper-left to lower-right diagonal', () => {
  const shape = planeGeometry([2, 2, 1], [2, 2], { specular: [1, 1, 1] });
  assert.deepEqual(Array.from(shape.index.array.slice(0, 6)), [0, 3, 4, 0, 4, 1]);
});

test('adds solid material emission only to the tinted ambient term', async t => {
  const [box, sphere] = await compiledGeoms(t, '<material name="red" rgba=".75 .25 .25 1" emission=".5"/>', `
    <geom type="box" size=".5 .5 .5" material="red"/>
    <geom type="sphere" size=".5"/>
  `, undefined, '<visual><headlight ambient=".125 .25 .5"/></visual>');
  assert.deepEqual(box.headlight.ambient, [.625, .75, 1]);
  assert.deepEqual(sphere.headlight.ambient, [.125, .25, .5]);
});

test('uses compiled capsule subdivisions for vertex lighting', async t => {
  const [rod] = await compiledGeoms(t, '', '<geom type="capsule" size=".05 .5"/>',
    undefined, '<visual><quality numslices="36" numstacks="12"/></visual>');
  assert.equal(rod.numslices, 36);
  assert.equal(rod.numstacks, 12);
});

test('uses compiled cylinder subdivisions for vertex lighting', async t => {
  const [rod] = await compiledGeoms(t, '', '<geom type="cylinder" size=".05 .5"/>',
    undefined, '<visual><quality numslices="36" numstacks="12"/></visual>');
  assert.equal(rod.numslices, 36);
  assert.equal(rod.numstacks, 12);
});

test('aligns the first cylinder slice with native +X at ten slices', async t => {
  const [rod] = await compiledGeoms(t, '', '<geom type="cylinder" size=".15 .7"/>',
    undefined, '<visual><quality numslices="10" numstacks="5"/></visual>');
  const geometry = textures.cylinderGeometry(rod.size[0], rod.size[1], rod.numslices, rod.numstacks);
  const positions = geometry.getAttribute('position');
  assert.equal(geometry.index.count, 6 * 10 * (5 + 2 * 2 - 1));
  assert.ok(Math.abs(positions.getX(0) - .15) < 1e-6);
  assert.ok(Math.abs(positions.getY(0)) < 1e-6);
});

test('subdivides both cylinder caps into half as many radial bands as stacks', () => {
  for (const stacks of [2, 3, 6, 7, 40]) {
    const shape = textures.cylinderGeometry(1, 2, 11, stacks);
    const { position, normal } = shape.attributes;
    for (const sign of [-1, 1]) {
      const radii = new Set();
      for (let i = 0; i < position.count; i++) {
        if (normal.getZ(i) !== sign) continue;
        assert.equal(position.getZ(i), sign * 2);
        radii.add(Math.round(1e5 * Math.hypot(position.getX(i), position.getY(i))));
      }
      const bands = Math.floor(stacks / 2);
      assert.deepEqual(radii, new Set(Array.from({ length: bands + 1 }, (_, i) => Math.round(1e5 * i / bands))));
      assert.equal(shape.index.count, 6 * 11 * (stacks + 2 * bands - 1));
    }
  }
});

test('splits shaft quads from the upper slice to the next lower slice', () => {
  const shape = textures.cylinderGeometry(1, 1, 5, 2);
  const p = shape.attributes.position;
  const edges = [];
  for (let i = 0; i < shape.index.count; i += 3) {
    const triangle = Array.from(shape.index.array.slice(i, i + 3));
    if (triangle.some(j => p.getX(j) === 1 && p.getZ(j) === 1) &&
        triangle.some(j => p.getY(j) > .9 && p.getZ(j) === 0)) edges.push(triangle);
  }
  assert.equal(edges.length, 2);
});
