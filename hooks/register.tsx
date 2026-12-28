import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'
import type { Pinned } from '../types'
import { parseReport, reportIn } from './parse'

const SUMMARY_COLOR = '#00e5ff'
const TODO_COLOR = '#ff4013'
const DECISION_COLOR = '#ffd500'

/** Steps shown above the prompt before the rest are only counted. */
const MAX_PINNED = 3

const pinned = atom({ plugin: 'sweet', key: 'pinned' } as const, null)

const INSTRUCTIONS = `# Sweet

When you did work with tools in a turn and something is worth flagging, end the reply with one \`sweet\` fenced block, drawn as Summary, To Do and Decision boxes. Write no block when there are no remaining steps, no decision to make, and the reply already says all that matters: routine work that simply succeeded, short answers, small talk, clarifying questions. Never write it between tool calls or as a subagent.

\`\`\`sweet
Status: Good
Problem: what was asked, or what was wrong
Result: the outcome
Cost: effort, size of the change, or money spent
Risk: what could go wrong, or was not verified
Bug: bugs found or left open
Other: anything else worth knowing
Findings: what was learned; the path of a findings file if there is one
ToDo:
1. first remaining step
Decision: a question only the user can settle, with your recommendation
\`\`\`

- Every item is optional: write only those with something notable, and leave the rest out rather than writing "none". Put Status first whenever you write any other Summary item.
- Status is Good (finished and verified), Bad or Other, with a short reason unless Good.
- Labels stay in English, in this order. Contents are in the user's language, one or two short plain-text lines each. Never guess a Cost figure.
- ToDo holds only remaining steps, numbered in order, one per line. Leave it out if none remain. The latest list stays pinned above the prompt, so when steps you listed earlier are done or changed, write a block again; one with no ToDo clears the list.
- Decision is only for what blocks you or changes what happens next, not for optional offers.
- The block comes last, at the top level, with no code fence inside. Anything the user must decide or act on is also stated in the reply itself.`

const EXPLAIN = `Explain your last reply again for someone new to the topic, in the language of the conversation. Start with the point in one sentence. Then say what it means for the reader in a few short sentences or bullets, using a concrete example or comparison where it helps. Explain each technical term you cannot avoid in a few words. Add no new claims, and keep any warning or open question. Keep it shorter than the original unless that was very short. You have no tools: answer straight away, with no preamble and no \`sweet\` block.`

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'sweet',
      description: 'Explain the last reply in plain words / 直前の返答をやさしく説明し直す',
      argumentHint: '[what to focus on]',
    })
    return next(e)
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    // Nothing draws under `claude -p`: keep the block out of script output.
    if (e.surfaces.length === 0) return composed

    return {
      sections: [
        ...composed.sections,
        { id: 'sweet:format', text: INSTRUCTIONS, scope: 'session' },
      ],
    }
  })

  on('command.run', { command: 'sweet' }, async ($, e) => {
    const focus = e.args.trim()
    $.ui.status('説明を作成中… / Explaining…')
    try {
      const reply = await $.model.fork({
        prompt: focus === '' ? EXPLAIN : `${EXPLAIN}\n\nFocus on: ${focus}`,
      })
      // Shown to the person alone, so it takes no room in later requests.
      if (reply.isAnswered) return { text: reply.text, isTextDisplayOnly: true }

      return {
        text:
          reply.reason === 'nothing-to-fork'
            ? '説明する返答がまだありません。 / There is no reply to explain yet.'
            : `説明を作れませんでした。 / Could not explain it (${reply.reason}).`,
        isTextDisplayOnly: true,
      }
    } finally {
      $.ui.status(undefined)
    }
  })

  on(
    'ui.render',
    { component: 'CommandOutput', props: { command: 'sweet' } },
    ($, e) => {
      const { Markdown } = $.ui.resolve(e)
      return <Markdown text={e.props.text} />
    },
  )

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, pinned, now => now && { ...now, isInLastReply: false }, {
        lasts: 'transcript',
      })
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const report = e.agentId === undefined ? reportIn(e.answer) : undefined
    // A reply with no block says nothing of the steps: the list stands.
    if (report !== undefined) {
      const value: Pinned | null =
        report.todo.length > 0 ? { steps: report.todo, isInLastReply: true } : null
      await update($, pinned, () => value, { lasts: 'transcript' })
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const now = await read($, pinned)
    // Right under the reply that lists them, the steps would show twice.
    if (now === null || now.isInLastReply || e.props.hasSurvey) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const rest = now.steps.length - MAX_PINNED

    return (
      <Box flexDirection="column">
        <Box gap={1}>
          <Text color={TODO_COLOR} bold>To Do</Text>
          <Button
            key="hide"
            label="Hide"
            onPress={() => update($, pinned, () => null, { lasts: 'transcript' })}
          />
        </Box>
        {now.steps.slice(0, MAX_PINNED).map(step => (
          <Text color={TODO_COLOR} wrap="truncate-end">{`  ${step}`}</Text>
        ))}
        {rest > 0 && <Text dimColor>{`  +${rest}`}</Text>}
      </Box>
    )
  })

  on(
    'ui.render',
    // `turn-report` is the block's name before 0.3.0, in older conversations.
    { component: 'CodeBlock', props: { language: ['sweet', 'turn-report'] } },
    ($, e, next) => {
      const { Box, Text } = $.ui.resolve(e)
      if (!e.props.isClosed) return <Text dimColor>Summary…</Text>

      const report = parseReport(e.props.source)
      if (report === undefined) return next(e)

      const { fields, todo, decision } = report

      // The title follows the frame it sits on: a border is painted after what
      // is inside it, so a title placed within would be drawn over.
      const frame = (title: string, color: string, rows: JSX.Element[]) => (
        <Box flexDirection="column">
          <Box
            flexDirection="column"
            borderStyle="round"
            borderColor={color}
            paddingX={1}
          >
            {rows}
          </Box>
          <Box position="absolute" top={0} left={2}>
            <Text color={color} bold>{` ${title} `}</Text>
          </Box>
        </Box>
      )
      const plain = (lines: string[], color: string) =>
        lines.map(line => <Text color={color}>{line}</Text>)

      const summary = fields.map(({ name, lines }, i) => (
        <Box flexDirection="column" marginTop={i === 0 ? 0 : 1}>
          <Text color={SUMMARY_COLOR} bold>{`${name}:`}</Text>
          <Box flexDirection="column" paddingLeft={3}>
            {plain(lines, SUMMARY_COLOR)}
          </Box>
        </Box>
      ))

      return (
        <Box flexDirection="column" width="100%" gap={1}>
          {fields.length > 0 && frame('Summary', SUMMARY_COLOR, summary)}
          {todo.length > 0 && frame('To Do', TODO_COLOR, plain(todo, TODO_COLOR))}
          {decision.length > 0 &&
            frame('Decision', DECISION_COLOR, plain(decision, DECISION_COLOR))}
        </Box>
      )
    },
  )
}
