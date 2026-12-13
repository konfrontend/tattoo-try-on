import './DeleteTag.css'

/** Deletes what the Tile just before it holds, from inside that Tile's frame; their shared parent must be positioned. */
export function DeleteTag({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button aria-label={label} className="delete-tag" onClick={onClick}>
      {/* U+FE0E keeps iOS from drawing the glyph as emoji. */}
      {'✕︎'}
    </button>
  )
}
