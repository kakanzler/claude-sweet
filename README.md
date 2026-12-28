# claude-sweet

A Claude Code mod that makes replies easier to take in.
Claude Code の返答を、ひと目で理解しやすくする mod です。

When Claude did work worth flagging, the reply ends with two boxes:

- **Summary** (cyan): Status, Problem, Result, Cost, Risk, Bug, Other, Findings. Only the items with something to say.
- **To Do** (orange-red): the remaining steps, in order.

Routine work and short answers get no box, which keeps token use down.

作業した返答の最後に、Summary(水色)と To Do(赤橙)の枠を表示します。特筆事項がないときは何も出しません。

## Install

At the prompt of a terminal session:

```
/plugin install sweet --marketplace kakanzler/claude-sweet
```

From a shell:

```
claude plugin install sweet --marketplace kakanzler/claude-sweet
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `kakanzler/claude-sweet`, then Add plugin.

It takes effect in conversations started after the install.

## Notes

- The boxes are drawn in the terminal. Elsewhere the same content shows as a plain code block.
- It adds a short instruction to the system prompt, except under `claude -p`.
- It reads no files, runs no commands and sends nothing over the network.

## Develop

```
claude plugin validate .
claude plugin test .
```

## License

MIT
