---
name: ad-astra
description: Open the Ad Astra // LONE TRAIL Flight Control Studio MCP App or inspect current Lone Trail theme phase, schedule, density, and Track A sync status. Use when the user asks to open Ad Astra Studio, switch Lone Trail phases, configure circadian theme schedules, or check Ad Astra theme status.
---

# Ad Astra Studio Skill (Bundled in AGY Guise)

- When the user asks to open the Ad Astra Flight Control Studio, change visual phases (`lunar`, `starfield`, `rhine`, `stasis`, `monochrome`, `cathode`), configure day/night schedules, density, typography, or custom epigraphs, call the `open_flight_control` tool (which opens the `Ad Astra Studio` panel in the side pane or global view).
- When the user only asks to inspect the current theme state or CDP sync status without opening UI, call `ad_astra_get_status`.
- Track A host injection is managed automatically via AGY Guise's multi-window CDP daemon (no `app.asar` patching required). Configuration changes are persisted cleanly via the MCP server to `~/.gemini/antigravity/ad-astra/config.json` and hot-broadcast to all connected Antigravity windows.
