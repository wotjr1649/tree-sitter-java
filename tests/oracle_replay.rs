//! Replays the javac oracle against the current grammar (oracle/README.md, "Replay").
//!
//! Every case in oracle/data/cases/*.jsonl is parsed through the tree-sitter Rust API and judged: root has_error,
//! any ERROR or MISSING node, zero-width nodes, the root ending at the end of the input, and the case's own
//! assertions. A case is a mismatch when javac accepted it (oracle/data/verdicts) and the tree is bad. Rule (a):
//! mismatches must equal oracle/data/expected-failures.json exactly. Cases marked expectError also require
//! javac to reject the input or an expected-failure entry, and the grammar to produce ERROR or MISSING.
//!
//! An input fault (unreadable or malformed file, hash mismatch, verdicts from other cases or another oracle, an empty
//! case set, a bad expected-failure entry) is an Err and fails the test with "inconsistent inputs".
//! Run with "cargo test --test oracle_replay -- --nocapture" to see the per-case outcomes.

use serde_json::{json, Map, Value};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::PathBuf;
use tree_sitter::{Node, Parser};

type R<T> = Result<T, String>;

// Fixed evidence for rule (a): the grammar base v1.0.0 (a241253). 6744e4a has identical grammar.js and src/.
const BASE_COMMIT: &str = "a241253570b20a5f83c9dde367a5a50f0116a978";
const BASE_PARSER_C_SHA256: &str = "85977add5c0918e0991c2decf75ad7aa66539811786703653ee9c9f1ed4ef523";
const BASE_GRAMMAR_JS_SHA256: &str = "b89ada7566bda16a8d7a710755c27824d6097e44b8d3b1dafbb749f3c34d13e0";

fn root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
}

fn sha256(data: &[u8]) -> String {
    Sha256::digest(data).iter().map(|b| format!("{b:02x}")).collect()
}

/// The oracle a verdict file must come from (oracle/runner/ParseOracle.java fixes the same values).
fn oracle() -> Vec<(&'static str, Value)> {
    vec![
        ("api", json!("com.sun.source.util.JavacTask.parse()")),
        ("java.runtime.version", json!("25.0.5+8-LTS")),
        ("java.vendor", json!("Eclipse Adoptium")),
        ("options", json!(["--release", "25", "-proc:none"])),
        ("preview", json!(false)),
        ("release", json!("25")),
        ("source_encoding", json!("UTF-8")),
    ]
}

fn read_bytes(path: &PathBuf) -> R<Vec<u8>> {
    fs::read(path).map_err(|e| format!("{}: cannot read: {e}", path.display()))
}

fn parse_json(text: &str, whence: &str) -> R<Value> {
    serde_json::from_str(text).map_err(|e| format!("{whence}: malformed JSON: {e}"))
}

fn files(dir: &PathBuf, ext: &str) -> R<Vec<String>> {
    let rd = fs::read_dir(dir).map_err(|e| format!("{}: cannot list: {e}", dir.display()))?;
    let mut names: Vec<String> = rd
        .filter_map(|e| e.ok()?.file_name().into_string().ok())
        .filter(|n| n.ends_with(ext))
        .collect();
    names.sort();
    Ok(names)
}

fn obj<'a>(v: &'a Value) -> Option<&'a Map<String, Value>> {
    v.as_object()
}

// --- inputs ----------------------------------------------------------------------------------------------------

#[derive(Debug)]
struct Assertion {
    inn: String,
    text: String,
    require: Vec<(String, bool)>,
    forbid: Vec<String>,
}

#[derive(Debug)]
struct Case {
    id: String,
    sha256: String,
    source: String,
    expect_error: bool,
    asserts: Vec<Assertion>,
}

struct Set {
    name: String,
    sha: String,
    cases: Vec<Case>,
}

fn strings(v: &Value) -> Option<Vec<String>> {
    v.as_array()?.iter().map(|x| x.as_str().map(str::to_owned)).collect()
}

