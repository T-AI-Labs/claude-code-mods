<h1 align="center">Claude Code Mods</h1>

<p align="center"><em>Context, prompt-cache and usage-limit meters right above the Claude Code prompt, a row of dropdowns for agents, skills and commands, a task board for the tasks and ideas that come up while Claude works, a pane that explains everything your setup provides, one that adds up your token usage, and a test explorer.</em></p>

<p align="center">
  <a href="https://github.com/T-AI-Labs/claude-code-mods/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/T-AI-Labs/claude-code-mods/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="#requirements"><img src="https://img.shields.io/badge/dynamic/yaml?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2F.github%2Fworkflows%2Fci.yml&query=%24.env.CLAUDE_CODE_VERSION&label=Claude%20Code&style=flat-square" alt="Claude Code version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/T-AI-Labs/claude-code-mods?style=flat-square" alt="License"></a>
</p>

## Why

Claude Code shows little of what costs you: how full the context is, whether the prompt cache is still warm, and how much of your usage limits is left. These mods put those figures in a band right above the prompt, at no token cost.

- **Hit the 5-hour limit mid-task?** [usage-limits](#usage-limits) shows the 5-hour and weekly windows and when each resets, shared across all open sessions.
- **Auto-compaction at the worst moment?** [context-meter](#context-meter) shows how close the context is to Claude Code's auto-compaction and sets where it starts from a dropdown.
- **Back from a break to a cold cache?** Writing 200k tokens of context again costs about $1.00 on Claude Opus 5.5. [cache-meter](#cache-meter) shows when the cache goes cold and can keep it warm at about $0.04 a refresh.
- **Can't remember the name of that agent or skill?** [command-center](#command-center) lists your agents, skills and commands in dropdowns above the prompt, filtered by where they come from, and inserts or runs the pick.
- **A thought comes up while Claude is busy?** [task-board](#task-board) turns it into a task from a row above the prompt, without interrupting the turn, and keeps a board per project. Name a task's key in a prompt and Claude gets the whole task.
- **Lost track of what your setup loads?** [catalog-pane](#catalog-pane) explains your Claude Code version and lists every skill, plugin, hook and MCP server with where it comes from, its usage and the tokens it adds to every session.
- **Where did this week's tokens go?** [usage-pane](#usage-pane) adds up tokens, cache hit rate and API price by day, model and project, and shows which prompts cost the most and why.
- **Which tests broke?** [test-explorer](#test-explorer) finds the project's tests in a dozen frameworks, from .NET, pytest and Jest to Go, Rust and JUnit, runs them, shows each one's status, and hands a failing test to Claude.

## Installation

Add the marketplace once, then install the mods you want with the first command in their row of the [Mods](#mods) table. To update, run the second lines: the marketplace first, then each mod. The commands work in any shell, or inside Claude Code with `/plugin` in place of `claude plugin`. New sessions load the changes.

```
claude plugin marketplace add T-AI-Labs/claude-code-mods
claude plugin marketplace update T-AI-Labs
```

## Mods

context-meter and usage-limits are the two rows of context-usage as separate mods: install either context-usage or those two, not both. The previews show the terminal; the desktop app draws the same controls as framed buttons and dropdowns, see [Terminal and desktop app](#terminal-and-desktop-app).

<table>
<tr><th>Mod</th><th>Description</th><th width="35%">Preview</th></tr>
<tr><td><a href="#context-usage">context&#8209;usage</a></td><td>

**Start here.** Context fill and usage limits.

```
claude plugin install context-usage@T-AI-Labs
claude plugin update context-usage@T-AI-Labs
```

</td><td><img src=".docs/context-usage-terminal.svg" alt="The context-usage rows in the terminal" width="320"></td></tr>
<tr><td><a href="#cache-meter">cache&#8209;meter</a></td><td>

Prompt-cache hits and when the cache goes cold.

```
claude plugin install cache-meter@T-AI-Labs
claude plugin update cache-meter@T-AI-Labs
```

</td><td><img src=".docs/cache-meter-terminal.svg" alt="The cache-meter row in the terminal" width="320"></td></tr>
<tr><td><a href="#catalog-pane">catalog&#8209;pane</a></td><td>

Your Claude Code version and every skill, plugin, hook and MCP server you have.

```
claude plugin install catalog-pane@T-AI-Labs
claude plugin update catalog-pane@T-AI-Labs
```

</td><td><img src=".docs/catalog-pane-terminal.svg" alt="The catalog pane in the terminal" width="320"></td></tr>
<tr><td><a href="#usage-pane">usage&#8209;pane</a></td><td>

Tokens and API price by day, session and prompt.

```
claude plugin install usage-pane@T-AI-Labs
claude plugin update usage-pane@T-AI-Labs
```

</td><td><img src=".docs/usage-pane-terminal.svg" alt="The usage pane in the terminal" width="320"></td></tr>
<tr><td><a href="#command-center">command&#8209;center</a></td><td>

Agents, skills and commands in dropdowns.

```
claude plugin install command-center@T-AI-Labs
claude plugin update command-center@T-AI-Labs
```

</td><td><img src=".docs/command-center-terminal.svg" alt="The command-center row in the terminal" width="320"></td></tr>
<tr><td><a href="#task-board">task&#8209;board</a></td><td>

A task board per project, fed from above the prompt.

```
claude plugin install task-board@T-AI-Labs
claude plugin update task-board@T-AI-Labs
```

</td><td><img src=".docs/task-board-terminal.svg" alt="The task board in the terminal" width="320"></td></tr>
<tr><td><a href="#test-explorer">test&#8209;explorer</a></td><td>

Your project's tests by status, run with a press.

```
claude plugin install test-explorer@T-AI-Labs
claude plugin update test-explorer@T-AI-Labs
```

</td><td><img src=".docs/test-explorer-terminal.svg" alt="The test explorer in the terminal" width="320"></td></tr>
<tr><td><a href="#context-meter">context&#8209;meter</a></td><td>

The context row of context-usage on its own.

```
claude plugin install context-meter@T-AI-Labs
claude plugin update context-meter@T-AI-Labs
```

</td><td><img src=".docs/context-meter-terminal.svg" alt="The context-meter row in the terminal" width="320"></td></tr>
<tr><td><a href="#usage-limits">usage&#8209;limits</a></td><td>

The usage row of context-usage on its own.

```
claude plugin install usage-limits@T-AI-Labs
claude plugin update usage-limits@T-AI-Labs
```

</td><td><img src=".docs/usage-limits-terminal.svg" alt="The usage-limits row in the terminal" width="320"></td></tr>
<tr><td><a href="#usage">usage</a></td><td>

How much of the usage limits is used, beside the model.

```
claude plugin install usage@T-AI-Labs
claude plugin update usage@T-AI-Labs
```

</td><td><img src=".docs/usage.svg" alt="The usage meters in the desktop app" width="320"></td></tr>
</table>

## Terminal and desktop app

The previews in the [Mods](#mods) table show the terminal, those in the sections below the desktop app, all illustrations with sample figures. Each mod adds only its own rows, shown here one mod at a time. The mods draw their dropdowns and buttons with Claude Code's own controls, and Claude Code draws those differently in a terminal: as text in the terminal's font and colors, a dropdown as `Agent: Explore ▾` and a button as `[ Run ]`. A mod cannot change that, and both work the same way.

<p align="center"><img src=".docs/band-terminal.svg" alt="The rows of context-usage, cache-meter, command-center and task-board in a terminal, drawn as text" width="857"><br><em>Terminal</em></p>

<p align="center"><img src=".docs/band-desktop.svg" alt="The same rows in the desktop app, with framed dropdowns and buttons" width="879"><br><em>Desktop app</em></p>

## context-usage&nbsp;<a href="https://github.com/T-AI-Labs/claude-code-mods/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2Fcontext-usage%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=&style=flat-square" alt="context-usage version"></a>

<p align="center"><img src=".docs/context-usage.svg" alt="The context-usage rows: context fill against the auto-compact window, the Auto dropdown, Compact and Clear, and the 5-hour and weekly limits" width="640"></p>

context-meter and usage-limits in one mod: the context row and the usage row beneath it. Both work as described under [context-meter](#context-meter) and [usage-limits](#usage-limits). To switch from the two separate mods, install context-usage and uninstall context-meter and usage-limits.

### Usage

The rows sit in the band above the prompt and cost no tokens: they only read figures Claude Code already has. In the terminal, `ctrl+x tab` moves into the band: Tab walks the controls, Enter presses a button, the arrow keys pick a window size. `ctrl+x ctrl+a` or the band's `[-]` mark collapses it.

### Options

| Option | Values | Default | Effect |
| --- | --- | --- | --- |
| `display` | `gauge`, `text` | `gauge` | `gauge` draws a five-segment gauge before each percentage; `text` leaves it out. |
| `details` | `true`, `false` | `true` | Shows the figures in parentheses. |
| `usagePosition` | `below`, `above` | `below` | Puts the usage row under or on top of the context row. |

```
'{"display":"text","usagePosition":"above"}' | claude plugin configure context-usage@T-AI-Labs --values-stdin
```

That is PowerShell; in cmd, use `echo {"display":"text"} | …`. Options you leave out keep their value, the command without `--values-stdin` shows what is set, and a new session picks up the change. `--config display=text` sets an option while installing, and in a terminal session the options are rows of the `/config` menu.

## context-meter&nbsp;<a href="https://github.com/T-AI-Labs/claude-code-mods/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2Fcontext-meter%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=&style=flat-square" alt="context-meter version"></a>

<p align="center"><img src=".docs/context-meter.svg" alt="The context-meter row: context fill against the auto-compact window, the Auto dropdown, Compact and Clear" width="640"></p>

| Element | What it shows |
| --- | --- |
| **Context** | Fill of Claude Code's auto-compact window, with tokens used and the window's size, as `/context` measures it. Yellow within 15 points of where auto-compaction starts, red at it. |
| **Auto** | Claude Code's auto-compact window: **Default**, the size Claude Code picks for the model, or 200k up to the model's context window. Picking one runs `/autocompact`, which saves it for the model in your user settings. A size set another way shows as that size, and **Off** shows while auto-compaction is turned off. |
| **Compact** | Runs `/compact` now. |
| **Clear** | Runs `/clear`. |

### Usage

The row sits in the band above the prompt and costs no tokens: it only reads figures Claude Code already has. In the desktop app it is two lines high so the app's taller buttons fit. In the terminal, `ctrl+x tab` moves into the band: Tab walks the controls, Enter presses a button, the arrow keys pick a window size. `ctrl+x ctrl+a` or the band's `[-]` mark collapses it.

Until the first response of a session, and again after a clear, the fill reads `0%`: the engine counts the system prompt and tools only once a response arrives.

### Options

| Option | Values | Default | Effect |
| --- | --- | --- | --- |
| `display` | `gauge`, `text` | `gauge` | `gauge` draws a five-segment gauge before the percentage; `text` leaves it out. |
| `details` | `true`, `false` | `true` | Shows the figures in parentheses. |

```
'{"display":"text","details":"false"}' | claude plugin configure context-meter@T-AI-Labs --values-stdin
```

Set them as for [context-usage](#options). The row needs about 67 columns with the defaults; on a narrower window the buttons wrap to a second line. `details` off saves about 12 columns, `display` set to `text` about 6:

<p align="center"><img src=".docs/context-narrow.svg" alt="The context row without the token counts" width="640"></p>

### How auto-compact works

Claude Code compacts on its own once the context nears its auto-compact window, and the mod leaves that to it: it reads the window as `/context` does, after each response and after every `/autocompact`, and measures the fill against it. On a model with a 1M context window, Claude Code's default can be smaller than the window, such as 400k, so the row may read 75 % at 300k tokens. A Claude Code that reports no window measures against the model's context window and shows no Auto dropdown, since a pick could not be read back.

Every compaction costs tokens, whether you press Compact or Claude Code starts it: `/compact` is a model request that summarizes the conversation, and the next turn starts on a cold cache. A smaller window compacts more often, but every turn after it sends fewer tokens, which usually saves more within a few turns.

Before 0.3.0 the mod compacted on its own at a fill you picked from Off, 97, 90, 70, 60 or 50 %. That ran beside Claude Code's own auto-compaction, and a threshold above Claude Code's never fired. The picked threshold is no longer read.

## usage-limits&nbsp;<a href="https://github.com/T-AI-Labs/claude-code-mods/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2Fusage-limits%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=&style=flat-square" alt="usage-limits version"></a>

<p align="center"><img src=".docs/usage-limits.svg" alt="The usage-limits row: the 5-hour and weekly limits with their resets" width="640"></p>

A gauge for each rate-limit window, with the percentage used and the time until it resets: `5h` for the 5-hour limit, `Week` for the weekly one. Yellow from 75 %, red from 90 %.

### Usage

The row sits in the band above the prompt and costs no tokens. `ctrl+x ctrl+a` or the band's `[-]` mark collapses it in the terminal.

Claude Code reports the limits only on a subscription plan, with each response. Until the first one, and right after a `/clear`, the row shows the last reading, with a window that has reset since at 0 %. A window that never had a reading shows `–`.

Sessions running side by side share their readings through a file on your machine, once a minute and at no token cost, so an idle session still shows what the others used. context-usage and usage-limits keep separate stores and do not share with each other.

### Options

| Option | Values | Default | Effect |
| --- | --- | --- | --- |
| `display` | `gauge`, `text` | `gauge` | `gauge` draws a five-segment gauge before each percentage; `text` leaves it out. |
| `details` | `true`, `false` | `true` | Shows the reset times in parentheses. |

```
'{"display":"text"}' | claude plugin configure usage-limits@T-AI-Labs --values-stdin
```

Set them as for [context-usage](#options). Give the row mods the same `display` and `details` to keep their columns aligned.

## usage&nbsp;<a href="https://github.com/T-AI-Labs/claude-code-mods/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2Fusage%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=&style=flat-square" alt="usage version"></a>

<p align="center"><img src=".docs/usage.svg" alt="The usage meters beside the model: three segments and a percentage for the 5-hour limit, then the same for the weekly limit" width="720"></p>

How much of the 5-hour and weekly limits is used, in the footer under the prompt instead of a row above it: `▰▰▱ 65%  ▰▱▱ 22%`, the 5-hour limit first. Each of the three segments stands for a third of a limit and fills once that third is begun; one filled segment is green, two are yellow and three are red, and the percentage turns red once the limit is reached. The `show` option puts what is left in place of what is used. In the desktop app, hovering the meters shows each limit on a line of its own with when it resets, such as `5-hour: 65%, resets in 2h 13m`; an ellipsis after them marks that text. The meters sit with the footer's mode labels, beside the model in the desktop app and at the right of the footer in the terminal; other surfaces, such as VS Code, do not draw them.

### Usage

The meters cost no tokens. Claude Code reports the limits only on a subscription plan, with each response; until the first one the meters show the last reading, with a window that has reset since at 0 % used, and with no reading at all they stay hidden.

Sessions running side by side share their readings through a file on your machine, once a minute, so an idle session still shows what the others used. usage keeps its own store, apart from usage-limits and context-usage.

### Options

| Option | Values | Default | Effect |
| --- | --- | --- | --- |
| `show` | `used`, `left` | `used` | `used` shows how much of each limit is used; `left` shows how much is left: `▰▰▱ 35%  ▰▱▱ 78%`. The segments fill as a limit is used either way. |

```
'{"show":"left"}' | claude plugin configure usage@T-AI-Labs --values-stdin
```

## cache-meter&nbsp;<a href="https://github.com/T-AI-Labs/claude-code-mods/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2Fcache-meter%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=&style=flat-square" alt="cache-meter version"></a>

<p align="center"><img src=".docs/cache-meter.svg" alt="The cache-meter row: hit rate, warm time and Keep warm" width="640"></p>

| Element | What it shows |
| --- | --- |
| **Cache** | Share of the last turn's input tokens served from the prompt cache, with tokens read and total input. Yellow below 40 %; `–` until the first response and after a clear. |
| **warm** / **cold** | How long the cache stays valid: five minutes after the last request starts, or an hour once the session has used the hour-long cache. `cold` means the next turn writes the whole context again at full price, the cheapest moment to compact or clear. |
| **Keep warm** | Off by default. Refreshes the cache shortly before it lapses, for up to `keepWarmMinutes` after the last turn, and counts the refreshes. Stops when a refresh finds the cache already gone. |

### Usage

The row sits in the band above the prompt and costs no tokens; only Keep warm's refreshes are model requests. Keep warm is a text link in the desktop app and a button elsewhere. In the terminal, `ctrl+x tab` moves into the band, Tab walks the controls and Enter presses one. `ctrl+x ctrl+a` or the band's `[-]` mark collapses it.

Before 0.4.0 cache-meter also showed the context fill, threshold, Compact and Clear. They moved to context-meter, which an update does not install: install it.

### Options

| Option | Values | Default | Effect |
| --- | --- | --- | --- |
| `display` | `gauge`, `text` | `gauge` | `gauge` draws a five-segment gauge before the percentage; `text` leaves it out. |
| `details` | `true`, `false` | `true` | Shows the figures in parentheses. |
| `keepWarmMinutes` | `15`, `30`, `60`, `120` | `60` | How long after the last turn Keep warm goes on refreshing. |

```
'{"keepWarmMinutes":"120"}' | claude plugin configure cache-meter@T-AI-Labs --values-stdin
```

Set them as for [context-usage](#options).

### Why the hit rate matters

Every turn sends the whole conversation again. Cached tokens cost about a tenth of the input price, a twentieth on Claude Opus 5.5; writing them to the cache costs 1.25 times the input price. The cache lapses after a pause, on a model switch, and when something early in the context changes, such as CLAUDE.md or the tools.

### What Keep warm costs

Each refresh reads the cached context once at the cache price, plus a one-word reply. With 200k tokens on Claude Opus 5.5 that is about $0.04, against about $1.00 for writing the context again after it went cold. At one refresh every four and a half minutes, an hour costs about half a rewrite: worth it if you come back, lost if you don't. On a subscription the refreshes count against the usage limits.

## catalog-pane&nbsp;<a href="https://github.com/T-AI-Labs/claude-code-mods/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2Fcatalog-pane%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=&style=flat-square" alt="catalog-pane version"></a>

<p align="center"><img src=".docs/catalog-pane.svg" alt="The catalog pane listing skills in a table" width="882"></p>

A pane that explains your setup. **Claude** shows the Claude Code version, when it was built and whether a newer one is out, what the changelog says about your version and the newer ones, where it runs (terminal, desktop app, VS Code, Agent SDK), the model, the default permission mode and output style, and how many tools, commands and agents are built in against what you added. **☰ All** lists everything at once, and one tab per category follows: **✦ Skills**, **/ Commands**, **◉ Agents**, **◆ Mods**, **▣ Plugins**, **↯ Hooks** (from the settings files), **⇄ MCP** servers and built-in **⚒ Tools**.

<p align="center"><img src=".docs/catalog-pane-claude.svg" alt="The Claude tab with the version, the changelog and the built-in and own entries" width="882"></p>

### Usage

`/catalog` opens the pane, in the desktop app and in the terminal; `/catalog claude` opens the **⚙ Claude** tab, `/catalog mods` a category, `/catalog table`, `/catalog gallery` or `/catalog list` a layout, `/catalog <text>` a search. Usage is counted from the install of the mod on.

| Layout | Shows |
| --- | --- |
| ▤ Table | The default. Columns for the name, description, kind, origin, version, uses, tokens, stars and the install date. Pressing a column header sorts by it, pressing it again reverses the order. On a narrow pane the description narrows and the last columns drop away. |
| ▦ Gallery | A card per entry with its kind, origin, description, version, stars, usage, token cost, install date and a link to its GitHub repository. |
| ≡ List | One row per entry: origin, uses in total and in the last 30 days, the tokens a plugin part adds to every session, stars and updates. |

<p align="center"><img src=".docs/catalog-pane-gallery.svg" alt="The catalog pane showing plugins as cards" width="882"></p>

The pane remembers the layout you pick. The tabs, the toolbar and the table are a row apart, the rows inside each without blank rows between them, and from Claude Code 2.1.322 on the column and section headings are drawn smaller. On the desktop you can filter by text, origin and status (enabled, disabled, update available, on GitHub, unused in 30 days) and sort:

| Sort | Order |
| --- | --- |
| Most used, Recently used, Name | By usage, or alphabetically. |
| Clean-up, Token cost | Costly and unused entries first, or by the tokens added to every session. |
| GitHub stars, Trending, GitHub forks, Latest GitHub push | By the plugin's repository; Trending is stars gained per month. |
| Installs, Newest installed | By the official directory's install count, or by install date. |

A plugin's skills, agents and commands share its repository and install date. A skill or agent of your own or of the project shows the folder it lives in, where a link points, when the folder last changed, and the GitHub repository its frontmatter names, if any.

<p align="center"><img src=".docs/catalog-pane-detail.svg" alt="The catalog pane showing one mod" width="882"></p>

Pressing an entry opens its detail: usage over 7 and 30 days, token cost, version and install dates, what a mod hooks and calls, the repository and the full description. **Explain with Haiku** sums up in three sentences what the entry is for. The buttons depend on the kind: insert or run a skill or command, insert an agent, MCP server or tool into the prompt, update, disable or uninstall a plugin or mod, remove a local MCP server. Uninstalling and removing ask first.

### Options

| Option | Values | Default | Effect |
| --- | --- | --- | --- |
| `language` | any language name | `English` | The language **Explain with Haiku** answers in. |
| `githubStats` | `true`, `false` | `true` | Fetches the GitHub stats of each repository, the Claude Code changelog and the latest version once a day. |

```
'{"language":"German"}' | claude plugin configure catalog-pane@T-AI-Labs --values-stdin
```

Set them as for [context-usage](#options).

### Network and model requests

- **GitHub:** once a day, the public API for the stars, forks, open issues and last push of each plugin's repository, each repository a skill or agent names, and `anthropics/claude-code`, and the Claude Code changelog from `raw.githubusercontent.com`. Off with `githubStats`.
- **npm:** once a day, the latest Claude Code version from `registry.npmjs.org`. Off with `githubStats`.
- **Haiku:** one request of at most 400 output tokens per **Explain with Haiku**. The answer is kept, so each entry is explained once.
- **Claude Code CLI:** `claude plugin details` once per plugin version for its token cost, `claude plugin validate` once per mod version, and `update`, `disable`, `enable` or `uninstall` when you press those buttons.

Everything else comes from Claude Code and the configuration files, and is kept in the mod's own store.

## usage-pane&nbsp;<a href="https://github.com/T-AI-Labs/claude-code-mods/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2Fusage-pane%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=&style=flat-square" alt="usage-pane version"></a>

<p align="center"><img src=".docs/usage-pane.svg" alt="The usage pane showing the last 7 days" width="882"></p>

A pane with one tab per period: **Last turn**, **Session**, **Today**, **7 days** and **30 days**, and two that show where the cost came from: **Sessions** and **Prompts**.

### Usage

`/tokens` opens the pane, in the desktop app and in the terminal; `/tokens today`, `/tokens month` or `/tokens prompts` opens that tab. It costs no tokens and makes no model requests.

| Row | What it shows |
| --- | --- |
| **Tokens** | All tokens of the period, split into uncached input, output, cache reads and cache writes. |
| **Cache hit rate** | Share of the prompt read from the prompt cache. |
| **API price** | What the requests cost at API prices, as `/cost` totals them. On a subscription that is what the same usage would cost on the API. |
| **Turns** | Your prompts that ran a turn, with the time they took. Subagents' tokens count, their turns do not. |
| **Tool calls** | Every tool call, subagents' included. |
| **Model time** | How long model requests took, from sending to the last piece of the response. Subagents' requests count, so parallel ones can add up to more than the turns took. |
| **Output speed** | Output tokens per second of model time, the wait for the first token included. |
| **By model**, **By project** | Tokens, price and cache hit rate of each model and each project. By project is left out for the last turn and the session. |
| **Limits** | The current 5-hour and weekly windows with when each resets, and the peak each earlier window reached in the last 8 days. |

### Sessions and prompts

**Sessions** lists the sessions of the last 30 days, newest first, with their price, project, number of prompts and first prompt. Pressing one opens its prompts.

**Prompts** lists the prompts of a session, most expensive first; pressing one shows it in full:

| Part | What it shows |
| --- | --- |
| **API price**, **Tokens** | What the prompt cost, subagents included. |
| **Model calls** | How many requests the prompt took, the largest context one of them sent, and how long it ran. |
| **Subagent runs** | How many subagent turns the prompt started, and their tokens. |
| **Tool output** | The tools whose results were largest, with their calls and about how many tokens they returned. |
| **Where the cost went** | The price split into re-reading the context, writing the cache, output and subagents, weighted by Claude's API price ratios. |
| **Next time** | Up to three hints when the prompt crossed a mark: a context over 100k tokens, 25 or more model calls, a cold cache that wrote 50k tokens or more, a tool that returned 50k characters or more, subagents or output over 40% of the cost, or an interrupted turn. |

Usage is counted from the install of the mod on, in every session that runs it, and kept for 31 days; the details of each prompt are kept for 7 days. Model time and output speed are counted from version 0.3.0 on. The limits fill in once Claude Code reports them, on a subscription plan with each response.

## command-center&nbsp;<a href="https://github.com/T-AI-Labs/claude-code-mods/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2Fcommand-center%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=&style=flat-square" alt="command-center version"></a>

<p align="center"><img src=".docs/command-center.svg" alt="The command-center row: the Source, Agent and Skill/Command dropdowns with Insert and Run" width="825"></p>

| Element | What it shows |
| --- | --- |
| **Source** | Where an entry comes from: Built-in, User, Project, MCP or a plugin's name. Project holds the agents, skills and commands of the repository's `.claude` folder. Narrows both dropdowns after it; a pick that does not come from the new source is dropped. |
| **Agent** | The agent types Claude Code offers. A skill can go with an agent; a command, or a skill only you may start (`disable-model-invocation`), cannot, so picking one clears the other. |
| **Skill/Command** | Your skills and slash commands in one list, each marked `skill` or `command`, the recently used first. The prompt takes one slash command, so there is one place for it. |
| **Insert** | Puts `/name` and `@agent-name` before what you typed. |
| **Run** | Runs the picked command. A skill alone runs with what you typed as its arguments. An agent starts in the background on what you typed, told to use the skill if one is picked. |

### Usage

The row sits in the band above the prompt, in the terminal and the desktop app, and costs no tokens; only what Run starts does. In the desktop app it is two lines high so the app's taller controls fit. The mobile app has no dropdowns, so the row stays out of it there. In the terminal, `ctrl+x tab` moves into the band: Tab walks the controls, Enter presses a button, the arrow keys pick an entry.

The agent list fills from the agent types Claude Code offers the model, so in the first session after the install it is empty until the first prompt; the mod keeps them for the sessions after. Skills are told from commands by their folders, so skills that ship with Claude Code itself are marked `command`. A dropdown holds at most 63 entries: the recently used come first, and Source brings back the ones cut off.

## task-board&nbsp;<a href="https://github.com/T-AI-Labs/claude-code-mods/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2Ftask-board%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=&style=flat-square" alt="task-board version"></a>

<p align="center"><img src=".docs/task-board-row.svg" alt="The task-board row: a field for a new task, the Task dropdown, Insert and Board" width="882"></p>

| Element | What it does |
| --- | --- |
| **Field** | Enter creates a task in Todo, also while a turn runs. Start with `idea:` to put it under Ideas, or `snippet:` to save a prompt you reuse. |
| **Task** | Picks one of the open tasks or snippets: in progress first, then by priority. |
| **Insert** | Puts the task's key, title and details into the prompt, a snippet's text as it stands. |
| **Board** | Opens the board, or closes it when it is open. |

<p align="center"><img src=".docs/task-board.svg" alt="The task board with the lanes Ideas, Todo, In progress and Done" width="882"></p>

`/task-board` opens the board, in the desktop app and in the terminal. Each task has a key made of the project's initials and a number, such as `CCM-12` in claude-code-mods. The lanes **Ideas**, **Todo**, **In progress** and **Done** list them by priority, Done the five most recent. `◂` and `▸` move a card to the lane beside it, and `≡` marks a task with details. In a pane narrower than 88 columns the lanes stack. **Snippets** lists the saved prompts.

<p align="center"><img src=".docs/task-board-task.svg" alt="A task open for editing" width="882"></p>

Pressing a card's title opens it for editing: title, details, status and priority. Enter in a field, **Save** or **‹ Board** keeps the changes. **Insert** puts the key, the title and the details beneath them into the prompt, to edit before sending. Delete asks for a second press.

Claude knows nothing of the board by itself. Besides the text, a prompt that names a task's key, also one you typed by hand, takes the task's status and priority along for Claude, and its details when the prompt does not hold them already. A toast says which tasks went along.

### Usage

The row sits in the band above the prompt and the mod costs no tokens of its own: Claude sees a task only when a prompt you send names its key, unless you turn on the tool below. In the desktop app the row is two lines high so the app's taller controls fit; the mobile app has no field or dropdowns there, so the row stays out of it. In the terminal, `ctrl+x tab` moves into the band: Tab walks the controls, Enter creates or presses, the arrow keys pick a task.

**Scope** switches between the project's board and a global one for every project, whose keys start with `G`. A key is attached from either board, whatever the scope. The choice is kept for the next session, and the tasks are kept in the mod's store on your machine, never in the repository. Sessions side by side share the board: each change reads it again first, and the others catch up after their next turn.

### Options

| Option | Values | Default | Effect |
| --- | --- | --- | --- |
| `claudeTool` | `true`, `false` | `false` | Gives Claude the tool `mcp__task-board__tasks`: list the tasks, read one by key, create one, and change its status, priority, title or details or add a dated note. Claude can then pick the next task or move one to Done when the work is finished. |

```
'{"claudeTool":true}' | claude plugin configure task-board@T-AI-Labs --values-stdin
```

Set it as for [context-usage](#options). The tool waits behind tool search, as an MCP server's tools do: every request carries its name, and Claude loads its description only when it uses it. A toast names every task Claude creates or changes.

## test-explorer&nbsp;<a href="https://github.com/T-AI-Labs/claude-code-mods/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FT-AI-Labs%2Fclaude-code-mods%2Fmain%2Ftest-explorer%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=&style=flat-square" alt="test-explorer version"></a>

<p align="center"><img src=".docs/test-explorer.svg" alt="The test explorer with one failing .NET test" width="882"></p>

A pane that lists the tests of the session's folder as a tree, one level per tool, project, file or class and test, with columns for the status, the name, the duration and an action:

| Status | Means |
| --- | --- |
| ✓ | Passed; a group whose tests all passed. |
| ✗ | Failed; a group with at least one failed test. |
| – | Skipped. |
| · | Not run yet. |
| ◌ | Being listed or run now. |

| Tool | Found by | Runs |
| --- | --- | --- |
| .NET | a `.csproj` that references a test SDK or test framework | `dotnet test` |
| pytest | `pytest.ini`, or a pytest section in `pyproject.toml`, `setup.cfg` or `tox.ini` | the project's `.venv` Python, `uv run` with a `uv.lock`, else `python` |
| Vitest | a `package.json` that names `vitest` | the installed `node_modules/vitest` |
| Jest | a `package.json` that names `jest` | the installed `node_modules/jest` with `--json`; Jest lists no tests, so they appear with the first run |
| Mocha | a `package.json` that names `mocha` | the installed `node_modules/mocha` with the JSON reporter |
| Playwright | a `package.json` that names `@playwright/test` | the installed `@playwright/test` with the JSON reporter, one row per test and project |
| Go | a `go.mod` | `go test -json ./...` |
| Rust | a `Cargo.toml` | `cargo test --no-fail-fast` |
| Maven | a `pom.xml` | `mvnw` if the project has it, else `mvn`, then the JUnit reports in `target/surefire-reports`; the tests appear with the first run |
| Gradle | a `build.gradle` or `build.gradle.kts` | `gradlew` if the project has it, else `gradle`, then the JUnit reports in `build/test-results/test`; the tests appear with the first run |
| RSpec | a `.rspec`, or a `Gemfile` that names `rspec` | `bundle exec rspec` with a `Gemfile`, else `rspec`, with the JSON formatter |
| Claude Code mods | a folder with `.claude-plugin` and `tests` | `claude plugin test` |

### Usage

`/test-explorer` or the **Tests** button above the prompt opens the pane, in the desktop app and in the terminal. The first time it looks through the folder, at most six levels deep, skipping `node_modules`, `bin`, `obj` and other build folders, and lists each project's tests: for .NET that builds the project. **▶ Run all** runs every project one after the other, **▶ Run** one project. A project opens by itself when a test in it fails, and its error message shows under the test. **Fix** sends Claude a prompt with the test, its project and the message, asking it to find the cause, fix it and run the test again.

Above the table the totals count passed, failed, skipped and not run tests, with a bar of the passed share. **✗ Failed only** and the filter narrow the table to failed tests or to names that contain the text. **⟳ Refresh** looks through the folder again and lists the tests anew, without results. The **Tests** button hides while the pane is open.

The mod makes no network or model requests and costs no tokens of its own: only **Fix** sends a prompt.

## License

[MIT](LICENSE)
