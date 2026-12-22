import { lightShader } from './lights.js';
import * as THREE from 'three';

export function textureMap({ data, width, height, channels, srgb }) {
  if (channels !== 3 && channels !== 4) return null;
  let pixels = data;
  if (channels === 3) {
    pixels = new Uint8Array(width * height * 4);
    for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
      pixels[j] = data[i];
      pixels[j + 1] = data[i + 1];
      pixels[j + 2] = data[i + 2];
      pixels[j + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, width, height);
  map.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function textureCoordinates(shape, { type, size: [x, y, z], texture, uvs }) {
  const { repeat: [uRepeat, vRepeat], uniform } = texture;
  const projected = type === 'mesh' && !uvs;
  const radial = type === 'sphere' || type === 'cylinder' || type === 'capsule';
  const vSize = radial ? x : y;
  const position = shape.getAttribute('position');
  const normal = shape.getAttribute('normal');
  const uv = shape.getAttribute('uv') ?? new THREE.BufferAttribute(new Float32Array(2 * position.count), 2);
  const uScale = (projected || uRepeat > 0 ? uRepeat : 1) * (uniform && x > 0 ? x : 1);
  const vScale = (projected || vRepeat > 0 ? vRepeat : 1) * (uniform && vSize > 0 ? vSize : 1);
  const infinite = type === 'plane' && (x === 0 || y === 0);
  const offset = projected || infinite ? -.5 : 0;
  for (let i = 0; i < uv.count; i++) {
    let u = uv.getX(i);
    let v = uv.getY(i);
    if (type === 'plane') {
      u = x === 0 ? .5 * position.getX(i) : u;
      v = y === 0 ? -.5 * position.getY(i) : 1 - v;
    } else if (projected) {
      u = .5 * position.getX(i) / (x || 1);
      v = -.5 * position.getY(i) / (y || 1);
    } else if (type === 'box') {
      u = .5 + .5 * (normal.getX(i) ? position.getY(i) / y : position.getX(i) / x);
      v = .5 - .5 * (normal.getZ(i) ? position.getY(i) / y : position.getZ(i) / z);
    } else if (type === 'cylinder' && Math.abs(normal.getZ(i)) > .5) {
      u = .5 + .5 * position.getX(i) / x;
      v = .5 + .5 * position.getY(i) / x;
    } else if (radial || type === 'ellipsoid') {
      v = 1 - v;
    }
    uv.setXY(i, u * uScale + offset, v * vScale + offset);
  }
  shape.setAttribute('uv', uv);
}

export function cylinderGeometry(radius, halfLength, numslices, numstacks) {
  const positions = [];
  const normals = [];
  const indices = [];
  const circle = Array.from({ length: numslices }, (_, i) => {
    const angle = 2 * Math.PI * i / numslices;
    return [Math.cos(angle), Math.sin(angle)];
  });

  function ring(r, z, sign = 0) {
    const start = positions.length / 3;
    for (const [x, y] of circle) {
      positions.push(r * x, r * y, z);
      if (sign) normals.push(0, 0, sign);
      else normals.push(x, y, 0);
    }
    return start;
  }

  function connect(a, b) {
    for (let i = 0; i < numslices; i++) {
      const j = (i + 1) % numslices;
      indices.push(a + i, a + j, b + i, a + j, b + j, b + i);
    }
  }

  let lower = ring(radius, -halfLength);
  for (let i = 1; i <= numstacks; i++) {
    const upper = ring(radius, halfLength * (2 * i / numstacks - 1));
    connect(lower, upper);
    lower = upper;
  }

  const bands = Math.max(1, Math.floor(numstacks / 2));
  for (const sign of [-1, 1]) {
    const z = sign * halfLength;
    const center = positions.length / 3;
    positions.push(0, 0, z);
    normals.push(0, 0, sign);
    let inner = ring(radius / bands, z, sign);
    for (let i = 0; i < numslices; i++) {
      const j = (i + sign + numslices) % numslices;
      indices.push(center, inner + i, inner + j);
    }
    for (let i = 2; i <= bands; i++) {
      const outer = ring(radius * i / bands, z, sign);
      if (sign > 0) connect(outer, inner);
      else connect(inner, outer);
      inner = outer;
    }
  }

  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  shape.setIndex(indices);
  return shape;
}

export function planeGeometry([x, y, spacing], [halfWidth, halfHeight], headlight, lights = []) {
  if (!lights.length && !headlight?.specular.some(value => value > 0)) {
    return new THREE.PlaneGeometry(2 * halfWidth, 2 * halfHeight);
  }
  function grid(size, extent) {
    const step = size ? Math.max(spacing, size / 198) : extent / 200;
    const count = size ? 2 * Math.floor(size / (2 * step)) : 200;
    const points = Array.from({ length: count + 1 }, (_, i) => (2 * i - count) * step);
    if (size && count * step < size) return [-size, ...points, size];
    return points;
  }
  const xs = grid(x, halfWidth);
  const ys = grid(y, halfHeight).reverse();
  const shape = new THREE.PlaneGeometry(2 * halfWidth, 2 * halfHeight, xs.length - 1, ys.length - 1);
  const indices = shape.index.array;
  for (let i = 0; i < indices.length; i += 6) {
    indices[i + 2] = indices[i + 4];
    indices[i + 3] = indices[i];
  }
  const { position, uv } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const px = xs[i % xs.length];
    const py = ys[Math.floor(i / xs.length)];
    position.setXY(i, px, py);
    uv.setXY(i, .5 + px / (2 * halfWidth), .5 + py / (2 * halfHeight));
  }
  return shape;
}

export function litMesh(shape, geom, map, lights) {
  const [r, g, b, opacity] = geom.rgba;
  const blended = opacity < .995;
  const properties = {
    color: new THREE.Color(r, g, b), map, opacity, transparent: blended || geom.texture?.channels === 4,
    side: geom.type === 'plane' ? THREE.DoubleSide : THREE.FrontSide,
  };
  const sources = blended ? lights.map(light => ({ ...light, castshadow: false })) : lights;
  const material = texturedMaterial(properties, geom.headlight, sources, geom.specular);
  const mesh = new THREE.Mesh(shape, material);
  if (lights.some(light => light.castshadow)) {
    mesh.castShadow = true;
    material.shadowSide = THREE.DoubleSide;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4,
    });
  }
  if (blended) {
    material.depthWrite = false;
    mesh.renderOrder = -1;
    mesh.add(new THREE.Mesh(shape, material));
  }
  return mesh;
}

