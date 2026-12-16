# Changelog

## Unreleased

Tooling change only. The grammar, the public node schema and all parse trees are unchanged.

- The pinned tree-sitter CLI (`devDependencies.tree-sitter-cli`) moves from 0.27.2 to 0.27.3 and `src/` is regenerated.
  The only generated-code difference is the `src/tree_sitter/array.h` template (fixed-width integer types and an
  overflow-safe `_compare_int`); `src/parser.c`, `src/grammar.json` and `src/node-types.json` are byte-identical. The full
  CSTs of 2,662 inputs (corpus, highlight fixture, oracle cases) are identical. Patch class (CLI-pin move with identical
  trees; no version changes) (#78).

## 3.1.0

Tooling, test, CI and documentation changes, and one grammar fix. The public node schema and the parse trees of
input that parsed without an error before are unchanged.

- `@` and `interface` of an annotation type declaration may be separated by whitespace or comments (`@ interface A {}`);
  javac accepts it and it was a syntax error before. Unspaced `@interface` is unchanged. `src/parser.c` grows by 0.2%
  (+5 states). Oracle set `k35` (#75).

- The oracle replay is a Rust integration test (`tests/oracle_replay.rs`) run by `cargo test`; the Node replay
  script is removed. `serde_json` and `sha2` are dev-dependencies.
- CI tests only the Rust binding in the parser test action. The `node-types` and `structural` jobs replace the
  oracle replay job, and the javac verdict regeneration runs only on `workflow_dispatch` (`oracle-javac.yml`).
- The README has a "Using from Rust" section, including the shared C symbol warning.
- The Go, C, Python and Swift bindings and the build files for them (`go.mod`, `go.sum`, `CMakeLists.txt`,
  `Makefile`, `Package.swift`, `setup.py`, `pyproject.toml`) are removed, and so are the Node binding test and the
  `prebuildify` dependency. `bindings/node` and `binding.gyp` stay because the structural oracle loads the grammar
  through them. `tree-sitter.json` lists only `rust` as a binding. ADR-0004 records the decision.
- ADR-0003 records the Rust consumers and the leaner CI. AGENTS.md no longer carries go-treesitter governance.

## 3.0.3

Build, packaging and CI changes only. The grammar, the public node schema and all parse trees are unchanged;
the generated parser differs from 3.0.2 only in its embedded patch version.

### Build and packaging

- CMake and Make build the committed `src/parser.c` without the tree-sitter CLI, even when `src/grammar.json` is
  newer. Regenerate explicitly with the CMake `ts-generate` target or `make generate`, which use the pinned recipe
  (`--abi` from `ci/tree-sitter-abi.txt`, `--js-runtime native`). The CMake SOVERSION comes from the parser's
  `LANGUAGE_VERSION` and the project major. (#66)
- pkg-config files keep absolute `libdir` and `includedir` values instead of prefixing them with `${prefix}`,
  and the CMake file has an `includedir` again. Make resolves relative `LIBDIR` and `INCLUDEDIR` under `PREFIX`
  and escapes its sed replacements. (#66)
- Free-threaded CPython builds a native extension with native wheel tags. Ordinary CPython keeps the 3.10 Limited
  API and the `cp310-abi3` tag. (#66)

### CI

- CI reads the CLI version from `devDependencies.tree-sitter-cli` and the ABI from `ci/tree-sitter-abi.txt`, which
  the CMake default also reads. The generated-source check fails on untracked files under `src/` and on the
  generator's optimize-off pragmas, and reports the main lexer case count. (#64)
- CI compares `src/node-types.json` with the pull request's base commit and fails on removed kinds, fields,
  children, types or supertype subtypes, lost multiplicity and newly required entries. (#65)
- AGENTS.md applies the common grammar rules. (#63)

## 3.0.2

The reserved-word grammar now reuses more tokens during incremental reparses. In the 63-file
sample, all eight edit types took less time than v1.0.0 in aggregate, by 19.6–23.4% with the C
0.27.2 runtime and by 4.81–7.79% with the Node 0.25.1 binding. The public node schema is byte-identical
to 3.0.1.

Compared with 3.0.1, `parser.c` grows from 3,141,021 to 3,204,299 bytes
(+63,278, +2.01%) and the state count grows from 1,740 to 1,784 (+44, +2.53%).

### Maintenance

- Remove redundant grammar and highlight definitions, share javac verdict metadata and hashing, and
  restore the pkg-config description. The maintenance changes preserve the generated C byte for byte. (#60)

### Performance

- Per-state reserved-word sets had split lex modes and blocked first-token reuse. Package declarations
  and modifiers now share their leading annotation sequence. Interface methods use a dedicated rule, and
  root package and import declarations use rules that share the enclosing program's lookahead. In 63
  identifier insertions, lexer calls fell from 13,056 to 9,492 and reserved-set rejections of the old tree's
  first token fell from 2,783 to 87.
- In the same 63-file sample, the C 0.27.2 runtime took 26.9–31.3% less time on the eight edit types
  than the previous parser (`57bb553`). Fresh parse time changed by −0.8% versus v1.0.0 and −0.5%
  versus `57bb553`, within the variation measured by same-source controls. The independent review
  measured 9.95–12.96% less incremental reparse time versus `57bb553` with the Node 0.25.1 binding.
- The error-free trees in the 83,367 pinned examples are identical. The error-recovery trees of
  `k5/x03-no-type` and `k7/rx3-qualified-without-dot` change. Both still report syntax errors. With the
  Node binding (runtime 0.25.1) they recover through `receiver_parameter` in place of
  `spread_parameter` and `formal_parameter`, respectively. With the C runtime 0.27.2
  `k5/x03-no-type` goes from `receiver_parameter` to `spread_parameter`. Five pinned OpenJDK
  examples that already reported syntax errors also have different recovery trees. (#61)

## 3.0.1

K34 addresses Phase 6 exit criterion 3 by making incremental and fresh parses agree for guarded
empty record patterns and expressions such as `(Name) + x` and `(Name) - x`. Parenthesized names
follow the additive grammar under JLS 25 §15.16. Signed operands after primitive, generic and array
cast types continue to follow javac's parser. The release withdraws the signed-cast forms listed below.
Inlining `_annotation` recovers part of the parser size increase. The public node schema is
byte-identical to 3.0.0.

Compared with 3.0.0, `parser.c` grows from 3,037,379 to 3,141,021 bytes
(+103,642, +3.41%) and the state count grows from 1,685 to 1,740 (+55, +3.26%).

### Fixes

- **K34.** Incremental parsing agrees with a fresh parse for guarded empty record patterns and
  additive expressions of the form `(Name) ± x`, including when an edit that introduced a syntax
  error elsewhere is undone. Raise the dynamic precedence of record patterns and keep parenthesized
  names before plus or minus in the additive grammar. Signed operands remain accepted after primitive,
  generic and array cast types, matching javac's parser for those forms. For example,
  `(Comparable<Integer>) -k` also passes full compilation.
  The generated node schema is byte-identical to 3.0.0.
  With K34 alone the generated parser grows from 3,037,379 to 3,157,694 bytes (+3.96%)
  and from 1,685 to 1,740 states.
  With Tree-sitter CLI 0.27.2, run `tree-sitter fuzz --edits 3 --iterations 10` with
  `--include K26.guarded.arrow` and `TREE_SITTER_SEED` set to `11199212549396579242` or
  `4772551502783724415`. Use `--include Parenthesized.names.before.additive.operators` with
  seed `11085115286979003466` for the additive case.
  [JLS 25 §14.11.1](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.11.1) ·
  [§14.30.1](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.30.1) ·
  [§15.16](https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.16)

### Performance

- Inline the internal annotation rule, shrinking the generated parser from 3,157,694 to
  3,141,021 bytes (−0.53%). The generated node schema and the compared syntax trees are unchanged.

### Withdrawn tolerances

- `(@A Integer) -k` reports `compiler.err.illegal.start.of.expr` during javac parsing.
  A simple or qualified name followed by plus or minus takes the additive reading.
- `(void) -k` now produces a parse error because `void` is not a cast target. Javac parses the
  form and rejects it during full compilation with `compiler.err.void.not.allowed.here` and
  `compiler.err.prob.found.req` (`compiler.misc.inconvertible.types`).
- The same applies to other forms javac's parser rejects before a sign: annotated simple or qualified
  names (`(@A java.lang.Integer) -k`, `(Outer.@A Inner) -k`), qualified types with a generic qualifier
  (`(Cn<T>.Inner) -k`, `(a.B<String>.D) -k`). `(@A void) -k` passes javac's parser, like `(void) -k`, and
  javac 25.0.5+8 then stops with an internal error. None of them is pinned as a case.

## 3.0.0

Phase 5 makes three breaking changes. Java's reserved keywords and the literals `true`, `false` and `null`
now produce parse errors when used as names in the withdrawn forms. K17 narrows the `provides_module_directive`
schema so every implementation is a `provider`. The Go module path ends in `/v3`. This release records 32
withdrawn forms and fixes contextual names in constructors (K30), enum constants (K31) and `requires` directives
(K33). Pattern bindings and certain `for` variables named `when` remain known limits (K25 and K32) because
keyword extraction selects `when` in parse states that have a guard-keyword action. ADR-0002 records the
repository's independent maintenance after v1.0.0 in the documentation.

Compared with 2.4.0, `parser.c` grows from 2,960,978 to 3,037,379 bytes (+76,401, +2.58%)
and the parser grows from 1,648 to 1,685 states (+37, +2.25%).

### Migration

- Update fixtures that relied on reserved words as names to expect `ERROR` or `MISSING`, or use legal identifiers.
  The [withdrawn forms](docs/tolerances.md#withdrawn-in-300) cover type and pattern names, assignments,
  field access and method references, among other contexts.
- Update queries and tree walkers for `provides_module_directive` to read every implementation through
  `provider:`. The field is required and repeatable. The unfielded `identifier` and `scoped_identifier`
  implementation alternatives are removed from the schema. For `provides S with A, B;`, the first field
  lookup now returns `A`. Node kind and field names retain their spellings.
- Update Go dependencies and imports to `github.com/wotjr1649/tree-sitter-java/v3`, with the binding at
  `github.com/wotjr1649/tree-sitter-java/v3/bindings/go`.

### Changes

- **K33.** Parse `transitive` as the dependency name in `requires transitive;` and
  `requires static transitive;`, and as the first segment of a qualified dependency name.
  These forms use the existing `module` field with an `identifier` or `scoped_identifier`.
  Modifier positions and the public node schema are unchanged. Repeated modifiers retain the
  ordinary module-name tolerance, including `requires static static transitive;`.
  Reproduced in REVIEW-49. [JLS 25 §3.9](https://docs.oracle.com/javase/specs/jls/se25/html/jls-3.html#jls-3.9) ·
  [§7.7.1](https://docs.oracle.com/javase/specs/jls/se25/html/jls-7.html#jls-7.7.1)
- **Breaking change (Go).** For v3, the module path is `github.com/wotjr1649/tree-sitter-java/v3`. Update Go imports
  to `github.com/wotjr1649/tree-sitter-java/v3/bindings/go`.
- **Breaking change (K17)**. In a module directive such as `provides S with A, B;`, every service implementation
  now has the `provider` field, including a sole implementation. The first `provider` lookup returns `A`, and
  iterating the field yields `A, B` in source order. In `node-types.json`, `provider` is required and the unnamed
  `children` entry is removed from `provides_module_directive`.
  [JLS 25 §7.7.4](https://docs.oracle.com/javase/specs/jls/se25/html/jls-7.html#jls-7.7.4) ·
  [grammar-orchard PR #20](https://codeberg.org/grammar-orchard/tree-sitter-java-orchard/pulls/20)
- Document independent maintenance in [ADR-0002](docs/decisions/ADR-0002-independent-repository.md).
  The original tree-sitter/tree-sitter-java v0.23.5 grammar became this repository's v1.0.0.
  This repository fixes defects independently and ended upstream tracking and merges at v1.0.0.
  The ADR updates documentation only.
- **Breaking change (Phase 5).** Reserve all 51 Java keywords and the spellings `true`, `false` and `null`
  in identifier positions. Contextual keywords remain usable as identifiers, except `when` in the documented K25 and K32 limits. Unnamed lambda parameters
  keep their `identifier` nodes. The public node schema is unchanged by this change.
  [JLS 25 §§3.8–3.10](https://docs.oracle.com/javase/specs/jls/se25/html/jls-3.html#jls-3.8)

  The following 14 corpus inputs that javac rejects and that parsed without errors in 2.4.0 now produce errors.
  The [Phase 5 oracle cases](oracle/data/cases/phase5.jsonl) use the same inputs.

  1. Annotated multi-catch alternatives using `static` as a type (`expressions.txt`).
  2. Annotated `instanceof` patterns using `static` as a binding (`expressions.txt`).
  3. Arrow labels using `abstract` as a pattern type, record name or component binding (`k11-tolerances.txt`).
  4. Colon labels using `new` as a type-pattern binding (`k11-tolerances.txt`).
  5. A list of type patterns containing `Integer static` (`k11.txt`).
  6. A primitive pattern using `int instanceof` (`k11.txt`).
  7. A record component pattern using `R(int instanceof)` (`k11.txt`).
  8. Assignments using `_` as a name and `default` as a field name (`k12.txt`).
  9. A call argument with `(x) = _` and an assignment to `(obj.if)` (`k12.txt`).
  10. Qualified method references using `super` as the member name in `open.super::super` and `C.super::super` (`k20.txt`).
  11. Qualified method references using `_`, `int`, `true` or `class` as the member name (`k20.txt`).
  12. Qualified method references using `false`, `null` or `return` as the member name (`k20.txt`).
  13. Numeric spellings added by K6 with `.class` or `.if` read as field access (`literals.txt`).
  14. Numeric spellings already accepted in 2.1.0 with `.class` or `.if` read as field access (`literals.txt`).

  Existing oracle inputs also pin the following withdrawn forms.

  - [K11](oracle/data/cases/k11.jsonl) single and list patterns with an underscore type, an annotated or
    qualified `new` type, `List<null>`, or a component binding such as `R(int new)`.
  - [K12](oracle/data/cases/k12.jsonl) the unparenthesized call-argument and field-assignment controls
    `get().m(x = _)` and `obj.if = 1`.
  - [K20](oracle/data/cases/k20.jsonl) generic or annotated qualifiers before a `super` method reference,
    and repeated `super` qualifiers, including the `open` controls.
  - [K25](oracle/data/cases/k25.jsonl) `o instanceof super value`, where `super` previously parsed as a type name.

  Among 83,367 pinned Java files, this release reports errors in seven more OpenJDK files, all rejected
  by javac's parser. The example failure baseline rises from 183 to 190. See
  [withdrawn and retained tolerances](docs/tolerances.md#withdrawn-in-300).
- **K31.** `sealed` as an enum constant name no longer produces errors: `enum E { sealed }`, `sealed(1)`,
  `sealed { }` and `@Deprecated sealed`, with the same `enum_constant` tree as any other name (a `name: (identifier)`).
  Every other contextual keyword already parsed as an enum constant. javac accepts all of these (JLS 25
  [§3.9](https://docs.oracle.com/javase/specs/jls/se25/html/jls-3.html#jls-3.9) and
  [§8.9.1](https://docs.oracle.com/javase/specs/jls/se25/html/jls-8.html#jls-8.9.1)); the source report is REVIEW-49.
  `src/node-types.json` is unchanged. The name inherits the tolerance of an ordinary name: the grammar accepts
  modifiers before an enum constant, so `enum E { public sealed }` and `enum E { sealed sealed }` now parse
  without errors like `enum E { public A }` and `enum E { sealed A }` did (javac rejects all four).
- Parse `open`, `module`, and `with` as names of ordinary constructors and compact record constructors (K30, REVIEW-49).
  These names are `identifier` nodes in the `name` field of `constructor_declaration` or
  `compact_constructor_declaration`. The public node schema is unchanged.
  The names inherit ordinary-name tolerances for mismatched names, compact forms in class bodies, and
  constructor modifiers such as `static`, in anonymous class bodies and enum constant bodies.
  The names also work in local classes and records and in non-compact canonical record constructors.
  The [K30 oracle cases](oracle/data/cases/k30.jsonl) pin those forms.
  [JLS 25 §§3.8–3.9](https://docs.oracle.com/javase/specs/jls/se25/html/jls-3.html#jls-3.8) ·
  [§8.8](https://docs.oracle.com/javase/specs/jls/se25/html/jls-8.html#jls-8.8) ·
  [§8.10.4.2](https://docs.oracle.com/javase/specs/jls/se25/html/jls-8.html#jls-8.10.4.2)
- Document `when` as the name of a `for` variable (K32) as a known limit: `for (String when : a)`, `for (var when : a)`,
  `for (String when[] : a)` and `for (String when = "", x = ""; ;)`. Javac accepts these, and the grammar can report an
  error. The smallest correct candidate added 10.9% to `parser.c`. The cause it shares with K25: where the guard keyword
  `when` has any action, tree-sitter's keyword extraction picks the keyword over `identifier`, and reserved sets and
  lexical precedence cannot change that. Tested alternatives that addressed K25, K32 or both added 6.7% to
  22.9% to `parser.c`. Cheaper experiments did not fix the forms or failed the corpus. The grammar and
  parser are unchanged. See [known limits](docs/tolerances.md#known-limits).

## 2.4.0

Phase 3 adds a structural oracle and CI check that compare javac ASTs and tree-sitter trees over the same
UTF-8 byte ranges using the oracle cases, corpus and Phase 3 probes. This release includes grammar fixes
K16, K18–K23 and K26–K29 and records K24 and K25 as known limits. It uses the full K22 switch-arrow fix,
including cast and conditional labels with lambda results. K17, the `provides` provider field change, is
held for Phase 5, the reserved-words phase, pending a public-schema decision.

The review criterion adopted on 2026-11-19 allows a newly clean javac-rejected form when replacing the new
part with a valid counterpart produces a clean tree at the base. Corpus and oracle cases pin that behavior.
Under the owner's 2026-11-21 inheritance rule, a newly accepted name or keyword inherits every tolerance
of an ordinary name in the same syntactic position. Representative contexts and forms found in review are
pinned. If both the new form and its ordinary-name control errored at the base, the new form must keep
producing an error.

Known limits include K5 (annotations between array dimensions and the varargs ellipsis), NUL and Unicode
escapes outside literals, javac forms outside the JLS 25 grammar, K24 (remaining intersection-cast operands)
and K25 (pattern bindings named `when`). See [grammar tolerances and known limits](docs/tolerances.md).
The pinned example baseline has 183 paths: 144 javac-rejected, 29 accepted only at parse time, and 10 documented
limits.

Compared with 2.3.0, `parser.c` grows from 2,727,716 to 2,960,978 bytes (+233,262, +8.55%)
and the parser grows from 1,513 to 1,648 states (+135). The public node kinds and field names
stay the same. K20 adds `scoped_type_identifier` to the allowed children of `method_reference`.
- Add a CI-checked structural oracle for javac and tree-sitter ranges and node kinds, with Phase 3 probes and an
  exact baseline of known differences. This is a tooling change only.
- Parse a parenthesized name followed by `+` or `-` as the left operand of a `binary_expression` (K16,
  Phase 3 cast/additive probes). In `(n) + k * 3`, the multiplication is the right operand of the addition. Primitive
  casts such as `(int) -b`, ordinary reference casts and parenthesized lambda parameters keep their trees.
  `node-types.json` is unchanged; `docs/tolerances.md` gains a row for the existing `(@A Integer) -k` tolerance.
  [JLS 25 §§15.15–15.18](https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.15),
  [grammar-orchard issue #45](https://codeberg.org/grammar-orchard/tree-sitter-java-orchard/issues/45).
- Keep comment-like text inside text blocks in `multiline_string_fragment` nodes and preserve `escape_sequence`
  nodes (K18, JLS 25 §§3.7 and 3.10.6, grammar-orchard PR #41 and the Phase 3 `text-block-comments` report).
  A closing delimiter on the same line as `//` now closes the block. Comments outside the delimiters and within
  template interpolation expressions retain their roles. The node schema is unchanged. The existing text block
  tolerances also apply when `//` or `/*` text precedes the closing delimiter on the same line: a missing opening
  line terminator, illegal escapes such as `\q`, `\x41` and `\8`, illegal Unicode escapes such as `\u`, `\uuu041`
  and `\u{41}`, and template interpolation `\{x}` with or without a processor such as `RAW.`. Corpus and oracle
  cases record each form with a counterpart that writes the first slash as `\057` and parses at 2.3.0. Inputs that
  javac rejects and that parsed at 2.3.0 only because a comment swallowed a delimiter now produce errors, as in
  `"""<LF>/* x """ */ """` and `"""<LF>// a """ """<LF>"""`.
- Preserve a text-block line continuation as an `escape_sequence` spanning a raw backslash and the complete LF,
  CRLF, or CR terminator (K19, JLS 25 §§3.4 and 3.10.7).
  A paired backslash escape still leaves the following line terminator in the text block's content.
  Ordinary string literals now report a parse error for a raw backslash immediately followed by a line terminator.
  A backslash written as `\u005c` before a line terminator keeps its 2.3.0 tree in both kinds of literal.
  K19 leaves the generated public schema unchanged.
  [grammar-orchard PR #9](https://codeberg.org/grammar-orchard/tree-sitter-java-orchard/pulls/9)
- Represent `TypeName.super::m` and `TypeName.super::<T>m` with a named `super` child of `method_reference` (K20,
  JLS 25 §15.13, [grammar-orchard issue #50](https://codeberg.org/grammar-orchard/tree-sitter-java-orchard/issues/50)).
  The qualifier is a separate `identifier` or `scoped_type_identifier`. The qualifier, `super`, optional
  `type_arguments`, and member `identifier` have no fields on `method_reference`. `node-types.json` adds
  `scoped_type_identifier` to the allowed children of `method_reference`.
  The contextual keywords `open`, `module` and `with`, valid type names since K9, also work
  as the qualifier: `open.super::m` and `module.super::<String>id` now parse with an `identifier` qualifier and a
  named `super` instead of an `ERROR`. At the K20 merge, dotted types starting with these keywords
  still errored in `open.a.super::m` and `open.a x = null;`. K29 resolves both forms. The existing `C.super` tolerances also extend to
  `open.super::new` (rejected during full compilation) and `open.super::<>m` (rejected by javac's parser).
  REVIEW-39b pins four more
  forms that javac's parser rejects: the standalone statement `open.super::m;`, the wildcard `open.super::<?>m`,
  the constructor reference `open.super::<>new` and the member token in `open.super::super`. It also pins
  `open.super::m.f` and `open.super::m++`, which javac rejects during full compilation. Each counterpart with
  `C` already parsed without errors at `f1e4257`. REVIEW-39c pins six more forms that javac's parser rejects.
  The forms are `open.super::_`, `open.super::int`, `open.super::true`, `open.super::class`,
  `open.super::<? extends String>m` and the standalone statement `open.super::<String>m;`. The paired `C` forms
  already parsed without errors at `b28fed5` and `4a3678b`.
  As qualifiers of `super::`, `open`, `module` and `with` inherit every tolerance of the ordinary qualifier `C`
  at the same position. REVIEW-39d pins `open.super::false`, `open.super::null`, `open.super::return`,
  `open.super::<? super String>m`, `open.super::<String, ?>m` and the standalone statement `open.super::<String>new;`.
  All six paired forms with `C` parsed without errors at the PR base, `08c9b11`.
  Six inputs that javac's parser rejects and that parsed without errors at 2.3.0 now produce errors:
  `C.super x;`, `C.super x = null;` and `Names.J.super x = null;` as local declarations, the cast `(C.super) f`,
  `C.super[]::new` and `C.super<String>::bm`.
  [Documented tolerances](docs/tolerances.md)
- Bind postfix `++` and `--` inside casts and unary expressions (K21, JLS 25 §§15.14–15.16, Phase 3
  operator and cast probes and grammar-orchard PR #23). A cast such as `(int) n++` now has an
  `update_expression` as its `value`, including for reference casts. Direct postfix operands `n++` and `n--` after an intersection cast
  now parse cleanly as the cast's value, resolving those K24 cases. A unary
  expression such as `-n++` now has an `update_expression` as its `operand`. For `++a++` and `!a++`, which full javac
  compilation rejects, the trees now read as `++(a++)` and `!(a++)`. Standalone prefix updates and
  following additive operators keep their precedence. `node-types.json` is unchanged. `docs/tolerances.md` gains a row
  for the existing tolerances `(Integer) ++i`, `(Integer) --i`, `(n) ++ k;` and `(n) -- k;`, which javac rejects and
  K21 leaves unchanged.
- Keep the switch rule arrow outside the lambda result (K22). In
  `case KEY -> arg -> arg - 2`, the label holds `KEY` and the body holds the full lambda.
  A separate expression path for labels and guards also handles cast and conditional labels while
  preserving lambdas in delimited subexpressions such as method arguments. A sole named annotation
  argument such as `@A(x = n -> n)` retains the 2.3.0 `element_value_pair` tree. The public node
  schema is unchanged.
  [JLS 25 §14.11.1](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.11.1) ·
  [grammar-orchard PR #21](https://codeberg.org/grammar-orchard/tree-sitter-java-orchard/pulls/21).
- End a `line_comment` before CR, LF or CRLF (K23). Code after a lone CR now gets its own nodes, and a CRLF
  comment's range ends before the CR, consistent with LF: in files with CRLF line ends every line comment is one
  byte shorter and its text has no trailing CR. Code after a lone CR that was hidden in a comment now parses, so
  javac-rejected code there now errs, and existing tolerances such as an illegal string escape apply to it as after
  an LF (pinned with an LF control). `node-types.json` and the documented tolerances are unchanged.
  [JLS 25 §§3.4 and 3.7](https://docs.oracle.com/javase/specs/jls/se25/html/jls-3.html#jls-3.4),
  [grammar-orchard issue #42](https://codeberg.org/grammar-orchard/tree-sitter-java-orchard/issues/42).
- Document intersection casts followed by logical or bitwise complements, nested casts, or a switch
  expression as a known limit (K24). The oracle records the remaining errors, including a bitwise complement of a
  postfix update. The limits also record the direct prefix updates and signed operand that javac accepts outside the JLS grammar.
  See [known limits](docs/tolerances.md#known-limits) and
  [JLS 25 §15.16](https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.16).
- Document type-pattern bindings named `when` in switch labels and `instanceof` as a known limit (K25).
  Javac accepts these bindings, and the existing grammar can report an error. The smallest tested candidate
  that passed the corpus added 6.74% to `parser.c` and 84 parser states. The pinned examples contain no occurrence.
  The grammar and parser are unchanged. See [known limits](docs/tolerances.md#known-limits).
- Parse guarded empty record patterns as `switch_label` children of kind `pattern` holding a `record_pattern`,
  alongside a `guard`, in colon groups and arrow rules (K26, JLS 25 §14.11.1 and §14.30.1, Phase 3 examples
  report's `EmptyRecordGuard` reproducer). This also covers nested and qualified empty patterns and guarded pattern lists
  that start with an empty pattern, such as `case R(), S(), Box(_) when b:`. Unguarded empty patterns, constant labels and ordinary calls retain their trees.
  `node-types.json` and the accepted syntax are unchanged.
- Parse a statement that starts with `yield (`, such as `yield (n) + k * 3;` or `yield (n) - k;`, as a
  `yield_statement` whose value is the whole expression instead of an expression using the call `yield(n)` (K27,
  JLS 25 §14.21; an unqualified method named `yield` cannot be invoked, §3.8, REVIEW-33). As in javac, this also
  applies outside a switch, where javac then reports `no.switch.expression`. `yield ()`, `yield (x, n)`, qualified
  calls and the K12 unqualified-call tolerance keep their trees. The node schema is unchanged.
- Parse the contextual keywords `module`, `open`, `record`, `sealed`, `with` and `yield` as `identifier`
  children of `labeled_statement` (K28, REVIEW-38 and grammar-orchard PR #22). The same names already
  parse as `identifier` targets of `break_statement` and `continue_statement`. Switch blocks can contain
  labels such as `yield: yield 1;`. The generated node schema is unchanged. Contextual-keyword labels inherit
  every tolerance of an ordinary label (`L:`) in the same position. In methods, javac rejects labeled variable
  and type declarations, module, package and import declarations (such as `open: module m {}`),
  non-statement expressions, and unqualified `yield` calls. A label at compilation-unit level can also prefix declarations (such as
  `yield: class C {}`), loops and empty statements. REVIEW-41 pins these forms with ordinary-label controls that parsed cleanly at the base.
  REVIEW-41b adds a labeled variable declaration in an `if` branch and a package declaration under nested labels
  in a method. It also pins compilation-unit labels on `return`, `if`, `throw`, blocks, `switch`, `try`, assignments
  and `assert`, including a labeled `return` after a package declaration. All eleven `ordinary:` controls parsed cleanly
  at the K28 base. REVIEW-41c pins labeled variable declarations in `else` branches, `while` bodies and
  `switch` colon groups, a package declaration under an inner `yield:` label, and compilation-unit labels
  on `synchronized`, `break`, `do` and a binary expression. All eight `ordinary:` controls parsed cleanly
  at the PR base.
  [JLS 25 §7.3](https://docs.oracle.com/javase/specs/jls/se25/html/jls-7.html#jls-7.3) ·
  [JLS 25 §3.9](https://docs.oracle.com/javase/specs/jls/se25/html/jls-3.html#jls-3.9) ·
  [§14.7](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.7) ·
  [§14.15](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.15) ·
  [§14.16](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.16)
- Parse qualified types starting with `open`, `module`, or `with` (K29, K20 follow-up 3 report and
  [K29 oracle cases](oracle/data/cases/k29.jsonl)). A declaration such as `open.A x = null` gets a
  `scoped_type_identifier` in its `type` field. Qualified references such as `open.a.super::m` have a
  `scoped_type_identifier` qualifier and a separate named `super` child from K20 (REVIEW-45).
  Class literals such as `open.A.class` produce `class_literal` nodes. K29 leaves `node-types.json` unchanged.
  Existing ordinary-name tolerances extend to these prefixes in top-level declarations, empty type arguments,
  generic class literals, restricted type names, and type annotations with no applicable target.
  [JLS 25 §3.9](https://docs.oracle.com/javase/specs/jls/se25/html/jls-3.html#jls-3.9),
  [§4.3](https://docs.oracle.com/javase/specs/jls/se25/html/jls-4.html#jls-4.3),
  [§6.5](https://docs.oracle.com/javase/specs/jls/se25/html/jls-6.html#jls-6.5),
  [§15.8.2](https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.8.2),
  [§15.13](https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.13).

## 2.3.0

Phase 2 of the final-release plan: OpenJDK 25.0.5+8 as a second pinned example set, the Java 25 syntax fixes that
it and the backlog triage found (K9-K14), and CI guards for incremental parsing and parser size. No node kind or
field name is removed or renamed; `node-types.json` only widens (K12). With the OpenJDK set the examples baseline
first held 192 paths; it now holds 183, and each has a committed javac verdict: 144 files javac's parser rejects, 29
forms only javac's parser accepts (a full compile rejects them), and 10 documented limits. None is a defect.
[docs/tolerances.md](docs/tolerances.md) lists every form where the grammar and javac 25 disagree.

- Extend the Ubuntu CI examples to parse OpenJDK 25.0.5+8 sources and javac langtools tests at pinned commit
  `fda231468e56663992785ec199a6efb8eca3cc7a`. No grammar change.
  The CI artifact of failing examples now holds the list of paths instead of the source files.
- Record the pinned javac parse verdict, diagnostic codes and original file hash for each example baseline failure.
  CI checks the verdict file against the failure list and the pinned checkouts.
- Add the CI jobs `fuzz` (`tree-sitter fuzz` over the corpus, up to 3 random edits and 10 iterations per case, 120 s
  cap; after the edits it checks the incremental tree's sizes and changed ranges, and after undoing them that the
  incremental reparse equals the expected corpus tree) and
  `parser-cost` (`scripts/parser-cost.mjs --check`: `parser.c` bytes and `STATE_COUNT` must equal
  `test/parser-cost.json`). No grammar change.
- Document the [grammar tolerances and known limits](docs/tolerances.md), including forms accepted by
  javac's parser and rejected during full compilation.
- Parse `open`, `module`, and `with` as type names in local and array declarations, casts, and `instanceof` (JLS 25
  §3.8, reported in grammar-orchard issue #43). Generic locals such as `module<String> x = null;` now form a
  `local_variable_declaration` instead of an `expression_statement`, and `module.class` now forms a `class_literal`
  instead of a `field_access`. Module declarations and ordinary identifier expressions keep their trees. The parser
  accepts some forms that javac rejects, as with an ordinary type name at 2.2.0. At the top level this includes
  variable and method declarations, including forms with initializers, arrays, parameters or annotations and
  declarations after a module declaration. It also accepts variable declarations as a labeled statement or the
  single-statement body of `if` or `while`, empty type arguments in local declarations and constructor references,
  generic class literals such as `module<A>.class`, and `instanceof final T` without a variable name. In the tested
  type positions, `permits`, `record`, `sealed`, `var`, and `yield` keep their previous acceptance.
- Parse Unicode escapes with repeated `u` in string literals and text blocks and escapes where `\u005c` supplies the
  backslash before a matching quote, as in `"\u005c""` and `'\u005c''` (JLS 25 §3.3 and §3.10.7,
  tree-sitter-java issues #207 and #209, based on PR #210 by theawless). String and text block escape nodes now span
  the complete repeated-`u` escape, an encoded backslash with an escaped double quote, or a pair of encoded
  backslashes. Strings and text blocks parse an encoded backslash paired with a raw backslash both before the
  closing delimiter and within the literal body. Each backslash in a mixed pair has its own `escape_sequence` node,
  and ordinary characters after the pair form a `string_fragment` or `multiline_string_fragment`.
  In `"\u005c\{1}"`, a `string_fragment` for `{1}` replaces the previous `string_interpolation`.
  An encoded backslash before the only closing double quote or text block delimiter now leaves the literal
  unterminated. Repeated `u` inherits ordinary string tolerances for encoded quotes and line breaks, illegal
  escape tails, raw line breaks and string templates. In `"\uuu005cu0041"`, `u0041` is a string fragment, as in the
  previously accepted single-`u` spelling.
- Parse multiple type or record patterns in a single `case` label, with an optional trailing `when` guard (K11,
  JLS 25 §14.11.1). The `switch_label` has a `pattern` child for each alternative, in source order. Empty record
  pattern lists such as `case R(), S()` previously appeared as `method_invocation` children and now appear as
  `pattern` children holding `record_pattern`, including the same syntax with lowercase names. The
  `node-types.json` bytes and the node-kind and field names are unchanged. Single record patterns retain `when`
  as a component binding name, including before a guard. Typed `_` in later record patterns uses the same
  incremental parsing fix as K13 and keeps its visible `identifier` node. Lists inherit existing single-pattern
  tolerances for `var` or `_` as a type name, duplicate `final` even with an annotation, and empty type arguments.
  Some keywords can be names, including `abstract` in `case String _, abstract _` and `case String _, abstract(_)`.
  This includes simple, qualified, generic and array type names, type arguments, and bindings in type patterns
  and record components, including nested components. Examples include `@A new _`, `Outer.new _`, `List<null> _`,
  `Integer static`, `int instanceof` and `R(int new)`. Record patterns in either position also accept annotations
  inside their types, such as `G<@A ?> (_)` and `O.@A Inner<?> (_)`. javac's parser rejects these forms.
  Additional patterns and their record components reserve specific keywords and literals in positions previously
  disambiguated by the expression alternative. Named bindings and preview or invalid types can still be parsed
  where javac's later phases reject them. Mixing a constant with a type pattern, as in `case 1, Integer i`, still
  produces an error. The five OpenJDK example files fixed by K11 leave `test/examples/failures.txt`.
- Parse parenthesized assignment targets (K12, JLS 25 §§15.8.5 and 15.26), including `(x) = 1`, `((x)) += 7`,
  `(this.field) = x` and `(a[0]) <<= 1` in statements, `for` clauses and lambda bodies. The
  `assignment_expression.left` field holds a `parenthesized_expression` for each pair of parentheses. In
  `src/node-types.json`, `left` gains that type, and `parenthesized_expression.children` explicitly lists
  `array_access`, `field_access`, `identifier` and `parenthesized_expression` alongside the existing `expression`
  supertype. The compared error-free trees retain their structure and the OpenJDK examples list drops four
  paths. Several forms that javac rejects now parse with parenthesized assignment targets, as with ordinary
  values at 2.2.0. These include whole parenthesized assignments as statements, `for` initializers or updates, and
  switch statement arrow bodies. Statement expressions can also wrap the assignment in binary, unary, ternary or
  cast expressions, field or array accesses, or method references. The same applies to unary `for` initializers,
  ternary `for` updates, and binary, unary or ternary switch statement arrow bodies. Annotation values include
  unkeyed, keyed, nested, array (including mixed entries) and element `default` values. Identifier tolerances cover
  right-hand `_`, including in a conditional expression's middle arm and in call arguments, and the targets `(_)`,
  `(obj.default)`, `(obj.if)`, `(obj._)`, `(_.field)`, `(_[0])` and `(a[_])`. A switch block can also contain an
  unqualified `yield()` call alongside a `yield` of the assignment. Corpus and oracle cases record these forms with
  controls that already parse at 2.2.0.
- Fix an incremental parse failure in typed unnamed record components such as `Point(int _, var _, _)` (K13).
  Typed `_` keeps its visible `identifier` node and uses `underscore_pattern` as its underlying grammar symbol.
  Bare `_` still exposes `underscore_pattern`. `node-types.json` is byte-identical, and the pinned example trees are
  unchanged.
- Fix incremental parsing of typed unnamed bindings in switch and `instanceof` type patterns (K14).
  The binding shares the `underscore_pattern` token and keeps its visible `identifier` node. The node schema is
  unchanged.

- Set `tree-sitter.json` `metadata.version` and the package manifests to 2.3.0 (the generated `parser.c` embeds it).
- Review criterion used in this release: a javac-rejected input that newly parses cleanly is kept, and pinned by
  corpus and oracle cases, when the same shape with the newly accepted part replaced by a valid value already parsed
  cleanly at 2.2.0 (existing tolerance). The entries above name each such case. Any other javac-rejected input that
  erred at 2.2.0 keeps erring; keywords read as identifiers are left for the reserved-words release. A defect is a
  construct whose own reproducer passes a full `javac --release 25` compile and is derivable from the JLS 25
  grammar (owner decision 2026-11-20): forms that javac's parser accepts but a full compile rejects are not defects
  and the grammar may stay stricter, and forms javac accepts outside the JLS 25 grammar are documented limits.
- Known limitations:
  - The two K5 forms with annotated dimensions before an annotated `...` (`int @A [] @B ... xs`) still contain ERROR
    and remain the oracle's expected failures.
  - A raw NUL outside any literal (`int x<NUL>y`) still errs, although javac accepts it.
  - Unicode escapes outside literals: javac translates unicode escapes (`\uXXXX`) before it splits the source into
    tokens, so an escape outside a string or char literal can form an identifier, a keyword, a separator, a comment
    delimiter or a line end (`int \u0061lpha;`). The grammar reads such escapes only inside literals; elsewhere
    they give ERROR, or, inside a comment, a token boundary that differs from javac's (`// \u000A int f;` stays one
    `line_comment`) (grammar-orchard issue #51). See the
    [pinned Unicode cases](docs/tolerances.md#unicode-escapes-outside-literals).
  - javac 25 accepts some forms that the JLS 25 grammar does not derive, and the grammar keeps erring on them:
    `o instanceof R(final _, int _)`, `case final _ ->` and `case @A _ ->` (JLS 25 §14.30.1: the match-all pattern
    is a bare `_`), and `java.util.@A Arrays.sort(a)` (§15.12 writes the qualifier as a TypeName).

## 2.2.0

More Java 25 syntax fixes found through the javac oracle and the pinned examples: numeric literals (K6), annotation
positions (K7) and a raw NUL inside literals (K8). No node kind or field name is removed or renamed;
`node-types.json` only widens (K7). Every pinned example file that javac accepts now parses without errors: the 6
remaining baseline paths are Maven archetype templates (`package ${package};`) that javac also rejects.

- Parse decimal floating point literals whose digits start with a zero followed by more digits, such as `00d`,
  `01d`, `00f`, `01e1` and `08d` (JLS 25 §3.10.2: the digits before an exponent or a type suffix may have leading
  zeros and are not octal). They used to split into an `octal_integer_literal` or `decimal_integer_literal` and an
  ERROR. They are now one `decimal_floating_point_literal`, like `0d` and `00.5`. Integer literals such as `00`,
  `007` and `08` keep their trees.
- Accept one or more underscores between digits in every numeric literal (JLS 25 §3.10.1-2; tree-sitter-java issue
  #227): decimal, octal, hex and binary integers (`1__0`, `0_7`, `0__7`, `0x1__F`, `0b1__0`) and decimal and hex
  floating point literals (`1__0.5`, `1e1__0`, `0x1__F.8p1`). A hex floating point exponent may start with zeros
  (`0x1p03`, `0x1p0_3`). These inputs used to contain ERROR. Underscores at the start or end of the digits, next to
  the point, a prefix, an exponent marker or a suffix still give ERROR (`1_`, `0x_1`, `1._5`, `1_.5`, `0_x1`, `1e_5`,
  `1_L`), as javac rejects them.
  The non-Java `0o`/`0O` octal prefix keeps the single-underscore rule it had (`0o1__7` still gives ERROR).
  The grammar keeps parsing hex floating point literals without a `p` exponent, which javac rejects, as it did for
  `0x5.4` and `0x1_F.8`. They now also take runs of underscores: `0x1__F.8`, `0x.8__8`, `0x1__F.` and `0x1__F.f` parse
  as one `hex_floating_point_literal` without ERROR. Hex digits directly followed by a point therefore still form
  such a literal, so `0x1__F.foo()` gives ERROR as `0x1F.foo()` does, while `0x1__F .foo()` and
  `(0x1__F).toString()` parse as calls.
  After a digit token that is newly accepted, member access keeps the existing tolerance for keywords as field
  names, as at v2.1.0: `0x1__F .class` and `1__0 .class` parse as `field_access` like `0x1F .class`, although javac
  rejects them.
- The two entries above change no node kind or field, and `node-types.json` is unchanged. Inputs that parsed without
  errors keep their trees. The pinned example file that failed on `00d` now parses, so `test/examples/failures.txt`
  drops it (7 to 6 paths, after K8).
- Accept a raw NUL byte (U+0000) inside string literals, text blocks and char literals, as javac's parser does. The
  generator renders a negated character class such as `[^"\\]` without NUL, so `"a<NUL>b"`, `"""…<NUL>…"""` and
  `'<NUL>'` used to produce an ERROR. `string_fragment`, `multiline_string_fragment` and `character_literal` now
  include NUL; no node kind or field changes and a fragment stays one node. Inputs without NUL keep their trees. A char
  literal accepts exactly one NUL and nothing else (`'<NUL>a'` and `'<NUL><NUL>'` stay ERROR); the grammar still
  tolerates `'ab'` as before. NUL in a string or text block follows the tolerance the grammar already had without NUL: a
  raw CR or LF in an ordinary string (also as `\<newline>`), text on the opening line of a text block and an invalid
  escape sequence such as `\q` parse cleanly with or without a NUL, although javac rejects all three. The same holds
  for string templates (`STR."a<NUL>\{x}b"`): the grammar keeps its existing template rule, which javac 25 rejects
  with or without a NUL. An unterminated
  string, text block or char literal that holds a NUL still contains an ERROR. Two pinned example files
  that failed on this (`MultiValueArrayOrderInlineNullBinaryDocValuesReaderTests.java`,
  `CsvRecordTokenizerTests.java`) now parse, so `test/examples/failures.txt` drops them (9 to 7 paths).
- Parse annotations in three more positions (K7). No node kind or field is removed or renamed; `src/node-types.json`
  gains two child types: `catch_type` takes `_type` instead of `_unannotated_type`, and `instanceof_expression` takes
  an optional `modifiers` child.
  - Annotated alternatives of a multi-catch, as in `catch (T1 | @A T2 e)` (JLS 25 §14.20; tree-sitter-java issue
    #208): every alternative after `|` may be an `annotated_type`. Annotations before the first alternative stay in
    the parameter's `modifiers`, as before. The idea is from tree-sitter-java PR #206 (by theawless).
  - An annotated receiver parameter without a qualifier, `void m(@A Inner this)` (JLS 25 §8.4; issue #234), used to
    parse cleanly as a `formal_parameter` whose name was an `identifier` spelled `this`. It is now a
    `receiver_parameter`, like the unannotated and the qualified forms. Its `this` is now captured as
    `@variable.builtin` instead of `@variable` in `queries/highlights.scm`. The receiver also wins in other
    lists that share `formal_parameters`: `(@A T this) -> 0` and `record R(@A T this) {}`, which javac rejects, also give a `receiver_parameter`
    through the shared `formal_parameters`, and an unannotated `(T this) -> 0` already did. This existing tolerance
    is unchanged. Other error-free trees change only as the next two bullets say.
  - Annotations before `final` in an `instanceof` type pattern, `o instanceof @A final String s` (JLS 25 §14.30.1):
    the annotations and `final` form a `modifiers` child, as in a `type_pattern` (K4). `instanceof final T x` keeps
    its anonymous `final` token and `instanceof final @A T x` its `annotated_type`. Two invalid inputs that used to
    parse cleanly by reading `final` as a type name, `o instanceof @A final String` and `o instanceof @A final`, now
    contain MISSING or ERROR; javac rejects both. The modifiers allow one `final` and any annotations around it, so
    `o instanceof @A final final T x` is an error, as it is without the annotation (javac: `repeated.modifier`).
  - `final` and `this` are reserved words (`reserved.global` in `grammar.js`): the lexer no longer falls back to an
    identifier for them where the parser state cannot use the keyword. Before this, `catch (T1 | @A final e)`,
    `catch (T1 | @A T2 this)` and `o instanceof @A final T this` parsed cleanly with `final` as a type name or `this`
    as a variable name; they now contain ERROR, as at the base. Inputs that javac rejects and that parsed cleanly
    before also contain ERROR now, for example `catch (T1 | final e)`, `o instanceof final T this`,
    `o instanceof @A T this`, `void m(@A Inner this, @B Inner this)` and `int this = 1;`. Against the base, the 63,832
    files of the pinned examples and every other corpus and oracle input keep their trees. Still read cleanly although
    javac rejects them: `o instanceof @A final var x`, like `o instanceof final var x` before, because `var` is a
    valid name in a qualified type. Likewise `catch (T1 | @A static e)` and `o instanceof @A final T static`, which javac
    rejects, parse cleanly with `static` read as a type name and as a variable name, as `catch (@A T1 | static e)` and
    `o instanceof final @A T static` already do at 2.1.0.

- Set `tree-sitter.json` `metadata.version` and the package manifests to 2.2.0 (the generated `parser.c` embeds it).
- Review criterion used in this release: a javac-rejected input that newly parses cleanly is kept, and pinned by
  corpus and oracle cases, when the same shape with the newly accepted part replaced by a valid value already parsed
  cleanly at 2.1.0 (existing tolerance). The entries above name each such case. Keywords read as identifiers in such
  positions are left for a later release.
- Known limitations:
  - The 2.1.0 limitation on a raw NUL inside a string literal is resolved (K8).
  - The two K5 forms with annotated dimensions before an annotated `...` (`int @A [] @B ... xs`) still contain ERROR
    and remain the oracle's expected failures.
  - A raw NUL outside any literal (`int x<NUL>y`) still errs, although javac accepts it.

## 2.1.0

More Java 25 syntax fixes found through the javac oracle and the pinned examples (K4, K5). Node kinds and field
names are unchanged; `node-types.json` only gains child types (K4). Some trees change, as described below.

- CI parses the six example repositories once on Ubuntu at pinned commits and fails when the failing paths differ
  from `test/examples/failures.txt` (a new failure or a baseline entry that now parses). It replaced the unpinned,
  non-blocking example step on all three OS (#13).
- Add `scripts/tree-compare.mjs`, a full-tree comparison of two parser builds over a file list that runs in batches
  of 100 files per child process by default (at most 500) with a memory cap that the child checks after every file and
  the parent watches while the child runs (`oracle/README.md`). No grammar or parser change.
- Parse qualified record patterns and `final` or annotated type patterns (K4, JLS 25 §14.30.1). A `record_pattern`
  may now name its type with a `scoped_type_identifier` (`o instanceof a.b.R(int x)`, `case Outer.Box(Outer.Point(var
  x, var y))`). A `type_pattern` in a `case` label and a `record_pattern_component` take an optional `modifiers` child
  holding only `final` and annotations, the variable modifiers that JLS 25 §4.12.4 allows there (`case final String
  s`, `case @A final a.b.C c`, `R(final var x, @A String s)`). No node kind or field is removed or renamed. `src/node-types.json` gains three
  child types: `scoped_type_identifier` under `record_pattern`, and `modifiers` under `type_pattern` and
  `record_pattern_component`. Inputs that parsed without errors keep their trees, with one exception: a qualified record
  pattern with an empty component list or only `_`, such as `case T.R() -> 1;` or `case T.R(_) -> 1;`, used to
  parse cleanly as a `method_invocation` and is now a `pattern` holding a `record_pattern`, as javac's parser reads
  it. The call captures on them go away: `@function.method` in `queries/highlights.scm` and `@reference.call`
  in `queries/tags.scm`; `T` and `R` are captured as `@type` instead. Inputs with these patterns that used to contain ERROR or MISSING now parse cleanly. `instanceof final T x` keeps its anonymous `final` token. Other
  modifier keywords are not accepted there (`case static String s` contains ERROR, as before), so a constant
  subtraction such as `case non-sealed -> 1` keeps its `binary_expression` tree. Two invalid
  inputs that used to parse cleanly by reading `final` as a type name, `case final s` and `case final String`, now
  contain MISSING. The expected-failure set is now empty. The 13 pinned example files that failed on qualified
  record patterns now parse, so `test/examples/failures.txt` drops them (36 to 23 paths). Upstream tree-sitter-java issue #229 and PRs #230 (by
  DragonAxe), #231 (by akd-devvine) and #232 (by mihailkirov) proposed the same two changes.
- Parse annotations before the `...` of a variable arity parameter, as in `Object @Nullable ... args` (JLS 25
  §8.4.1; tree-sitter-java issue #205), in methods, constructors, record components and lambda parameters. The
  annotations are children of `spread_parameter` before the anonymous `...` token, like the annotations after it.
  Only `spread_parameter` changes: `dimensions` is as in 2.0.0 and K5 adds no conflict or GLR split, so inputs that
  parsed without errors keep their trees (an array type with nine annotated dimensions keeps one flat `dimensions`;
  a corpus case fixes it). No node kind or field changes and `node-types.json` is unchanged. Known limit: an
  annotation right after an array dimension still starts another dimension, so `int @A [] @B ... xs` and
  `int @A [] @B @C [] [] @D @E ... r` contain ERROR as in 2.0.0, although javac accepts them; the oracle lists them
  as expected failures (`k5/v04-after-dimensions`, `k5/v05-many-dimensions`). Annotations after `...`
  (`int... @Foo x`) are still accepted, although javac rejects them. The 14 pinned example files that failed on
  annotations before `...` now parse, so `test/examples/failures.txt` drops them (23 to 9 paths).

- Set `tree-sitter.json` `metadata.version` and the package manifests to 2.1.0 (the generated `parser.c` embeds it).
- Known limitations:
  - A raw NUL byte (U+0000) inside a string literal makes the literal fail to parse (2 pinned example files): the
    current string rules exclude NUL, as the tree-sitter generator 0.27.2 renders negated character classes without
    it. An explicit NUL alternative in the grammar fixes this; it is planned for the next release.
  - The pinned examples baseline now holds 9 paths: 6 Maven archetype templates (`package ${package};`, which javac
    also rejects), 2 files with a raw NUL in a string, and 1 file with `00d`; the last three are planned for the next release.

## 2.0.0

First release with the owner's grammar fixes: Java 25 syntax (K1-K3). The 1.x line is the upstream v0.23.5
baseline; 2.x carries this repository's fixes (ADR-0001, amendment 2026-11-19). Node kinds and field names are
unchanged, but some trees change (K2, K3 below), which can affect consumers of named children and queries.

- Parse `import module` declarations (JEP 511, JLS 25 §7.5.5) as an `import_declaration` with an anonymous
  `module` token. No node kind or field changes. Inputs that parsed without errors keep their trees; inputs
  with `import module` that used to contain ERROR now parse cleanly. `module` as an ordinary name keeps its
  `identifier` tree.
- Add a javac parse-only oracle (Eclipse Temurin 25.0.5+8, `--release 25`, preview off) with committed
  cases, verdicts and a tree-sitter API replay (`oracle/`, `scripts/oracle-replay.mjs`). Known baseline mismatches
  are an expected-failure set that each fix removes (`oracle/README.md`). No grammar or `src/` change.
- Add a node kind and field snapshot (`test/node-kinds.txt`, `scripts/generate-node-kinds.mjs --check`) and a
  parser cost script (`scripts/parser-cost.mjs`).
- Add the `oracle-replay` and `oracle-javac` jobs to `ci.yml`.
- Parse statements before `super(...)` and `this(...)` in a constructor body (JEP 513, JLS 25 §8.8.7). The call
  stays an `explicit_constructor_invocation`, also when qualified (`outer.super(...)`) or generic (`<T>this(...)`).
  As in javac's parser, more than one invocation in a body is not a syntax error. No node kind or field changes.
  Inputs that parsed without errors keep their trees, with one exception: a qualified generic call after a
  statement, such as `outer.<T>super(n);`, used to parse cleanly as a `method_invocation` named `super` and is now
  an `explicit_constructor_invocation`. Constructor bodies with statements before the invocation that used to
  contain ERROR or MISSING now parse cleanly. The `repeat(choice(...))` form matches orchard's Java grammar.
- Parse `default` in a `case` label list, as in `case null, default` (JLS 25 §14.11.1), as the anonymous
  `default` token of `switch_label` instead of an `identifier`. No node kind or field changes. Trees change only
  where a `case` label list held `default` as an `identifier`: `default` is a reserved keyword, so no valid
  program names it. The grammar accepts `default` in any position of the list. This is wider than javac's parser,
  which accepts labels after `null, default` (`case null, default, 1` is rejected only in attribution) but rejects
  `case default` and `case 1, default`. Invalid inputs that used `default` as an expression, such as
  `case default + 1 ->`, may now get a different error-recovery tree with ERROR where they used to parse cleanly.
- The Go module path is now `github.com/wotjr1649/tree-sitter-java/v2`, as Go requires for v2 releases. Import the
  binding from `github.com/wotjr1649/tree-sitter-java/v2/bindings/go`.
- Set `tree-sitter.json` `metadata.version` and the package manifests to 2.0.0. CLI 0.27.2 embeds the metadata
  version in `src/parser.c`, so the generated parser differs from 1.0.0 in that field too.
- Known open item: two inputs that javac accepts still parse with errors (a qualified record pattern and
  `case final String s`, K4). They stay in `oracle/data/expected-failures.json` until their scope is decided.

## 1.0.0

- Establish the independent Java grammar baseline from upstream v0.23.5.
- Import the Go binding from `github.com/wotjr1649/tree-sitter-java/bindings/go`.
- Resolve the Swift test dependency from `tree-sitter/swift-tree-sitter` in the
  range `>=0.25.0, <0.26.0`.
- Set the Python wheel tag to `cp310-abi3` for CPython.
- Retain `tree-sitter.json` metadata at 0.23.5 to preserve the generated
  parser bytes. The first grammar behaviour change will use its release version.
- Remove the automated GitHub Release and registry publishing workflow and the
  upstream npm maintainer list.
- Use ABI 15 and set binding runtime lower bounds in the 0.25 line. The Go binding
  requires Go 1.23 or newer. The Python binding requires Python 3.10 or newer.
