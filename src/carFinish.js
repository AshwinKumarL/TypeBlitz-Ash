import { MeshPhysicalMaterial, MeshStandardMaterial, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const CAR_REFLECTION_INTENSITY = 0.48;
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

export function cloneCarMaterial(source) {
  if (!source.isMeshStandardMaterial || source.isMeshPhysicalMaterial || !paintMaterialName.test(source.name)) {
    return source.clone();
  }
  const paint = new MeshPhysicalMaterial();
  // Copy the existing paint maps and render settings without reading physical-only fields.
  MeshStandardMaterial.prototype.copy.call(paint, source);
  paint.defines.PHYSICAL = '';
  return paint;
}

export function createCarReflectionEnvironment(renderer) {
  const room = new RoomEnvironment();
  const generator = new PMREMGenerator(renderer);
  try {
    const target = generator.fromScene(room, 0.04);
    // The renderer owns this texture. Replacing a car must not dispose it.
    target.texture.userData.isShared = true;
    return target;
  } finally {
    generator.dispose();
    room.dispose();
  }
}

export function applyCarFinish(material, reflectionMap) {
  if (!material?.isMeshStandardMaterial) return;

  if (paintMaterialName.test(material.name)) {
    material.roughness = 0.27;
    material.metalness = 0.36;
    material.clearcoat = 0.88;
    material.clearcoatRoughness = 0.19;
  } else if (material.name === 'Glass') {
    material.roughness = 0.15;
    material.metalness = 0.16;
    material.envMapIntensity = 0.36;
  } else if (material.name === 'Rim') {
    material.roughness = 0.26;
    material.metalness = 0.75;
  } else if (material.name === 'Headlight') {
    material.emissive.setHex(0xdcecff);
    material.emissiveIntensity = 0.26;
  }

  if (reflectionMap && !material.envMap) {
    material.envMap = reflectionMap;
    material.envMapIntensity *= CAR_REFLECTION_INTENSITY;
  }
}
