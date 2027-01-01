import createMujoco from '@mujoco/mujoco';
import { decodeFrame, validateHello, validateManifest, validHash } from './protocol.mjs';
import { logConnection, reportConnectionError } from './diagnostics.mjs';

export { reportConnectionError };

const MAX_RECONNECTS = 5;
const RECONNECT_DELAY_MS = 2_000;
const CONNECT_ESCALATION_MS = 120_000;
const TERMINAL_ESCALATION_MS = 120_000;
const FRAME_STALL_POLL_MS = 1_000;
const FRAME_STALL_SAMPLES = 5;
const MODEL_LOAD_TIMEOUT_MS = 60_000;

let runtime;
function getRuntime() {
  runtime ??= (async () => {
    if (typeof window === 'undefined') return createMujoco();
    const { default: wasmUrl } = await import('@mujoco/mujoco/mujoco.wasm?url');
    return createMujoco({ locateFile: () => wasmUrl });
  })();
  return runtime;
}

async function get(origin, path, signal) {
  const response = await fetch(origin + path, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error(`Model server returned HTTP ${response.status}`);
  return response;
}

async function loadModel(origin, hash, signal) {
  const response = await get(origin, '/model/manifest.json', signal);
  const manifest = validateManifest(await response.json());
  if (manifest.model_sha256 !== hash) throw new Error('Model manifest does not match the stream');

  const files = await Promise.all(manifest.files.map(async path => {
    const url = '/model/' + path.split('/').map(encodeURIComponent).join('/');
    const file = await get(origin, url, signal);
    return [path, new Uint8Array(await file.arrayBuffer())];
  }));
  const mj = await getRuntime();
  signal.throwIfAborted();
  const vfs = new mj.MjVFS();
  let model;
  let data;
  try {
    for (const [path, bytes] of files) vfs.addBuffer(path, bytes);
    model = mj.MjModel.mj_loadXML(manifest.entry, vfs);
    data = new mj.MjData(model);
    return { hash, mj, model, data };
  } catch (error) {
    data?.delete();
    model?.delete();
    throw error;
  } finally {
    vfs.delete();
  }
}

function dispose(state) {
  state?.data.delete();
  state?.model.delete();
}

function textureUniforms(mj, model, data) {
  try {
    return model.mat_texuniform;
  } catch (error) {
    if (!error?.message?.includes('memory_viewIbEE')) throw error;
  }

  const uniforms = new Uint8Array(model.nmat);
  const scene = new mj.MjvScene(model, model.ngeom);
  const options = new mj.MjvOption();
  const perturb = new mj.MjvPerturb();
  try {
    options.geomgroup.fill(1);
    options.flags[mj.mjtVisFlag.mjVIS_TEXTURE.value] = 1;
    const { mjCAT_STATIC, mjCAT_DYNAMIC } = mj.mjtCatBit;
    mj.mjv_addGeoms(model, data, options, perturb, mjCAT_STATIC.value | mjCAT_DYNAMIC.value, scene);
    const geoms = scene.geoms;
    try {
      for (let i = 0; i < geoms.size(); i++) {
        const geom = geoms.get(i);
        try {
          if (geom.objtype === mj.mjtObj.mjOBJ_GEOM.value && geom.matid >= 0) {
            uniforms[geom.matid] = geom.texuniform;
          }
        } finally {
          geom.delete();
        }
      }
    } finally {
      geoms.delete();
    }
  } finally {
    perturb.delete();
    options.delete();
    scene.delete();
  }
  return uniforms;
}

function authoredLights(mj, model, data) {
  const lights = [];
  if (!model.nlight) return lights;
  const scene = new mj.MjvScene(model, 1);
  const camera = new mj.MjvCamera();
  let entries;
  try {
    mj.mjv_defaultCamera(camera);
    mj.mjv_updateCamera(model, data, camera, scene);
    mj.mjv_makeLights(model, data, scene);
    entries = scene.lights;
    for (let i = 0; i < scene.nlight; i++) {
      const light = entries.get(i);
      try {
        const directional = light.type === mj.mjtLightType.mjLIGHT_DIRECTIONAL.value;
        if (light.headlight || (!directional && light.type !== mj.mjtLightType.mjLIGHT_SPOT.value)) continue;
        lights.push({
          id: light.id, directional, castshadow: Boolean(light.castshadow),
          ambient: Array.from(light.ambient), diffuse: Array.from(light.diffuse),
          specular: Array.from(light.specular), attenuation: Array.from(light.attenuation),
          cutoff: light.cutoff, exponent: light.exponent,
          clip: model.vis.map.shadowclip * model.stat.extent, scale: model.vis.map.shadowscale,
          near: model.vis.map.znear * model.stat.extent, far: model.vis.map.zfar * model.stat.extent,
          resolution: model.vis.quality.shadowsize,
        });
      } finally {
        light.delete();
      }
    }
  } finally {
    entries?.delete();
    camera.delete();
    scene.delete();
  }
  return lights;
}

export function geomDescriptions({ mj, model, data }) {
  const names = new Map(['PLANE', 'SPHERE', 'CAPSULE', 'CYLINDER', 'BOX', 'ELLIPSOID', 'MESH']
    .map(name => [mj.mjtGeom['mjGEOM_' + name].value, name.toLowerCase()]));
  const { mjNTEXROLE, mjTEXROLE_RGB, mjTEXROLE_RGBA } = mj.mjtTextureRole;
  const uniforms = model.ntex > 0 && model.nmat > 0 && model.ngeom > 0 ? textureUniforms(mj, model, data) : [];
  const textureIds = model.mat_texid;
  const repeats = model.mat_texrepeat;
  const lights = authoredLights(mj, model, data);
  const light = model.vis.headlight;
  const headlight = {
    ambient: light.active ? Array.from(light.ambient) : Array(3).fill(lights.length ? 0 : .3),
    diffuse: light.active ? Array.from(light.diffuse) : [0, 0, 0],
    specular: light.active ? Array.from(light.specular) : [0, 0, 0],
  };
  const planeGridLimit = 200;
  const far = model.vis.map.zfar * model.stat.extent;
  const sky = model.tex_type.indexOf(mj.mjtTexture.mjTEXTURE_SKYBOX.value);
  const textureImages = new Map();
  const textureColorSpaces = model.tex_colorspace;
  function image(texture) {
    if (!textureImages.has(texture)) {
      const width = model.tex_width[texture];
      const height = model.tex_height[texture];
      const channels = model.tex_nchannel[texture];
      const address = Number(model.tex_adr[texture]);
      const data = model.tex_data.slice(address, address + width * height * channels);
      const srgb = textureColorSpaces[texture] === mj.mjtColorSpace.mjCOLORSPACE_SRGB.value;
      textureImages.set(texture, { width, height, channels, data, srgb });
    }
    return textureImages.get(texture);
  }
  const skybox = sky < 0 ? null : image(sky);
  return Array.from({ length: model.ngeom }, (_, i) => {
    const type = names.get(model.geom_type[i]);
    const geom = {
      type,
      size: model.geom_size.slice(3 * i, 3 * i + 3),
      rgba: model.geom_rgba.slice(4 * i, 4 * i + 4),
    };
    const material = model.geom_matid[i];
    if (type === 'box') geom.numquads = model.vis.quality.numquads;
    if (type === 'capsule' || type === 'cylinder') {
      geom.numslices = model.vis.quality.numslices;
      geom.numstacks = model.vis.quality.numstacks;
    }
    const specular = material < 0 ? .5 : model.mat_specular[material];
    const shininess = material < 0 ? .5 : model.mat_shininess[material];
    const emission = material < 0 ? 0 : model.mat_emission[material];
    geom.headlight = {
      ...headlight,
      ambient: headlight.ambient.map(value => value + emission),
      specular: headlight.specular.map(value => value * specular),
      shininess: 128 * shininess,
    };
    geom.skybox = skybox;
    geom.lights = lights;
    geom.specular = specular;
    if (type === 'plane') {
      geom.planeSteps = [0, 0];
      geom.planeHalfExtents = Array.from(geom.size.subarray(0, 2), (size, axis) => {
        if (size > 0) return size;
        const repeat = material < 0 ? 0 : repeats[2 * material + axis];
        const padding = repeat > 0 ? 2 / repeat : 2.1 * far / (planeGridLimit - 2);
        geom.planeSteps[axis] = 2 * padding;
        return 1.05 * far + padding;
      });
    }
    if (material >= 0) {
      const offset = material * mjNTEXROLE.value;
      const rgb = textureIds[offset + mjTEXROLE_RGB.value];
      const texture = rgb >= 0 ? rgb : textureIds[offset + mjTEXROLE_RGBA.value];
      if (geom.rgba.every((value, index) => value === (index === 3 ? 1 : .5))) {
        geom.rgba = model.mat_rgba.slice(4 * material, 4 * material + 4);
      }
      if (texture >= 0 && model.tex_type[texture] === mj.mjtTexture.mjTEXTURE_2D.value) {
        geom.texture = {
          ...image(texture),
          repeat: repeats.slice(2 * material, 2 * material + 2),
          uniform: Boolean(uniforms[material]),
        };
      }
    }
    if (type === 'mesh') {
      const id = model.geom_dataid[i];
      const vertex = model.mesh_vertadr[id];
      const face = model.mesh_faceadr[id];
      geom.vertices = model.mesh_vert.slice(3 * vertex, 3 * (vertex + model.mesh_vertnum[id]));
      geom.faces = model.mesh_face.slice(3 * face, 3 * (face + model.mesh_facenum[id]));
      const texcoord = model.mesh_texcoordadr[id];
      if (geom.texture && texcoord >= 0) {
        const corners = model.mesh_facetexcoord.subarray(3 * face, 3 * face + geom.faces.length);
        geom.uvs = new Float32Array(2 * corners.length);
        const coords = model.mesh_texcoord;
        corners.forEach((index, corner) => {
          geom.uvs[2 * corner] = coords[2 * (texcoord + index)];
          geom.uvs[2 * corner + 1] = coords[2 * (texcoord + index) + 1];
        });
      }
    }
    return geom;
  });
}

export function connect({ origin, key = '', onStatus = () => {}, onModel = () => {},
  onPose = () => {}, onMalformed = () => {} }) {
  const endpoint = new URL('/ws', origin);
  endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:';
  let socket;
  let controller;
  let retry;
  let clearWatchdog = () => {};
  let reconnects = 0;
  let seenScene = false;
  let escalation;
  let stopped = false;
  let state;
  let malformed = 0;

  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(escalation);
    clearTimeout(retry);
    clearWatchdog();
    controller?.abort();
    socket?.close();
    dispose(state);
  }

  function giveUp() {
    stop();
    logConnection(seenScene ? 'source-gone' : 'never-started', 'warn');
    if (seenScene) {
      onStatus('source-gone', 'stream ended -- the source is gone. Reload once it is back.');
    } else {
      onStatus('never-started',
        'no video from the source -- it never started. Check that it is running, then reload.');
    }
  }

  function armDeadline() {
    if (escalation !== undefined) return;
    escalation = setTimeout(giveUp, seenScene ? TERMINAL_ESCALATION_MS : CONNECT_ESCALATION_MS);
  }

  function open() {
    onStatus('connecting');
    logConnection(`${socket ? 'reconnecting to' : 'dialing'} ${endpoint.origin}/ws`);
    const connection = new WebSocket(endpoint);
    connection.binaryType = 'arraybuffer';
    socket = connection;
    let hello;
    let expectedHash;
    let ready = false;
    let readyReported = false;
    let finished = false;
    let modelTimer;
    let stallTimer;
    const timeout = setTimeout(() => fail('Timed out waiting for mjviz hello'), 8000);
    clearWatchdog = () => {
      clearTimeout(timeout);
      clearTimeout(modelTimer);
      clearTimeout(stallTimer);
    };

    function watchFrames() {
      clearWatchdog();
      stallTimer = setTimeout(() => {
        readyReported = false;
        armDeadline();
        logConnection('stalled', 'warn');
        onStatus('stalled', 'MuJoCo stopped sending updates — waiting…');
      }, FRAME_STALL_POLL_MS * FRAME_STALL_SAMPLES);
    }

    function fail(error) {
      if (stopped || finished) return;
      reportConnectionError(error, key);
      disconnect(true);
    }

    function disconnect(reported = false) {
      if (stopped || finished) return;
      finished = true;
      clearWatchdog();
      controller?.abort();
      connection.close();
      if (!reported) logConnection('disconnected', 'warn');
      if (reconnects >= MAX_RECONNECTS) return giveUp();
      armDeadline();
      reconnects++;
      retry = setTimeout(open, RECONNECT_DELAY_MS);
      onStatus('disconnected');
    }

    async function selectModel(hash, changed) {
      clearTimeout(modelTimer);
      controller?.abort();
      const pending = new AbortController();
      controller = pending;
      ready = false;
      readyReported = false;
      expectedHash = hash;
      let loaded;
      try {
        if (state?.hash !== hash) {
          modelTimer = setTimeout(() => {
            pending.abort();
            fail('Timed out loading MuJoCo model');
          }, MODEL_LOAD_TIMEOUT_MS);
          loaded = await loadModel(origin, hash, pending.signal);
        }
        if (pending.signal.aborted) return;
        const next = loaded ?? state;
        if (!changed && (next.model.nq !== hello.nq || next.model.nmocap !== hello.nmocap)) {
          throw new Error('Stream dimensions do not match the model');
        }
        if (loaded) {
          const geoms = geomDescriptions(loaded);
          onModel(geoms, loaded.model.vis.global.fovy);
          dispose(state);
          state = loaded;
          logConnection('model loaded');
          loaded = undefined;
        }
        ready = true;
        clearTimeout(modelTimer);
      } catch (error) {
        if (!pending.signal.aborted) fail(error);
      } finally {
        dispose(loaded);
      }
    }

    connection.addEventListener('open', () => {
      if (stopped || finished) return;
      if (key) connection.send(JSON.stringify({ type: 'auth', key }));
    });
    connection.addEventListener('message', ({ data: message }) => {
      if (stopped || socket !== connection || finished) return;
      if (typeof message === 'string') {
        try {
          const value = JSON.parse(message);
          if (!hello) {
            hello = validateHello(value);
            logConnection('hello');
            clearTimeout(timeout);
            onStatus('connected');
            void selectModel(hello.model_sha256, false);
          } else if (value?.type === 'model_changed' && validHash(value.model_sha256) &&
                     value.model_sha256 !== expectedHash) {
            onStatus('connected');
            void selectModel(value.model_sha256, true);
          }
        } catch (error) {
          fail(error);
        }
        return;
      }
      if (!ready) return;
      const { mj, model, data } = state;
      const frame = decodeFrame(message, model.nq, model.nmocap);
      if (!frame) {
        onMalformed(++malformed);
        return;
      }
      data.qpos.set(frame.qpos);
      data.mocap_pos.set(frame.mocapPos);
      data.mocap_quat.set(frame.mocapQuat);
      mj.mj_kinematics(model, data);
      if (model.nlight) {
        mj.mj_comPos(model, data);
        mj.mj_camlight(model, data);
      }
      onPose({ lightPositions: data.light_xpos, lightDirections: data.light_xdir,
        positions: data.geom_xpos, rotations: data.geom_xmat, seq: frame.seq, time: frame.time });
      if (!readyReported) {
        readyReported = true;
        seenScene = true;
        reconnects = 0;
        clearTimeout(escalation);
        escalation = undefined;
        onStatus('scene-ready');
      }
      watchFrames();
    });
    connection.addEventListener('error', () => disconnect());
    connection.addEventListener('close', ({ code }) => {
      if (stopped || finished) return;
      if (code !== 4401) return disconnect();
      stop();
      onStatus('auth-rejected', reportConnectionError('Authentication rejected', key));
    });
  }

  armDeadline();
  open();
  return stop;
}
