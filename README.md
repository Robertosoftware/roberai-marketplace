# roberai-marketplace

A Claude Code plugin marketplace.

- **usage-bar**: a mod that shows model, context bar, session cost, week and
  month spend and rate limits in the status line, plus a context bar on each
  subagent row. Terminal only; needs a Claude Code version with mods.
- **progress-bar**: deprecated, replaced by usage-bar.

## usage-bar

```
/plugin marketplace add Robertosoftware/roberai-marketplace
/plugin install usage-bar@roberto-tools
```

It reads and writes the same spend ledger as progress-bar
(`~/.claude/progress-bar-spend`), so your totals carry over.

### Moving from progress-bar

```
/progress-bar:uninstall
/plugin uninstall progress-bar@roberto-tools
```

`PROGRESS_BAR_WIDTH` is not read by usage-bar; bars are 10 cells.

### Test

```
claude plugin test plugins/usage-bar
```

## progress-bar (deprecated)

No further changes are planned. The rest of this section describes it.

### Install

One line in your terminal:

```bash
claude plugin marketplace add Robertosoftware/roberai-marketplace ; claude plugin install progress-bar@roberto-tools --scope user
```

Or, from inside a Claude Code session:

```
/plugin marketplace add Robertosoftware/roberai-marketplace
/plugin install progress-bar@roberto-tools
```

That's it, no extra setup command. Start a new session (or send one message)
and the bars appear.

```
Claude Sonnet 5 ▓▓▓▓▓░░░░░ 50%
```

Requires [jq](https://jqlang.org/) on your `PATH`.

### How it works

| Part | Mechanism |
| --- | --- |
| Subagent bars | The plugin's `settings.json` sets `subagentStatusLine` (plugins are allowed to) |
| Main status line | Plugins can't set `statusLine`, so a `SessionStart` hook does it for you |

On every session start, `scripts/setup.sh` quietly:

1. Points `~/.claude/progress-bar` (a symlink) at the current plugin version's
   `scripts/` folder, so plugin updates apply automatically.
2. Adds `statusLine` to `~/.claude/settings.json` **only if you don't already
   have one** (or the existing one is ours). A custom status line of your own
   is never touched.

If you remove the plugin, the symlink dangles and the status line simply
renders nothing.

### Customizing

Set `PROGRESS_BAR_WIDTH` (default `10`) in the `env` block of your settings.
Colors and the 70% / 90% thresholds live in `plugins/progress-bar/scripts/bar.jq`,
which both bars share.

### Uninstall

```
/progress-bar:uninstall
/plugin uninstall progress-bar@roberto-tools
```

### Development

```
cat tests/fixtures/main-50.json   | plugins/progress-bar/scripts/statusline.sh
cat tests/fixtures/subagents.json | plugins/progress-bar/scripts/subagent-bar.sh
HOME=$(mktemp -d) plugins/progress-bar/scripts/setup.sh   # try setup in a throwaway HOME

/plugin marketplace add ./roberai-marketplace
/plugin install progress-bar@roberto-tools
```

## License

MIT — see [LICENSE](LICENSE).
