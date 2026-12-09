<p align="center"><img src="assets/logo.svg" width="128" alt="Husnexa PC Gauge logo"></p>

# Husnexa PC Gauge

A strip beside the Claude Code message box that shows your usage limits, the context window, git state, what Claude is doing right now, and live PC gauges that refresh every second. Every gauge has its own on/off switch, and every number (warning levels, temperatures, bar width, refresh speed) can be changed.

An independent, unofficial mod. It is not made by or affiliated with Anthropic.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install husnexa-pc-gauge --marketplace Husnexa/husnexa-pc-gauge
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
- **Looks:** layouts (rows, classic, original, thin text, wide bars), compact or expanded, text size, color themes, icons, and quick looks including the first look.
- **Bars:** eight bar styles, width, empty-part color, bold, thickness, and an optional smooth drawn bar with rounded ends (desktop).
- **Colors:** colors that follow load, temperature and limits can be turned off separately for the PC and for Claude.
- **Undo and redo:** every settings change can be undone and redone. `Save this look` keeps a look, and `Back to my saved look` or `Back to before I changed anything` bring one back.

`/gauge` lists all the commands, for example `/gauge features`, `/gauge on <name>`, `/gauge off <name>`, `/gauge place below`, `/gauge barsmooth medium`, `/gauge undo`.

## What it cannot read

It reads Windows performance counters and `nvidia-smi` as a normal user, with no driver and no Administrator rights. CPU temperature, per-core temperature and disk temperature need a kernel driver, so they are not shown.

## Privacy

Nothing leaves your PC. The mod makes no web requests. Settings and daily network totals are kept in Claude Code's own plugin folder as plain text.

## License

MIT, see [LICENSE](LICENSE).