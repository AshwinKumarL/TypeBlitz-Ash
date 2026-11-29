/**
 * src/dispose.js
 * Safe WebGL resource disposal helper that frees owned geometries, cloned materials,
 * and owned textures while preserving shared GLTF template geometries and shared materials.
 */

const TEXTURE_PROPS = [
  'map',
  'emissiveMap',
  'roughnessMap',
  'metalnessMap',
  'normalMap',
  'bumpMap',
  'alphaMap',
  'aoMap',
  'envMap',
];

function disposeMaterial(mat, sharedMaterials) {
  if (!mat) return;
  if (sharedMaterials && sharedMaterials.has(mat)) return;
  if (mat.userData && mat.userData.isShared) return;

  for (const prop of TEXTURE_PROPS) {
    const tex = mat[prop];
    if (tex && typeof tex.dispose === 'function' && !(tex.userData && tex.userData.isShared)) {
      tex.dispose();
    }
  }

  if (typeof mat.dispose === 'function') {
    mat.dispose();
  }
}

export function disposeObjectResources(
  root,
  { disposeGeometry = false, disposeMaterial: shouldDisposeMaterial = true, sharedMaterials = null } = {}
) {
  if (!root || typeof root.traverse !== 'function') return;

  root.traverse((obj) => {
    const isSharedGeo = Boolean(obj.userData && obj.userData.usesSharedGeometry);
    const ownsGeo = Boolean(obj.userData && obj.userData.ownsGeometry);

    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      if ((disposeGeometry || ownsGeo) && !isSharedGeo) {
        obj.geometry.dispose();
      }
    }

    if (shouldDisposeMaterial && obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => disposeMaterial(m, sharedMaterials));
      } else {
        disposeMaterial(obj.material, sharedMaterials);
      }
    }
  });
}
