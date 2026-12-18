// `singleLineIf` — a brace-delimited `if` with no `else` whose body is a
// single simple statement (expression, `return`, `throw`, `break` or
// `continue`) reads better on one line without the braces:
//
//   if (cached) return cached;
//
// Blocks containing comments are left alone, as are declarations (which cannot
// stand in a braceless `if` body) and nested control statements (which read
// poorly without braces). The warning has a safe fix that replaces the block
// with its statement; the formatter wraps long lines the same way it wraps any
// braceless `if`.

import { ast, createMutation, defineRule, registerDiagnostic } from '@biomejs/runtime/plugin';

const SIMPLE_KINDS = new Set([
  'JS_BREAK_STATEMENT',
  'JS_CONTINUE_STATEMENT',
  'JS_EXPRESSION_STATEMENT',
  'JS_RETURN_STATEMENT',
  'JS_THROW_STATEMENT',
]);

const onlyStatement = block => {
  const list = block.children().find(child => child.kind === 'JS_STATEMENT_LIST');
  const statements = list === undefined ? [] : list.children();
  return statements.length === 1 ? statements[0] : undefined;
};

const hasComments = element => {
  if (typeof element.childrenWithTokens !== 'function') {
    return (
      element.leadingTrivia().some(piece => piece.isComment()) ||
      element.trailingTrivia().some(piece => piece.isComment())
    );
  }
  return element.childrenWithTokens().some(hasComments);
};

export const singleLineIf = defineRule({
  query: ast('JS_IF_STATEMENT'),
  run(node) {
    if (node.elseClause !== undefined) {
      return;
    }

    const block = node.consequent;
    if (block?.kind !== 'JS_BLOCK_STATEMENT') {
      return;
    }

    if (block.token('lCurlyToken') === undefined || block.token('rCurlyToken') === undefined) {
      return;
    }

    const statement = onlyStatement(block);
    if (statement === undefined || !SIMPLE_KINDS.has(statement.kind) || hasComments(block)) {
      return;
    }

    const mutation = createMutation(node);
    mutation.replaceNode(block, statement);
    registerDiagnostic(
      node,
      'warning',
      'Write this single-statement `if` on one line without braces.',
      {
        mutation,
        message: 'Collapse the `if` onto one line.',
        kind: 'safe',
      }
    );
  },
});
