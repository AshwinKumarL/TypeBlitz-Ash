import { MeshPhysicalMaterial, MeshStandardMaterial, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const CAR_REFLECTION_INTENSITY = 0.85;
const paintMaterialName = /^Paint\d*$/;
const polishedNormals = new WeakMap();

export function polishCarSurface(mesh) {
  const name = mesh.material?.name;
  if (!paintMaterialName.test(name) && !['Glass', 'Rim', 'Tyre'].includes(name)) return;

  const source = mesh.geometry;
  let geometry = polishedNormals.get(source);
  if (!geometry) {
    // Keep intentional panel edges while removing shading seams between near-coplanar faces.
    geometry = toCreasedNormals(source.index ? source : source.clone(), Math.PI / 7);
    polishedNormals.set(source, geometry);
  }
  mesh.geometry = geometry;
}

export function cloneCarMaterial(source, nameOverride = undefined) {
  const targetName = nameOverride ?? source.name;
  if (!source.isMeshStandardMaterial || source.isMeshPhysicalMaterial || !paintMaterialName.test(targetName)) {
    const cloned = source.clone();
    if (nameOverride !== undefined) cloned.name = nameOverride;
    return cloned;
  }
  const paint = new MeshPhysicalMaterial();
  // Copy the existing paint maps and render settings without reading physical-only fields.
  MeshStandardMaterial.prototype.copy.call(paint, source);
  paint.name = targetName;
  paint.defines.PHYSICAL = '';
  return paint;
}

// The night version has the same room with soft lamps: studio lamps turn chrome into a white flare in the dark.
export function createCarReflectionEnvironment(renderer, night = false) {
  const room = new RoomEnvironment();
  // Slightly darker neutral walls boost contrast against the emissive softbox panels.
  room.traverse((obj) => {
    if (obj.isMesh && obj.material?.isMeshStandardMaterial) {
      obj.material.color.setHex(0xa8b4c4);
    }
    if (!night) return;
    if (obj.isLight) obj.intensity *= 0.05;
    else if (obj.material?.emissiveIntensity > 1) {
      obj.material.emissive.setHex(obj.position.x > 0 ? 0xffc38a : 0x9db8ff);
      obj.material.emissiveIntensity = 1.1;
    }
  });
  const generator = new PMREMGenerator(renderer);
  try {
    // Lower blur keeps crisp specular studio reflections across low-poly car facets.
    const target = generator.fromScene(room, 0.015);
    // The renderer owns this texture. Replacing a car must not dispose it.
    target.texture.userData.isShared = true;
    return target;
  } finally {
    generator.dispose();
    room.dispose();
  }
}

// Swaps what a car mirrors. Cars leave the factory mirroring the bright studio.
export function setCarReflection(car, map) {
  if (!car || !map || car.userData.reflection === map.uuid) return;
  car.userData.reflection = map.uuid;
  car.traverse((mesh) => {
    if (!mesh.isMesh) return;
    for (const material of [].concat(mesh.material)) if (material?.envMap) material.envMap = map;
  });
}

export function applyCarFinish(material, reflectionMap) {
  if (!material?.isMeshStandardMaterial) return;

  if (paintMaterialName.test(material.name)) {
    // Keep metalness moderate so diffuse paint chroma stays vibrant, with a crisp clearcoat pop.
    material.roughness = 0.24;
    material.metalness = 0.16;
    material.clearcoat = 0.9;
    material.clearcoatRoughness = 0.08;
    material.envMapIntensity = 0.95;
  } else if (material.name === 'Glass') {
    material.roughness = 0.1;
    material.metalness = 0.2;
    material.envMapIntensity = 0.72;
  } else if (material.name === 'Rim') {
    material.roughness = 0.22;
    material.metalness = 0.82;
    material.envMapIntensity = 1.0;
  } else if (material.name === 'Tyre') {
    material.envMapIntensity = 0.45;
  } else if (material.name === 'Trim') {
    material.envMapIntensity = 0.6;
  } else if (material.name === 'Headlight') {
    material.emissive.setHex(0xdcecff);
    material.emissiveIntensity = 0.26;
  }

  if (reflectionMap && !material.envMap) {
    material.envMap = reflectionMap;
    material.envMapIntensity *= CAR_REFLECTION_INTENSITY;
  }
}