// Every assertion field the replay reads is checked here, so a wrong shape is an input error, not a panic.
fn check_assertions(name: &str, id: &str, c: &Map<String, Value>) -> R<Vec<Assertion>> {
    let Some(list) = c.get("assert") else { return Ok(vec![]) };
    let whence = format!("{name}: {id} assert");
    let list = list.as_array().ok_or(format!("{whence} must be an array"))?;
    let mut out = vec![];
    for a in list {
        let a = obj(a)
            .filter(|a| a.get("type").and_then(Value::as_str) == Some("range-kinds"))
            .ok_or(format!("{whence}: each assertion is an object of type \"range-kinds\""))?;
        let (Some(inn), Some(text)) = (
            a.get("in").and_then(Value::as_str),
            a.get("text").and_then(Value::as_str),
        ) else {
            return Err(format!("{whence}: \"in\" and \"text\" must be strings"));
        };
        let bad_require = format!("{whence}: \"require\" must be an array of {{kind: string, named: boolean}}");
        let require = match a.get("require") {
            None => vec![],
            Some(r) => r
                .as_array()
                .ok_or(bad_require.clone())?
                .iter()
                .map(|r| {
                    let r = obj(r)?;
                    Some((r.get("kind")?.as_str()?.to_owned(), r.get("named")?.as_bool()?))
                })
                .collect::<Option<Vec<_>>>()
                .ok_or(bad_require)?,
        };
        let forbid = match a.get("forbid") {
            None => vec![],
            Some(f) => strings(f).ok_or(format!("{whence}: \"forbid\" must be an array of strings"))?,
        };
        out.push(Assertion { inn: inn.into(), text: text.into(), require, forbid });
    }
    Ok(out)
}

fn parse_case(line: &str, name: &str, n: usize) -> R<Case> {
    let v = parse_json(line, &format!("{name}:{n}"))?;
    let c = obj(&v).ok_or(format!("{name}: a case line is not an object"))?;
    let get = |key: &str| {
        c.get(key)
            .and_then(Value::as_str)
            .map(str::to_owned)
            .ok_or(format!("{name}: a case has no string \"{key}\""))
    };
    let (id, sha, source) = (get("id")?, get("sha256")?, get("source")?);
    if !c.get("provenance").is_some_and(Value::is_object) {
        return Err(format!("{name}: {id} needs a \"provenance\" object"));
    }
    if !c.get("file").is_none_or(|f| f.is_null() || f.is_string()) {
        return Err(format!("{name}: {id} \"file\" must be a string or null"));
    }
    if c.get("expectError").is_some_and(|e| e != &json!(true)) {
        return Err(format!("{name}: {id} \"expectError\" must be true when present"));
    }
    let asserts = check_assertions(name, &id, c)?;
    let actual = sha256(source.as_bytes());
    if actual != sha {
        return Err(format!("{name}: {id} sha256 is {sha}, its source hashes to {actual}"));
    }
    Ok(Case { id, sha256: sha, source, expect_error: c.contains_key("expectError"), asserts })
}

fn load_cases() -> R<Vec<Set>> {
    let dir = root().join("oracle/data/cases");
    let (mut sets, mut ids) = (vec![], HashSet::new());
    for name in files(&dir, ".jsonl")? {
        let bytes = read_bytes(&dir.join(&name))?;
        let text = String::from_utf8(bytes.clone()).map_err(|e| format!("{name}: not UTF-8: {e}"))?;
        let mut cases = vec![];
        for (i, line) in text.split('\n').enumerate().filter(|(_, l)| !l.trim().is_empty()) {
            let c = parse_case(line, &name, i + 1)?;
            if !ids.insert(c.id.clone()) {
                return Err(format!("duplicate case id {}", c.id));
            }
            cases.push(c);
        }
        if cases.is_empty() {
            return Err(format!("{name}: no cases"));
        }
        sets.push(Set { name, sha: sha256(&bytes), cases });
    }
    if sets.is_empty() {
        return Err("no case sets".into());
    }
    Ok(sets)
}

type Verdicts = HashMap<String, Vec<String>>;

