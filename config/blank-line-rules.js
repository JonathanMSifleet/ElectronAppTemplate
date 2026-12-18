// Blank-line lint rules for statements.
//
// `blankLineBeforeReturn` requires one empty line above `return` statements,
// except when the return is the first statement in its block or switch clause,
// the sole body of a braceless if/loop, or the returned expression references a
// value declared with `const`/`let` (and an initializer) in the immediately
// preceding statement.
//
// `blankLineBeforeIf` requires one empty line above `if` statements unless a
// locally declared value used in the condition is declared with `const`/`let`
// (and an initializer) in the immediately preceding statement. Imports, globals
// and unresolved identifiers are ignored, conditions without local values are
// skipped, and leading comments belong to the statement they precede.
// Consecutive single-line `if` statements (no `else`, simple body) are exempt.
//
// `blankLineBeforeFunction` requires one empty line above function definitions:
// declarations and arrow/function expressions assigned directly to a variable
// or property, including exported declarations.
//
// `blankLineBeforeTrailingExport` requires one empty line above an `export`
// statement that is the last item in its file, unless it is a function
// definition covered by `blankLineBeforeFunction`.
//
// `blankLineBeforeTry` requires one empty line above `try` statements unless the
// immediately preceding statement is a `let` declaration whose variable is used
// or assigned inside the `try` statement.
//
// `blankLineBeforeLoop` requires one empty line above `for`, `while` and
// `do...while` statements.
//
// `blankLineAfterControl` requires one empty line after `if`, loop, `try` and
// `switch` statements when another statement follows in the same block. If the
// following statement is a `return`, `try`, or an `if` that already needs a
// blank line before it, that rule supplies the single warning and fix instead.
// Consecutive single-line `if` statements do not need an empty line between
// them.
//
// `noBlankLineBetweenSingleLineIfs` removes an empty line between consecutive
// single-line `if` statements. Statements with comments between them are left
// alone.
//
// `blankLineBetweenHookTypes` requires one empty line when consecutive hook
// statements in the same block belong to different hook types, such as store
// hooks, refs, queries, effects, memos, callbacks and custom hooks.
//
// All nine are warnings with a safe fix that corrects the empty lines.

import {
  ast,
  createMutation,
  defineRule,
  factory,
  registerDiagnostic,
} from '@biomejs/runtime/plugin';

const STATEMENT_LIST_KINDS = new Set(['JS_STATEMENT_LIST', 'JS_MODULE_ITEM_LIST']);

const triviaKey = trivia => trivia.map(piece => `${piece.kind}:${piece.text}`).join('\u0000');

const leadingTriviaKey = node => triviaKey(node.leadingTrivia());

const hasEmptyLine = trivia => {
  let previousWasNewline = false;
  for (const piece of trivia) {
    if (piece.kind === 'newline') {
      if (previousWasNewline) {
        return true;
      }
      previousWasNewline = true;
    } else if (piece.kind !== 'whitespace') {
      previousWasNewline = false;
    }
  }
  return false;
};

const statementContext = (node, trivia) => {
  const parent = node.parent;
  if (!STATEMENT_LIST_KINDS.has(parent?.kind) || typeof parent.children !== 'function') {
    // A braceless if/loop body has no sibling statements to separate from.
    return undefined;
  }

  const statements = parent.children();
  if (statements.length === 1) {
    const only = statements[0];
    return only?.kind === node.kind && only.text === node.text
      ? { statements, index: 0 }
      : undefined;
  }

  const key = triviaKey(trivia);
  for (let index = 0; index < statements.length; index += 1) {
    const statement = statements[index];
    if (
      statement.kind === node.kind &&
      statement.text === node.text &&
      leadingTriviaKey(statement) === key
    ) {
      return { statements, index };
    }
  }
  return undefined;
};

const lastTokenOf = node => {
  const children = node.childrenWithTokens();
  for (let index = children.length - 1; index >= 0; index -= 1) {
    const child = children[index];
    if (typeof child.childrenWithTokens === 'function') {
      const token = lastTokenOf(child);
      if (token !== undefined) {
        return token;
      }
    } else {
      return child;
    }
  }
  return undefined;
};

