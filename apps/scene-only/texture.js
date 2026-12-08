import * as THREE from 'three';

export const infinitePlaneExtent = 50;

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


function decodeTexture(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
    THREE.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;', `
      #ifdef MUJOCO_DECODE_TEXTURE
        sampledDiffuseColor = sRGBTransferEOTF(sampledDiffuseColor);
      #endif
      diffuseColor *= sampledDiffuseColor;
    `));
}

export function texturedMaterial(properties, headlight) {
  const material = headlight ? new THREE.MeshBasicMaterial(properties) : new THREE.MeshStandardMaterial(properties);
  if (properties.map?.colorSpace === THREE.NoColorSpace) {
    material.defines = { ...material.defines, MUJOCO_DECODE_TEXTURE: 1 };
    material.onBeforeCompile = decodeTexture;
  }
  if (!headlight) return material;
  const { ambient, diffuse } = headlight;
  material.onBeforeCompile = shader => {
    decodeTexture(shader);
    shader.uniforms.headlightAmbient = { value: new THREE.Vector3(...ambient) };
    shader.uniforms.headlightDiffuse = { value: new THREE.Vector3(...diffuse) };
    shader.vertexShader = `varying float headlightCosine;
${shader.vertexShader}`.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      headlightCosine = max(normalize(normalMatrix * vec3(0.0, 0.0, 1.0)).z, 0.0);
    `);
    shader.fragmentShader = `uniform vec3 headlightAmbient;
uniform vec3 headlightDiffuse;
varying float headlightCosine;
${shader.fragmentShader}`.replace('#include <colorspace_fragment>', `
      #include <colorspace_fragment>
      gl_FragColor.rgb *= clamp(headlightAmbient + headlightDiffuse * headlightCosine, 0.0, 1.0);
    `);
  };
  return material;
}
