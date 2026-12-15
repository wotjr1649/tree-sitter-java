/**
 * @file Java grammar for tree-sitter
 * @author Ayman Nadeem <aymannadeem@github.com>
 * @author Max Brunsfeld <maxbrunsfeld@gmail.com>
 * @author Amaan Qureshi <amaanq12@gmail.com>
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// JLS 25 3.10.1-2: one or more underscores may separate digits (tree-sitter-java issue #227).
const DIGITS = token(choice('0', seq(/[1-9]/, optional(seq(optional(/_+/), sep1(/[0-9]+/, /_+/))))));
// JLS Digits: leading zeros allowed; 00d and 0__1e1f are decimal floats, not octal.
const DECIMAL_DIGITS = token(sep1(/[0-9]+/, /_+/));
const HEX_DIGITS = token(sep1(/[A-Fa-f0-9]+/, /_+/));
// JLS 25 §3.3: a Unicode escape can supply the backslash of a quote escape.
const UNICODE_BACKSLASH = /\\u+005[cC]/;
// Single underscores only: the non-Java 0o/0O octal prefix keeps its base behaviour (javac rejects it).
const SINGLE_UNDERSCORE_OCTAL = token(sep1(/[0-7]+/, '_'));

/* eslint-disable no-multi-spaces */

const PREC = {
  // https://introcs.cs.princeton.edu/java/11precedence/
  COMMENT: 0,         // //  /*  */
  ASSIGN: 1,          // =  += -=  *=  /=  %=  &=  ^=  |=  <<=  >>=  >>>=
  DECL: 2,
  ELEMENT_VAL: 2,
  TERNARY: 3,         // ?:
  OR: 4,              // ||
  AND: 5,             // &&
  BIT_OR: 6,          // |
  BIT_XOR: 7,         // ^
  BIT_AND: 8,         // &
  EQUALITY: 9,        // ==  !=
  GENERIC: 10,
  REL: 10,            // <  <=  >  >=  instanceof
  SHIFT: 11,          // <<  >>  >>>
  ADD: 12,            // +  -
  MULT: 13,           // *  /  %
  CAST: 14,           // (Type)
  UNARY: 15,          // ++a  --a  +  -  !  ~
  POSTFIX: 16,        // a++  a--
  CLASS_LITERAL: 17,  // .
};

/* eslint-enable no-multi-spaces */

// Share operator precedence and fields between ordinary expressions and arrow labels.
function expressionRule(name, production) {
  return {
    [name]: $ => production($, $.expression, true),
    [`_switch_${name}`]: $ => production($, $._switch_label_expression, false),
  };
}

// Share label syntax while keeping both delimiters available for error recovery.
function switchLabelRules(label) {
  return {
    switch_label: $ => choice(
      label($, $.expression, $.guard),
      // Prefer the label that leaves the rule arrow outside a lambda.
      prec.dynamic(1, $._arrow_switch_label),
    ),
    _arrow_switch_label: $ => label($, $._switch_label_expression, alias($._arrow_guard, $.guard)),
  };
}

function unaryExpression(operator, expression) {
  return prec.left(PREC.UNARY, seq(field('operator', operator), field('operand', expression)));
}

function prefixUpdateExpression(expression) {
  return prec.left(PREC.UNARY, seq(choice('++', '--'), expression));
}

const openModuleWith = () => choice('open', 'module', 'with');

const methodDeclaration = $ => seq(
  optional($.modifiers),
  $._method_header,
  choice(field('body', $.block), ';'),
);

const variableDeclaration = $ => seq(
  optional($.modifiers),
  field('type', $._unannotated_type),
  $._variable_declarator_list,
  ';',
);

const packageDeclaration = $ => seq(
  optional($._declaration_annotations),
  'package',
  $._name,
  ';',
);

const importDeclaration = $ => seq(
  'import',
  choice(
    seq(
      optional('static'),
      $._name,
      optional(seq('.', $.asterisk)),
    ),
    // JLS 25 §7.5.5 single-module import (JEP 511); no `static`, no `.*`
    seq('module', $._name),
  ),
  ';',
);