export function texturedMaterial(properties, headlight, lights, specularScale) {
  const shader = lightShader(lights);
  const { color, map, opacity, side, transparent } = properties;
  const { ambient, diffuse, specular, shininess } = headlight;
  return new THREE.ShaderMaterial({
    side, transparent,
    defines: { HAS_TEXTURE: Boolean(map) },
    uniforms: {
      ...shader.uniforms,
      materialSpecular: { value: specularScale },
      tint: { value: color },
      map: { value: map },
      opacity: { value: opacity },
      ambient: { value: new THREE.Vector3(...ambient) },
      diffuse: { value: new THREE.Vector3(...diffuse) },
      specular: { value: new THREE.Vector3(...specular) },
      shininess: { value: shininess },
    },
    vertexShader: `
      uniform vec3 tint, ambient, diffuse, specular;
      uniform float shininess;
      ${shader.vertexHeader}
      varying vec3 litColor;
      varying vec2 texCoord;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec3 light = vec3(0.0, 0.0, 1.0);
        litColor = tint * (ambient + diffuse * max(n.z, 0.0));
        if (n.z > 0.0) {
          vec3 halfway = normalize(light - normalize(eye.xyz));
          litColor += specular * (shininess == 0.0 ? 1.0 : pow(max(dot(n, halfway), 0.0), shininess));
        }
        ${shader.vertex}
        litColor = clamp(litColor, 0.0, 1.0);
        texCoord = uv;
        gl_Position = projectionMatrix * eye;
      }
    `,
    fragmentShader: `
      ${shader.fragmentHeader}
      uniform sampler2D map;
      uniform float opacity;
      varying vec3 litColor;
      varying vec2 texCoord;
      void main() {
        vec3 color = litColor;
        ${shader.fragment}
        gl_FragColor = vec4(color, opacity);
        #ifdef HAS_TEXTURE
          gl_FragColor *= texture2D(map, texCoord);
        #endif
      }
    `,
  });
}

export function skyboxMap(image) {
  if (!image) return new THREE.Color(0);
  const { width, height, data, channels } = image;
  const faces = [1, 0, 2, 3, 4, 5].map(face => {
    const pixels = new Uint8Array(width * width * 4);
    const start = height === width ? 0 : face * width * width;
    for (let i = 0; i < width * width; i++) {
      const offset = channels * (start + i + width - 1 - 2 * (i % width));
      pixels[4 * i] = data[offset];
      pixels[4 * i + 1] = data[offset + 1];
      pixels[4 * i + 2] = data[offset + 2];
      pixels[4 * i + 3] = 255;
    }
    return new THREE.DataTexture(pixels, width, width);
  });
  const cube = new THREE.CubeTexture(faces);
  cube.needsUpdate = true;
  return cube;
}

export function centerPlane(mesh, steps, cameraPosition) {
  const world = mesh.matrixWorld.copy(mesh.matrix);
  const offset = new THREE.Vector3().setFromMatrixPosition(world);
  const delta = new THREE.Vector3().subVectors(cameraPosition, offset);
  const axis = new THREE.Vector3();
  steps.forEach((step, i) => {
    if (!step) return;
    axis.setFromMatrixColumn(world, i);
    const count = delta.dot(axis) / step;
    offset.addScaledVector(axis, step * Math.sign(count) * Math.round(Math.abs(count)));
  });
  world.setPosition(offset);
}