// Verdict files are bound by meta.cases_sha256 to exactly one case set; the result maps case id -> error codes.
fn load_verdicts(sets: &[Set]) -> R<(Verdicts, String)> {
    let dir = root().join("oracle/data/verdicts");
    let (mut verdicts, mut covered, mut levels) = (Verdicts::new(), HashSet::new(), HashSet::new());
    let runner_sha = sha256(&read_bytes(&root().join("oracle/runner/ParseOracle.java"))?);
    for name in files(&dir, ".json")? {
        let file = parse_json(&String::from_utf8_lossy(&read_bytes(&dir.join(&name))?), &name)?;
        let (Some(meta), Some(v)) = (
            file.get("meta").and_then(obj),
            file.get("verdicts").and_then(obj),
        ) else {
            return Err(format!("{name}: must be an object with \"meta\" and \"verdicts\" objects"));
        };
        let set = sets
            .iter()
            .find(|s| meta.get("cases_sha256").and_then(Value::as_str) == Some(&s.sha))
            .ok_or(format!("{name}: made from cases that are not in the repository"))?;
        if !covered.insert(set.name.clone()) {
            return Err(format!("{name}: a second verdict file for {}", set.name));
        }
        for (key, want) in oracle() {
            let got = meta.get(key).unwrap_or(&Value::Null);
            if got != &want {
                return Err(format!("{name}: meta.{key} is {got}, the oracle is {want}"));
            }
        }
        if meta.get("case_count") != Some(&json!(set.cases.len())) {
            return Err(format!("{name}: meta.case_count is not {}, the number of cases in {}", set.cases.len(), set.name));
        }
        if meta.get("runner_sha256").and_then(Value::as_str) != Some(&runner_sha) {
            return Err(format!("{name}: made by a different runner than oracle/runner"));
        }
        let level = |k: &str| meta.get(k).and_then(Value::as_str).unwrap_or("").to_owned();
        levels.insert(format!("{} {}", level("java.vendor"), level("java.runtime.version")));
        if !v.keys().eq(set.cases.iter().map(|c| &c.id)) {
            return Err(format!("{name}: verdict ids differ from {}", set.name));
        }
        for (id, codes) in v {
            let codes = strings(codes).ok_or(format!("{name}: the verdict of {id} is not an array of strings"))?;
            verdicts.insert(id.clone(), codes);
        }
    }
    if let Some(s) = sets.iter().find(|s| !covered.contains(&s.name)) {
        return Err(format!("{}: no verdict file", s.name));
    }
    if levels.len() != 1 {
        return Err(format!("verdict files come from different JDKs: {levels:?}"));
    }
    Ok((verdicts, levels.into_iter().next().unwrap()))
}

// --- judging ---------------------------------------------------------------------------------------------------

#[derive(Debug)]
struct Judged {
    ok: bool,
    has_syntax_error: bool,
    reasons: Vec<String>,
    tree: String,
}

fn preorder(root: Node) -> Vec<Node> {
    let (mut nodes, mut cursor) = (vec![], root.walk());
    loop {
        nodes.push(cursor.node());
        if cursor.goto_first_child() {
            continue;
        }
        while !cursor.goto_next_sibling() {
            if !cursor.goto_parent() {
                return nodes;
            }
        }
    }
}

// Byte offsets; the assertion text must occur exactly once (overlapping matches count) in the source.
fn locate(c: &Case, a: &Assertion) -> R<(usize, usize)> {
    let at = c.source.find(&a.inn).ok_or_else(|| not_unique(c, a))?;
    let step = c.source[at..].chars().next().map_or(1, char::len_utf8);
    if c.source[at + step..].contains(&a.inn) {
        return Err(not_unique(c, a));
    }
    let inner = a.inn.find(&a.text).ok_or(format!(
        "{}: assertion text {:?} is not inside {:?}",
        c.id, a.text, a.inn
    ))?;
    Ok((at + inner, at + inner + a.text.len()))
}

fn not_unique(c: &Case, a: &Assertion) -> String {
    format!("{}: assertion text {:?} is not unique in the source", c.id, a.inn)
}

// "range-kinds": among all nodes (anonymous and named) inside the range of "text" (found in "in"), every "require"
// {kind, named} is present and no node has a "forbid" kind.
fn assertion(c: &Case, a: &Assertion, nodes: &[Node]) -> R<Vec<String>> {
    let (from, to) = locate(c, a)?;
    let inside: Vec<&Node> = nodes.iter().filter(|n| n.start_byte() >= from && n.end_byte() <= to).collect();
    let seen = inside
        .iter()
        .map(|n| if n.is_named() { n.kind().to_owned() } else { format!("\"{}\"", n.kind()) })
        .collect::<Vec<_>>()
        .join(" ");
    let mut reasons = vec![];
    for (kind, named) in &a.require {
        if !inside.iter().any(|n| n.kind() == kind && n.is_named() == *named) {
            let found = if seen.is_empty() { "none" } else { &seen };
            reasons.push(format!(
                "{:?} has no {} {kind} node (found: {found})",
                a.text,
                if *named { "named" } else { "anonymous" }
            ));
        }
    }
    for kind in &a.forbid {
        if inside.iter().any(|n| n.kind() == kind) {
            reasons.push(format!("{:?} has a {kind} node (found: {seen})", a.text));
        }
    }
    Ok(reasons)
}

