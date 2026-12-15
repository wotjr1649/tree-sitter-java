# Java grammar tolerances and known limits

This document describes the v3.1.0 grammar. The only grammar change since v3.0.3 is `@ interface` with whitespace or comments between the two tokens (K35).
The two pinned forms withdrawn in 3.0.1 were spot-checked with the v3.0.2 parser.
Phase 5 and K30–K33 rows were spot-checked with the v3.0.0 parser. The Phase 3 rows were rechecked
with the v2.4.0 parser.
Javac verdicts use Eclipse Temurin 25.0.5+8 with `--release 25` and preview disabled.
An error-free tree has no `ERROR` or `MISSING` nodes. Javac diagnostics come from `JavacTask.parse()` unless a
row calls out full compilation. The diagnostic column omits the common `compiler.err.` prefix and lists the
distinct codes across the examples in a row.

`<NUL>`, `<CR>` and `<LF>` stand for the corresponding raw characters. Backslashes in other examples are literal.
Oracle IDs refer to the [oracle cases](../oracle/data/cases). Corpus filenames refer to [the grammar corpus](../test/corpus).
OpenJDK paths are relative to the [pinned langtools corpus][openjdk]. The examples shown here are independently written.

The release column names the release that introduced or recorded the behavior. “Phase 2 (2.2.0)” marks
forms recorded during the OpenJDK survey against the 2.2.0 parser. See [Withdrawn in 3.0.0](#withdrawn-in-300)
for the reserved-word changes and [Withdrawn in 3.0.1](#withdrawn-in-301) for the signed-operand cast changes.
Rows marked “Kept in Phase 5” cover
restricted type names and `_` declarations that javac rejects and that were absent from valid code in the pinned examples.
Tightening those individual positions would add grammar constraints without correcting a tree found in valid code.

[openjdk]: https://github.com/openjdk/jdk25u/tree/fda231468e56663992785ec199a6efb8eca3cc7a/test/langtools/tools/javac

## Accepted although javac rejects

K fixes retain a newly clean variant when replacing the newly supported part with an ordinary valid value
already gave a clean tree. For example, K6 extends `0x1F .class` to `0x1__F .class`.

The OpenJDK survey found 67 rejected-but-clean files with 41 different javac error codes. The table groups
their 55 independent reproductions with the cases from the grammar and oracle. “(K11)” is relative
to the `cfd7977` baseline. The list extensions were checked at PR head `ef2115e` and merged as `912d6e0`.
The listed single-pattern controls already parse at the baseline.
[PR #25](https://github.com/wotjr1649/tree-sitter-java/pull/25) · [K11 oracle][k11-oracle] · [K11 tolerances corpus][k11-corpus]

K13 and K14 fixed incremental parsing. “(K14)” was the status at the `cfd7977` baseline.
K14 merged as `8ffd7d0`.
The rows citing those reviews record existing fresh-parse behavior.
[PR #27](https://github.com/wotjr1649/tree-sitter-java/pull/27) · [PR #29](https://github.com/wotjr1649/tree-sitter-java/pull/29) · [K14 corpus][k14-corpus]

[k11-oracle]: https://github.com/wotjr1649/tree-sitter-java/blob/ef2115eb59f55c0c16fcfa5d2e825693fbc8d79d/oracle/data/cases/k11.jsonl
[k11-corpus]: https://github.com/wotjr1649/tree-sitter-java/blob/ef2115eb59f55c0c16fcfa5d2e825693fbc8d79d/test/corpus/k11-tolerances.txt
[k14-corpus]: https://github.com/wotjr1649/tree-sitter-java/blob/8ffd7d05569d63180a66c9e0d001d377fc708609/test/corpus/k14-unnamed-type-patterns.txt
[k12-oracle]: https://github.com/wotjr1649/tree-sitter-java/blob/912d6e0726087e13297597213c3dbdd33098aa23/oracle/data/cases/k12.jsonl

| Java form | javac diagnostic code(s) | Oracle or corpus case | Release | Note |
| --- | --- | --- | --- | --- |
| `import Item;` | `expected` | OpenJDK `ImportUnnamed/foo/A.java` | Phase 2 (2.2.0) | The import target needs a qualified name. |
| `interface I { int first = 1, second; }` | `expected` | OpenJDK `InterfaceFieldParsing_1.java` | Phase 2 (2.2.0) | An interface field requires an initializer. |
| `owner.new Outer.Inner()` | `expected` | OpenJDK `QualifiedAccess/QualifiedAccess_4.java` | Phase 2 (2.2.0) | A qualified class instance creation takes a simple inner type name. |
| `void[] field;`<br>`void[] m(void[][] x)` | `expected`, `invalid.meth.decl.ret.type.req`, `expected3` | OpenJDK `VoidArray.java` | Phase 2 (2.2.0) | The grammar treats void like the other types here. |
| `import a.B;; <LF> import c.D;` | `extraneous.semicolon` | OpenJDK `diags/examples/ExtraImportSemicolonError.java` | Phase 2 (2.2.0) | Older javac source levels accepted this with a warning. |
| `package p; <LF> void main() {}` | `implicit.class.should.not.have.package.declaration` | OpenJDK `diags/examples/ImplicitClassHasPackage.java` | Phase 2 (2.2.0) | An implicitly declared class cannot declare a package. |
| `class C permits Child {}` | `invalid.permits.clause` | OpenJDK `diags/examples/PermitsInNoSealedClass.java` | Phase 2 (2.2.0) | The grammar accepts the clause on a class without sealed. |
| `class C { Other() {} }` | `invalid.meth.decl.ret.type.req` | OpenJDK `diags/examples/InvalidMethodDecl.java` | Phase 2 (2.2.0) | The grammar recognizes a constructor without checking its name against the class. |
| `class Different { module() {} }`<br>`record Different() { module {} }`<br>`class Different { module {} }`<br>`Object o = new Object() { module() {} };`<br>`enum E { A { module() {} } }` | `invalid.meth.decl.ret.type.req`, `expected` | [K30 oracle](../oracle/data/cases/k30.jsonl), `k30/mismatch-*`, `k30/record-mismatch-*`, `k30/class-compact-*`, `k30/anonymous-*`, `k30/enum-body-*`<br>[K30 corpus](../test/corpus/k30.txt) | 3.0.0 (K30, REVIEW-49) | Contextual constructor names inherit the ordinary-name tolerances for a name different from the enclosing type (an anonymous class body or an enum constant body has no type name) and for the compact form in a class body. |
| `class module { static module() {} }`<br>`record open() { static open {} }` | `mod.not.allowed.here` | [K30 oracle](../oracle/data/cases/k30.jsonl), `k30/modifier-*`, `k30/compact-modifier-*`<br>[K30 corpus](../test/corpus/k30.txt) | 3.0.0 (K30, REVIEW-49) | Full compile. The contextual name inherits the ordinary constructor's modifier tolerance, also on a compact constructor. |
| `static class C {}`<br>`sealed class C {} (in a method)` | `illegal.start.of.expr`, `class.method.or.field.expected`, `sealed.or.non.sealed.local.classes.not.allowed` | OpenJDK `generics/typevars/5060485/Compatibility02.java`, `diags/examples/SealedNotAllowedInLocalClass.java` | Phase 2 (2.2.0) | The grammar accepts these modifiers on local classes. |
| `public public void m() {}` | `repeated.modifier` | OpenJDK `defaultMethods/private/Private09.java` | Phase 2 (2.2.0) | Repeated modifiers can parse cleanly. |
| `record R() { int n = 1; }`<br>`record R() { { m(); } }` | `record.cannot.declare.instance.fields`, `instance.initializer.not.allowed.in.records` | OpenJDK `diags/examples/RecordsCanNotDeclareInstanceFields.java`, `diags/examples/InstanceInitializersNotAllowedInRecords.java` | Phase 2 (2.2.0) | Both record bodies parse cleanly. |
| `record R(final int n) {}`<br>`record R(int a[]) {}` | `record.cant.declare.field.modifiers`, `record.component.and.old.array.syntax` | OpenJDK `diags/examples/RecordsCantDeclareComponentModifiers.java`, `diags/examples/RecordsComponentsCanNotDeclareCStyleArrays.java` | Phase 2 (2.2.0) | The grammar shares parameter syntax with record components. |
| `void m(long... values[]) {}` | `varargs.and.old.array.syntax` | OpenJDK `diags/examples/VarargsAndOldArraySyntax.java` | Phase 2 (2.2.0) | Array brackets follow the varargs parameter name. |
| `void m(long... a, long b) {}` | `varargs.must.be.last` | OpenJDK `diags/examples/VarargsMustBeLast.java` | 2.1.0 (K5) for the annotated variant | Also accepts Object @A ... a, int b (k5/x04-not-last). |
| `if (b) class C {}` | `class.not.allowed` | OpenJDK `diags/examples/NotAllowedClass.java` | Phase 2 (2.2.0) | A class declaration parses as the single body. |
| `label: int n = 0;`<br>`if (b) int n = 1;` | `variable.not.allowed` | OpenJDK `LabeledDeclaration.java`, `diags/examples/NotAllowedVariable.java` | 2.3.0 (K9) for contextual types | K9 also records if (b) module x = null; and while (b) module x = null;. |
| `yield: int n = 0;`<br>`yield: class Inner {}`<br>`yield: 7;`<br>`with: n + 1;`<br>`yield: yield(0, 3);` | `variable.not.allowed`, `class.not.allowed`, `not.stmt`, `invalid.yield` | [K28 oracle](../oracle/data/cases/k28.jsonl), `k28/*-labeled-*`<br>[K28 corpus](../test/corpus/k28.txt) | 2.4.0 (K28) | Contextual-keyword labels inherit every tolerance of an ordinary label (`L:`) in the same position. Forms whose ordinary-label controls produce errors at the PR base must continue to produce errors.<br><br>The contextual keywords are valid labels under JLS 25 §14.7. REVIEW-41 also pins generic local declarations and local declarations of type `module` with these labels. |
| `open: module m {}`<br>`open: package p;`<br>`open: import java.util.List;` (in a method) | `expected`, `variable.not.allowed`, `illegal.start.of.expr`, `not.stmt` | [K28 oracle](../oracle/data/cases/k28.jsonl), `k28/review-41-*`<br>[K28 corpus](../test/corpus/k28.txt) | 2.4.0 (K28, REVIEW-41) | Module, package and import declarations can be the body of a label in a method. The probes include open and annotated module declarations, annotated packages, and static and single-module imports. The same body already parsed cleanly with `ordinary:`. |
| `sealed: interface I {}`<br>`record: record R() {}`<br>`yield: enum E { A }`<br>`yield: @interface A {}`<br>`sealed: non-sealed class X {}` (in a method) | `class.not.allowed`, `sealed.or.non.sealed.local.classes.not.allowed` | [K28 oracle](../oracle/data/cases/k28.jsonl), `k28/review-41-*`<br>[K28 corpus](../test/corpus/k28.txt) | 2.4.0 (K28, REVIEW-41) | Type declarations can be the body of a label in a method, including annotated classes and sealed or non-sealed classes and interfaces. The same body already parsed cleanly with `ordinary:`. |
| `enum E { public A }`<br>`enum E { sealed A }`<br>`enum E { public sealed }`<br>`enum E { sealed sealed }` | `enum.constant.expected`, `expected`, `expected3`, `restricted.type.not.allowed.here` | [K31 oracle](../oracle/data/cases/k31.jsonl), `k31/*-then-*`<br>[K31 corpus](../test/corpus/k31.txt) | 3.0.0 (K31) | An enum constant can have modifiers in the grammar, while javac allows only annotations. `public A` and `sealed A` parsed cleanly before K31; the name `sealed` inherits that tolerance. |
| `yield: class C {}`<br>`yield: module m {}`<br>`module: while (true) break;`<br>`open: ;` (at compilation-unit level) | `class.method.or.field.expected`, `expected`, `expected.module` | [K28 oracle](../oracle/data/cases/k28.jsonl), `k28/review-41-*`<br>[K28 corpus](../test/corpus/k28.txt) | 2.4.0 (K28, REVIEW-41) | A label can prefix variable, type, module, package, and import declarations, a loop, or an empty statement at compilation-unit level. The same body already parsed cleanly with `ordinary:`. |
| `if (b) yield: int x = 0; else --n;`<br>`yield: second: package p;` (in a method) | `variable.not.allowed`, `illegal.start.of.expr`, `not.stmt` | [K28 oracle](../oracle/data/cases/k28.jsonl), `k28/review-41b-invalid-*`<br>[K28 corpus](../test/corpus/k28.txt) | 2.4.0 (K28, REVIEW-41b) | The variable declaration is the body of the label in the `if` consequence. The package declaration is the body of the inner label. Both parsed cleanly at the K28 base with `ordinary:` in place of `yield:`. |
| `yield: return;`<br>`yield: if (true) {}`<br>`yield: throw new RuntimeException();`<br>`yield: {}`<br>`yield: switch (1) { default: break; }`<br>`yield: try {} finally {}`<br>`yield: n = 1;`<br>`yield: assert true;`<br>`package p;` followed by `yield: return;` (at compilation-unit level) | `class.method.or.field.expected`, `expected4` | [K28 oracle](../oracle/data/cases/k28.jsonl), `k28/review-41b-top-*`<br>[K28 corpus](../test/corpus/k28.txt) | 2.4.0 (K28, REVIEW-41b) | All nine forms parsed cleanly at the K28 base with `ordinary:`. A compilation unit has no production for labeled statements. [JLS 25 §7.3](https://docs.oracle.com/javase/specs/jls/se25/html/jls-7.html#jls-7.3) |
| `if (b) --n; else yield: int x = 0;`<br>`while (b) yield: int x = 0;`<br>`outer: yield: package p;`<br>`switch (n) { default: yield: int x = 0; }` (in a method) | `variable.not.allowed`, `illegal.start.of.expr`, `not.stmt` | [K28 oracle](../oracle/data/cases/k28.jsonl), `k28/review-41c-*`<br>[K28 corpus](../test/corpus/k28.txt) | 2.4.0 (K28, REVIEW-41c) | The labeled declaration can appear in an `else` branch, a loop body, a nested label, or a `switch` colon group. |
| `yield: synchronized (new Object()) {}`<br>`yield: break;`<br>`yield: do {} while (false);`<br>`yield: 1 + 2;` (at compilation-unit level) | `class.method.or.field.expected` | [K28 oracle](../oracle/data/cases/k28.jsonl), `k28/review-41c-top-*`<br>[K28 corpus](../test/corpus/k28.txt) | 2.4.0 (K28, REVIEW-41c) | The labels wrap the corresponding statements and binary expression. The `ordinary:` controls for all eight REVIEW-41c examples parsed cleanly at the PR base. |
| `n + 3;`<br>`() -> { 4; }`<br>`(n = 1);` | `not.stmt` | OpenJDK `diags/examples/NotAStatement.java`, `lambda/BadStatementInLambda.java`, `Parens2.java` | 2.3.0 (K12) for parenthesized targets | The grammar accepts general expressions in statement positions. See K12 below for controls with unparenthesized assignment targets and with no assignment. |
| `case 2 when flag -> {}` | `guard.not.allowed` | OpenJDK `diags/examples/GuardNotAllowed.java` | Phase 2 (2.2.0) | The grammar accepts a guard on a constant label. |
| `case default -> {}` | `default.label.not.allowed` | OpenJDK `diags/examples/DefaultLabelNotAllowed.java` | 2.0.0 (K3) | See the K3 alternatives below. |
| `yield(0, 3);`<br>`case 2: yield;` | `invalid.yield`, `illegal.start.of.expr` | OpenJDK `T8326204b.java`, `switchexpr/WrongBreakTest.java` | 2.3.0 (K12) for the call variant | An unqualified call and a yield without a value both parse. |
| `class var {}`<br>`class C<var> { interface var {} }`<br>`class yield {}` | `restricted.type.not.allowed` | OpenJDK `diags/examples/FutureVarNotAllowed.java`, `lvti/ParserTest.java`, `diags/examples/IllegalRefToRestrictedType.java` | Phase 2 (2.2.0) | Kept in Phase 5. Restricted type names in Java 25. |
| `class record {}`<br>`class sealed {}` | `restricted.type.not.allowed` | Independent Phase 5 probes | 3.0.0 (recorded in Phase 5) | Kept in Phase 5. Restricted type names in Java 25. |
| `var n = 4; (field)`<br>`yield m() { return null; }` | `restricted.type.not.allowed.here` | OpenJDK `diags/examples/VarNotAllowedHere.java`, `diags/examples/IllegalRefToRestrictedType.java` | Phase 2 (2.2.0) | Kept in Phase 5. Restricted names in field or return types. |
| `o instanceof var(int n)`<br>`o instanceof var n` | `restricted.type.not.allowed.here` | OpenJDK `T8305582.java`, `patterns/VarErrors.java` | 2.2.0 (K7) for the annotated variant | Kept in Phase 5. This use of var differs from a binding in a record component or an inferred local. |
| `var[] a = null;`<br>`(var a[]) -> a` | `restricted.type.not.allowed.array` | OpenJDK `diags/examples/VarNotAllowedArray.java`, `diags/examples/BracketsNotAllowedImplicitLambda.java` | Phase 2 (2.2.0) | Brackets on a var declaration type or lambda parameter. |
| `var a = 3, b = 4;` | `restricted.type.not.allowed.compound` | OpenJDK `diags/examples/VarNotAllowedCompound.java` | Phase 2 (2.2.0) | Multiple declarators in an inferred local declaration. |
| `(long n, var m) -> n` | `invalid.lambda.parameter.declaration` | OpenJDK `diags/examples/VarExplicitLambda.java` | Phase 2 (2.2.0) | Explicit and inferred parameter types in the same lambda. |
| `int _ = 4; (field)`<br>`long n = 2, _ = 3; (field)`<br>`byte _[] = null; (local)` | `use.of.underscore.not.allowed.non.variable`, `use.of.underscore.not.allowed.with.brackets` | OpenJDK `diags/examples/UnderscoreAsIdentifierError.java`, `diags/examples/UseOfUnderscoreNotAllowed.java`, `diags/examples/UseOfUnderscoreNotAllowedWithBrackets.java` | Phase 2 (2.2.0) | Kept in Phase 5. These declarations use the explicit unnamed-binding rule. |
| `new Item<>[2]` | `cannot.create.array.with.diamond` | OpenJDK `diags/examples/CannotCreateArrayWithDiamond.java` | Phase 2 (2.2.0) | A diamond is accepted on an array creation. |
| `2147483648`<br>`1e400`<br>`1e-400` | `int.number.too.large`, `fp.number.too.large`, `fp.number.too.small` | OpenJDK `UncaughtOverflow.java`, `diags/examples/FloatNumberTooLarge.java`, `diags/examples/FloatNumberTooSmall.java` | Phase 2 (2.2.0) | The parser reads the literal without checking its range. |
| `"\q"`<br>`"""<LF>\q<LF>"""` | `illegal.esc.char` | OpenJDK `diags/examples/IllegalEscapeChar.java`, `TextBlockIllegalEscape.java` | 2.2.0 (K8) | The same invalid escape parses in a text block or an ordinary string. |
| `"""first<LF>second<LF>"""` | `illegal.text.block.open` | OpenJDK `diags/examples/TextBlockOpenDelimiter.java` | 2.2.0 (K8) | Characters follow the opening delimiter before the newline. |
| `'\uD840\uDC00'` | `illegal.char.literal.multiple.surrogates` | OpenJDK `diags/examples/IllegalCharLiteralMultipleSurrogates.java` | 2.2.0 (K8) for a raw supplementary character | A character literal holds a supplementary code point. |
| `import module;` | `expected` | k1/x01-import-module-no-name | 2.0.0 (K1) | The grammar can read it as an ordinary import with module as the name. |
| `C() { super(); super(); }` | `redundant.superclass.init` | k2/n07-two-invocations | 2.0.0 (K2) | Full compile. Both parsers accept the constructor body. |
| `case 1, default`<br>`case default, null`<br>`case null, default, default` | `default.label.not.allowed` | k3/x01-constant-then-default, k3/x04-default-twice, probes/k3-case-default-null-order | 2.0.0 (K3) | The grammar lets default appear anywhere in the label list. |
| `case null, default when true` | `guard.not.allowed` | k3/x02-default-with-guard | 2.0.0 (K3) | The grammar accepts the guard. |
| `case null, default, 1` | `invalid.case.label.combination` | k3/n07-label-after-null-default | 2.0.0 (K3) | Full compile. Both parsers accept the label. |
| `void m(int... @Foo x) {}`<br>`void m(Object @N ... @M x) {}` | `expected`, `illegal.start.of.type`, `expected3` | k5/x05-both-sides, k5/x06-after-only<br>expressions.txt, “Annotations before a spread parameter's ellipsis” | 2.1.0 (K5) | The inherited form permits annotations after the ellipsis, including when another annotation precedes it. |
| `0o123`<br>`0O123`<br>`0O1_7` | `expected` | literals.txt, “octal integer literals” (plain prefixes)<br>Independent probe (underscored form) | 2.2.0 (K6) | Inherited non-Java octal prefixes. A run of underscores under this prefix still gives ERROR. |
| `0x5.4`<br>`0x1_F.8`<br>`0x1__F.8`<br>`0x.8__8`<br>`0x1__F.`<br>`0x1__F.f` | `malformed.fp.lit` | k6/x29, x30, x32, x34, x37, x38 | 2.2.0 (K6) | A hex float can omit its p exponent. K6 extends that tolerance to runs of underscores. |
| `0x1__F .this` | `this.as.identifier` | k6/x41, x48 | 2.2.0 (K6) | The parser can recognize the special this member syntax on a number. |
| `(@A T this) -> 0`<br>`(T this) -> 0` | `illegal.start.of.expr`, `expected` | k7/lx1-lambda-receiver<br>CHANGELOG 2.2.0 | 2.2.0 (K7) | Shared formal parameters admit a receiver in a lambda. |
| `record R(@A T this) {}` | `this.as.identifier` | CHANGELOG 2.2.0 (K7) receiver parameter example | 2.2.0 (K7) | Shared formal parameters also admit a receiver in a record header. |
| `o instanceof @A final var s` | `restricted.type.not.allowed.here` | k7/ix5-final-var, k7/ix9-final-var-control | 2.2.0 (K7) | Kept in Phase 5. var can be read as a type name. |
| `"\a"`<br>`"\v"`<br>`"\?"`<br>`"<NUL>\q"`<br>`"""<LF><NUL>\q<LF>"""` | `illegal.esc.char` | literals.txt, “escape sequences”<br>k8/probe-escape-string-raw-invalid, k8/probe-escape-text-block-raw-invalid | 2.2.0 (K8) | Inherited escapes also work with a raw NUL in strings and text blocks. |
| `"a<LF>b"`<br>`"a<NUL><CR>b"` | `unclosed.str.lit`, `premature.eof` | k8/probe-string-raw-cr, probe-string-raw-lf, probe-string-plain-lf | 2.2.0 (K8) | A raw NUL does not change the tolerance for an unescaped line break. |
| `"""a<NUL>b"""` | `illegal.text.block.open` | k8/probe-text-block-missing-opening-newline-raw, probe-text-block-missing-opening-newline-plain | 2.2.0 (K8) | The opening-line tolerance extends to text blocks containing NUL. |
| `'ab'`<br>`'<CR>'`<br>`'\<LF>'`<br>`'😀'` | `unclosed.char.lit`, `illegal.line.end.in.char.lit`, `illegal.esc.char`, `illegal.char.literal.multiple.surrogates` | k8/probe-char-multi, probe-char-cr, probe-char-plain-line-continuation, probe-char-surrogate-pair | 2.2.0 (K8) | These inherited forms parse as character literals. |
| `"""// no newline"""`<br>`""" // \u"""`<br>`"""<LF>// text \q"""`<br>`"""<LF>// a \x41 """`<br>`"""<LF>// a \8 """`<br>`"""<LF>// a \u """`<br>`"""<LF>// a \uuu041 """`<br>`"""<LF>// a \u{41} """`<br>`"""<LF>// a \{x} """`<br>`RAW."""<LF>// a \{x} """`<br>`"""<LF>/* a \q """ + "*/"` | `illegal.text.block.open`, `illegal.esc.char`, `illegal.unicode.esc` | `k18/invalid-opening`, `k18/open-slashes-unicode`, `k18/invalid-escape`, `k18/slashes-hex`, `slashes-octal8`, `slashes-bad-unicode`, `slashes-short-unicode`, `slashes-brace-unicode`, `slashes-interp`, `slashes-interp-template`<br>`k18/block-q`, `block-hex`, `block-octal8`, `block-interp`, `block-bad-unicode`, `block-short-unicode`, `block-brace-unicode` | 2.4.0 (K18) | The existing text block tolerances for a missing opening line terminator, illegal escapes, illegal Unicode escapes and template interpolation apply when `//` or `/*` text occurs before a closing delimiter on the same line. The `/*` forms take the same escape tails as the `//` forms. Each case has a `-control` counterpart that writes the first slash as `\057` and parses at 2.3.0, as do the valid `k18/valid-opening` and `k18/valid-escape`. |
| `STR."a\{x}b"`<br>`STR."a<NUL>\{x}b"`<br>`STR."a\{x}<NUL>b"`<br>`STR."<NUL>\{x}<NUL>"`<br>`STR."a\{"<NUL>"}b"`<br>`STR."a\\{x}b"`<br>`STR."""<LF>a<NUL>\{x}<NUL><LF>"""` | `illegal.esc.char`, `illegal.char`, `expected` | k8/probe-template-* (including probe-template-raw-right and probe-template-raw-both)<br>expressions.txt, “string interpolation” | 2.2.0 (K8) | Java 25 rejects the retained template syntax. The NUL inside an interpolation adds illegal.char. The escaped backslash variant emits expected. |
| `open x;`<br>`@A module module;`<br>`open module = null;`<br>`open[] module;`<br>`with module[];`<br>`open module();`<br>`module module(module x) { return x; }`<br>`open module with {} with module;`<br>`open module; class C {}`<br>`module module; class C {}`<br>`open module; open module;`<br>`module module; module module;` | `expected.module`, `expected`, `class.method.or.field.expected` | [K9 oracle](../oracle/data/cases/k9.jsonl)<br>k9/top-level-local, top-level-method, open-top-*, module-top-*, with-top-*<br>open-top-mixed-with-class, module-top-mixed-with-class, open-top-local-duplicate, module-top-local-duplicate | 2.3.0 (K9) | Covers top-level variables and methods with annotations, initializers, arrays or parameters, declarations after a module, variables mixed with a class, and consecutive variable declarations. open, module and with are valid contextual type names. |
| `module<> x;`<br>`module<>::new`<br>`module<A>.class` | `illegal.start.of.type`, `expected` | k9/module-generic-broken-suite, module-type-ref-angle, module-generic-class-literal | 2.3.0 (K9) | The empty type arguments and generic class literal also parse with open, with and ordinary type names. |
| `v instanceof final module` | `mod.not.allowed.here` | k9/module-missing-type-pattern-name, missing-type-pattern-name-control | 2.3.0 (K9) | The type pattern has no binding. The same holds for open and with. |
| `(permits) v`<br>`(var) v`<br>`class permits {}` | `restricted.type.not.allowed.here`, `restricted.type.not.allowed` | k9/permits-cast, k9/var-cast<br>TRIAGE probe | 2.3.0 (K9) records the cast controls | Kept in Phase 5. The restricted type names already parsed before K9. |
| `"\uuu0022"`<br>`"\uuu000A"`<br>`"\uuu0041<LF>"`<br>`"\u0022"`<br>`"\u000a"`<br>`"\u0041<LF>"` | `illegal.text.block.open`, `unclosed.str.lit`, `premature.eof` | k10/string-many-u-encoded-double, string-many-u-encoded-linefeed, string-raw-newline-after-many-u<br>string-encoded-double, string-encoded-linefeed, string-raw-newline-after-one-u | 2.3.0 (K10) | Repeated u inherits ordinary string behavior for encoded quotes and both encoded and raw line breaks. |
| `"\uuu005Cu0041"`<br>`"\uuu005Cq"`<br>`"""<LF>\u005cu0041<LF>"""`<br>`'\u005cu0041'`<br>`"\u005c\uu0041"`<br>`"\u005cu0041"`<br>`"\u005cq"`<br>`"\u005c\u0041"` | `illegal.esc.char` | k10/string-many-u-no-recursion, string-many-u-adjacent-invalid-tail, text-no-recursion, char-no-recursion, string-many-u-after-encoded-backslash<br>string-no-recursion, string-adjacent-invalid-tail, string-one-u-after-encoded-backslash | 2.3.0 (K10) | The grammar can accept an invalid escape tail after an encoded backslash with one or several u characters. |
| `STR."\uuu0041\{1}"` | `illegal.esc.char` | k10/string-preview-template-many-u, string-preview-template-one-u | 2.3.0 (K10) | Template tolerance extends to the repeated-u spelling. |
| `"""<LF>\uuu041<LF>"""`<br>`'\uuu041'` | `illegal.unicode.esc`, `empty.char.lit` | k10/text-short-many-u, char-short-many-u | 2.3.0 (K10) oracle | A short Unicode escape in a text block or char literal can parse cleanly. |
| `'\u0027'`<br>`'\u005c'` | `empty.char.lit`, `premature.eof`, `unclosed.char.lit` | k10/char-encoded-single, char-encoded-slash | 2.3.0 (K10) oracle | The tree-sitter token keeps the original literal boundaries. |
| `((x) = 1);`<br>`for (((x) = 1); ; ) {}`<br>`for (; ; ((x) = 1)) {}`<br>`default -> ((x) = 1);` | `not.stmt` | [K12 oracle][k12-oracle]<br>k12/parenthesized-statement, parenthesized-for-init, parenthesized-for-update, switch-statement-parenthesized-arm | 2.3.0 (K12) | The entire assignment is parenthesized in a statement, a for clause or a switch statement rule. The pinned controls use an unparenthesized target, as in (x = 1), or a value, as in (1), in each position. |
| `((x) = 1) + 1;`<br>`-((x) = 1);`<br>`b ? (x) = 1 : 2;`<br>`(int) ((x) = 1);`<br>`((o) = get()).field;`<br>`((a) = new int[1][1])[0];`<br>`((o) = get())::run;` | `not.stmt` | k12/binary-statement, unary-statement, ternary-statement, cast-statement, field-access-statement, array-access-statement, method-reference-statement<br>unary-for-init, ternary-for-update, switch-statement-binary-arm, unary-switch-arrow, ternary-switch-arrow | 2.3.0 (K12) | The surrounding expression can parse as a statement. The pinned controls include (x = 1) + 1 and (1) + 1, plus unary, ternary, cast, member access and method reference expressions without assignments. Some wrappers also parse in for clauses and switch statement rules, such as for (-(1); x < 1; x++) {} (unary-for-init-control). |
| `@A((x) = 1)`<br>`@A(value = (x) = 1)`<br>`@A(@B((x) = 1))`<br>`@A({(x) = 1})`<br>`@A({0, (x) = 1})`<br>`int value() default (x) = 1;`<br>`@A({x = 1})`<br>`int value() default x = 1;` | `expected`, `class.method.or.field.expected`, `annotation.missing.element.value` | k12/annotation-unkeyed, annotation-keyed, nested-annotation-value, annotation-array, mixed-annotation-array-value, annotation-default<br>annotation-array-base-tolerance, annotation-default-base-tolerance | 2.3.0 (K12) | Arrays give annotation.missing.element.value with or without parentheses on the assignment target. The default value gives expected alone. |
| `default -> { (yield()).field = 1; yield (x) = 2; }` | `invalid.yield` | k12/switch-yield-call, switch-yield-call-base-tolerance | 2.3.0 (K12) | An unqualified yield call parses alongside a yield statement with either yield (x) = 2 or yield x = 2. |
| `(Integer) ++i`<br>`(Integer) --i`<br>`(n) ++ k;`<br>`(n) -- k;` | `expected`, `not.stmt` | k21/reference-cast-prefix-increment, k21/reference-cast-prefix-decrement, k21/parenthesized-name-increment-name, k21/parenthesized-name-decrement-name | 2.3.0 (recorded by K21) | A reference cast takes a prefix update operand; the same shape with a primitive type, `(int) ++a`, is valid (k21/prefix-and-grouped). K21 does not change these trees. |
| `o instanceof List<> _`<br>`o instanceof var _`<br>`o instanceof final var _` | `illegal.start.of.type`, `restricted.type.not.allowed.here` | Independent K14 review probes<br>patterns/VarErrors.java for the restricted type | 2.3.0 (K14) review | Kept in Phase 5. The empty-type-argument tolerance also remains. |
| `o instanceof int _` | `preview.feature.disabled.plural` | Independent K14 review probe | 2.3.0 (K14) review | Full compile with preview off. Both parsers accept the pattern. |
| `case var _`<br>`case String _, var _` | `restricted.type.not.allowed.here` | k11-var-type-pattern[-single] | 2.3.0 (K11) | Kept in Phase 5. var is a contextual keyword used here as a type name. |
| `case final final Integer _`<br>`case String _, @A final final Integer _` | `repeated.modifier` | k11-repeated-modifier[-single]<br>k11-tolerances.txt, keyword cases | 2.3.0 (K11) | Repeated final works with or without a preceding annotation. |
| `case List<> _`<br>`case String _, List<> _` | `illegal.start.of.type` | k11-empty-type-argument-{single,list} | 2.3.0 (K11) | The empty type arguments already parsed in a single pattern. |
| `case G<@A ?> (_)`<br>`case String _, O.@A Inner<?> (_)` | `record.patterns.annotations.not.allowed` | k11-tolerances.txt, “K11 tolerance: annotations in record pattern types” | 2.3.0 (K11) | The annotations parse inside the type of a single or later record pattern. |
| `case String s, Integer i`<br>`case R(int n), S(_)`<br>`case String _, Integer when` | `flows.through.from.pattern` | k11-named-type-patterns, k11-named-record-component, k11-contextual-when-name | 2.3.0 (K11) | Full compile. Javac rejects named bindings in multi-pattern lists here. |
| `case int _, String _`<br>`case String _, void _`<br>`case void _` | `preview.feature.disabled.plural`, `void.not.allowed.here` | k11-primitive-type-pattern, k11-void-type-pattern, k11-void-type-pattern-single | 2.3.0 (K11) | Full compile. Primitive type patterns require preview. A void pattern is rejected independently of preview. |
| `open.super::m;` (statement)<br>`open.super::<?>m`<br>`open.super::<>new` | `not.stmt`, `illegal.start.of.type`, `illegal.start.of.expr` | [K20 cases](../oracle/data/cases/k20.jsonl), statement, wildcard and empty-constructor pairs | 2.4.0 (K20) | REVIEW-39b. The parser extends existing qualified-super tolerances to contextual qualifiers. The paired `C` forms already parsed without errors at `f1e4257`. |
| `open.super::m.f`<br>`open.super::m++` | `unexpected.mref` | [K20 cases](../oracle/data/cases/k20.jsonl), select and postfix pairs | 2.4.0 (K20) | Full compile. Javac's parser accepts both forms. Their `C` counterparts already parsed without errors at `f1e4257`. |
| `open.super::<? extends String>m` | `illegal.start.of.type`, `illegal.start.of.expr`, `expected` | [K20 cases](../oracle/data/cases/k20.jsonl), bounded-wildcard pair | 2.4.0 (K20) | REVIEW-39c. The paired `C` form already parsed without errors at `b28fed5` and `4a3678b`. |
| `open.super::<String>m;` (statement) | `not.stmt` | [K20 cases](../oracle/data/cases/k20.jsonl), typed-statement pair | 2.4.0 (K20) | REVIEW-39c. The paired `C` form already parsed without errors at `b28fed5` and `4a3678b`. |
| `open.super::<? super String>m`<br>`open.super::<String, ?>m` | `illegal.start.of.type`, `illegal.start.of.expr`, `expected` | [K20 cases](../oracle/data/cases/k20.jsonl), lower-bound and mixed-wildcard pairs | 2.4.0 (K20) | REVIEW-39d. The paired `C` forms already parsed without errors at `08c9b11`. |
| `open.super::<String>new;` (statement) | `not.stmt` | [K20 cases](../oracle/data/cases/k20.jsonl), typed constructor statement pair | 2.4.0 (K20) | REVIEW-39d. The paired `C` form already parsed without errors at `08c9b11`. |
| `open.A<> x`<br>`module.A<>::new`<br>`with.A<String>.class`<br>`open.A x;` and `module.A x;` at top level | `illegal.start.of.type`, `expected`, `expected.module`, `invalid.module.directive` | [K29 oracle](../oracle/data/cases/k29.jsonl), `*-empty-generics`, `*-empty-reference`, `*-generic-class-literal`, `*-top-level` | 2.4.0 (K29) | The same shapes with `Plain` as the first component already parsed. |
| `open.var x`<br>`module.@B A x` where `@B` has no type-use target<br>`with.A x;` at top level | `illegal.ref.to.restricted.type`, `annotation.type.not.applicable.to.type`, `doesnt.exist`, `implicit.class.does.not.have.main.method` | [K29 oracle](../oracle/data/cases/k29.jsonl), `*-restricted-tail`, `*-annotation-tail`, `with-top-level` | 2.4.0 (K29) | Kept in Phase 5. Full compilation rejects these forms. The same shapes with `Plain` as the first component already parsed. |
| `requires static static transitive;`<br>`requires transitive transitive transitive;` | `repeated.modifier` | [K33 oracle](../oracle/data/cases/k33.jsonl), modifier and ordinary-name pairs | 3.0.0 (K33) | Repeated modifiers already parsed with `ordinary` as the module name. The tolerance extends to qualified names starting with `transitive`. |

A name or keyword newly accepted in a syntactic position inherits every tolerance of an ordinary name in that
position. For K20, this applies to `open`, `module` and `with` as qualifiers of `super::`, with `C` as the ordinary-name
control. The corpus and oracle pin representative contexts and the forms found in review. A form that produced a
parse error at the PR base must keep producing an error if its `C` counterpart also errored there.

## Withdrawn in 3.0.1

The following signed-operand cast forms now produce parse errors. A parenthesized simple or qualified name
before plus or minus follows the additive grammar. Signed operands after generic or array cast types stay
accepted, as in javac's parse phase. For example, `(Comparable<Integer>) -k` also compiles in javac.
The reference-cast rule in the specification is stricter. [JLS 25 §15.16][jls-cast]
The same holds for other forms javac's parser rejects before a sign: annotated simple or qualified names
such as `(@A java.lang.Integer) -k` and `(Outer.@A Inner) -k`, qualified types with a generic qualifier such as
`(Cn<T>.Inner) -k`. `(@A void) -k` passes javac's parser, like `(void) -k`, and javac 25.0.5+8 then stops with an
internal error. The table lists the pinned cases only.

| Java form | javac diagnostic code(s) | Oracle case | Reason |
| --- | --- | --- | --- |
| `(@A Integer) -k` | `illegal.start.of.expr` | `k16/annotated-reference-signed-operand` | javac rejects the annotated reference name in this additive position during parsing. |
| `(void) -k` | `void.not.allowed.here`, `prob.found.req` (`compiler.misc.inconvertible.types`) | `k16/void-signed-operand` | `void` cannot be a cast target. javac rejects the form during full compilation, and the oracle records its parse-phase acceptance as an expected difference. |

## Withdrawn in 3.0.0

The following javac-rejected forms now produce parse errors. All 14 corpus fixtures affected by the withdrawal
are listed in the [changelog](../CHANGELOG.md#300) and are pinned in the
[Phase 5 oracle cases](../oracle/data/cases/phase5.jsonl). Additional standalone oracle probes pin withdrawn
forms from K11, K12, K20 and K25. The global reserved set also covers the former K11 `additional_case_pattern` set.
Typed unnamed patterns and unnamed lambda parameters continue to parse.

| Java form | javac diagnostic code(s) | Oracle or corpus case | Earlier release |
| --- | --- | --- | --- |
| `class C { return value; }` | `statement.not.expected` | OpenJDK `diags/examples/StatementNotExpected.java` | Phase 2 (2.2.0) |
| `case 2 -> if (b);` | `switch.case.unexpected.statement` | OpenJDK `diags/examples/SwitchCaseUnexpectedStatement.java` | Phase 2 (2.2.0) |
| `long assert = 4;`<br>`long enum = 4;` | `assert.as.identifier`, `enum.as.identifier` | OpenJDK `diags/examples/AssertAsIdentifier2.java`, `diags/examples/EnumAsIdentifier2.java` | Phase 2 (2.2.0) |
| `return _ + 3;` | `use.of.underscore.not.allowed` | OpenJDK `diags/examples/UseOfUnderscoreNotAllowedNonVar.java` | Phase 2 (2.2.0) |
| `9 .class` | `expected` | OpenJDK `parser/8081769/T8081769.java` | 2.2.0 (K6) for new numeric spellings |
| `0x1__F .class`<br>`0x1__F .if`<br>`0b1__0 .class`<br>`0__7 .class`<br>`1__0 .class`<br>`10 .class`<br>`0x1_F .if` | `expected` | k6/x39–x40, x42–x47, x49–x54 | 2.2.0 (K6) |
| `catch (T1 \| @A static e) {}` | `illegal.start.of.type`, `expected`, `class.method.or.field.expected` | k7/cx6-annotated-static-type, k7/cx7-static-type-control | 2.2.0 (K7) |
| `o instanceof @A final T static` | `mod.not.allowed.here`, `expected`, `illegal.start.of.expr`, `illegal.start.of.type`, `class.method.or.field.expected` | k7/ix7-final-static-name, k7/ix8-static-name-control | 2.2.0 (K7) |
| `(_) = x`<br>`(x) = _`<br>`b ? (x) = _ : 1`<br>`m((x) = _)`<br>`get().m(x = _)`<br>`(x._) = 1`<br>`(_.field) = 1`<br>`(_[0]) = 1`<br>`(a[_]) = 1` | `use.of.underscore.not.allowed.non.variable` | k12/just-underscore, restricted-rhs, underscore-middle, underscore-call-argument, underscore-call-argument-base-tolerance, underscore-field, underscore-receiver, underscore-array-receiver, underscore-array-index | 2.3.0 (K12) |
| `(x.default) = 1`<br>`(obj.if) = 1`<br>`obj.if = 1` | `expected`, `not.stmt`, `expected2`, `illegal.start.of.expr` | k12/keyword-field, reserved-if-field<br>keyword-field-base-tolerance, reserved-if-field-base-tolerance | 2.3.0 (K12) |
| `case _ -> 1`<br>`o instanceof _`<br>`o instanceof final _`<br>`o instanceof @A _` | `use.of.underscore.not.allowed.non.variable` | Independent K13 and K14 review probes<br>k13/other-contexts holds typed controls | 2.3.0 (K13, K14) review |
| `case _ _`<br>`case String _, _ _` | `expected2`, `not.stmt` | k11-underscore-type-{single,list} | 2.3.0 (K11) |
| `case String _, @A new _`<br>`case String _, Outer.new _`<br>`case String _, List<null> _` | `illegal.start.of.type`, `use.of.underscore.not.allowed.non.variable`, `expected2`, `expected` | k11-annotated-keyword-{single,list}, k11-qualified-keyword-{single,list}, k11-keyword-type-argument-{single,list} | 2.3.0 (K11) |
| `case String _, Integer static`<br>`case String _, int instanceof`<br>`case String _, R(int instanceof)`<br>`case String _, R(int new)` | `expected2`, `illegal.start.of.expr`, `expected3`, `dot.class.expected`, `illegal.start.of.type`, `expected` | k11-bad-keyword-name[-single], k11-primitive-keyword-name[-single], k11-primitive-keyword-record-component[-single], k11-primitive-keyword-binding-{single,list} | 2.3.0 (K11) |
| `case String _, abstract _`<br>`case String _, abstract(_)`<br>`case String _, abstract.Inner _`<br>`case String _, abstract<String> _`<br>`case String _, abstract[] _` | `mod.not.allowed.here`, `expected`, `illegal.start.of.expr`, `not.stmt` | k11-tolerances.txt, “K11 tolerance: keywords in pattern types and names” | 2.3.0 (K11) |
| `case String _, R(abstract _)`<br>`case String _, R(S(abstract _))`<br>`case String _, R(T abstract)`<br>`case Integer new` | `illegal.start.of.expr`, `use.of.underscore.not.allowed.non.variable`, `expected2`, `class.method.or.field.expected`, `expected` | k11-tolerances.txt, “K11 tolerance: keywords in pattern types and names” | 2.3.0 (K11) |
| `C<String>.super::m`<br>`C.@Deprecated super::m`<br>`C.super.super::m`<br>`open<String>.super::m`<br>`open.super.super::m` | `expected`, `illegal.start.of.type` | [K20 cases](../oracle/data/cases/k20.jsonl), generic, annotated and double-super qualifiers | 2.4.0 (K20) |
| `open.super::super` and `C.super::super` | `expected` | [K20 cases](../oracle/data/cases/k20.jsonl), bad-member pair | 2.4.0 (K20) |
| `open.super::_`<br>`open.super::int`<br>`open.super::true`<br>`open.super::class` | `use.of.underscore.not.allowed.non.variable` (`_`), `expected` (`int`, `true`, `class`) | [K20 cases](../oracle/data/cases/k20.jsonl), underscore, int, true and class member pairs | 2.4.0 (K20) |
| `open.super::false`<br>`open.super::null`<br>`open.super::return` | `expected` | [K20 cases](../oracle/data/cases/k20.jsonl), false, null and return member pairs | 2.4.0 (K20) |
| `o instanceof super value` | `illegal.start.of.type`, `expected`, `not.stmt` | [k25/instanceof-super-control](../oracle/data/cases/k25.jsonl#L40) | 2.4.0 (recorded by K25) |

## Stricter than javac's parser

Javac's parse phase accepts the following examples. Full javac compilation rejects them with the listed
diagnostics, and tree-sitter gives `ERROR` or `MISSING`. The examples stay in the
[pinned failure list](../test/examples/failures.txt).

| Java form | javac diagnostic code(s) | Oracle or corpus case | Release | Note |
| --- | --- | --- | --- | --- |
| `@interface A extends I {}` | `cant.extend.intf.annotation` | OpenJDK `annotations/neg/Z5.java` | Phase 2 (2.2.0) | An annotation interface has no extends clause. |
| `@interface A<T> {}` | `intf.annotation.cant.have.type.params` | OpenJDK `annotations/neg/Z14.java` | Phase 2 (2.2.0) | An annotation interface cannot declare type parameters. |
| `@interface A { int m(int n); }`<br>`@interface A { int m(int... n); }` | `intf.annotation.members.cant.have.params` | OpenJDK `BadAnnotation.java` | Phase 2 (2.2.0) | An annotation element requires an empty parameter list. |
| `@interface A { int m(A this); }` | `intf.annotation.members.cant.have.params` | OpenJDK `T8175198/AnnotationsAndFormalParamsTest.java` | Phase 2 (2.2.0) | An annotation element cannot declare a receiver. |
| `@interface A { int m() { return 7; } }` | `intf.meth.cant.have.body` | OpenJDK `annotations/neg/NoDefault.java` | Phase 2 (2.2.0) | An annotation element cannot have a block body. |
| `@interface A { int m() throws Exception; }` | `throws.not.allowed.in.intf.annotation` | OpenJDK `annotations/neg/Z13.java` | Phase 2 (2.2.0) | An annotation element cannot have a throws clause. |
| `@interface A { <T> int m(); }` | `intf.annotation.members.cant.have.type.params` | OpenJDK `annotations/neg/Z9.java` | Phase 2 (2.2.0) | An annotation element cannot declare type parameters. |
| `class C { int m() default 7; }`<br>`interface I { int m() default 7; }` | `default.allowed.in.intf.annotation.member` | OpenJDK `annotations/neg/Z2.java` (class), `annotations/neg/Z3.java` (interface) | Phase 2 (2.2.0) | An element default value belongs in an annotation interface. |
| `@A(1 == 2, n = 5)` | `annotation.value.must.be.name.value`, `annotation.missing.default.value` | OpenJDK `diags/examples/AnnotationMustBeNameValue.java` | Phase 2 (2.2.0) | An unnamed argument cannot share the list with named arguments. |
| `@A(3, 9)` | `annotation.value.must.be.name.value`, `annotation.missing.default.value` | OpenJDK `annotations/neg/Syntax1.java` | Phase 2 (2.2.0) | The positional shorthand takes one argument. |
| `short.class = null;` | `cant.assign.val.to.var` | OpenJDK `StoreClass.java` | Phase 2 (2.2.0) | A class literal cannot be assigned. |
| `this = null;` | `cant.assign.val.to.this` | OpenJDK `diags/examples/CantAssignToThis.java` | Phase 2 (2.2.0) | A this expression cannot be assigned. |
| `class C { { this(8); } C(int n) {} }`<br>`class C { { super(); } }` | `call.must.only.appear.in.ctor` | OpenJDK `SuperInit/SuperInitFails.java` | Phase 2 (2.2.0) | An instance initializer cannot explicitly invoke a constructor. The super() variant is an independent probe. |
| `() -> { super(); }`<br>`() -> super()` | `call.must.only.appear.in.ctor` | OpenJDK `SuperInit/SuperInitFails.java` | Phase 2 (2.2.0) | Both block and expression lambda bodies reject the explicit constructor call in full compilation. |
| `C() { if (true) { super(); } }` | `ctor.calls.not.allowed.here` | OpenJDK `diags/examples/CallsNotAllowedHere.java` | Phase 2 (2.2.0) | The call is nested in a statement in the constructor. |
| `void m() { super(); }` | `call.must.only.appear.in.ctor` | OpenJDK `diags/examples/CallOnlyInConstructor.java` | Phase 2 (2.2.0) | The call is in an ordinary method. |
| `Inner(final Outer Outer.this) {}` | `mod.not.allowed.here` | OpenJDK `annotations/FinalReceiverTest.java` | Phase 2 (2.2.0) | A receiver parameter cannot have final. |
| `switch (n) { case 8: break; default -> {} }` | `switch.mixing.case.types` | OpenJDK `diags/examples/SwitchMixingCaseTypes.java` | Phase 2 (2.2.0) | One switch block mixes colon groups and arrow rules. |
| `case Kind.A, Integer _ -> {}` | `invalid.case.label.combination` | OpenJDK `T8314216.java` | Phase 2 (2.2.0) | One label mixes a constant and a type pattern. K11 retains the grammar error. |

## Known limits

The release counts a grammar defect when the same reproducer passes a full `javac --release 25` compile and is
derivable from the JLS 25 grammar. The forms below meet both conditions. The full K5 examples declare their annotations with `@Target(ElementType.TYPE_USE)`.
Tree-sitter can give `ERROR` or `MISSING` or tokenize the source differently, as shown in the Unicode row.
The K5, K24, K25 and K32 cases are in the [oracle's expected-failure set](../oracle/data/expected-failures.json).

| Java form | javac diagnostic code(s) | Oracle or corpus case | Release | Note |
| --- | --- | --- | --- | --- |
| `void m(int @A [] @B ... xs) {}` | None | k5/v04-after-dimensions | 2.1.0 (K5), 2.2.0 | The annotation after an array dimension starts another dimension in the grammar. |
| `void m(int @A [] @B @C [] [] @D @E ... r) {}` | None | k5/v05-many-dimensions | 2.1.0 (K5), 2.2.0 | The same limit applies with several dimensions and annotations. |
| `case String when ->`<br>`case String when:` (with or without a guard)<br>`o instanceof String when` | None | `k25/arrow`, `k25/guard`, `k25/colon`, `k25/colon-plain`, `k25/instanceof`, `k25/instanceof-and`<br>`structural/p8/switch/*when-binding*` | 2.4.0 (K25) | Full compilation succeeds with Temurin 25.0.5+8. Tree-sitter can report `ERROR`. The smallest tested candidate that passed the corpus added 6.74% to `parser.c` and 84 parser states. No occurrence was found in the 83,367 pinned example files. The cause, shared with K32: in a parse state where the guard keyword `when` has any action, tree-sitter's keyword extraction picks the keyword over `identifier`, and reserved sets and lexical precedence cannot change that. The tested alternatives that fixed these forms added 6.7% to 22.9%; cheaper experiments did not fix them or failed the corpus. [JLS 25 §3.9][jls-contextual-keywords] · [§14.30.1][jls-patterns] · [§15.20.2][jls-instanceof] |
| `for (String when : a)`<br>`for (var when : a)`<br>`for (String when[] : a)`<br>`for (String when = "", x = ""; ;)`, also inside a switch group or a lambda body | None | `k32/enhanced-for`, `k32/enhanced-for-var`, `k32/enhanced-for-array`, `k32/enhanced-for-use`, `k32/for-init`, `k32/switch`, `k32/lambda`<br>controls: `k32/{int,final,catch,local,sealed,value}-control` | 3.0.0 (K32) | Full compilation succeeds with Temurin 25.0.5+8. Tree-sitter can report `ERROR`. Only a variable type written as a single identifier (`String`, `var`) is affected: `int when`, `final String when`, `@A String when`, `catch (E when)` and a block local `String when = ""` parse, and so do the other contextual keywords as `for` variable names. The cause is the one described for K25. The smallest correct candidate added 10.9% to `parser.c`. [JLS 25 §3.9][jls-contextual-keywords] · [§14.14][jls-for] |
| `(Boolean & Serializable) !flag`<br>`(Integer & Serializable) ~n`, `~n++`, `(int) n`, `(Integer) o` or a `switch` expression after the same cast | None in full compilation of the limit probes | `k24/intersection-{not,complement,annotated,nested-cast,nested-primitive-signed,nested-reference,complement-postfix,switch}`<br>`structural/p8/cast/intersection-{not,complement}` | 2.4.0 (K24) | Tree-sitter reports errors for these operands. K21 fixed direct postfix updates after an intersection cast. JLS 25 §15.16 admits these operands. The owner retained the parser after the smallest correct fix added about 77 KB and 33 states, and the scan found no affected casts in 83,367 pinned examples. Direct prefix updates are covered under [javac extensions](#javac-accepts-forms-outside-the-jls-25-grammar). [JLS 25 §15.16][jls-cast] |
| `int x<NUL>y;` | None | raw-nul.txt, “review probe outside/identifier” and “review probe outside/final” | 2.2.0 (K8) | Javac treats the NUL as ignorable within the identifier. The grammar still errs outside a literal in this position. |
| `int \u0061lpha;`<br>`int f\u003b`<br>`// \u000A int f;`<br>`\u002f\u002f comment`<br>`cl\u0061ss C {}`<br>`class\u0009C {}`<br>`int \uD801\uDC00;` | None | Pinned OpenJDK variants under [Unicode escapes outside literals](#unicode-escapes-outside-literals)<br>Independent separator probe (`\u003b`) | 2.3.0 | Javac translates escapes before tokenization. Outside literals, the grammar can give ERROR or keep a different token boundary. In the encoded line-end example, int f; remains part of one line_comment. |

### Unicode escapes outside literals

The pinned OpenJDK cases cover a [BMP identifier][unicode-bmp], [line endings][unicode-eol], a
[comment delimiter and line endings][unicode-comment], a [keyword][unicode-keyword], a [tab][unicode-tab],
and a [supplementary identifier][unicode-supplementary]. The field terminator `\u003b` is an independent
reproducer. See also [the 2.3.0 changelog](../CHANGELOG.md#230).

[unicode-bmp]: https://github.com/openjdk/jdk25u/blob/fda231468e56663992785ec199a6efb8eca3cc7a/test/langtools/tools/javac/MethodParameters/UncommonParamNames.java
[unicode-eol]: https://github.com/openjdk/jdk25u/blob/fda231468e56663992785ec199a6efb8eca3cc7a/test/langtools/tools/javac/unicode/UnicodeAtEOL.java
[unicode-comment]: https://github.com/openjdk/jdk25u/blob/fda231468e56663992785ec199a6efb8eca3cc7a/test/langtools/tools/javac/unicode/UnicodeCommentDelimiter.java
[unicode-keyword]: https://github.com/openjdk/jdk25u/blob/fda231468e56663992785ec199a6efb8eca3cc7a/test/langtools/tools/javac/unicode/FirstChar2.java
[unicode-tab]: https://github.com/openjdk/jdk25u/blob/fda231468e56663992785ec199a6efb8eca3cc7a/test/langtools/tools/javac/processing/model/util/elements/TestGetDocComment_Line.java
[unicode-supplementary]: https://github.com/openjdk/jdk25u/blob/fda231468e56663992785ec199a6efb8eca3cc7a/test/langtools/tools/javac/unicode/SupplementaryJavaID6.java

### Previously resolved limits

2.1.0 resolved the two 2.0.0 K4 expected failures (qualified record patterns and `case final String s`).
2.2.0 resolved the 2.1.0 limits on raw NUL in a string and leading-zero decimal floats such as `00d`.
The Maven archetype templates were rejected by javac and tree-sitter.
[Changelog 2.1.0](../CHANGELOG.md#210) · [Changelog 2.2.0](../CHANGELOG.md#220)

## Javac accepts forms outside the JLS 25 grammar

These independent examples pass full compilation with Temurin 25.0.5+8. Tree-sitter reports errors, as the owner
decided on 2026-11-20. The K15 worktree report (`build/k15/REPORT.md`, “입력별 전체 판정”) records the pattern
reproducers and their verdicts against `912d6e0`.

| Java form | javac diagnostic code(s) | Oracle or corpus case | Release | Note |
| --- | --- | --- | --- | --- |
| `java.util.@A Arrays.sort(a)` | None in the TYPE_USE probe | REVIEW-22 independent `SelectorPackage.java` probe<br>[OpenJDK AnnotatedMethodSelectorTest.java][annotated-selector] | 2.3.0 | The probe declares @A with @Target(ElementType.TYPE_USE) and full compilation emits a ClassWriter: Position UNKNOWN note. The pinned OpenJDK case passes javac parsing and full compilation reports annotation.type.not.applicable.to.type. The static-call qualifier is a TypeName, whose grammar excludes annotations. [JLS 25 §15.12][jls-method-invocation] · [JLS 25 §6.5][jls-name] |
| `o instanceof R(final _, int _)` | None | K15 report, `instanceof-final` | 2.3.0 (K15 cancelled) | A MatchAllPattern is a bare _ directly in a record component list. A TypePattern requires a LocalVariableType after any modifiers. Tree-sitter reports MISSING identifier. [JLS 25 §14.30.1][jls-patterns] |
| `case final _ ->`<br>`case @A _ ->` | None without default | K15 report, `only-case-final` and `only-case-annotation` | 2.3.0 (K15 cancelled) | A top-level CasePattern derives Pattern. Both examples lack the LocalVariableType required by TypePattern. Tree-sitter reports MISSING identifier. Adding a default label gives unconditional.pattern.and.default in full javac compilation. [JLS 25 §14.11.1][jls-switch] · [JLS 25 §14.30.1][jls-patterns] |
| `(Integer & Comparable<Integer>) ++x`<br>`(Integer & Comparable<Integer>) --x`<br>`(Integer & Comparable<Integer>) -x` | None | REVIEW-37 P3-3, `r37/w10`–`w12` and `w1b` | 2.4.0 (K24) | Temurin 25.0.5+8 parses and compiles these forms, including the spelling `++(x)`. Tree-sitter reports ERROR with the retained grammar. A reference cast with additional bounds takes a UnaryExpressionNotPlusMinus or a lambda. [JLS 25 §15.16][jls-cast] |

[annotated-selector]: https://github.com/openjdk/jdk25u/blob/fda231468e56663992785ec199a6efb8eca3cc7a/test/langtools/tools/javac/annotations/typeAnnotations/failures/AnnotatedMethodSelectorTest.java
[jls-contextual-keywords]: https://docs.oracle.com/javase/specs/jls/se25/html/jls-3.html#jls-3.9
[jls-for]: https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.14
[jls-instanceof]: https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.20.2
[jls-name]: https://docs.oracle.com/javase/specs/jls/se25/html/jls-6.html#jls-6.5
[jls-switch]: https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.11.1
[jls-patterns]: https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.30.1
[jls-method-invocation]: https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.12
[jls-cast]: https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.16