const blankLineFix = (
  node,
  context,
  message = 'Add one empty line above this statement.'
) => {
  const previous = context.statements[context.index - 1];
  const token = previous === undefined ? undefined : lastTokenOf(previous);
  if (token === undefined) {
    return undefined;
  }

  const hasTrailingComment = token.trailingComments().length > 0;
  const hasLeadingNewline = node.leadingTrivia().some(piece => piece.kind === 'newline');
  const newlines = hasTrailingComment || !hasLeadingNewline ? '\n\n' : '\n';
  const mutation = createMutation(node);
  // Mutations cannot edit trivia directly, so splice the line breaks into the
  // previous statement's last token text; the written source re-parses with a
  // blank line above the target statement.
  mutation.replaceToken(token, factory.token('IDENT', `${token.text}${newlines}`));
  return {
    mutation,
    message,
    kind: 'safe',
  };
};

const isFunctionNode = node =>
  node?.kind === 'JS_ARROW_FUNCTION_EXPRESSION' ||
  node?.kind === 'JS_FUNCTION_EXPRESSION' ||
  node?.kind === 'JS_FUNCTION_DECLARATION';

const collectValueReferences = (node, refs) => {
  if (node === undefined || node === null || isFunctionNode(node)) {
    return;
  }
  if (node.kind === 'JS_REFERENCE_IDENTIFIER') {
    refs.push(node);
    return;
  }
  if (typeof node.children === 'function') {
    for (const child of node.children()) {
      collectValueReferences(child, refs);
    }
  }
};

const localValueNames = (value, model) => {
  const refs = [];
  collectValueReferences(value, refs);

  const names = new Set();
  for (const ref of refs) {
    const binding = model?.binding?.(ref);
    if (binding === undefined || binding.isImported()) {
      continue;
    }
    names.add(ref.text);
  }
  return names;
};

const collectBindingNames = (node, names) => {
  if (node === undefined || node === null || typeof node.kind !== 'string') {
    return;
  }
  if (node.kind === 'JS_IDENTIFIER_BINDING') {
    names.add(node.text);
    return;
  }
  if (typeof node.children === 'function') {
    for (const child of node.children()) {
      collectBindingNames(child, names);
    }
  }
};

const variableDeclaration = statement => {
  if (statement?.kind !== 'JS_VARIABLE_STATEMENT') {
    return undefined;
  }
  const declaration = statement.declaration;
  return declaration?.kind === 'JS_VARIABLE_DECLARATION' ? declaration : undefined;
};

const declaredValueNames = statement => {
  const names = new Set();
  const declaration = variableDeclaration(statement);
  if (declaration === undefined) {
    return names;
  }
  const kind = declaration.token?.('kindToken')?.kind;
  if (kind !== 'CONST_KW' && kind !== 'LET_KW') {
    return names;
  }

  for (const declarator of declaration.declarators ?? []) {
    if (declarator.initializer === undefined || declarator.initializer === null) {
      continue;
    }
    collectBindingNames(declarator.id, names);
  }
  return names;
};

const letDeclaredNames = statement => {
  const names = new Set();
  const declaration = variableDeclaration(statement);
  if (declaration === undefined) {
    return names;
  }
  if (declaration.token?.('kindToken')?.kind !== 'LET_KW') {
    return names;
  }

  for (const declarator of declaration.declarators ?? []) {
    collectBindingNames(declarator.id, names);
  }
  return names;
};

const USED_IDENTIFIER_KINDS = new Set(['JS_REFERENCE_IDENTIFIER', 'JS_IDENTIFIER_ASSIGNMENT']);

const collectUsedNames = (node, names) => {
  if (node === undefined || node === null || typeof node.kind !== 'string') {
    return;
  }
  if (USED_IDENTIFIER_KINDS.has(node.kind)) {
    names.add(node.text);
    return;
  }
  if (typeof node.children === 'function') {
    for (const child of node.children()) {
      collectUsedNames(child, names);
    }
  }
};

