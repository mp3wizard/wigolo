# Security notes (fork-local)

Not an upstream policy doc (see `SECURITY.md` for that) — this tracks
dependency-vulnerability decisions specific to this fork so they don't get
re-litigated on every `npm audit`.

## Accepted risk: `tar` <=7.5.15 (HIGH, GHSA-34x7-hfp2-rc4v and 5 related CVEs)

**Status:** Accepted, not fixed. Last reviewed: 2026-07-19.

**Why it's here:** `fastembed@2.1.0` (the latest version published — no newer
release exists) hard-pins `tar: ^6.2.0` to extract downloaded embedding models.
Every 6.x release of `tar` is vulnerable; the fix only exists in the 7.x major
line, which was never backported to 6.x.

**Two fixes were tried and both failed** (commit `52b51ffd` has the full
narrative):

1. `npm audit fix --force` — resolves by downgrading `fastembed` to `^1.0.0`,
   an unrelated/broken package with no type declarations. Breaks the
   TypeScript build (`TS2307: Cannot find module 'fastembed'`).
2. `npm overrides` forcing `tar@^7.5.20` while leaving `fastembed`'s own range
   untouched — installs and builds cleanly, but breaks at **runtime**:
   `wigolo warmup --embeddings` fails with
   `The requested module 'tar' does not provide an export named 'default'`.
   tar 7.x's module/export shape is incompatible with fastembed's
   `require("tar")` CJS interop.

**Why it's accepted:** `tar.x()` is only invoked to extract a `.tar.gz` the
process itself downloaded from a fixed HuggingFace URL — not user-supplied
input. The path-traversal/symlink CVEs in this chain require a malicious
archive; there's no attacker-controlled archive in this code path.

**Real fix requires one of:**
- `fastembed-js` (https://github.com/Anush008/fastembed-js) bumping its own
  `tar` dependency to 7.x and fixing the CJS import — open an upstream issue.
- A new `fastembed-js` release once that lands.
- (Considered and rejected: switching to `fastembed-rs` — it's a Rust crate
  with no Node bindings, and its hot path already bottlenecks on the same
  ONNX Runtime C++ engine `onnxruntime-node` uses, so there's no performance
  case for the rewrite either.)

Re-run `npm audit` after any `fastembed-js` bump to check whether this is
finally closed.
