// Turns a published SceneDoc into the input of the Deska panel actions (create_scene, edit_scene),
// so an agent can pass the CLI's JSON as it comes. Walls go flat ({x1, z1, x2, z2}): the panel's
// schema keeps 4 levels at most.

import type { SceneDoc } from '@zene/scene-core'

export interface PanelInput {
  scene_id: string
  version: number
  title: string
  prompt: string
  share_url: string
  grid: { w: number; d: number }
  entrance: SceneDoc['entrance']
  walls: { x1: number; z1: number; x2: number; z2: number }[]
  objects: SceneDoc['objects']
}

export function toPanelInput(sceneId: string, shareUrl: string, doc: SceneDoc): PanelInput {
  return {
    scene_id: sceneId,
    version: doc.version,
    title: doc.title,
    prompt: doc.prompt,
    share_url: shareUrl,
    grid: { w: doc.grid.w, d: doc.grid.d },
    entrance: { x: doc.entrance.x, z: doc.entrance.z, side: doc.entrance.side },
    walls: doc.walls.map((w) => ({ x1: w.from[0], z1: w.from[1], x2: w.to[0], z2: w.to[1] })),
    objects: doc.objects.map((o) => ({ asset: o.asset, x: o.x, z: o.z, y: o.y, rot: o.rot, scale: o.scale })),
  }
}
