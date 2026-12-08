import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { connect } from '@mj-viewer/mj-core';
import './style.css';

const labels = {
  connected: 'Connected', 'scene-ready': 'Scene ready',
  disconnected: 'Disconnected', error: 'Error', stalled: 'Stalled', ended: 'Reconnecting',
};
const status = document.querySelector('#status');
const frames = document.querySelector('#frames');

function showStatus(state, detail, target) {
  status.dataset.status = state;
  status.hidden = state === 'scene-ready';
  status.parentElement.hidden = status.hidden && frames.hidden;
  const label = state === 'connecting' ? `Connecting to ${target}` : labels[state];
  status.textContent = detail ? `${label} · ${detail}` : label;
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

function geometry({ type, size: [x, y, z], vertices, faces }) {
  switch (type) {
    case 'plane': return new THREE.PlaneGeometry(2 * (x || 50), 2 * (y || 50));
    case 'sphere': return new THREE.SphereGeometry(x, 32, 20);
    case 'ellipsoid': return new THREE.SphereGeometry(1, 32, 20).scale(x, y, z);
    case 'box': return new THREE.BoxGeometry(2 * x, 2 * y, 2 * z);
    case 'cylinder': return new THREE.CylinderGeometry(x, x, 2 * y, 32).rotateX(Math.PI / 2);
    case 'capsule': return new THREE.CapsuleGeometry(x, 2 * y, 10, 24).rotateX(Math.PI / 2);
    case 'mesh': {
      const mesh = new THREE.BufferGeometry();
      mesh.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
      mesh.setIndex(new THREE.BufferAttribute(new Uint32Array(faces), 1));
      mesh.computeVertexNormals();
      return mesh;
    }
    default: return null;
  }
}

function start() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#263245');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const panel = document.querySelector('[data-scene]');
  panel.append(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(43, 1, .01, 2000);
  camera.up.set(0, 0, 1);
  camera.position.set(3, -7, 3.4);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 1.4);
  controls.update();
  const ambient = new THREE.HemisphereLight(0xe3efff, 0x75808e, 2.0);
  ambient.position.set(0, 0, 1);
  const sun = new THREE.DirectionalLight(0xffebd0, 2.4);
  sun.position.set(-3, -4, 7);
  scene.add(ambient, sun);
  let objects = [];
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

  const { host, port, key } = configuration();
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
    onModel(geoms) {
      for (const mesh of objects) {
        if (!mesh) continue;
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      objects = geoms.map(geom => {
        if (geom.rgba[3] === 0) return null;
        const shape = geometry(geom);
        if (!shape) return null;
        const [r, g, b, alpha] = geom.rgba;
        const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({
          color: new THREE.Color(r, g, b), opacity: alpha, transparent: alpha < 1,
          side: geom.type === 'plane' ? THREE.DoubleSide : THREE.FrontSide,
        }));
        mesh.userData.plane = geom.type === 'plane';
        mesh.matrixAutoUpdate = false;
        scene.add(mesh);
        return mesh;
      });
      frameCamera = true;
    },
    onPose({ positions, rotations }) {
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

try {
  start();
} catch (error) {
  showStatus('error', error.message);
}
