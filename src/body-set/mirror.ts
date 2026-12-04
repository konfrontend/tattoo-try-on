/** The id of the mirror-image Body part, left for right and right for left; head, neck and torso are their own. */
export function mirrorId(id: string) {
  return id.replace(/^(left|right)-/, (_, side) => (side === 'left' ? 'right-' : 'left-'))
}
