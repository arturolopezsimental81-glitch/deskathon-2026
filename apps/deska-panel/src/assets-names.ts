// File names of the bundled models, shared by the panel (assets.ts) and the bundle script.

/** `kenney/altar_01` is stored as `kenney__altar_01.gltf`. */
export const modelFileName = (assetId: string) => `${assetId.replaceAll('/', '__')}.gltf`
