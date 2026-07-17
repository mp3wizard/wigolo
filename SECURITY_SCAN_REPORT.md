# Automated Security Scan Report
**Target:** `/Users/mp3wizard/Public/Agent Search/wigolo`  **Scanned at:** 2026-07-17T13:59:18Z  **Git HEAD:** `c0afc835`
**Standard:** OWASP APTS-aligned (Scope Enforcement · Auditability · Manipulation Resistance · Reporting)

## Scope Record
```
Scan target: /Users/mp3wizard/Public/Agent Search/wigolo
Git HEAD:    c0afc835
Include:     all supported
Exclude:     .git/, node_modules/ (tool-native excludes + .gitignore honored)
```

## Coverage Disclosure

| Tool | Ran? | Version | Files covered | Skipped reason |
|------|------|---------|---------------|----------------|
| Gitleaks | OK | 8.30.1 | full repo, 1870 commits | — |
| Bandit | OK | 1.9.4 (pipx, py3.14) | 44 `.py` files (`sdks/python`, `packages/wigolo-crewai`) | — |
| Semgrep (owasp/python/typescript/secrets) | OK | 1.136.0 (pipx) | 483–685 tracked files per config | 11 files >300KB skipped by `--max-target-bytes` (see below), `.semgrepignore` (834 files: assets, lockfiles, fixtures) |
| Trivy | OK | 0.71.2 | fs scan: npm lockfiles + Dockerfile | not on the CVE-compromised version list (0.69.4-6) |
| TruffleHog | OK | 3.95.6 | full git history, 14,908 chunks | — |
| OSV-Scanner | OK | 2.4.0 | 4 lockfiles (1,252 packages) | — |
| CodeQL | N/A | — | — | no `.github/workflows/codeql*.yml` in repo |
| mcps-audit | OK | 1.0.0 | 500 files / 101,503 lines | — |
| skill-audit (11 SKILL.md files) | OK | v2.0 | all `SKILL.md` in repo | — |
| mcp-exfil-scan | OK | v1.0 | 1 mcp.json + 12 skill files | — |
| security-audit (config-audit.py) | OK | — | wigolo project dir (step 4/5) | tool's steps 1-3 are hardcoded to always scan the **caller's global `~/.claude/`**, not the target — see Cross-Tool Observations |
| skillspector | MISSING | — | — | not installed, not requested |
| mcp-scan | SKIPPED | — | — | opt-in, sends data to invariantlabs.ai — not requested |

**Files >300KB skipped by Semgrep** (media/lockfiles, not code — no coverage loss):
`package-lock.json`, `assets/wigolo-demo.{webm,gif}`, `assets/wigolo-vs.{mp4,gif,webm}`, `assets/wigolo-vs-poster.png`, `assets/promo/social/*.{mp4,gif}`, `tests/fixtures/reranker-tokenizer-snapshot.json`, `site/public/wigolo/wigolo-demo.webm`.

## Gitleaks — Secrets in git history + filesystem
**Summary:** 8 raw hits, 0 real secrets.
All 8 are test fixtures / non-secret data:
- `generic-api-key` × 3 — `tests/unit/daemon/studio-dispatch.test.ts:344`, `tests/unit/daemon/http-server.test.ts:662`, `tests/integration/setup-roundtrip.test.ts:103` — literal placeholder strings (`STALE_SECRET_BODY_4b2c`, `p6d-pin2-secret-bearer-abc123xyz`, `sk-roundtrip-123`) in test assertions.
- `generic-api-key` × 2 — `src/search/reranker/models.ts:20,33` — 64-char hex strings are ONNX model **SHA256 checksums**, not credentials.
- `stripe-access-token` × 2, `curl-auth-header` × 1 — `benchmarks/extraction/fixtures/golden/api-001.md:16,95` — `sk_live_abc123def456`, a documented golden-fixture example, not a live key.

**Verdict:** No real secrets in the repo or its 1,870-commit history.

## Bandit — Python SAST
**Summary:** 310 Low, 6 Medium, 0 High/Critical.
- 310 Low = `B101 assert_used` — pytest files using bare `assert` (standard pytest idiom, not a real risk; bandit flags it because asserts strip under `-O`).
- 6 Medium = `B310` "audit url open for permitted schemes" — all 6 are `urllib.request.urlopen()` in `sdks/python/tests/test_unit_local.py` hitting a **hardcoded `http://127.0.0.1:{port}/health`** the test itself spun up. Not attacker-influenced input.
- 1 extra Low: `B106 hardcoded_password_funcarg` at `tests/fixtures/dump_tokens.py:61` — `pad_token='<pad>'` is a tokenizer padding token, not a password. False positive.