fn judge(parser: &mut Parser, c: &Case) -> R<Judged> {
    let tree = parser.parse(&c.source, None).ok_or(format!("{}: parse returned no tree", c.id))?;
    let root = tree.root_node();
    let nodes = preorder(root);
    let len = c.source.len();
    let mut reasons = vec![];
    if root.has_error() {
        reasons.push("root hasError".to_owned());
    }
    let count = |pred: &dyn Fn(&Node) -> bool| nodes.iter().filter(|n| pred(n)).count();
    let errors = count(&|n| n.is_error());
    let missing = count(&|n| n.is_missing());
    // A missing node is zero-width by construction; count it once, as missing (as mssql's tree-check does).
    let zero = count(&|n| !n.is_missing() && n.start_byte() == n.end_byte() && len > 0);
    if errors > 0 {
        reasons.push(format!("{errors} ERROR"));
    }
    if missing > 0 {
        reasons.push(format!("{missing} MISSING"));
    }
    if zero > 0 {
        reasons.push(format!("{zero} zero-width"));
    }
    if root.end_byte() != len {
        reasons.push(format!("root ends at {}, input has {len}", root.end_byte()));
    }
    for a in &c.asserts {
        reasons.extend(assertion(c, a, &nodes)?);
    }
    Ok(Judged { ok: reasons.is_empty(), has_syntax_error: errors > 0 || missing > 0, reasons, tree: root.to_sexp() })
}

fn judge_all(sets: &[Set]) -> R<Vec<(String, Judged)>> {
    let mut parser = Parser::new();
    parser.set_language(&tree_sitter_java::LANGUAGE.into()).map_err(|e| e.to_string())?;
    let mut out = vec![];
    for c in sets.iter().flat_map(|s| &s.cases) {
        out.push((c.id.clone(), judge(&mut parser, c)?));
    }
    Ok(out)
}

// --- baseline --------------------------------------------------------------------------------------------------

fn load_expected(sets: &[Set], verdicts: &Verdicts) -> R<Map<String, Value>> {
    let name = "expected-failures.json";
    let path = root().join("oracle/data").join(name);
    let expected = parse_json(&String::from_utf8_lossy(&read_bytes(&path)?), name)?;
    let (Some(cases), Some(base)) = (
        expected.get("cases").and_then(obj),
        expected.get("grammar_base").and_then(obj),
    ) else {
        return Err(format!("{name}: needs \"grammar_base\" and \"cases\" objects"));
    };
    let by_id: HashMap<&str, &Case> = sets.iter().flat_map(|s| &s.cases).map(|c| (c.id.as_str(), c)).collect();
    for (key, want) in [("commit", BASE_COMMIT), ("parser_c_sha256", BASE_PARSER_C_SHA256), ("grammar_js_sha256", BASE_GRAMMAR_JS_SHA256)] {
        if base.get(key).and_then(Value::as_str) != Some(want) {
            return Err(format!("{name}: grammar_base.{key} is not {want}, the base v1.0.0"));
        }
    }
    for (id, e) in cases {
        let e = obj(e).ok_or(format!("{name}: the entry of {id} must be an object"))?;
        for key in ["k", "sha256", "base_tree"] {
            if !e.get(key).and_then(Value::as_str).is_some_and(|s| !s.is_empty()) {
                return Err(format!("{name}: the entry of {id} needs a non-empty string \"{key}\""));
            }
        }
        let case = by_id.get(id.as_str()).ok_or(format!("{name}: unknown case {id}"))?;
        if e["sha256"].as_str() != Some(&case.sha256) {
            return Err(format!("{name}: {id} is bound to a different input"));
        }
        if !verdicts[id].is_empty() {
            return Err(format!("{name}: {id} is not a confirmed mismatch, javac rejected it"));
        }
    }
    for c in by_id.values() {
        if c.expect_error && verdicts[&c.id].is_empty() && !cases.contains_key(&c.id) {
            return Err(format!("{} expects an error but javac accepts it and no expected failure is recorded", c.id));
        }
    }
    Ok(cases.clone())
}