module.exports = grammar({
  name: 'java',

  extras: $ => [
    $.line_comment,
    $.block_comment,
    /\s/,
  ],

  supertypes: $ => [
    $.expression,
    $.declaration,
    $.statement,
    $.primary_expression,
    $._literal,
    $._type,
    $._unannotated_type,
    $.module_directive,
  ],

  inline: $ => [
    $._annotation, // Inlining reduces the generated parse table.
    $._assignment_target,
    $._name,
    $._simple_type,
    $._class_body_declaration,
    $._variable_initializer,
  ],

  conflicts: $ => [
    [$.primary_expression, $._non_primitive_cast_type],
    [$._parenthesized_assignment_target, $.primary_expression, $._non_primitive_cast_type],
    [$.inferred_parameters, $.primary_expression, $._non_primitive_cast_type],
    [$.modifiers, $._annotated_signed_operand_cast_type, $._annotated_non_primitive_cast_type, $.annotated_type, $.receiver_parameter],
    [$._parenthesized_assignment_target, $.inferred_parameters, $.primary_expression, $._non_primitive_cast_type],
    [$._non_primitive_cast_type, $._reserved_identifier],
    // Both label interpretations can start with the same expression.
    [$.cast_expression, $._switch_cast_expression],
    [$.switch_label, $._arrow_switch_label],
    [$.expression, $._switch_label_expression],
    [$.modifiers, $.annotated_type, $.module_declaration, $.package_declaration],
    [$.modifiers, $.annotated_type, $.module_declaration, $.package_declaration, $._root_package_declaration],
    [$.module_declaration, $._unannotated_type],
    // `enum E { @A sealed }`: `sealed` after annotations is a modifier or the constant name.
    [$.modifiers],
    // A closing parenthesis can end a target, a value, a cast type, or lambda parameters.
    [$._parenthesized_assignment_target, $.primary_expression],
    [$._parenthesized_assignment_target, $.inferred_parameters, $.primary_expression],
    [$._unannotated_type, $.primary_expression],
    [$._unannotated_type, $._reserved_identifier],
    [$._unannotated_type, $._reserved_identifier, $.scoped_type_identifier, $.method_reference],
    [$._unannotated_type, $.primary_expression, $.scoped_type_identifier, $.method_reference],
    [$._unannotated_type, $.scoped_type_identifier, $.method_reference],
    [$._unannotated_type, $.scoped_type_identifier],
    [$._unannotated_type, $.generic_type],
    [$.generic_type, $.primary_expression],
    [$.generic_type, $._reserved_identifier],
    [$.expression, $.statement],
    [$.lambda_expression, $.primary_expression],
    [$.inferred_parameters, $.primary_expression],
    [$.argument_list, $.record_pattern_body],
    [$.yield_statement, $._reserved_identifier],
    // `case @A ...`: pattern modifiers or an annotated type, as for `modifiers` above
    [$.type_pattern, $.annotated_type],
  ],

  word: $ => $.identifier,

  reserved: {
    // JLS 25 §3.8–3.10: reserved keywords and boolean/null literals cannot be identifiers.
    global: $ => [
      'abstract', 'assert', $.boolean_type, 'break', 'byte', 'case', 'catch', 'char', 'class', $._const,
      'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'final', 'finally', 'float',
      'for', $._goto, 'if', 'implements', 'import', 'instanceof', 'int', 'interface', 'long', 'native',
      'new', 'package', 'private', 'protected', 'public', 'return', 'short', 'static', 'strictfp',
      $.super, 'switch', 'synchronized', $.this, 'throw', 'throws', 'transient', 'try', $.void_type,
      'volatile', 'while', $.underscore_pattern, $.true, $.false, $.null_literal,
    ],
  },

  rules: {
    program: $ => repeat($._toplevel_statement),

    _toplevel_statement: $ => choice(
      $.statement,
      $.method_declaration,
      // Cover the root aliases with declaration so the generated schema retains statement.
      prec(-1, $.declaration),
      alias($._root_import_declaration, $.import_declaration),
      alias($._root_package_declaration, $.package_declaration),
    ),

    // Literals

    _literal: $ => choice(
      $.decimal_integer_literal,
      $.hex_integer_literal,
      $.octal_integer_literal,
      $.binary_integer_literal,
      $.decimal_floating_point_literal,
      $.hex_floating_point_literal,
      $.true,
      $.false,
      $.character_literal,
      $.string_literal,
      $.null_literal,
    ),

    decimal_integer_literal: _ => token(seq(
      DIGITS,
      optional(choice('l', 'L')),
    )),

    hex_integer_literal: _ => token(seq(
      choice('0x', '0X'),
      HEX_DIGITS,
      optional(choice('l', 'L')),
    )),

    octal_integer_literal: _ => token(seq(
      choice(
        seq(choice('0o', '0O'), SINGLE_UNDERSCORE_OCTAL),
        seq('0', optional(/_+/), sep1(/[0-7]+/, /_+/)),
      ),
      optional(choice('l', 'L')),
    )),

    binary_integer_literal: _ => token(seq(
      choice('0b', '0B'),
      sep1(/[01]+/, /_+/),
      optional(choice('l', 'L')),
    )),

    decimal_floating_point_literal: _ => token(choice(
      seq(DECIMAL_DIGITS, '.', optional(DECIMAL_DIGITS), optional(seq((/[eE]/), optional(choice('-', '+')), DECIMAL_DIGITS)), optional(/[fFdD]/)),
      seq('.', DECIMAL_DIGITS, optional(seq((/[eE]/), optional(choice('-', '+')), DECIMAL_DIGITS)), optional(/[fFdD]/)),
      seq(DECIMAL_DIGITS, /[eE]/, optional(choice('-', '+')), DECIMAL_DIGITS, optional(/[fFdD]/)),
      seq(DECIMAL_DIGITS, /[fFdD]/),
    )),

    hex_floating_point_literal: _ => token(seq(
      choice('0x', '0X'),
      choice(
        seq(HEX_DIGITS, optional('.')),
        seq(optional(HEX_DIGITS), '.', HEX_DIGITS),
      ),
      optional(seq(
        /[pP]/,
        optional(choice('-', '+')),
        DECIMAL_DIGITS,
        optional(/[fFdD]/),
      )),
    )),

    true: _ => 'true',

    false: _ => 'false',

    character_literal: _ => token(choice(
      seq(
        '\'',
        repeat1(choice(
          /[^\\'\n\x00]/,
          /\\./,
          /\\\n/,
        )),
        '\'',
      ),
      seq('\'', UNICODE_BACKSLASH, choice('\'', '\\'), '\''),
      // Exactly one raw NUL. A NUL in the repeat above would also accept '<NUL><NUL>' and '<NUL>a', which javac rejects.
      '\'\x00\'',
    )),

    string_literal: $ => choice($._string_literal, $._multiline_string_literal),
    _string_literal: $ => seq(
      '"',
      repeat(choice(
        $.string_fragment,
        $._string_escape_sequence,
        $.string_interpolation,
        seq(repeat1($._mixed_backslash_escape), choice(
          alias($._string_fragment_after_mixed_backslash, $.string_fragment),
          $._string_escape_sequence,
          $.string_interpolation,
        )),
      )),
      repeat($._mixed_backslash_escape),
      '"',
    ),
    _multiline_string_literal: $ => seq(
      '"""',
      repeat(choice(
        alias($._multiline_string_fragment, $.multiline_string_fragment),
        $._escape_sequence,
        $.string_interpolation,
      )),
      '"""',
    ),
    // Workaround to https://github.com/tree-sitter/tree-sitter/issues/1156
    // We give names to the token() constructs containing a regexp
    // so as to obtain a node in the CST.

    // The generator renders a negated class like [^"\\] without NUL. `([^"\\]|\x00)` merges back into one such class,
    // so NUL needs its own transition: `([^"\\]+|\x00)`. The same holds for the multiline fragment and char literal.
    string_fragment: _ => token.immediate(prec(1, /([^"\\]+|\x00)+/)),
    _multiline_string_fragment: _ => choice(
      // Prefer text over comment extras while leaving the closing delimiter ahead of a single quote.
      token(prec(PREC.COMMENT + 1, /([^"\\]+|\x00)+/)),
      /"([^"\\]+|\x00|\\")*/,
    ),

    string_interpolation: $ => seq(
      '\\{',
      $.expression,
      '}',
    ),

    // A raw backslash followed by u starts a Unicode escape, even after a translated backslash.
    _string_fragment_after_mixed_backslash: _ => token.immediate(prec(1, choice(
      /[^u"\\]([^"\\]+|\x00)*/,
      /\x00([^"\\]+|\x00)*/,
    ))),

    _mixed_backslash_escape: $ => seq(
      alias($._encoded_backslash, $.escape_sequence),
      alias($._raw_backslash, $.escape_sequence),
    ),
    // Prefer complete Unicode tokens over the raw backslash of a mixed pair.
    _encoded_backslash: _ => token.immediate(prec(3, UNICODE_BACKSLASH)),
    _raw_backslash: _ => token.immediate(prec(1, /\\/)),

    _string_escape_sequence: $ => choice($.escape_sequence, alias($._encoded_backslash, $.escape_sequence)),
    _escape_sequence: $ => choice(
      alias(token.immediate(/\\(\r\n?|\n)/), $.escape_sequence),
      prec(2, token.immediate(seq('\\', /[^bfnrtsu'\"\\\r\n]/))),
      // Keep the text block's existing fallback for malformed Unicode escapes.
      token.immediate(prec(2, /\\u/)),
      prec(1, $._string_escape_sequence),
      $._mixed_backslash_escape,
    ),
    escape_sequence: _ => token.immediate(choice(
      prec(3, seq(UNICODE_BACKSLASH, choice('"', UNICODE_BACKSLASH))),
      prec(2, seq('\\', choice(/u+[0-9a-fA-F]{4}/, /u\{[0-9a-fA-F]+\}/))),
      seq(
        '\\',
        choice(
          /[^xu0-7\r\n]/,
          /[0-7]{1,3}/,
          /x[0-9a-fA-F]{2}/,
        ),
      ),
    )),

    null_literal: _ => 'null',

    // Expressions

    expression: $ => choice(
      $.assignment_expression,
      $.binary_expression,
      $.instanceof_expression,
      $.lambda_expression,
      $.ternary_expression,
      $.update_expression,
      alias($._prefix_update_expression, $.update_expression),
      $.primary_expression,
      $.unary_expression,
      alias($._signed_unary_expression, $.unary_expression),
      $.cast_expression,
      $.switch_expression,
    ),

    ...expressionRule('cast_expression', ($, expression, allowLambda) => {
      const unsignedOperand = choice(
        $.primary_expression,
        $.switch_expression,
        alias($._postfix_update_expression, $.update_expression),
        // Preserve the single-type prefix update tolerance (K21).
        alias(allowLambda ? $._prefix_update_expression : $._switch_prefix_update_expression, $.update_expression),
        allowLambda ? $.unary_expression : alias($._switch_unary_expression, $.unary_expression),
        allowLambda ? $.cast_expression : alias($._switch_cast_expression, $.cast_expression),
        ...(allowLambda ? [$.lambda_expression] : []),
      );
      return prec(PREC.CAST, choice(
        // javac also accepts a signed operand after a generic or array type.
        seq(
          '(',
          field('type', choice($._signed_operand_cast_type, alias($._annotated_signed_operand_cast_type, $.annotated_type))),
          ')',
          field('value', expression),
        ),
        seq(
          '(',
          field('type', choice($._non_primitive_cast_type, alias($._annotated_non_primitive_cast_type, $.annotated_type))),
          ')',
          field('value', unsignedOperand),
        ),
        seq(
          '(',
          field('type', $._type),
          repeat1(seq('&',
            // Keep _type reductions for queries. The lower-priority alternative
            // lets the schema generator collapse its concrete field types.
            field('type', choice($._type, prec(-1, $._unannotated_type))),
          )),
          ')',
          field('value', choice(
            $.primary_expression,
            ...(allowLambda ? [$.lambda_expression] : []),
            alias($._postfix_update_expression, $.update_expression),
          )),
        ),
      ));
    }),

    ...expressionRule('assignment_expression', ($, expression) => prec.right(PREC.ASSIGN, seq(
      field('left', $._assignment_target),
      field('operator', choice('=', '+=', '-=', '*=', '/=', '&=', '|=', '^=', '%=', '<<=', '>>=', '>>>=')),
      field('right', expression),
    ))),

    _assignment_target: $ => choice(
      $.identifier,
      $._reserved_identifier,
      $.field_access,
      $.array_access,
      alias($._parenthesized_assignment_target, $.parenthesized_expression),
    ),

    _parenthesized_assignment_target: $ => seq('(', $._assignment_target, ')'),

    ...expressionRule('binary_expression', ($, expression) => choice(
      ...[
        ['>', PREC.REL],
        ['<', PREC.REL],
        ['>=', PREC.REL],
        ['<=', PREC.REL],
        ['==', PREC.EQUALITY],
        ['!=', PREC.EQUALITY],
        ['&&', PREC.AND],
        ['||', PREC.OR],
        ['+', PREC.ADD],
        ['-', PREC.ADD],
        ['*', PREC.MULT],
        ['/', PREC.MULT],
        ['&', PREC.BIT_AND],
        ['|', PREC.BIT_OR],
        ['^', PREC.BIT_XOR],
        ['%', PREC.MULT],
        ['<<', PREC.SHIFT],
        ['>>', PREC.SHIFT],
        ['>>>', PREC.SHIFT],
      ].map(([operator, precedence]) =>
        prec.left(precedence, seq(
          field('left', expression),
          // @ts-ignore
          field('operator', operator),
          field('right', expression),
        )),
      ))),

    ...expressionRule('instanceof_expression', ($, expression) => prec(PREC.REL, seq(
      field('left', expression),
      'instanceof',
      choice(
        seq(
          optional('final'),
          choice(
            seq(
              field('right', $._type),
              optional(field('name', choice($.identifier, $._reserved_identifier, alias($.underscore_pattern, $.identifier)))),
            ),
            field('pattern', $.record_pattern),
          ),
        ),
        // JLS 25 §14.30.1: a TypePattern takes {VariableModifier}; annotations before `final` are its modifiers,
        // as in `type_pattern`. A leading `final` stays an anonymous token, so `instanceof final T x` keeps its tree.
        seq(
          alias($._instanceof_modifiers, $.modifiers),
          field('right', $._unannotated_type),
          field('name', choice($.identifier, $._reserved_identifier, alias($.underscore_pattern, $.identifier))),
        ),
      ),
    ))),

    _instanceof_modifiers: $ => seq(repeat1($._annotation), 'final', repeat($._annotation)),

    lambda_expression: $ => seq(
      field('parameters', choice(
        $.identifier, $.formal_parameters, $.inferred_parameters, $._reserved_identifier,
        alias($.underscore_pattern, $.identifier),
      )),
      '->',
      field('body', choice($.expression, $.block)),
    ),

    inferred_parameters: $ => seq(
      '(',
      commaSep1(choice($.identifier, $._reserved_identifier, alias($.underscore_pattern, $.identifier))),
      ')',
    ),

    ...expressionRule('ternary_expression', ($, expression) => prec.right(PREC.TERNARY, seq(
      field('condition', expression),
      '?',
      field('consequence', expression),
      ':',
      field('alternative', expression),
    ))),

    ...expressionRule('unary_expression', ($, expression) =>
      unaryExpression(choice('!', '~'), expression)),

    _signed_unary_expression: $ => unaryExpression(choice('+', '-'), $.expression),
    _switch_signed_unary_expression: $ => unaryExpression(choice('+', '-'), $._switch_label_expression),

    ...expressionRule('update_expression', ($, expression) =>
      prec.left(PREC.POSTFIX, seq(expression, choice('++', '--')))),

    _prefix_update_expression: $ => prefixUpdateExpression($.expression),
    _switch_prefix_update_expression: $ => prefixUpdateExpression($._switch_label_expression),

    _postfix_update_expression: $ => prec.left(PREC.POSTFIX, seq(
      // Shift the postfix operator before reducing a cast with a primary operand.
      choice($.primary_expression, alias($._postfix_update_expression, $.update_expression)),
      choice('++', '--'),
    )),

    primary_expression: $ => choice(
      $._literal,
      $.class_literal,
      $.this,
      $.identifier,
      $._reserved_identifier,
      $.parenthesized_expression,
      $.object_creation_expression,
      $.field_access,
      $.array_access,
      $.method_invocation,
      $.method_reference,
      $.array_creation_expression,
      $.template_expression,
    ),

    array_creation_expression: $ => prec.right(seq(
      'new',
      repeat($._annotation),
      field('type', $._simple_type),
      choice(
        seq(
          field('dimensions', repeat1($.dimensions_expr)),
          field('dimensions', optional($.dimensions)),
        ),
        seq(
          field('dimensions', $.dimensions),
          field('value', $.array_initializer),
        ),
      ),
    )),

    dimensions_expr: $ => seq(repeat($._annotation), '[', $.expression, ']'),

    parenthesized_expression: $ => seq('(', $.expression, ')'),

    class_literal: $ => prec.dynamic(PREC.CLASS_LITERAL, seq($._unannotated_type, '.', 'class')),

    object_creation_expression: $ => choice(
      $._unqualified_object_creation_expression,
      seq($.primary_expression, '.', $._unqualified_object_creation_expression),
    ),

    _unqualified_object_creation_expression: $ => prec.right(seq(
      'new',
      choice(
        seq(
          repeat($._annotation),
          field('type_arguments', $.type_arguments),
          repeat($._annotation),
        ),
        repeat($._annotation),
      ),
      field('type', $._simple_type),
      field('arguments', $.argument_list),
      optional($.class_body),
    )),

    field_access: $ => seq(
      field('object', choice($.primary_expression, $.super)),
      optional(seq(
        '.',
        $.super,
      )),
      '.',
      field('field', choice($.identifier, $._reserved_identifier, $.this)),
    ),

    template_expression: $ => seq(
      field('template_processor', $.primary_expression),
      '.',
      field('template_argument', $.string_literal),
    ),

    array_access: $ => seq(
      field('array', $.primary_expression),
      '[',
      field('index', $.expression),
      ']',
    ),

    method_invocation: $ => seq(
      choice(
        field('name', choice($.identifier, $._reserved_identifier)),
        seq(
          field('object', choice($.primary_expression, $.super)),
          '.',
          optional(seq(
            $.super,
            '.',
          )),
          field('type_arguments', optional($.type_arguments)),
          field('name', choice($.identifier, $._reserved_identifier)),
        ),
      ),
      field('arguments', $.argument_list),
    ),

    argument_list: $ => seq('(', commaSep($.expression), ')'),

    method_reference: $ => seq(
      choice($._type, $.primary_expression, $.super, seq(choice($.identifier, alias(openModuleWith(), $.identifier), $.scoped_type_identifier), '.', $.super)),
      '::',
      optional($.type_arguments),
      choice('new', $.identifier),
    ),

    type_arguments: $ => seq(
      '<',
      commaSep(choice($._type, $.wildcard)),
      '>',
    ),

    wildcard: $ => seq(
      repeat($._annotation),
      '?',
      optional($._wildcard_bounds),
    ),

    _wildcard_bounds: $ => choice(
      seq('extends', $._type),
      seq($.super, $._type),
    ),

    dimensions: $ => prec.right(repeat1(
      seq(repeat($._annotation), '[', ']'),
    )),

    switch_expression: $ => seq(
      'switch',
      field('condition', $.parenthesized_expression),
      field('body', $.switch_block),
    ),

    switch_block: $ => seq(
      '{',
      choice(
        repeat($.switch_block_statement_group),
        repeat($.switch_rule),
      ),
      '}',
    ),

    switch_block_statement_group: $ => prec.left(seq(
      repeat1(seq($.switch_label, ':')),
      repeat($.statement),
    )),

    switch_rule: $ => seq(
      $.switch_label,
      '->',
      choice($.expression_statement, $.throw_statement, $.block),
    ),

    // The first free arrow belongs to the switch rule (JLS 25 §14.11.1).
    // Delimited subexpressions, such as method arguments, still use expression.
    _switch_label_expression: $ => choice(
      $.primary_expression,
      $.switch_expression,
      alias($._switch_assignment_expression, $.assignment_expression),
      alias($._switch_binary_expression, $.binary_expression),
      alias($._switch_cast_expression, $.cast_expression),
      alias($._switch_instanceof_expression, $.instanceof_expression),
      alias($._switch_ternary_expression, $.ternary_expression),
      alias($._switch_unary_expression, $.unary_expression),
      alias($._switch_update_expression, $.update_expression),
      alias($._switch_prefix_update_expression, $.update_expression),
      alias($._switch_signed_unary_expression, $.unary_expression),
    ),

    ...switchLabelRules(($, expression, guard) => choice(
      seq('case',
        choice(
          seq($.pattern, repeat(seq(',', alias($._additional_case_pattern, $.pattern)))),
          // `case null, default` (JLS 25 §14.11.1); javac's parser also takes labels after it, so any position is allowed
          commaSep1(choice(expression, 'default')),
        ),
        optional(guard),
      ),
      'default',
    )),

    pattern: $ => choice(
      $.type_pattern,
      // Prefer the record pattern even if only the method call gets the arrow-label bonus.
      prec.dynamic(2, $.record_pattern),
    ),
    // Public aliases keep the same tree for the patterns that follow a comma.
    _additional_case_pattern: $ => choice(
      alias($._additional_case_type_pattern, $.type_pattern),
      alias($._additional_case_record_pattern, $.record_pattern),
    ),

    _additional_case_type_pattern: $ => seq(
      optional(alias($._pattern_modifiers, $.modifiers)),
      choice(
        $.void_type,
        $.integral_type,
        $.floating_point_type,
        $.boolean_type,
        alias($.identifier, $.type_identifier),
        $.scoped_type_identifier,
        $.generic_type,
        $.array_type,
      ),
      choice($.identifier, $._reserved_identifier, alias($.underscore_pattern, $.identifier)),
    ),

    _additional_case_record_pattern: $ => seq(
      choice($.identifier, $._reserved_identifier, $.scoped_type_identifier, $.generic_type),
      alias($._additional_case_record_pattern_body, $.record_pattern_body),
    ),

    _additional_case_record_pattern_body: $ => seq('(', commaSep(choice(
      alias($._additional_case_record_pattern_component, $.record_pattern_component),
      alias($._additional_case_record_pattern, $.record_pattern),
    )), ')'),

    _additional_case_record_pattern_component: $ => choice(
      $.underscore_pattern,
      $._additional_case_type_pattern,
    ),

    // TypePattern is a LocalVariableDeclaration (JLS 25 §14.30.1), so it takes final and annotations as modifiers
    type_pattern: $ => seq(
      optional(alias($._pattern_modifiers, $.modifiers)),
      $._unannotated_type,
      // Share the unnamed-variable token while keeping the public identifier node.
      choice($.identifier, $._reserved_identifier, alias($.underscore_pattern, $.identifier)),
    ),
    // Only VariableModifier (JLS 25 §4.12.4): other modifier keywords such as `non-sealed` would split `case non-sealed ->`
    _pattern_modifiers: $ => repeat1(choice('final', $._annotation)),
    // RecordPattern: ReferenceType ( ... ), so the type may be qualified (JLS 25 §14.30.1)
    record_pattern: $ => seq(choice($.identifier, $._reserved_identifier, $.scoped_type_identifier, $.generic_type), $.record_pattern_body),
    record_pattern_body: $ => seq('(', commaSep(choice($.record_pattern_component, $.record_pattern)), ')'),
    record_pattern_component: $ => choice(
      $.underscore_pattern,
      seq(
        optional(alias($._pattern_modifiers, $.modifiers)),
        $._unannotated_type,
        // `when` may name a component binding even when the label has a guard; a typed `_` shares the bare
        // pattern's token so incremental parsing can reuse it.
        choice($.identifier, $._reserved_identifier, alias('when', $.identifier), alias($.underscore_pattern, $.identifier)),
      ),
    ),

    underscore_pattern: _ => '_',

    guard: $ => seq('when', $.expression),
    _arrow_guard: $ => seq('when', $._switch_label_expression),

    // Statements

    statement: $ => choice(
      $.declaration,
      $.expression_statement,
      $.labeled_statement,
      $.if_statement,
      $.while_statement,
      $.for_statement,
      $.enhanced_for_statement,
      $.block,
      ';',
      $.assert_statement,
      $.do_statement,
      $.break_statement,
      $.continue_statement,
      $.return_statement,
      $.yield_statement,
      $.switch_expression, // switch statements and expressions are identical
      $.synchronized_statement,
      $.local_variable_declaration,
      $.throw_statement,
      $.try_statement,
      $.try_with_resources_statement,
    ),

    block: $ => seq(
      '{', repeat($.statement), '}',
    ),

    expression_statement: $ => seq(
      $.expression,
      ';',
    ),

    labeled_statement: $ => seq(
      choice($.identifier, $._reserved_identifier), ':', $.statement,
    ),

    assert_statement: $ => choice(
      seq('assert', $.expression, ';'),
      seq('assert', $.expression, ':', $.expression, ';'),
    ),

    do_statement: $ => seq(
      'do',
      field('body', $.statement),
      'while',
      field('condition', $.parenthesized_expression),
      ';',
    ),

    break_statement: $ => seq('break', optional($.identifier), ';'),

    continue_statement: $ => seq('continue', optional($.identifier), ';'),

    return_statement: $ => seq(
      'return',
      optional($.expression),
      ';',
    ),

    // Prefer a yield statement to an unqualified call when both parses succeed.
    yield_statement: $ => prec.dynamic(1, seq(
      'yield',
      $.expression,
      ';',
    )),

    synchronized_statement: $ => seq(
      'synchronized',
      $.parenthesized_expression,
      field('body', $.block),
    ),

    throw_statement: $ => seq('throw', $.expression, ';'),

    try_statement: $ => seq(
      'try',
      field('body', $.block),
      choice(
        repeat1($.catch_clause),
        seq(repeat($.catch_clause), $.finally_clause),
      ),
    ),

    catch_clause: $ => seq(
      'catch',
      '(',
      $.catch_formal_parameter,
      ')',
      field('body', $.block),
    ),

    catch_formal_parameter: $ => seq(
      optional($.modifiers),
      $.catch_type,
      $._variable_declarator_id,
    ),

    // JLS 25 §14.20: each CatchType alternative may be annotated. The first type's annotations stay in the
    // parameter's `modifiers`, as before; later alternatives are `annotated_type` (tree-sitter-java PR #206).
    catch_type: $ => seq($._unannotated_type, repeat(seq('|', $._type))),

    finally_clause: $ => seq('finally', $.block),

    try_with_resources_statement: $ => seq(
      'try',
      field('resources', $.resource_specification),
      field('body', $.block),
      repeat($.catch_clause),
      optional($.finally_clause),
    ),

    resource_specification: $ => seq(
      '(', sep1($.resource, ';'), optional(';'), ')',
    ),

    resource: $ => choice(
      seq(
        optional($.modifiers),
        field('type', $._unannotated_type),
        $._variable_declarator_id,
        '=',
        field('value', $.expression),
      ),
      $.identifier,
      $.field_access,
    ),

    if_statement: $ => prec.right(seq(
      'if',
      field('condition', $.parenthesized_expression),
      field('consequence', $.statement),
      optional(seq('else', field('alternative', $.statement))),
    )),

    while_statement: $ => seq(
      'while',
      field('condition', $.parenthesized_expression),
      field('body', $.statement),
    ),

    for_statement: $ => seq(
      'for', '(',
      choice(
        field('init', $.local_variable_declaration),
        seq(
          commaSep(field('init', $.expression)),
          ';',
        ),
      ),
      field('condition', optional($.expression)), ';',
      commaSep(field('update', $.expression)), ')',
      field('body', $.statement),
    ),

    enhanced_for_statement: $ => seq(
      'for',
      '(',
      optional($.modifiers),
      field('type', $._unannotated_type),
      $._variable_declarator_id,
      ':',
      field('value', $.expression),
      ')',
      field('body', $.statement),
    ),

    // Annotations

    _annotation: $ => choice(
      $.marker_annotation,
      $.annotation,
    ),

    marker_annotation: $ => seq(
      '@',
      field('name', $._name),
    ),

    annotation: $ => seq(
      '@',
      field('name', $._name),
      field('arguments', $.annotation_argument_list),
    ),

    annotation_argument_list: $ => seq(
      '(',
      choice(
        $._element_value,
        commaSep($.element_value_pair),
      ),
      ')',
    ),

    element_value_pair: $ => seq(
      field('key', choice($.identifier, $._reserved_identifier)),
      '=',
      field('value', $._element_value),
    ),

    _element_value: $ => prec(PREC.ELEMENT_VAL, choice(
      $.expression,
      $.element_value_array_initializer,
      $._annotation,
    )),

    element_value_array_initializer: $ => seq(
      '{',
      commaSep($._element_value),
      optional(','),
      '}',
    ),

    // Declarations

    declaration: $ => prec(PREC.DECL, choice(
      $.module_declaration,
      $.package_declaration,
      $.import_declaration,
      $.class_declaration,
      $.record_declaration,
      $.interface_declaration,
      $.annotation_type_declaration,
      $.enum_declaration,
    )),

    module_declaration: $ => seq(
      repeat($._annotation),
      optional('open'),
      'module',
      field('name', $._name),
      field('body', $.module_body),
    ),

    module_body: $ => seq(
      '{',
      repeat($.module_directive),
      '}',
    ),

    module_directive: $ => choice(
      $.requires_module_directive,
      $.exports_module_directive,
      $.opens_module_directive,
      $.uses_module_directive,
      $.provides_module_directive,
    ),

    requires_module_directive: $ => seq(
      'requires',
      repeat(field('modifiers', $.requires_modifier)),
      field('module', choice(
        $._name,
        alias('transitive', $.identifier),
        alias($._transitive_module_name, $.scoped_identifier),
      )),
      ';',
    ),

    // Keep dotted names starting with transitive in the existing scoped_identifier shape.
    _transitive_module_name: $ => seq(
      field('scope', choice(
        alias('transitive', $.identifier),
        alias($._transitive_module_name, $.scoped_identifier),
      )),
      '.',
      field('name', $.identifier),
    ),

    requires_modifier: _ => choice(
      'transitive',
      'static',
    ),

    exports_module_directive: $ => seq(
      'exports',
      field('package', $._name),
      optional(seq(
        'to',
        field('modules', $._name),
        repeat(seq(',', field('modules', $._name))),
      )),
      ';',
    ),

    opens_module_directive: $ => seq(
      'opens',
      field('package', $._name),
      optional(seq(
        'to',
        field('modules', $._name),
        repeat(seq(',', field('modules', $._name))),
      )),
      ';',
    ),

    uses_module_directive: $ => seq(
      'uses',
      field('type', $._name),
      ';',
    ),

    provides_module_directive: $ => seq(
      'provides',
      field('provided', $._name),
      'with',
      field('provider', $._name),
      repeat(seq(',', (field('provider', $._name)))),
      ';',
    ),

    package_declaration: packageDeclaration,

    _root_package_declaration: $ => prec(-1, packageDeclaration($)),

    import_declaration: importDeclaration,

    _root_import_declaration: $ => prec(-1, importDeclaration($)),

    asterisk: _ => '*',

    enum_declaration: $ => seq(
      optional($.modifiers),
      'enum',
      field('name', $.identifier),
      field('interfaces', optional($.super_interfaces)),
      field('body', $.enum_body),
    ),

    enum_body: $ => seq(
      '{',
      commaSep($.enum_constant),
      optional(','),
      optional($.enum_body_declarations),
      '}',
    ),

    enum_body_declarations: $ => seq(
      ';',
      repeat($._class_body_declaration),
    ),

    enum_constant: $ => (seq(
      optional($.modifiers),
      // `sealed` is also a modifier token here, so the name needs its own alternative.
      field('name', choice($.identifier, alias('sealed', $.identifier))),
      field('arguments', optional($.argument_list)),
      field('body', optional($.class_body)),
    )),

    class_declaration: $ => seq(
      optional($.modifiers),
      'class',
      field('name', $.identifier),
      optional(field('type_parameters', $.type_parameters)),
      optional(field('superclass', $.superclass)),
      optional(field('interfaces', $.super_interfaces)),
      optional(field('permits', $.permits)),
      field('body', $.class_body),
    ),

    _declaration_annotations: $ => repeat1($._annotation),

    modifiers: $ => choice(
      $._declaration_annotations,
      seq(
        optional($._declaration_annotations),
        $._keyword_modifier,
        repeat(choice($._annotation, $._keyword_modifier)),
      ),
    ),

    _keyword_modifier: $ => choice(
      'public',
      'protected',
      'private',
      'abstract',
      'static',
      'final',
      'strictfp',
      'default',
      'synchronized',
      'native',
      'transient',
      'volatile',
      'sealed',
      'non-sealed',
    ),

    type_parameters: $ => seq(
      '<', commaSep1($.type_parameter), '>',
    ),

    type_parameter: $ => seq(
      repeat($._annotation),
      alias($.identifier, $.type_identifier),
      optional($.type_bound),
    ),

    type_bound: $ => seq('extends', $._type, repeat(seq('&', $._type))),

    superclass: $ => seq(
      'extends',
      $._type,
    ),

    super_interfaces: $ => seq(
      'implements',
      $.type_list,
    ),

    type_list: $ => seq(
      $._type,
      repeat(seq(',', $._type)),
    ),

    permits: $ => seq(
      'permits',
      $.type_list,
    ),

    class_body: $ => seq(
      '{',
      repeat($._class_body_declaration),
      '}',
    ),

    _class_body_declaration: $ => choice(
      $.field_declaration,
      $.record_declaration,
      $.method_declaration,
      $.compact_constructor_declaration, // For records.
      $.class_declaration,
      $.interface_declaration,
      $.annotation_type_declaration,
      $.enum_declaration,
      $.block,
      $.static_initializer,
      $.constructor_declaration,
      ';',
    ),

    static_initializer: $ => seq(
      'static',
      $.block,
    ),

    constructor_declaration: $ => seq(
      optional($.modifiers),
      $._constructor_declarator,
      optional($.throws),
      field('body', $.constructor_body),
    ),

    _constructor_declarator: $ => seq(
      field('type_parameters', optional($.type_parameters)),
      field('name', choice($.identifier, alias(openModuleWith(), $.identifier))),
      field('parameters', $.formal_parameters),
    ),

    // JEP 513 (JLS 25 §8.8.7): statements may precede the invocation. More than one invocation is
    // left to semantic checks, as javac's parser accepts it too.
    constructor_body: $ => seq(
      '{',
      repeat(choice($.explicit_constructor_invocation, $.statement)),
      '}',
    ),

    explicit_constructor_invocation: $ => seq(
      choice(
        seq(
          field('type_arguments', optional($.type_arguments)),
          field('constructor', choice($.this, $.super)),
        ),
        seq(
          field('object', choice($.primary_expression)),
          '.',
          field('type_arguments', optional($.type_arguments)),
          field('constructor', $.super),
        ),
      ),
      field('arguments', $.argument_list),
      ';',
    ),

    _name: $ => choice(
      $.identifier,
      $._reserved_identifier,
      $.scoped_identifier,
    ),

    scoped_identifier: $ => seq(
      field('scope', $._name),
      '.',
      field('name', $.identifier),
    ),

    field_declaration: variableDeclaration,

    record_declaration: $ => seq(
      optional($.modifiers),
      'record',
      field('name', $.identifier),
      optional(field('type_parameters', $.type_parameters)),
      field('parameters', $.formal_parameters),
      optional(field('interfaces', $.super_interfaces)),
      field('body', $.class_body),
    ),

    annotation_type_declaration: $ => seq(
      optional($.modifiers),
      // JLS 3.11: `@` and `interface` are separate tokens, so whitespace may separate them (`@ interface Foo {}`).
      choice('@interface', seq('@', 'interface')),
      field('name', $.identifier),
      field('body', $.annotation_type_body),
    ),

    annotation_type_body: $ => seq(
      '{',
      repeat(choice(
        $.annotation_type_element_declaration,
        $.constant_declaration,
        $.class_declaration,
        $.interface_declaration,
        $.enum_declaration,
        $.annotation_type_declaration,
        ';',
      )),
      '}',
    ),

    annotation_type_element_declaration: $ => seq(
      optional($.modifiers),
      field('type', $._unannotated_type),
      field('name', choice($.identifier, $._reserved_identifier)),
      '(', ')',
      field('dimensions', optional($.dimensions)),
      optional($._default_value),
      ';',
    ),

    _default_value: $ => seq(
      'default',
      field('value', $._element_value),
    ),

    interface_declaration: $ => seq(
      optional($.modifiers),
      'interface',
      field('name', $.identifier),
      field('type_parameters', optional($.type_parameters)),
      optional($.extends_interfaces),
      optional(field('permits', $.permits)),
      field('body', $.interface_body),
    ),

    extends_interfaces: $ => seq(
      'extends',
      $.type_list,
    ),

    interface_body: $ => seq(
      '{',
      repeat(choice(
        $.constant_declaration,
        $.enum_declaration,
        alias($._interface_method_declaration, $.method_declaration),
        $.class_declaration,
        $.interface_declaration,
        $.record_declaration,
        $.annotation_type_declaration,
        ';',
      )),
      '}',
    ),

    constant_declaration: variableDeclaration,

    _variable_declarator_list: $ => commaSep1(
      field('declarator', $.variable_declarator),
    ),

    variable_declarator: $ => seq(
      $._variable_declarator_id,
      optional(seq('=', field('value', $._variable_initializer))),
    ),

    _variable_declarator_id: $ => seq(
      // `when` is a keyword only in a guard (JLS 3.9); the for header shares its states with the guard.
      field('name', choice($.identifier, $._reserved_identifier, $.underscore_pattern)),
      field('dimensions', optional($.dimensions)),
    ),

    _variable_initializer: $ => choice(
      $.expression,
      $.array_initializer,
    ),

    array_initializer: $ => seq(
      '{',
      commaSep($._variable_initializer),
      optional(','),
      '}',
    ),

    // Types

    _type: $ => choice(
      $._unannotated_type,
      $.annotated_type,
    ),

    _unannotated_type: $ => choice(
      $._simple_type,
      $.array_type,
    ),

    _simple_type: $ => choice(
      $.void_type,
      $.integral_type,
      $.floating_point_type,
      $.boolean_type,
      alias($.identifier, $.type_identifier),
      // Keep the expression reading when both survive, for example `(with) + x`.
      prec.dynamic(-1, alias(openModuleWith(), $.type_identifier)),
      $.scoped_type_identifier,
      $.generic_type,
    ),

    _signed_operand_cast_type: $ => choice(
      $.integral_type,
      $.floating_point_type,
      $.boolean_type,
      $.generic_type,
      $.array_type,
    ),

    _annotated_signed_operand_cast_type: $ => seq(repeat1($._annotation), $._signed_operand_cast_type),

    _non_primitive_cast_type: $ => choice(
      $.void_type,
      alias($.identifier, $.type_identifier),
      prec.dynamic(-1, alias(openModuleWith(), $.type_identifier)),
      $.scoped_type_identifier,
    ),

    _annotated_non_primitive_cast_type: $ => seq(repeat1($._annotation), $._non_primitive_cast_type),

    annotated_type: $ => seq(
      repeat1($._annotation),
      $._unannotated_type,
    ),

    scoped_type_identifier: $ => seq(
      choice(
        alias($.identifier, $.type_identifier),
        prec.dynamic(-1, alias(openModuleWith(), $.type_identifier)),
        $.scoped_type_identifier,
        $.generic_type,
      ),
      '.',
      repeat($._annotation),
      alias($.identifier, $.type_identifier),
    ),

    generic_type: $ => prec.dynamic(PREC.GENERIC, seq(
      choice(
        alias(choice($.identifier, 'open', 'module', 'with'), $.type_identifier),
        $.scoped_type_identifier,
      ),
      $.type_arguments,
    )),

    array_type: $ => seq(
      field('element', $._unannotated_type),
      field('dimensions', $.dimensions),
    ),

    integral_type: _ => choice(
      'byte',
      'short',
      'int',
      'long',
      'char',
    ),

    floating_point_type: _ => choice(
      'float',
      'double',
    ),

    boolean_type: _ => 'boolean',

    void_type: _ => 'void',

    _method_header: $ => seq(
      optional(seq(
        field('type_parameters', $.type_parameters),
        repeat($._annotation),
      )),
      field('type', $._unannotated_type),
      $._method_declarator,
      optional($.throws),
    ),

    _method_declarator: $ => seq(
      field('name', choice($.identifier, $._reserved_identifier)),
      field('parameters', $.formal_parameters),
      field('dimensions', optional($.dimensions)),
    ),

    formal_parameters: $ => seq(
      '(',
      choice(
        $.receiver_parameter,
        seq(
          optional(seq($.receiver_parameter, ',')),
          commaSep(choice($.formal_parameter, $.spread_parameter)),
        ),
      ),
      ')',
    ),

    formal_parameter: $ => seq(
      optional($.modifiers),
      field('type', $._unannotated_type),
      $._variable_declarator_id,
    ),

    // `this` is a reserved token and cannot be used as a formal parameter name.
    receiver_parameter: $ => prec.dynamic(1, seq(
      repeat($._annotation),
      $._unannotated_type,
      repeat(seq($.identifier, '.')),
      $.this,
    )),

    spread_parameter: $ => seq(
      optional($.modifiers),
      $._unannotated_type,
      // JLS 25 §8.4.1: {Annotation} before the ellipsis; the annotations after it are kept for existing trees.
      // An annotation right after `[]` still starts a dimension (`int @A [] @B ... xs` errs; see CHANGELOG).
      repeat($._annotation),
      '...',
      repeat($._annotation),
      $.variable_declarator,
    ),

    throws: $ => seq(
      'throws', commaSep1($._type),
    ),

    local_variable_declaration: variableDeclaration,

    method_declaration: methodDeclaration,

    _interface_method_declaration: methodDeclaration,

    compact_constructor_declaration: $ => seq(
      optional($.modifiers),
      field('name', choice($.identifier, alias(openModuleWith(), $.identifier))),
      field('body', $.block),
    ),

    _reserved_identifier: $ => choice(
      alias(openModuleWith(), $.identifier),
      prec(-3, alias(
        choice(
          'record',
          'sealed',
        ),
        $.identifier,
      )),
      alias('yield', $.identifier),
    ),

    // Hidden regex rules give these unused keywords tokens that can be reserved.
    _const: _ => /const/,
    _goto: _ => /goto/,

    this: _ => 'this',

    super: _ => 'super',

    // https://docs.oracle.com/javase/specs/jls/se8/html/jls-3.html#jls-IdentifierChars
    identifier: _ => /[\p{XID_Start}_$][\p{XID_Continue}\u00A2_$]*/,

    line_comment: _ => token(prec(PREC.COMMENT, seq('//', /[^\r\n]*/))),

    // http://stackoverflow.com/questions/13014947/regex-to-match-a-c-style-multiline-comment/36328890#36328890
    block_comment: _ => token(prec(PREC.COMMENT,
      seq(
        '/*',
        /[^*]*\*+([^/*][^*]*\*+)*/,
        '/',
      ),
    )),
  },
});

/**
 * Creates a rule to match one or more of the rules separated by `separator`
 *
 * @param {RuleOrLiteral} rule
 *
 * @param {RuleOrLiteral} separator
 *
 * @returns {SeqRule}
 */
function sep1(rule, separator) {
  return seq(rule, repeat(seq(separator, rule)));
}

/**
 * Creates a rule to match one or more of the rules separated by a comma
 *
 * @param {RuleOrLiteral} rule
 *
 * @returns {SeqRule}
 */
function commaSep1(rule) {
  return seq(rule, repeat(seq(',', rule)));
}

/**
 * Creates a rule to optionally match one or more of the rules separated by a comma
 *
 * @param {RuleOrLiteral} rule
 *
 * @returns {ChoiceRule}
 */
function commaSep(rule) {
  return optional(commaSep1(rule));
}