**Verdict:** No real Python security issues.

## Semgrep — OWASP Top 10 / Python / TypeScript / Secrets
**Summary:** 1 real finding (deduplicated across OWASP + TypeScript passes), 0 in Python config, 0 in secrets config.

**`src/security/key-crypto.ts:90`** — `javascript.node-crypto.security.gcm-no-tag-length`
```ts
const decipher = createDecipheriv('aes-256-gcm', key, iv);
decipher.setAuthTag(tag);
```
Semgrep wants an explicit `authTagLength` option so Node can't silently accept a shorter-than-expected GCM tag. In this code the risk is low in practice — `tag` is always sliced to a hardcoded `TAG_LEN` (16 bytes) from a payload whose minimum length is enforced (`payload.length < 65` throws first), and the encrypted blob is a **local machine-bound secrets file**, not attacker-supplied network input. Still worth the one-line fix for defense-in-depth: pass `{ authTagLength: 16 }` as a 4th arg to `createDecipheriv`.

**Verdict:** 1 legitimate low-severity hardening suggestion, not exploitable given current call sites.

## Trivy — Dependency / Container / Misconfig scan
**Summary:** 12 vulnerabilities across 2 lockfiles, 1 Dockerfile nit.

| Lockfile | Package | Severity | Fixed in |
|---|---|---|---|
| `package-lock.json` | `tar` 6.2.1 | **HIGH** ×6 CVEs (path traversal / arbitrary file overwrite) | 7.5.3–7.5.16 |
| `package-lock.json` | `protobufjs` 7.6.0 | **HIGH** (DoS via recursion) | 7.6.1 |
| `package-lock.json` | `ws` 8.20.1 | **HIGH** (DoS via memory exhaustion) | 8.21.0 |
| `package-lock.json` | `ajv` 8.17.1, `protobufjs` (2nd CVE) | MEDIUM | 8.18.0 / 7.6.3 |
| `site/package-lock.json` | `postcss` 8.4.31 | MEDIUM (XSS) | 8.5.10 |
| `Dockerfile` | — | LOW — missing `HEALTHCHECK` instruction | — |

**Verdict:** Real, fixable — `tar` in particular carries multiple HIGH path-traversal CVEs and is a production (non-dev) dependency. Recommend a dependency bump pass.

## TruffleHog — Verified secrets
**Summary:** 9 unverified hits, **0 verified (live) secrets**.
All 9 are `URI` detector matches on basic-auth-style URLs in test fixtures (`http://alice:s3cret@proxy.example.com:8080`, etc.) across `tests/unit/fetch/*`, `tests/unit/config/proxy-credential-*.test.ts` — `example.com`/`.local` domains, live-verification confirmed none resolve to real credentials.

**Verdict:** Clean.

## OSV-Scanner — SCA via OSV.dev
**Summary:** 15 packages affected, 24 known vulnerabilities (1 Critical, 10 High, 9 Medium, 4 Low) across 4 lockfiles, 23 fixable.
Overlaps Trivy's `tar`/`protobufjs`/`ws`/`ajv`/`postcss` findings (same root cause). Additional dev-only findings: `vitest` 3.2.4 **CRITICAL** (CVSS 9.8, `packages/wigolo-vercel-ai-sdk`, dev dependency — not shipped), `vite` HIGH ×2 (dev), `esbuild`, `ai`, `jsondiffpatch` (all dev-only in the Vercel AI SDK package).

**Verdict:** Real and actionable. Production-path risk is the Trivy-overlapping set (`tar`, `protobufjs`, `ws` in root `package-lock.json`). The CRITICAL `vitest` finding is scoped to a dev-only sub-package dependency, not runtime.

## CodeQL
N/A — no `.github/workflows/codeql*.yml` present in the repo.

## mcps-audit — MCP permission audit
**Summary:** 711 raw findings, Verdict FAIL, Risk 100/100 — **mostly noise**.
- 489 of the MEDIUM findings are `AS-010 "No logging, auditing, or monitoring detected"` fired against nearly every source file — a boilerplate pattern-match, not a real per-file finding.
- The 1 CRITICAL manually verified: `mcpb/server/index.cjs:5` flagged for `child_process.spawn`. Inspected the code —
  ```js
  const child = spawn('npx', ['-y', 'wigolo', 'mcp'], { stdio: 'inherit' });
  ```
  Array-form spawn, fully hardcoded arguments, no shell, no user input reaching it. **False positive** — this is just the MCP bundle's launcher shelling out to `npx`.