#[derive(Default, Debug, PartialEq)]
struct Comparison {
    mismatches: Vec<String>,
    unlisted: Vec<String>,
    stale: Vec<String>,
    changed_tree: Vec<String>,
    rejected_clean: Vec<String>,
}

fn compare(expected: &Map<String, Value>, verdicts: &Verdicts, results: &[(String, Judged)]) -> Comparison {
    let ids = |pred: &dyn Fn(&str, &Judged) -> bool| -> Vec<String> {
        results.iter().filter(|(id, j)| pred(id, j)).map(|(id, _)| id.clone()).collect()
    };
    let mismatches = ids(&|id, j| verdicts[id].is_empty() && !j.ok);
    let listed: Vec<&String> = expected.keys().collect();
    Comparison {
        unlisted: mismatches.iter().filter(|id| !expected.contains_key(*id)).cloned().collect(),
        stale: listed.iter().filter(|id| !mismatches.contains(id)).map(|s| (*s).clone()).collect(),
        changed_tree: listed
            .iter()
            .filter(|id| results.iter().any(|(r, j)| r == **id && !j.ok && verdicts[r.as_str()].is_empty() && expected[**id]["base_tree"] != json!(j.tree)))
            .map(|s| (*s).clone())
            .collect(),
        rejected_clean: ids(&|id, j| !verdicts[id].is_empty() && j.ok),
        mismatches,
    }
}

fn run() -> R<usize> {
    let sets = load_cases()?;
    let (verdicts, jdk) = load_verdicts(&sets)?;
    let expected = load_expected(&sets, &verdicts)?;
    let results = judge_all(&sets)?;
    // At the grammar base the recorded base trees must be exactly the current trees; after a fix PR changes the parser
    // they are history, and a changed tree is only noted.
    let at_base = sha256(&read_bytes(&root().join("src/parser.c"))?) == BASE_PARSER_C_SHA256;
    if at_base {
        for (id, j) in &results {
            if expected.get(id).is_some_and(|e| e["base_tree"] != json!(j.tree)) {
                return Err(format!("expected-failures.json: the base_tree of {id} is not its tree at the grammar base"));
            }
        }
    }
    let r = compare(&expected, &verdicts, &results);
    let missed: Vec<&str> = sets
        .iter()
        .flat_map(|s| &s.cases)
        .filter(|c| c.expect_error && !results.iter().any(|(id, j)| *id == c.id && j.has_syntax_error))
        .map(|c| c.id.as_str())
        .collect();

    println!("oracle: {jdk}, --release 25, preview off; {} cases", results.len());
    for (id, j) in &results {
        let v = &verdicts[id];
        let javac = if v.is_empty() { "accepted".to_owned() } else { format!("rejected {}", v.join(",")) };
        let tree = if j.ok { "clean".to_owned() } else { format!("bad ({})", j.reasons.join("; ")) };
        let note = if r.mismatches.contains(id) {
            if r.unlisted.contains(id) { "MISMATCH" } else { "expected failure" }
        } else if r.rejected_clean.contains(id) {
            "rejected-clean"
        } else {
            "agree"
        };
        println!("{id:<44} javac {javac:<38} tree {tree}  [{note}]");
    }
    if !at_base {
        println!("note: src/parser.c differs from the grammar base {}", &BASE_COMMIT[..7]);
    }
    for id in &r.changed_tree {
        println!("note: {id} still fails, but its tree differs from the recorded base tree");
    }
    if !r.rejected_clean.is_empty() {
        println!("info: {} case(s) javac rejects parse clean (the grammar is not required to reject them)", r.rejected_clean.len());
    }
    for id in &r.unlisted {
        eprintln!("not in expected-failures.json: {id} (javac accepts it, the tree is bad)");
    }
    for id in &r.stale {
        eprintln!("listed in expected-failures.json but no longer fails: {id} (delete the entry)");
    }
    for id in &missed {
        eprintln!("expected ERROR or MISSING: {id}");
    }
    let bad = r.unlisted.len() + r.stale.len() + missed.len();
    if bad > 0 {
        println!("FAIL: {bad} unexpected result(s)");
    } else {
        println!("OK: {} expected failure(s), no other mismatch", r.mismatches.len());
    }
    Ok(bad)
}

