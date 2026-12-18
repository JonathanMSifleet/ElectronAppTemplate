// Blank-line lint rules for statements.
//
// `blankLineBeforeReturn` requires one empty line above `return` statements,
// except when the return is the first statement in its block or switch clause,
// or the sole body of a braceless if/loop.
//
// `blankLineBeforeIf` requires one empty line above `if` statements unless every
// locally declared value used in the condition is declared with `const`/`let`
// (and an initializer) in the immediately preceding statement. Imports, globals
// and unresolved identifiers are ignored, conditions without local values are
// skipped, and leading comments belong to the statement they precede.
//
// `blankLineBeforeTry` requires one empty line above `try` statements unless the
// immediately preceding statement is a `let` declaration whose variable is used
// or assigned inside the `try` statement.
//
// All are warnings with no fix: adding blank lines is a formatting change that
// should be applied deliberately.

import { ast, defineRule, registerDiagnostic } from '@biomejs/runtime/plugin';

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

const isFunctionNode = node =>
  node?.kind === 'JS_ARROW_FUNCTION_EXPRESSION' ||
  node?.kind === 'JS_FUNCTION_EXPRESSION' ||
  node?.kind === 'JS_FUNCTION_DECLARATION';

const collectConditionReferences = (node, refs) => {
  if (node === undefined || node === null || isFunctionNode(node)) {
    return;
  }
  if (node.kind === 'JS_REFERENCE_IDENTIFIER') {
    refs.push(node);
    return;
  }
  if (typeof node.children === 'function') {
    for (const child of node.children()) {
      collectConditionReferences(child, refs);
    }
  }
};

const localConditionNames = (test, model) => {
  const refs = [];
  collectConditionReferences(test, refs);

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

export const blankLineBeforeReturn = defineRule({
  query: ast('JS_RETURN_STATEMENT'),
  run(node) {
    const trivia = node.leadingTrivia();
    if (hasEmptyLine(trivia)) {
      return;
    }

    const context = statementContext(node, trivia);
    if (context === undefined || context.index === 0) {
      return;
    }

    registerDiagnostic(node, 'warning', 'Add one empty line above this `return` statement.');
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

    const conditionNames = localConditionNames(node.test, ctx.model);
    if (conditionNames.size === 0) {
      return;
    }

    const declaredNames = declaredValueNames(context.statements[context.index - 1]);
    for (const name of conditionNames) {
      if (!declaredNames.has(name)) {
        registerDiagnostic(
          node,
          'warning',
          'Add one empty line above this `if` statement; its condition is not declared with ' +
            '`const`/`let` directly above.'
        );
        return;
      }
    }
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

    registerDiagnostic(node, 'warning', 'Add one empty line above this `try` statement.');
  },
});