const anyNameDeclaredInPreviousStatement = (names, context) => {
  const declaredNames = declaredValueNames(context.statements[context.index - 1]);
  for (const name of names) {
    if (declaredNames.has(name)) {
      return true;
    }
  }
  return false;
};

const ifNeedsBlankLine = (node, context, model) => {
  const conditionNames = localValueNames(node.test, model);
  if (conditionNames.size === 0) {
    return false;
  }

  return !anyNameDeclaredInPreviousStatement(conditionNames, context);
};

const returnNeedsBlankLine = (node, context, model) => {
  const valueNames = localValueNames(node.argument, model);
  if (valueNames.size === 0) {
    return true;
  }

  return !anyNameDeclaredInPreviousStatement(valueNames, context);
};

const FUNCTION_VALUE_KINDS = new Set([
  'JS_ARROW_FUNCTION_EXPRESSION',
  'JS_FUNCTION_EXPRESSION',
]);

const isFunctionValue = node => FUNCTION_VALUE_KINDS.has(node?.kind);

const variableDeclarationIsFunction = declaration => {
  if (declaration?.kind !== 'JS_VARIABLE_DECLARATION') {
    return false;
  }
  return (declaration.declarators ?? []).some(declarator =>
    isFunctionValue(declarator.initializer?.expression)
  );
};

const expressionIsFunction = expression => {
  if (expression?.kind === 'JS_ASSIGNMENT_EXPRESSION') {
    return isFunctionValue(expression.right);
  }
  return isFunctionValue(expression);
};

const statementIsFunction = statement => {
  switch (statement?.kind) {
    case 'JS_FUNCTION_DECLARATION':
      return true;
    case 'JS_VARIABLE_STATEMENT':
    case 'JS_VARIABLE_DECLARATION_CLAUSE':
      return variableDeclarationIsFunction(statement.declaration);
    case 'JS_VARIABLE_DECLARATION':
      return variableDeclarationIsFunction(statement);
    case 'JS_EXPRESSION_STATEMENT':
    case 'JS_EXPORT_DEFAULT_EXPRESSION_CLAUSE':
      return expressionIsFunction(statement.expression);
    case 'JS_EXPORT':
      return statement
        .children()
        .some(
          child => child.kind !== 'JS_DECORATOR_LIST' && statementIsFunction(child)
        );
    default:
      return false;
  }
};

const LOOP_STATEMENT_KINDS = new Set([
  'JS_DO_WHILE_STATEMENT',
  'JS_FOR_IN_STATEMENT',
  'JS_FOR_OF_STATEMENT',
  'JS_FOR_STATEMENT',
  'JS_WHILE_STATEMENT',
]);

const isTrailingExport = (statement, statements, index) =>
  statement?.kind === 'JS_EXPORT' &&
  statement.parent?.kind === 'JS_MODULE_ITEM_LIST' &&
  index === statements.length - 1;

const HOOK_NAME_PATTERN = /^use[A-Z]/;

const BUILTIN_REACT_HOOKS = new Set([
  'useActionState',
  'useDebugValue',
  'useDeferredValue',
  'useFormStatus',
  'useId',
  'useImperativeHandle',
  'useOptimistic',
  'useTransition',
]);

const hookCategory = name => {
  if (/^use[A-Za-z0-9]*Store$/.test(name)) {
    return 'store';
  }
  if (name === 'useState' || name === 'useReducer' || /^use[A-Za-z0-9]*State$/.test(name)) {
    return 'state';
  }
  if (name === 'useRef') {
    return 'ref';
  }
  if (name === 'useEffect' || name === 'useLayoutEffect' || name === 'useInsertionEffect') {
    return 'effect';
  }
  if (name === 'useMemo') {
    return 'memo';
  }
  if (name === 'useCallback') {
    return 'callback';
  }
  if (name === 'useContext') {
    return 'context';
  }
  if (/^use(Query|Queries|InfiniteQuery|Mutation|SuspenseQuery)/.test(name)) {
    return 'query';
  }
  if (BUILTIN_REACT_HOOKS.has(name)) {
    return 'react';
  }
  return 'custom';
};