#[test]
fn oracle_replay_equals_baseline() {
    match run() {
        Ok(0) => {}
        Ok(bad) => panic!("{bad} unexpected result(s); see the lines above"),
        Err(e) => panic!("inconsistent inputs: {e}"),
    }
}

// --- self-tests --------------------------------------------------------------------------------------------------

fn case(source: &str, asserts: Vec<Assertion>) -> Case {
    Case { id: "t/x".into(), sha256: sha256(source.as_bytes()), source: source.into(), expect_error: false, asserts }
}

fn judged(source: &str, asserts: Vec<Assertion>) -> R<Judged> {
    let mut parser = Parser::new();
    parser.set_language(&tree_sitter_java::LANGUAGE.into()).unwrap();
    judge(&mut parser, &case(source, asserts))
}

fn line(source: &str, sha: &str) -> String {
    json!({"id": "t/x", "sha256": sha, "source": source, "provenance": {}}).to_string()
}

#[test]
fn self_judge_flags_clean_and_bad_trees() {
    assert!(judged("class A {}", vec![]).unwrap().ok);
    let bad = judged("class A {", vec![]).unwrap();
    assert!(!bad.ok && bad.has_syntax_error, "{:?}", bad.reasons);
    assert!(bad.reasons.iter().any(|r| r == "root hasError"));
}

#[test]
fn self_assertions_require_and_forbid() {
    let a = |require: Vec<(&str, bool)>, forbid: Vec<&str>| Assertion {
        inn: "int x".into(),
        text: "x".into(),
        require: require.into_iter().map(|(k, n)| (k.to_owned(), n)).collect(),
        forbid: forbid.into_iter().map(str::to_owned).collect(),
    };
    let src = "class A { int x; }";
    assert!(judged(src, vec![a(vec![("identifier", true)], vec![])]).unwrap().ok);
    let missing = judged(src, vec![a(vec![("identifier", false)], vec![])]).unwrap();
    assert_eq!(missing.reasons.len(), 1, "{:?}", missing.reasons);
    assert!(judged(src, vec![a(vec![], vec!["identifier"])]).unwrap().reasons[0].contains("has a identifier node"));
    // The text must occur exactly once, also when matches overlap.
    let dup = Assertion { inn: "aa".into(), text: "a".into(), require: vec![], forbid: vec![] };
    assert!(locate(&case("class A { int aaa; }", vec![]), &dup).unwrap_err().contains("not unique"));
}

#[test]
fn self_case_lines_reject_inconsistent_inputs() {
    let sha = sha256(b"class A {}");
    assert!(parse_case(&line("class A {}", &sha), "t", 1).is_ok());
    assert!(parse_case(&line("class B {}", &sha), "t", 1).unwrap_err().contains("its source hashes to"));
    assert!(parse_case("{", "t", 1).unwrap_err().contains("malformed JSON"));
    assert!(parse_case("[]", "t", 1).unwrap_err().contains("not an object"));
    let bad_assert = json!({"id": "t/x", "sha256": sha, "source": "class A {}", "provenance": {}, "assert": [{"type": "x"}]});
    assert!(parse_case(&bad_assert.to_string(), "t", 1).unwrap_err().contains("range-kinds"));
}

#[test]
fn self_compare_separates_unlisted_stale_and_rejected_clean() {
    let j = |ok: bool| Judged { ok, has_syntax_error: !ok, reasons: vec![], tree: "(t)".into() };
    let results = vec![("a".to_owned(), j(false)), ("b".to_owned(), j(false)), ("c".to_owned(), j(true)), ("d".to_owned(), j(true))];
    let verdicts: Verdicts = [("a", vec![]), ("b", vec![]), ("c", vec![]), ("d", vec!["compiler.err.x".to_owned()])]
        .into_iter()
        .map(|(k, v)| (k.to_owned(), v))
        .collect();
    let mut expected = Map::new();
    expected.insert("a".into(), json!({"base_tree": "(old)"}));
    expected.insert("c".into(), json!({"base_tree": "(t)"}));
    let r = compare(&expected, &verdicts, &results);
    assert_eq!(r.mismatches, ["a", "b"]);
    assert_eq!(r.unlisted, ["b"]);
    assert_eq!(r.stale, ["c"]);
    assert_eq!(r.changed_tree, ["a"]);
    assert_eq!(r.rejected_clean, ["d"]);
}
