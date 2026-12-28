import { expect, test } from 'claude-code/testing'
import { FIELDS, parseReport } from './parse'

const block = (source: string, isClosed = true) =>
  ({
    plugin: 'sweet',
    surface: 'terminal',
    component: 'CodeBlock',
    requestId: 'block',
    props: { language: 'sweet', source, isClosed },
  }) as const

test('every item is read, in the fixed order, Status first', () => {
  expect(FIELDS[0]).toBe('Status')
  const source = [...FIELDS].reverse().map(f => `${f}: ${f} text`).join('\n')
  const report = parseReport(`${source}\nToDo:\n1. a\n2. b`)
  expect(report?.fields.map(f => f.name)).toEqual([...FIELDS])
  expect(report?.todo).toEqual(['1. a', '2. b'])
})

test('empty items are dropped and long ones keep their lines', () => {
  const report = parseReport('Problem:\n  一行目\n  二行目\nBug:\nStatus： Good\nTo Do: なし')
  expect(report?.fields).toEqual([
    { name: 'Status', lines: ['Good'] },
    { name: 'Problem', lines: ['一行目', '二行目'] },
  ])
  expect(report?.todo).toEqual([])
})

test('both boxes are drawn', async $ => {
  const ui = await $.ui.mount(block('Problem: aaaa\nResult: bbbb\nStatus: Good\nToDo:\n1. first'))
  for (const text of [/Summary/, /Problem:/, /aaaa/, /bbbb/, /To Do/, /1\. first/]) {
    expect(await ui.find({ type: 'Text', text })).toBeDefined()
  }
  expect(await ui.find({ type: 'Text', text: /Bug/ })).toBeUndefined()
  await ui.unmount()
})

test('a box with nothing in it is not drawn', async $ => {
  for (const source of ['Status: Good', 'Status: Good\nToDo: なし']) {
    const ui = await $.ui.mount(block(source))
    expect(await ui.find({ type: 'Text', text: /Summary/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /To Do/ })).toBeUndefined()
    await ui.unmount()
  }
  const ui = await $.ui.mount(block('ToDo:\n1. first'))
  expect(await ui.find({ type: 'Text', text: /Summary/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /1\. first/ })).toBeDefined()
  await ui.unmount()
})

test('an open block shows a placeholder', async $ => {
  const ui = await $.ui.mount(block('', false))
  expect(await ui.find({ type: 'Text', text: /作成中/ })).toBeDefined()
  await ui.unmount()
})

test('a block that is no report goes to the engine', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const ui = await $.ui.mount(block('just some text'))
  expect(await ui.find({ type: 'Text', text: /engine/ })).toBeDefined()
  await ui.unmount()
})

test('the instructions are added last, and only where something draws', async ($, on) => {
  on('prompt.compose', () => ({
    sections: [{ id: 'intro', text: 'hi', scope: 'shared' }],
  }))
  const facts = { model: 'm', promptModel: 'm', tools: [], outputStyle: null, traits: [] }
  const drawn = await $.prompt.compose({ ...facts, surfaces: ['terminal'] })
  expect(drawn.sections.map(s => s.id)).toEqual(['intro', 'sweet:format'])
  const headless = await $.prompt.compose({ ...facts, surfaces: [] })
  expect(headless.sections.map(s => s.id)).toEqual(['intro'])
})
