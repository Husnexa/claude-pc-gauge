<p align="center"><img src="assets/logo.svg" width="128" alt="Husnexa Claude PC Gauge logo"></p>

# Husnexa Claude PC Gauge

A strip beside the Claude Code message box that shows your usage limits, the context window, git state, what Claude is doing right now, and live PC gauges that refresh every second. Every gauge has its own on/off switch, and every number (warning levels, temperatures, bar width, refresh speed) can be changed.

An independent, unofficial mod. It is not made by or affiliated with Anthropic.

<img src="assets/demo.gif" alt="Claude PC Gauge demo" width="860">

## Install

At the prompt of a Claude Code terminal session:

```
/plugin marketplace add Husnexa/claude-pc-gauge
/plugin install husnexa-claude-pc-gauge@husnexa-claude-pc-gauge
```

Answer `y` to add the marketplace, then pick a scope.

## What it shows

- **Claude:** the 5-hour and weekly limits (with when they reset), context window use, an estimated spend, last turn and today's totals, a work timer, project and git branch (changes, unpublished commits).
- **Your PC (Windows):** CPU load, clock and per-core load, RAM, GPU load, temperature, memory and power (NVIDIA), NPU, disks, network speed per adapter and data used per day, week and month, battery, Wi-Fi, and the apps using the most CPU, RAM, GPU or I/O (hover a gauge to see them).
- **Alerts:** warning and hot levels in °C, a beep that gets faster as it heats, and an optional action at an overheat level (with a button to cancel it).
- **CSV log:** an optional sensor log, written locally.

## Making it yours

Open the settings with `/gauge settings`, or press the gear on the strip. No typing is needed: everything is a button.

- **Where it sits:** above or below the message box (`Move down` / `Move up`). Below, there is room for one line, so `Expand` opens the full strip in a panel.
- **Card (the default look):** a new install starts as the full dashboard, and the quick look "First look (as built)" brings it back (or `/gauge preset card`). It puts the whole dashboard in one rounded box: drawn bars in even columns, 5-hour and weekly side by side, last turn, a context breakdown, recent turns, most-used tools, today, and the PC bars (CPU, RAM and disks on the left; GPU, GPU TEMP and GPU MEM on the right). Every row is still its own switch, and Undo brings your old look back.
- **Background:** Light, System (follows the app), Dark, or Paper, Midnight, Forest, Sunset, Plum. The text and the header buttons take the colors of the background (`/gauge surface dark`). Under the message box the one-line hint keeps the app's own look.
- **Order:** every row can be turned on or off and moved up or down. On the Card, each PC bar can be moved up or down and to the left or right column (`/gauge pcbar gpu left`, `/gauge move today up`), all from Settings too.
- **Buttons:** Compact, Move down, Undo/Redo, Details, Copy path and Stop each have their own switch. The gear is always there. On the Card, Stop is a bold text in the Working row.
- **Recent turns and Most used tools:** kept for the session, so a reload of the mod does not empty them; a new session starts clean.
- **Looks:** layouts (rows, classic, original, thin text, wide bars, card), compact or expanded, text size, color themes, icons, and quick looks including the first look.
- **Bars:** eight bar styles, width, empty-part color, bold, thickness, and an optional smooth drawn bar with rounded ends (desktop).
- **Colors:** colors that follow load, temperature and limits can be turned off separately for the PC and for Claude.
- **Undo and redo:** every settings change can be undone and redone. `Save this look` keeps a look, and `Back to my saved look` or `Back to before I changed anything` bring one back.

`/gauge` lists all the commands, for example `/gauge features`, `/gauge on <name>`, `/gauge off <name>`, `/gauge place below`, `/gauge barsmooth medium`, `/gauge undo`.

## What it cannot read

It reads Windows performance counters and `nvidia-smi` as a normal user, with no driver and no Administrator rights. CPU temperature, per-core temperature and disk temperature need a kernel driver, so they are not shown.

## Privacy

Nothing leaves your PC. The mod makes no web requests. Settings and daily network totals are kept in Claude Code's own plugin folder as plain text.

## Support

Questions, problems or ideas: email **[support@husnexa.pk](mailto:support@husnexa.pk)** or [open an issue](https://github.com/Husnexa/claude-pc-gauge/issues).

## License

MIT, see [LICENSE](LICENSE).

## Alerts (pop-up and beeps)

CPU, GPU, GPU TEMP, GPU MEM, RAM and DISK each have their own alert. For each one you can switch the watch, the pop-up and the beeps on or off, and set your own steps: when it reaches 50 beep once, at 55 twice, at 60 three times, up to 100 (0 beeps = pop-up only; up to 12 steps, 1 to 5 beeps each). Use the Alerts section in Settings or the command: `/gauge alert cpu steps 50:1 55:2 60:3`, `/gauge alert temp beep off`, `/gauge alert popup off` (all items). To hear your steps without waiting: `/gauge alert cpu try 57`.

## Updates

Update by hand with `/plugin marketplace update husnexa-claude-pc-gauge`, then restart. To get updates by themselves, open `/plugin`, go to Marketplaces, pick husnexa-claude-pc-gauge and turn on auto-update (it is off by default for marketplaces that are not Anthropic's). A saved look is never changed by an update.
