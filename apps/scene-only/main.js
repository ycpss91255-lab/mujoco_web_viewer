import { createLight } from './lights.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { connect, reportConnectionError } from '@mj-viewer/mj-core';
import { centerPlane, cylinderGeometry, planeGeometry, skyboxMap, textureCoordinates, litMesh, textureMap } from './texture.js';
import './style.css';

let seenScene = false;
let lost = false;
const status = document.querySelector('#status');
const frames = document.querySelector('#frames');

function showStatus(state, detail, target) {
  status.dataset.status = state;
  status.hidden = state === 'scene-ready';
  status.parentElement.hidden = status.hidden && frames.hidden;
  status.classList.toggle('hidden', status.hidden);
  const terminal = state === 'source-gone' || state === 'never-started' || state === 'auth-rejected';
  status.classList.toggle('error', terminal || state === 'error');
  if (status.hidden) {
    seenScene = true;
    lost = false;
    return;
  }
  if (state === 'connecting') lost = seenScene;
  if (state === 'disconnected') lost = true;
  if (terminal || state === 'stalled') status.textContent = detail;
  else if (state === 'error') status.textContent = `Error · ${detail}`;
  else if (lost) {
    status.textContent = 'stream stopped -- reconnecting...';
  } else {
    status.textContent = state === 'connecting' ? `Connecting to ${target}…` : 'Connected. Waiting for a scene…';
  }
}

function configuration() {
  if (import.meta.env.DEV) {
    const query = new URLSearchParams(location.search);
    return {
      host: query.get('host') ?? '127.0.0.1',
      port: query.get('port') ?? '9010',
      key: query.get('authKey') ?? '',
    };
  }
  const host = '__MJ_VIEWER_HOST__';
  const port = '__MJ_VIEWER_PORT__';
  const key = '__MJ_VIEWER_AUTH_KEY__';
  return { host, port, key };
}

function sphere(radius, latitude = 0, span = Math.PI) {
  return new THREE.SphereGeometry(radius, 32, 20, 0, 2 * Math.PI, latitude, span)
    .rotateX(Math.PI / 2).rotateZ(Math.PI);
}

function cylinder(radius, halfLength, openEnded = false) {
  return new THREE.CylinderGeometry(radius, radius, 2 * halfLength, 32, 1, openEnded)
    .rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
}

function geometry({ type, size: [x, y, z], vertices, faces, uvs, texture, numquads, numslices, numstacks, planeHalfExtents, headlight, lights }) {
  switch (type) {
    case 'plane': return planeGeometry([x, y, z], planeHalfExtents, headlight, lights);
    case 'sphere': return texture ? sphere(x) : new THREE.SphereGeometry(x, 32, 20);
    case 'ellipsoid': {
      const unit = texture ? sphere(1) : new THREE.SphereGeometry(1, 32, 20);
      return unit.scale(x, y, z);
    }
    case 'box': return new THREE.BoxGeometry(2 * x, 2 * y, 2 * z, numquads, numquads, numquads);
    case 'cylinder': return texture ? cylinder(x, y) : cylinderGeometry(x, y, numslices, numstacks);
    case 'capsule': {
      if (!texture) return new THREE.CapsuleGeometry(x, 2 * y, Math.floor(numstacks / 2), numslices, numstacks).rotateX(Math.PI / 2);
      const parts = [
        cylinder(x, y, true),
        sphere(x, 0, Math.PI / 2).translate(0, 0, y),
        sphere(x, Math.PI / 2, Math.PI / 2).translate(0, 0, -y),
      ];
      const merged = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      return merged;
    }
    case 'mesh': {
      const mesh = new THREE.BufferGeometry();
      mesh.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
      mesh.setIndex(new THREE.BufferAttribute(new Uint32Array(faces), 1));
      mesh.computeVertexNormals();
      if (uvs) {
        const expanded = mesh.toNonIndexed();
        mesh.dispose();
        expanded.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        return expanded;
      }
      return mesh;
    }
    default: return null;
  }
}

