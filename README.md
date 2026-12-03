# tree-sitter-java

[![CI][ci]](https://github.com/wotjr1649/tree-sitter-java/actions/workflows/ci.yml)

Java grammar for [tree-sitter](https://github.com/tree-sitter/tree-sitter).

**Origin.** From v2.0.0 on this repository is independent
([ADR-0002](docs/decisions/ADR-0002-independent-repository.md)). It started from the original grammar,
[tree-sitter/tree-sitter-java](https://github.com/tree-sitter/tree-sitter-java) v0.23.5 (commit
`94703d5`), merged with its full history as v1.0.0 ([ADR-0001](docs/decisions/ADR-0001-continue-from-upstream.md)). Its
later changes are not merged: defects are fixed here and checked against javac 25. See [NOTICE](NOTICE).

It is not published to package registries; the `tree-sitter-java` packages on crates.io, npm and PyPI belong to the
original repository.

Only the Rust binding (`bindings/rust`) is maintained; the Go, C, Python and Swift bindings and their build files are
removed ([ADR-0004](docs/decisions/ADR-0004-rust-only-bindings.md)). `bindings/node` stays only as the tool that the
structural oracle uses; it is not a package for consumers.

## Using from Rust

Depend on a release tag. Replace `vX.Y.Z` with the latest one from the
[releases](https://github.com/wotjr1649/tree-sitter-java/releases):

```toml
[dependencies]
tree-sitter = "0.27"
tree-sitter-java = { git = "https://github.com/wotjr1649/tree-sitter-java", tag = "vX.Y.Z" }
```

```rust
let mut parser = tree_sitter::Parser::new();
parser.set_language(&tree_sitter_java::LANGUAGE.into()).expect("Error loading Java parser");
```

Cargo fetches the full repository history for a git dependency, however small the checkout. In CI, cache
`~/.cargo/git` (and `~/.cargo/registry`) to avoid fetching it on every run.

**Warning: one crate per binary.** This crate exports the same C symbol, `tree_sitter_java`, as the original
`tree-sitter-java` crate. Checked on 2026-12-02: linking both into one binary gives no link error, and both `LANGUAGE`
constants resolve to the same parser, so one grammar silently replaces the other. Keep exactly one of them in the
dependency graph. To guard it in CI, run `cargo tree -i tree-sitter-java`: with two present it fails with
"specification ... is ambiguous", and `cargo tree --duplicates` lists both.

[ci]: https://img.shields.io/github/actions/workflow/status/wotjr1649/tree-sitter-java/ci.yml?branch=main&logo=github&label=CI
