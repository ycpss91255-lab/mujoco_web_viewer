import * as THREE from 'three';

export function createLight(scene, settings) {
  const { directional, castshadow, clip, near, far, resolution, cutoff, scale } = settings;
  const source = directional ? new THREE.DirectionalLight() : new THREE.SpotLight();
  if (castshadow) {
    source.castShadow = true;
    const camera = source.shadow.camera;
    if (directional) Object.assign(camera, { left: -clip, right: clip, top: clip, bottom: -clip });
    else source.angle = THREE.MathUtils.degToRad(Math.min(cutoff * scale, 80));
    Object.assign(camera, { near, far });
    camera.updateProjectionMatrix();
    source.shadow.mapSize.setScalar(resolution);
    scene.add(source, source.target);
  }
  return { ...settings, source, position: source.position, direction: new THREE.Vector3() };
}

export function lightShader(lights) {
  const uniforms = {};
  const declarations = [];
  const vertex = [];
  const fragment = [];
  lights.forEach((light, i) => {
    uniforms[`light${i}`] = { value: light };
    declarations.push(`uniform AuthoredLight light${i};`);
    const contribution = `illuminate(light${i}, eye.xyz, n)`;
    if (!light.castshadow) {
      vertex.push(`litColor += ${contribution};`);
      return;
    }
    const shadow = light.source.shadow;
    uniforms[`transform${i}`] = { value: shadow.matrix };
    uniforms[`depth${i}`] = { get value() { return shadow.map?.depthTexture; } };
    vertex.push(`term${i} = min(vec3(1.0), ${contribution});
      coord${i} = transform${i} * modelMatrix * vec4(position, 1.0);`);
    fragment.push(`color += term${i} * visibility(depth${i}, coord${i});`);
  });
  const varying = lights.map((light, i) => light.castshadow ?
    `varying vec3 term${i}; varying vec4 coord${i};` : '').join('\n');
  return {
    uniforms,
    vertex: vertex.join('\n'),
    fragment: fragment.join('\n'),
    vertexHeader: `
      ${varying}
      uniform float materialSpecular;
      struct AuthoredLight {
        vec3 position, direction, ambient, diffuse, specular, attenuation;
        bool directional;
        float cutoff, exponent;
      };
      ${declarations.join('\n')}
      ${lights.map((l, i) => l.castshadow ? `uniform mat4 transform${i};` : '').join('\n')}
      vec3 illuminate(AuthoredLight source, vec3 eye, vec3 n) {
        vec3 axis = mat3(viewMatrix) * source.direction;
        vec3 l = -axis;
        float weight = 1.0;
        if (!source.directional) {
          vec3 delta = (viewMatrix * vec4(source.position, 1.0)).xyz - eye;
          float d = length(delta);
          l = normalize(delta);
          float cone = max(0.0, dot(-l, axis));
          if (cone < cos(radians(source.cutoff))) return vec3(0.0);
          weight = (source.exponent == 0.0 ? 1.0 : pow(cone, source.exponent))
            / dot(source.attenuation, vec3(1.0, d, d*d));
        }
        float cosine = max(dot(n, l), 0.0);
        vec3 result = tint * (source.ambient + cosine * source.diffuse);
        if (cosine > 0.0) {
          float h = max(dot(n, normalize(l - normalize(eye))), 0.0);
          result += source.specular * materialSpecular * (shininess == 0.0 ? 1.0 : pow(h, shininess));
        }
        return weight * result;
      }
    `,
    fragmentHeader: `
      ${varying}
      ${lights.map((l, i) => l.castshadow ? `uniform highp sampler2DShadow depth${i};` : '').join('\n')}
      float visibility(highp sampler2DShadow depthMap, vec4 coord) {
        vec3 p = coord.xyz / coord.w;
        if (any(lessThan(p, vec3(0.0))) || any(greaterThan(p, vec3(1.0)))) return 1.0;
        return texture(depthMap, p - vec3(0.0, 0.0, 0.0001));
      }
    `,
  };
}