function start({ host, port, key }) {
  const scene = new THREE.Scene();
  scene.backgroundRotation.x = Math.PI / 2;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const panel = document.querySelector('[data-scene]');
  panel.append(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(45, 1, .01, 2000);
  camera.up.set(0, 0, 1);
  camera.position.set(3, -7, 3.4);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 1.4);
  controls.update();
  renderer.setTransparentSort((a, b) => a.renderOrder - b.renderOrder ||
    (a.renderOrder < 0 ? a.z - b.z : b.z - a.z));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let lights = [];
  let objects = [];
  const maps = new Map();
  let frameCamera = false;
  function resize() {
    const { clientWidth: width, clientHeight: height } = panel;
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  new ResizeObserver(resize).observe(panel);
  resize();
  renderer.setAnimationLoop(() => renderer.render(scene, camera));

  const stop = connect({
    origin: `${location.protocol}//${host}:${port}`, key,
    onStatus(state, detail) {
      showStatus(state, detail, `${host}:${port}`);
    },
    onMalformed(count) {
      frames.hidden = false;
      status.parentElement.hidden = false;
      frames.textContent = `Dropped frames ${count}`;
    },
    onModel(geoms, fovy) {
      camera.fov = fovy;
      camera.updateProjectionMatrix();
      scene.background?.dispose?.();
      scene.background = skyboxMap(geoms[0]?.skybox);
      for (const mesh of objects) {
        if (!mesh) continue;
        scene.remove(mesh);
        mesh.customDepthMaterial?.dispose();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      for (const map of maps.values()) map?.dispose();
      maps.clear();
      for (const { source } of lights) {
        scene.remove(source, source.target);
        source.dispose();
      }
      lights = (geoms[0]?.lights ?? []).map(light => createLight(scene, light));
      objects = geoms.map(geom => {
        if (geom.rgba[3] === 0) return null;
        const shape = geometry(geom);
        if (!shape) return null;
        let map = null;
        if (geom.texture) {
          const pixels = geom.texture.data;
          if (!maps.has(pixels)) maps.set(pixels, textureMap(geom.texture));
          map = maps.get(pixels);
          if (map) textureCoordinates(shape, geom);
        }
        const mesh = litMesh(shape, geom, map, lights);
        mesh.userData.plane = geom.type === 'plane';
        mesh.matrixAutoUpdate = false;
        if (geom.planeSteps?.some(Boolean)) {
          mesh.onBeforeRender = () => centerPlane(mesh, geom.planeSteps, camera.position);
        }
        scene.add(mesh);
        return mesh;
      });
      frameCamera = true;
    },
    onPose({ positions, rotations, lightPositions, lightDirections }) {
      for (const { id, position, direction, source } of lights) {
        position.fromArray(lightPositions, 3 * id);
        direction.fromArray(lightDirections, 3 * id);
        source.target.position.addVectors(position, direction);
      }
      objects.forEach((mesh, i) => {
        if (!mesh) return;
        const p = i * 3;
        const r = i * 9;
        mesh.matrix.set(
          rotations[r], rotations[r + 1], rotations[r + 2], positions[p],
          rotations[r + 3], rotations[r + 4], rotations[r + 5], positions[p + 1],
          rotations[r + 6], rotations[r + 7], rotations[r + 8], positions[p + 2],
          0, 0, 0, 1,
        );
        mesh.matrixWorldNeedsUpdate = true;
      });
      if (!frameCamera) return;
      frameCamera = false;
      const bounds = new THREE.Box3();
      for (const mesh of objects) {
        if (mesh && !mesh.userData.plane) bounds.expandByObject(mesh);
      }
      if (!bounds.isEmpty()) {
        const sphere = bounds.getBoundingSphere(new THREE.Sphere());
        const radius = Math.max(sphere.radius, .15);
        const angle = THREE.MathUtils.degToRad(camera.fov) / 2;
        const distance = radius * 1.25 / Math.sin(Math.atan(Math.tan(angle) * Math.min(1, camera.aspect)));
        controls.target.copy(sphere.center);
        camera.position.copy(sphere.center).addScaledVector(new THREE.Vector3(.32, -1, .37).normalize(), distance);
        controls.update();
      }
    },
  });
  addEventListener('pagehide', event => {
    if (!event.persisted) stop();
  });
}

const config = configuration();
try {
  start(config);
} catch (error) {
  showStatus('error', reportConnectionError(error, config.key));
}
