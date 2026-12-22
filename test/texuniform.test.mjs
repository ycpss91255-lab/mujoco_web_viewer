import assert from 'node:assert/strict';
import test from 'node:test';
import createMujoco from '@mujoco/mujoco';
import { geomDescriptions } from '../packages/mj-core/index.mjs';

test('reads texuniform for group 5 without relying on adjacent WASM views', async t => {
  const mj = await createMujoco();
  const vfs = new mj.MjVFS();
  t.after(() => vfs.delete());
  const modelFile = 'uniform.xml';
  const xml = `<mujoco>
    <asset>
      <texture name="checker" type="2d" builtin="checker" width="2" height="2"/>
      <material name="uniform" texture="checker" texuniform="true"/>
      <material name="nonuniform" texture="checker" texuniform="false"/>
    </asset>
    <worldbody>
      <geom type="plane" size="4 6 .1" group="5" material="uniform"/>
      <geom type="plane" size="4 6 .1" group="5" material="nonuniform"/>
    </worldbody>
  </mujoco>`;
  vfs.addBuffer(modelFile, new TextEncoder().encode(xml));
  const model = mj.MjModel.mj_loadXML(modelFile, vfs);
  const data = new mj.MjData(model);
  t.after(() => {
    data.delete();
    model.delete();
  });
  Object.defineProperty(model, 'mat_texrepeat', { value: model.mat_texrepeat.slice() });
  assert.deepEqual(geomDescriptions({ mj, model, data }).map(geom => geom.texture.uniform), [true, false]);
});
