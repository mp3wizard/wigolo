# Automated Security Scan Report

**Target:** `/Users/mp3wizard/Public/Agent Search/wigolo`  
**Scanned at:** `2026-07-18T01:15:02+07:00`  
**Git HEAD:** `55b720b1`  
**Standard:** OWASP APTS-aligned (Scope Enforcement · Auditability · Manipulation Resistance · Reporting)

## Scope Record

```text
Scan target: /Users/mp3wizard/Public/Agent Search/wigolo
Git HEAD:    55b720b1
Include:     all supported
Exclude:     .git and generated scan artifacts
```

## Executive Summary

1. **Prioritize secret triage:** Gitleaks found **9 potential leaks** across 1,872 commits. The scan output did not classify them as verified; inspect the Gitleaks SARIF before sharing history or rotating credentials.
2. **Prioritize dependency remediation:** Trivy found **11 vulnerabilities** in one dependency set: **8 High, 3 Medium**. A second set had 1 Medium issue already fixed in the installed version.
3. **Bandit:** low-severity findings are primarily `B101 assert_used` in test code; treat as engineering hygiene, not a production exploit until triaged.
4. **AI-skill audit:** several first-party skills scored Medium; the local Playwright CLI skill scored Critical (85/100) because of its broad Bash/npx/npm permissions and command complexity. This is a capability-risk signal, not proof of compromise.

## Confirmed Dependency Findings (Trivy)

| Package | Severity | CVE | Installed | Fixed version |
|---|---:|---|---:|---:|
| `ajv` | Medium | CVE-2025-69873 | 8.17.1 | 8.18.0 |
| `protobufjs` | High | CVE-2026-48712 | 7.6.0 | 7.6.1 / 8.4.1 |
| `protobufjs` | Medium | CVE-2026-54269 | 7.6.0 | 7.6.3 / 8.6.0 |
| `tar` | High | CVE-2026-23745 | 6.2.1 | 7.5.3 |
| `tar` | Medium | CVE-2026-53655 | 6.2.1 | 7.5.16 |
| `ws` | High | CVE-2026-48779 | 8.20.1 | 8.21.0 or a supported fixed release |

The full Trivy output also contains additional High findings; use `npm audit` / lockfile updates to resolve the complete transitive graph rather than selectively editing package versions.

## Coverage Disclosure

| Tool | Status | Result / coverage note |
|---|---|---|
| Gitleaks | FINDINGS | 9 potential leaks in Git history; 1,872 commits scanned. |
| Bandit | FINDINGS | Low-severity `assert_used` findings, predominantly tests. |
| Semgrep OWASP / Python / TypeScript / secrets | INCOMPLETE | Each profile exited 137. |
| Trivy | FINDINGS | 11 findings: High 8, Medium 3; plus one already-fixed Medium in another set. |
| TruffleHog | OK | No verified or unverified secrets reported; sandbox cleanup warnings only. |
| CodeQL | SKIPPED | No `.github/workflows/codeql.yml`. |
| mcps-audit | INCOMPLETE | Process did not return a result within 45 seconds (exit 142). |
| OSV-Scanner | INCOMPLETE | DNS resolution for `api.osv.dev` failed. |
| security-audit | HOST-LEVEL | Output concerns `~/.claude` settings and installed plugins/skills, not this repo. |
| skill-security-auditor | FINDINGS | First-party skill scores ranged Low–Medium; the Playwright CLI skill scored Critical (85/100). |
| mcp-exfil-scan | OK | Risk score 0/100; no suspicious outbound data flow detected. |
| skillspector | INCOMPLETE | Local-only `--no-llm` started but did not complete because OSV lookups had no DNS. |
| mcp-scan | OPT-IN / not run | External-service data sharing was not authorized. |

## Cross-Tool Observations

- Gitleaks is the only secrets scanner reporting potential leaks; TruffleHog found no verified or unverified secrets. Treat Gitleaks results as a credential-triage queue, not confirmed exposure.
- Trivy establishes a concrete dependency-update priority. OSV could not independently corroborate due DNS failure.
- The `security-audit` critical/high findings are host-level and must not be counted as `wigolo` defects.

## Recommended Next Actions

1. Review and redact/rotate the 9 Gitleaks candidates; validate whether each is test data, revoked, or active.
2. Upgrade the lockfile graph to resolve Trivy's High findings, beginning with `protobufjs`, `tar`, and `ws`; run tests and regenerate `package-lock.json` deliberately.
3. Re-run Semgrep with more available memory and OSV/skillspector with DNS access.
4. Tighten the Playwright CLI skill's tool allowlist and review its shell command surface before using it in unattended workflows.

## Coverage Gaps

- Semgrep did not complete, so application SAST and secrets coverage is partial.
- OSV and skillspector dependency intelligence was blocked by DNS.
- No dynamic testing, authorization/IDOR analysis, or production configuration validation was performed.

### APTS Audit Log

Tool invocations were recorded by `apts-audit.sh` at `/tmp/css-scan-20260717T181459Z.jsonl` during this scan. The raw temporary audit log is intentionally not committed to the repository.
