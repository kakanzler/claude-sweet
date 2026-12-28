import type { Register } from 'claude-code'
import { parseReport } from './parse'

const SUMMARY_COLOR = '#00e5ff'
const TODO_COLOR = '#ff4013'

const INSTRUCTIONS = `# Sweet

When you did work with tools in a turn and something is worth flagging, end the reply with one \`sweet\` fenced block, drawn as a Summary box and a To Do box. Write no block when there are no remaining steps and the reply already says all that matters: routine work that simply succeeded, short answers, small talk, clarifying questions. Never write it between tool calls or as a subagent.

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
\`\`\`

- Every item is optional: write only those with something notable, and leave the rest out rather than writing "none". If there is any item besides ToDo, put Status first.
- Status is Good (finished and verified), Bad or Other, with a short reason unless Good.
- Labels stay in English, in this order. Contents are in the user's language, one or two short plain-text lines each. Never guess a Cost figure.
- ToDo holds only remaining steps, numbered in order, one per line. Leave it out if none remain.
- The block comes last, at the top level, with no code fence inside. Anything the user must decide or act on is also stated in the reply itself.`

export const register: Register = on => {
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

  on(
    'ui.render',
    { component: 'CodeBlock', props: { language: ['sweet', 'turn-report'] } },
    ($, e, next) => {
      const { Box, Text } = $.ui.resolve(e)
      if (!e.props.isClosed) return <Text dimColor>Summary を作成中…</Text>

      const report = parseReport(e.props.source)
      if (report === undefined) return next(e)

      const { fields, todo } = report

      // The title follows the frame it sits on: a border is painted after what
      // is inside it, so a title placed within would be drawn over.
      return (
        <Box flexDirection="column" width="100%">
          {fields.length > 0 && (
            <Box flexDirection="column">
              <Box
                flexDirection="column"
                borderStyle="round"
                borderColor={SUMMARY_COLOR}
                paddingX={1}
              >
                {fields.map(({ name, lines }, i) => (
                  <Box flexDirection="column" marginTop={i === 0 ? 0 : 1}>
                    <Text color={SUMMARY_COLOR} bold>{`${name}:`}</Text>
                    <Box flexDirection="column" paddingLeft={3}>
                      {lines.map(line => (
                        <Text color={SUMMARY_COLOR}>{line}</Text>
                      ))}
                    </Box>
                  </Box>
                ))}
              </Box>
              <Box position="absolute" top={0} left={2}>
                <Text color={SUMMARY_COLOR} bold>{' Summary '}</Text>
              </Box>
            </Box>
          )}
          {todo.length > 0 && (
            <Box flexDirection="column" marginTop={fields.length > 0 ? 1 : 0}>
              <Box
                flexDirection="column"
                borderStyle="round"
                borderColor={TODO_COLOR}
                paddingX={1}
              >
                {todo.map(line => (
                  <Text color={TODO_COLOR}>{line}</Text>
                ))}
              </Box>
              <Box position="absolute" top={0} left={2}>
                <Text color={TODO_COLOR} bold>{' To Do '}</Text>
              </Box>
            </Box>
          )}
        </Box>
      )
    },
  )
}