const hookNameFromCall = expression => {
  if (expression?.kind !== 'JS_CALL_EXPRESSION') {
    return undefined;
  }
  const callee = expression.callee;
  if (callee?.kind !== 'JS_IDENTIFIER_EXPRESSION') {
    return undefined;
  }
  const name = callee.text;
  return HOOK_NAME_PATTERN.test(name) ? name : undefined;
};

const hookNameFromStatement = statement => {
  if (statement?.kind === 'JS_EXPRESSION_STATEMENT') {
    return hookNameFromCall(statement.expression);
  }
  if (statement?.kind !== 'JS_VARIABLE_STATEMENT') {
    return undefined;
  }
  const declaration = statement.declaration;
  if (declaration?.kind !== 'JS_VARIABLE_DECLARATION') {
    return undefined;
  }
  for (const declarator of declaration.declarators ?? []) {
    const name = hookNameFromCall(declarator.initializer?.expression);
    if (name !== undefined) {
      return name;
    }
  }
  return undefined;
};

const previousHookName = (statements, index) => {
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const name = hookNameFromStatement(statements[cursor]);
    if (name !== undefined) {
      return name;
    }
  }
  return undefined;
};

const hookNeedsBlankLine = (statement, context) => {
  const name = hookNameFromStatement(statement);
  if (name === undefined) {
    return false;
  }
  const previous = previousHookName(context.statements, context.index);
  return previous !== undefined && hookCategory(previous) !== hookCategory(name);
};

const SINGLE_LINE_IF_BODY_KINDS = new Set([
  'JS_BREAK_STATEMENT',
  'JS_CONTINUE_STATEMENT',
  'JS_EXPRESSION_STATEMENT',
  'JS_RETURN_STATEMENT',
  'JS_THROW_STATEMENT',
]);

const isSingleLineIf = node =>
  node?.kind === 'JS_IF_STATEMENT' &&
  node.elseClause === undefined &&
  SINGLE_LINE_IF_BODY_KINDS.has(node.consequent?.kind);

const isConsecutiveSingleLineIf = (previous, current) =>
  isSingleLineIf(previous) && isSingleLineIf(current);

const triviaText = pieces => pieces.map(piece => piece.text).join('');

const removeBlankLineFix = node => {
  const ifToken = node.token('ifToken');
  const lParenToken = node.token('lParenToken');
  if (ifToken === undefined || lParenToken === undefined) {
    return undefined;
  }

  const leadingTrivia = ifToken.leadingTrivia();
  if (
    leadingTrivia.some(piece => piece.isComment()) ||
    lParenToken
      .leadingTrivia()
      .some(piece => piece.isComment() || piece.kind === 'newline')
  ) {
    return undefined;
  }

  let lastNewline = -1;
  for (let index = 0; index < leadingTrivia.length; index += 1) {
    if (leadingTrivia[index].kind === 'newline') {
      lastNewline = index;
    }
  }

  const leading =
    lastNewline === -1
      ? triviaText(leadingTrivia)
      : leadingTrivia[lastNewline].text + triviaText(leadingTrivia.slice(lastNewline + 1));
  const between = triviaText(ifToken.trailingTrivia());

  const mutation = createMutation(node);
  // Mutations cannot edit trivia directly. Removing the `if` token drops the
  // blank line with its leading trivia, so re-emit `if (` on the `(` token.
  mutation.removeToken(ifToken);
  mutation.replaceToken(lParenToken, factory.token('IDENT', `${leading}if${between}(`));
  return {
    mutation,
    message: 'Remove the empty line between consecutive single-line `if` statements.',
    kind: 'safe',
  };
};

export const blankLineBeforeReturn = defineRule({
  query: ast('JS_RETURN_STATEMENT', { semantic: true }),
  run(node, ctx) {
    const trivia = node.leadingTrivia();
    if (hasEmptyLine(trivia)) {
      return;
    }

    const context = statementContext(node, trivia);
    if (context === undefined || context.index === 0) {
      return;
    }

    if (!returnNeedsBlankLine(node, context, ctx.model)) {
      return;
    }

    registerDiagnostic(
      node,
      'warning',
      'Add one empty line above this `return` statement.',
      blankLineFix(node, context)
    );
  },
});

