# ADR-0003: Rust consumers and a leaner CI

- Status: accepted (owner decision, 2026-12-02); decision 4's "The binding template files stay" is superseded by
  [ADR-0004](ADR-0004-rust-only-bindings.md)
- Date: 2026-12-02
- Supersedes: the sentences of ADR-0001 that name go-treesitter as a consumer ("for use by go-treesitter under ADR-0024
  rule 7", its Java pin and the evidence for moving it)

## Context

ADR-0001 kept this repository for fixes and for use by go-treesitter, a CGO-free Go library that regenerated the parser
from a pinned commit of this repository. go-treesitter is frozen at v1.0.0 on its old pins, so nothing here needs to
serve it any more. The consumers are now the owner's Rust programs. They use the `tree-sitter` crate 0.27 and depend on
this repository by git tag. The owner finds the repository too heavy to maintain: CI tested bindings that no consumer
uses and ran jobs that only measured or compared builds.

## Decision

1. The consumers are Rust programs that depend on this repository by git tag through `bindings/rust`, with the
   `tree-sitter` crate 0.27. Cargo fetches the full history for a git dependency; deleting files does not change that,
   and the history stays (ADR-0002).
2. go-treesitter is frozen at v1.0.0 on its old pins. This repository no longer proposes pin moves for it, and
   AGENTS.md carries no go-treesitter governance.
3. CI keeps the checks that protect the grammar for a Rust consumer: the generated-source check (the committed `src/`
   equals the pinned CLI's output, without optimize-off pragmas), `tree-sitter test`, `cargo test` on Linux, Windows
   and macOS, lint, fuzz, the parser-cost guard (parser bytes and state count, not speed), the pinned real-code parse check
   with its failures list and verdicts, the node kind snapshot and node types contract, and the structural oracle
   against javac ASTs.
4. CI drops the Node, Python, Go and Swift binding tests. The binding template files stay.
5. The oracle replay is a Rust integration test (`tests/oracle_replay.rs`) run by `cargo test`, in place of the Node
   script. The case data, the verdict files and the verdict generators are unchanged. The `oracle-javac` job, which
   regenerates the verdicts with Temurin, runs only on `workflow_dispatch`.
6. The crate keeps the grammar name `java` and the C symbol `tree_sitter_java`, so it exports the same symbol as the
   original grammar's crate. The README documents this and tells consumers to keep exactly one of them in the
   dependency graph.

## Consequences

- A change to the replay is a Rust change; the Node tools that still need the oracle inputs (`structural-compare.mjs`,
  `example-verdicts.mjs`) load them through `scripts/oracle-data.mjs`.
- A regression in a non-Rust binding would not be caught by CI. No consumer uses those bindings.
- Releases, tags and the SemVer rules in AGENTS.md are unchanged. This change alters no tree, so it is PATCH-class.
- ADR-0001 and ADR-0002 stay as written, apart from a status note on ADR-0001.
