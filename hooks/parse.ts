/** The Summary's items, in the order they are drawn. */
export const FIELDS = [
  'Status',
  'Problem',
  'Result',
  'Cost',
  'Risk',
  'Bug',
  'Other',
  'Findings',
] as const

/** A step list that only says there is nothing to do. */
const NONE = /^(\d+[.)]|[-*・])?\s*(なし|特になし|none|n\/a)[。.]?$/i

export type Field = (typeof FIELDS)[number]

export type Report = {
  fields: { name: Field; lines: string[] }[]
  todo: string[]
}

const HEADING = new RegExp(`^(${FIELDS.join('|')}|To ?Do)[ \\t]*[:：](.*)$`, 'i')

/** Reads a sweet block; undefined when it is not one. */
export function parseReport(source: string): Report | undefined {
  const found = new Map<string, string[]>()
  let current: string[] | undefined

  for (const line of source.split(/\r?\n/)) {
    const heading = HEADING.exec(line)
    if (heading) {
      const key = (heading[1] ?? '').toLowerCase().replace(' ', '')
      current = found.get(key) ?? []
      found.set(key, current)
      const rest = (heading[2] ?? '').trim()
      if (rest !== '') current.push(rest)
    } else if (line.trim() !== '') {
      // Text ahead of the first heading has no place in the boxes.
      if (current === undefined) return undefined
      current.push(line.trim())
    }
  }

  const fields = FIELDS.flatMap(name => {
    const lines = found.get(name.toLowerCase()) ?? []
    return lines.length > 0 ? [{ name, lines }] : []
  })
  const todo = (found.get('todo') ?? []).filter(line => !NONE.test(line))
  if (fields.length === 0 && todo.length === 0) return undefined

  return { fields, todo }
}
