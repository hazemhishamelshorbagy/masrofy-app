# Source

Vendored from https://github.com/Panniantong/Agent-Reach (MIT, see `LICENSE`),
version 1.6.3, commit 135bde802b2d3a06861356f57600473724211656.

- `SKILL.md` is the upstream English template (`agent_reach/skill/SKILL_en.md`) with
  `{{VERSION}}` set to 1.6.3 and `{{CHANNEL_TABLE}}` replaced by a pointer to
  `agent-reach channels`. `references/` is copied as is (partly Chinese).
- **This skill only holds instructions.** It needs the separate `agent-reach` program, which is
  not installed in this repo or in cloud sessions. Install it yourself from the official release
  (not from PyPI, where a same-named package is unrelated):
  `uv tool install https://github.com/Panniantong/Agent-Reach/releases/latest/download/agent-reach.zip`
- **Know what it does before installing:** it reads social platforms (Xiaohongshu, Bilibili,
  Reddit, X, LinkedIn, …) through a dedicated browser made to avoid bot detection
  (CloakBrowser), and can copy a site's login cookies from your Chrome when the OpenCLI
  extension is connected. Using it may conflict with those platforms' terms; use it with
  accounts you are willing to risk.
- Cloud sessions for this repo block most of those sites at the network level, so expect it to
  work only on your own computer.

To update: copy `agent_reach/skill/` from a newer release, redo the two replacements above,
keep `LICENSE` and this file, and update the version here.
