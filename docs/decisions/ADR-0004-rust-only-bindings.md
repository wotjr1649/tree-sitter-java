# ADR-0004: Rust-only bindings

- Status: accepted (owner decision, 2026-12-03)
- Date: 2026-12-03
- Supersedes: ADR-0003 decision 4 ("The binding template files stay.")

## Context

ADR-0003 dropped the Node, Python, Go and Swift binding tests from CI but kept their template files. They are untested
and unused: every consumer is a Rust program that depends on a release tag through `bindings/rust`.

## Decision

1. The Go, C, Python and Swift bindings (`bindings/go`, `bindings/c`, `bindings/python`, `bindings/swift`) and their
   build files (`go.mod`, `go.sum`, `CMakeLists.txt`, `Makefile`, `Package.swift`, `setup.py`, `pyproject.toml`) are removed.
2. `tree-sitter.json` lists only `rust` as a binding.
3. `package.json` stays for the pinned `tree-sitter-cli`, lint and the scripts. Its package-publishing fields are dropped.
4. The structural oracle (`scripts/structural-compare.mjs`, CI job `structural`) loads the grammar through the Node
   binding, so `bindings/node/{binding.cc,index.js,index.d.ts}`, `binding.gyp` and the `node-gyp-build`, `node-addon-api` and
   `tree-sitter` packages stay for that tool only. The Node binding test is removed. Replacing this path (for example
   with a wasm build) is a separate change.
5. The grammar name `java` and the C symbol `tree_sitter_java` are unchanged.

## Consequences

- Nothing here supports a non-Rust consumer. The history keeps the removed files.
- The change alters no tree: PATCH-class.
- ADR-0003 stays as written, apart from the superseded decision 4.