export const blankLineBeforeIf = defineRule({
  query: ast('JS_IF_STATEMENT', { semantic: true }),
  run(node, ctx) {
    const trivia = node.leadingTrivia();
    if (hasEmptyLine(trivia)) {
      return;
    }

    const context = statementContext(node, trivia);
    if (context === undefined || context.index === 0) {
      return;
    }

    if (isConsecutiveSingleLineIf(context.statements[context.index - 1], node)) {
      return;
    }

    if (!ifNeedsBlankLine(node, context, ctx.model)) {
      return;
    }

    registerDiagnostic(
      node,
      'warning',
      'Add one empty line above this `if` statement; none of its condition values are ' +
        'declared with `const`/`let` directly above.',
      blankLineFix(node, context)
    );
  },
});

export const blankLineBeforeFunction = defineRule({
  query: ast(
    'JS_FUNCTION_DECLARATION',
    'JS_VARIABLE_STATEMENT',
    'JS_EXPRESSION_STATEMENT',
    'JS_EXPORT'
  ),
  run(node) {
    if (!statementIsFunction(node)) {
      return;
    }

    const trivia = node.leadingTrivia();
    if (hasEmptyLine(trivia)) {
      return;
    }

    const context = statementContext(node, trivia);
    if (context === undefined || context.index === 0) {
      return;
    }

    registerDiagnostic(
      node,
      'warning',
      'Add one empty line above this function definition.',
      blankLineFix(node, context, 'Add one empty line above this function definition.')
    );
  },
});

export const blankLineBeforeTrailingExport = defineRule({
  query: ast('JS_EXPORT'),
  run(node) {
    const trivia = node.leadingTrivia();
    if (hasEmptyLine(trivia)) {
      return;
    }

    const context = statementContext(node, trivia);
    if (context === undefined || context.index === 0) {
      return;
    }

    if (
      !isTrailingExport(node, context.statements, context.index) ||
      statementIsFunction(node)
    ) {
      return;
    }

    registerDiagnostic(
      node,
      'warning',
      'Add one empty line above this trailing export statement.',
      blankLineFix(node, context, 'Add one empty line above this trailing export statement.')
    );
  },
});

export const blankLineBeforeTry = defineRule({
  query: ast('JS_TRY_STATEMENT', 'JS_TRY_FINALLY_STATEMENT'),
  run(node) {
    const trivia = node.leadingTrivia();
    if (hasEmptyLine(trivia)) {
      return;
    }

    const context = statementContext(node, trivia);
    if (context === undefined || context.index === 0) {
      return;
    }

    const declaredNames = letDeclaredNames(context.statements[context.index - 1]);
    if (declaredNames.size > 0) {
      const usedNames = new Set();
      collectUsedNames(node, usedNames);
      for (const name of declaredNames) {
        if (usedNames.has(name)) {
          return;
        }
      }
    }

    registerDiagnostic(
      node,
      'warning',
      'Add one empty line above this `try` statement.',
      blankLineFix(node, context)
    );
  },
});

const CONTROL_STATEMENT_LABELS = new Map([
  ['JS_IF_STATEMENT', 'if'],
  ['JS_FOR_STATEMENT', 'for'],
  ['JS_FOR_IN_STATEMENT', 'for'],
  ['JS_FOR_OF_STATEMENT', 'for'],
  ['JS_WHILE_STATEMENT', 'while'],
  ['JS_DO_WHILE_STATEMENT', 'do...while'],
  ['JS_TRY_STATEMENT', 'try'],
  ['JS_TRY_FINALLY_STATEMENT', 'try'],
  ['JS_SWITCH_STATEMENT', 'switch'],
]);

const BEFORE_COVERED_STATEMENT_KINDS = new Set([
  'JS_RETURN_STATEMENT',
  'JS_TRY_STATEMENT',
  'JS_TRY_FINALLY_STATEMENT',
  ...LOOP_STATEMENT_KINDS,
]);

