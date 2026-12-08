# Independent verification

| Round | Verifier | Date | Items | Verdict summary | Report |
| --- | --- | --- | --- | --- | --- |
| Parity | Claude | 2026-12-08 | Viewer parity matrix and live browser flow | Live motion and runtime boot passed. Release unpublished. Timeout, coverage and docs had gaps. | [parity_claude.md](parity_claude.md) |
| Parity | Codex | 2026-12-08 | Viewer items 01–66 and P0–P2 | Runtime and real Chromium motion passed. Release unavailable. Connecting status and coverage had gaps. | [parity_codex.md](parity_codex.md) |
| R3 | Codex | 2026-12-08 | Timeout, slow load, real producer, docs, coverage, video and release | Browser and documentation fixes verified. Coverage denominator, PR video attachment and release remained open. | [reverify_parity_codex.md](reverify_parity_codex.md) |
| R4 | Claude | 2026-12-08 | mwv-1, mwv-2a–c, rel and live sidecar regression | Coverage denominator, license, prerequisites and changelog fixed. Release still open. | [reverify_r4_parity_claude.md](reverify_r4_parity_claude.md) |
| R5 | Codex | 2026-12-08 | Local viewer build and MuJoCo wrapper integration | HTTP serving and simulator WebSocket delivery passed. Release still open. | [reverify_r5_sim_codex.md](reverify_r5_sim_codex.md) |

Each report records the verdict at its audited revision. The archive includes the retained MuJoCo Web Viewer evidence cited by the reports.

The browser frames show the pendulum at [first capture](evidence/claude-scratch/pw/mjb_1.png) and [two seconds later](evidence/claude-scratch/pw/mjb_2.png). The [paired capture](evidence/claude-scratch/pw/mjb_pair.png) shows both frames together.
