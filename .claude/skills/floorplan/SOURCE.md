# Source

Vendored from https://github.com/haydenschmitty/floorplan (MIT, see `LICENSE`),
version 0.11.0, commit 94f81b463b7617e06d873ac71323ce71644c8399.

Checked before adding: release checksums match (all 61 files), and the project's own
supply-chain tests pass (no hooks, no MCP servers, no dependencies; the only outbound
request is an opt-in email waitlist, turned off here with `FLOORPLAN_NO_PROMPTS=1`).

To update: copy `skills/floorplan/` from a newer release over this folder (drop `agents/`,
which is for Codex), keep `LICENSE` and this file, and update the version above.
