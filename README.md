# claude-sweet

A Claude Code mod that makes replies easier to take in.
Claude Code の返答を、ひと目で理解しやすくする mod です。

When Claude did work worth flagging, the reply ends with up to three boxes:

- **Summary** (cyan): Status, Problem, Result, Cost, Risk, Bug, Other, Findings. Only the items with something to say.
- **To Do** (orange-red): the remaining steps, in order.
- **Decision** (yellow): what only you can settle, with a recommendation.

From your next prompt on, the open steps stay pinned above the prompt until they are done or you press Hide.

`/sweet` explains the last reply again in plain words. Add a focus if you like: `/sweet the error message`. The explanation is shown to you alone and is not added to the conversation Claude reads.

Routine work and short answers get no box, which keeps token use down.

作業した返答の最後に、Summary(水色)、To Do(赤橙)、Decision(黄色、あなたの判断が必要なこと)の枠を表示します。特筆事項がないときは何も出しません。

残っている To Do は、次の依頼から入力欄の上に表示され続けます。`/sweet` は、直前の返答をやさしい言葉で説明し直します。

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
- `/sweet` makes one model request on your own Claude account each time you run it. Nothing else makes a request, and the mod reads no files and runs no programs.

## Develop

```
claude plugin validate .
claude plugin test .
```

## License

MIT
