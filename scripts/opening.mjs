// Source frame numbers are zero based. Each cut uses consecutive rendered frames.
export const shots = [
  { start: 786, length: 16 },
  { start: 626, length: 12 },
  { start: 489, length: 8 },
]
export const cue = 19.58,
  gain = -3
export const openingFrames = shots.reduce((sum, s) => sum + s.length, 0)
export function frames(limit) {
  return shots.flatMap(({ start, length }) => {
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(length) ||
      start < 0 ||
      length < 1 ||
      start + length > limit
    )
      throw RangeError('Opening shot outside the film')
    return Array.from({ length }, (_, i) => start + i)
  })
}
