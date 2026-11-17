import type { Design } from '../try-on'
import abstractWhite from './available/abstract-white.png'
import abstract from './available/abstract.png'
import feet from './available/feet.png'
import spirals from './available/spirals.png'

export interface DesignTile {
  id: string
  /** An image URL for the tile. */
  src: string
}

/** Available Designs in the order the strip shows them. Placeholders until the 12 drawn Designs land (GEM-497). */
export const availableDesigns: DesignTile[] = [
  { id: 'feet', src: feet },
  { id: 'abstract', src: abstract },
  { id: 'spirals', src: spirals },
  { id: 'abstract-white', src: abstractWhite },
]

/** One decode per Design, the first time it is placed. */
const decoded = new Map<string, Promise<Design>>()

export function loadDesign(id: string): Promise<Design> {
  let design = decoded.get(id)
  if (!design) {
    const { src } = availableDesigns.find((tile) => tile.id === id)!
    design = fetch(src)
      .then((response) => {
        if (!response.ok) throw new Error(`${response.status} ${src}`)
        return response.blob()
      })
      .then((blob) => createImageBitmap(blob))
      .then((image) => ({ id, image }))
    // Picking it again retries.
    design.catch(() => decoded.delete(id))
    decoded.set(id, design)
  }
  return design
}