**Verdict:** Tool has a high false-positive rate on this codebase; the one manually-checked CRITICAL does not hold up.

## skill-audit — 11 bundled SKILL.md files
**Summary:** Risk scores ranged 0–80/100. The one 80/100 "CRITICAL/DO NOT USE" (root `SKILL.md`) and the one prompt-injection flag (`wigolo-research/SKILL.md`) were both manually verified as false positives:
- "Netcat connection" match → matched the literal substring in example JSON text `"tokio vs async-std vs smol"` (regex artifact, no actual netcat invocation).
- "[Medium] Silent action instruction" → matched the phrase **"never silently dropped"** in `wigolo-research/SKILL.md:67` — this line asserts transparency, the opposite of a silent/hidden instruction.

All 11 skills are prompt-only documentation (no `allowed-tools` elevation declared), no credential access, no obfuscation, no real dangerous patterns once the two false positives are discounted.

**Verdict:** Safe. Skill docs are what they claim to be — usage guides for wigolo's own MCP tools.

## mcp-exfil-scan — Tool poisoning / exfiltration chains
**Summary:** 5 "CRITICAL" hits, Risk 100/100 — **all false positives**. Every hit is step 1 ("scanning tool descriptions for exfiltration instruction patterns") firing on wigolo's own normal tool descriptions (e.g. "extracting data", "fetching pages") — expected wording for a web-fetch MCP server, not literal instructions to exfiltrate. Steps 2–6 (actual outbound-flow analysis, cross-skill exfil chains, encoded-payload detection, env-var leaking, source-trust) all returned clean.

**Verdict:** No exfiltration behavior found.

## security-audit (config-audit.py) — Claude config review
**Scope note (important):** this script's steps 1–3 and 5 are hardcoded to always scan the **caller's own global `~/.claude/` directory** (installed skills, plugins, hooks, `settings.json`) — not the scan target. Only step 4 scopes to the given path. wigolo ships no `.claude/`, `CLAUDE.md`, `.mcp.json` hooks, or plugin manifest — **step 4 found nothing**, i.e. **wigolo contributes zero findings here**.

The 70 findings this step surfaced (11 Critical / 11 High / 38 Medium / 10 Low) describe the *operator's own pre-existing* Claude Code environment (other installed skills like `anysearch`, `caveman`, `optimize`; the user's own `cc-beeper` notification hook posting to `localhost`) — unrelated to wigolo and out of scope for "is wigolo safe to clone/use." Not detailed further in this report; flagged here only for transparency that the tool ran and where its output came from.

## Cross-Tool Observations
- **`tar` / `protobufjs` / `ws` / `ajv`** dependency vulnerabilities corroborated by both Trivy and OSV-Scanner independently (same CVEs, same lockfile) — highest-confidence finding in this report.
- No overlap between config-audit's global findings and mcps-audit/skill-audit/mcp-exfil-scan's wigolo-scoped findings — different scopes entirely, not the same signal.
- Every "CRITICAL"-labeled finding from the AI-skill-focused scanners (mcps-audit, skill-audit, mcp-exfil-scan) was manually verified against source and found to be a false positive. These tools pattern-match on keywords (`spawn`, `netcat`-like substrings, "silently", "extract"/"fetch" in descriptions) without control-flow or intent analysis, so their raw verdicts (FAIL/CRITICAL/100-risk) should not be taken at face value for a codebase whose stated purpose is exactly "fetch and extract web data."

## Coverage Gaps
- No business-logic / IDOR / runtime-behavior testing performed (static analysis only).
- CodeQL not run (no workflow configured in this repo to drive it).
- skillspector not installed — AI-skill pattern coverage for the 11 SKILL.md files relied on skill-audit.sh only, not the NVIDIA 64-pattern scanner.
- mcp-scan (opt-in, sends data externally) not run — not requested by user.
- Semgrep skipped files >300KB (listed above — all media/lockfiles/fixtures, no source code lost).

### APTS Audit Log
- **Log:** `/tmp/css-scan-20260717T135217Z.jsonl`
- **Tool runs recorded:** 14 (measured: 3, asserted: 11)
- **Standard:** OWASP APTS § Auditability