export const blankLineBeforeLoop = defineRule({
  query: ast(
    'JS_FOR_STATEMENT',
    'JS_FOR_IN_STATEMENT',
    'JS_FOR_OF_STATEMENT',
    'JS_WHILE_STATEMENT',
    'JS_DO_WHILE_STATEMENT'
  ),
  run(node) {
    const trivia = node.leadingTrivia();
    if (hasEmptyLine(trivia)) {
      return;
    }

    const context = statementContext(node, trivia);
    if (context === undefined || context.index === 0) {
      return;
    }

    registerDiagnostic(
      node,
      'warning',
      'Add one empty line above this loop statement.',
      blankLineFix(node, context, 'Add one empty line above this loop statement.')
    );
  },
});

export const blankLineAfterControl = defineRule({
  query: ast(
    'JS_IF_STATEMENT',
    'JS_FOR_STATEMENT',
    'JS_FOR_IN_STATEMENT',
    'JS_FOR_OF_STATEMENT',
    'JS_WHILE_STATEMENT',
    'JS_DO_WHILE_STATEMENT',
    'JS_TRY_STATEMENT',
    'JS_TRY_FINALLY_STATEMENT',
    'JS_SWITCH_STATEMENT',
    { semantic: true }
  ),
  run(node, ctx) {
    const context = statementContext(node, node.leadingTrivia());
    if (context === undefined) {
      return;
    }

    const next = context.statements[context.index + 1];
    if (next === undefined || hasEmptyLine(next.leadingTrivia())) {
      return;
    }

    if (isConsecutiveSingleLineIf(node, next)) {
      return;
    }

    const nextContext = { statements: context.statements, index: context.index + 1 };
    if (
      BEFORE_COVERED_STATEMENT_KINDS.has(next.kind) ||
      statementIsFunction(next) ||
      isTrailingExport(next, context.statements, context.index + 1) ||
      hookNeedsBlankLine(next, nextContext)
    ) {
      return;
    }

    if (next.kind === 'JS_IF_STATEMENT' && ifNeedsBlankLine(next, nextContext, ctx.model)) {
      return;
    }

    const label = CONTROL_STATEMENT_LABELS.get(node.kind) ?? node.kind;
    registerDiagnostic(
      lastTokenOf(node) ?? node,
      'warning',
      `Add one empty line after this \`${label}\` statement.`,
      blankLineFix(next, nextContext, 'Add one empty line after this statement.')
    );
  },
});

export const blankLineBetweenHookTypes = defineRule({
  query: ast('JS_VARIABLE_STATEMENT', 'JS_EXPRESSION_STATEMENT'),
  run(node) {
    const name = hookNameFromStatement(node);
    if (name === undefined) {
      return;
    }

    const trivia = node.leadingTrivia();
    if (hasEmptyLine(trivia)) {
      return;
    }

    const context = statementContext(node, trivia);
    if (context === undefined || !hookNeedsBlankLine(node, context)) {
      return;
    }

    registerDiagnostic(
      node,
      'warning',
      'Add one empty line between different hook types.',
      blankLineFix(node, context, 'Add one empty line between different hook types.')
    );
  },
});

export const noBlankLineBetweenSingleLineIfs = defineRule({
  query: ast('JS_IF_STATEMENT'),
  run(node) {
    const trivia = node.leadingTrivia();
    if (
      !isSingleLineIf(node) ||
      !hasEmptyLine(trivia) ||
      trivia.some(piece => piece.isComment())
    ) {
      return;
    }

    const context = statementContext(node, trivia);
    if (context === undefined || context.index === 0) {
      return;
    }

    if (!isConsecutiveSingleLineIf(context.statements[context.index - 1], node)) {
      return;
    }

    const fix = removeBlankLineFix(node);
    if (fix === undefined) {
      return;
    }

    registerDiagnostic(
      node,
      'warning',
      'Remove the empty line between consecutive single-line `if` statements.',
      fix
    );
  },
});
