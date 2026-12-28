import { expect, test } from 'claude-code/testing'
import { FIELDS, parseReport, reportIn } from './parse'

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
  expect(await ui.find({ type: 'Text', text: /Summary…/ })).toBeDefined()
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

test('a decision gets a box of its own', async $ => {
  const ui = await $.ui.mount(block('Status: Other\nDecision: A or B? A is safer.'))
  expect(await ui.find({ type: 'Text', text: /^ Decision $/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /A or B/ })).toBeDefined()
  await ui.unmount()
})

test('the last block of a whole reply is read', () => {
  const reply = 'Done.\n\n```sweet\nToDo:\n1. old\n```\n\n```sweet\nStatus: Good\nToDo:\n1. new\n```'
  expect(reportIn(reply)?.todo).toEqual(['1. new'])
  expect(reportIn('```js\nToDo: x\n```')).toBeUndefined()
})

const BAND = {
  plugin: 'sweet',
  surface: 'terminal',
  component: 'AbovePrompt',
  requestId: 'band',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 20,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

test('open steps are pinned from the next turn until a report clears them', async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  const start = () => $.turn.start({ text: 'go', turnId: 't' })
  const complete = (answer: string) =>
    $.turn.complete({ answer, durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' })
  const isPinned = async (text: RegExp) => {
    const ui = await $.ui.mount(BAND)
    const found = await ui.find({ type: 'Text', text })
    await ui.unmount()
    return found !== undefined
  }

  await complete('```sweet\nToDo:\n1. a\n2. b\n3. c\n4. d\n```')
  expect(await isPinned(/1\. a/)).toBe(false)
  await start()
  expect(await isPinned(/1\. a/)).toBe(true)
  expect(await isPinned(/4\. d/)).toBe(false)
  expect(await isPinned(/\+1/)).toBe(true)
  await complete('Just an answer.')
  expect(await isPinned(/1\. a/)).toBe(true)
  await complete('```sweet\nStatus: Good\n```')
  expect(await isPinned(/1\. a/)).toBe(false)
})
