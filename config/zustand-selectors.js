// Two rules for zustand subscriptions in the renderer.
//
// `noFreshSelectorValue` — a `use*Store` selector that builds a new object or
// array on every call returns a new reference each time, so React's
// `useSyncExternalStore` snapshot check fails with "The result of getSnapshot
// should be cached to avoid an infinite loop". Wrap those in `useShallow`.
//
// `noRepeatedStoreSubscription` — every `use*Store(...)` call registers its own
// `useSyncExternalStore` subscription, so subscribing to the same store twice in
// one function runs two selectors and two listeners on every store write.
// Reading several values from one store belongs in a single `useShallow`
// selector; the component re-renders on the same changes either way.
//
// Node names and fields come from `biome inspect file`; a JavaScript plugin is
// used because GritQL cannot compare a selector against its call site, and
// cannot count calls inside a scope.

import { ast, defineRule, registerDiagnostic } from '@biomejs/runtime/plugin';

const storeHookName = /^use[A-Z]\w*Store$/;

const arrayProducingMethods = new Set([
  'concat',
  'filter',
  'flat',
  'flatMap',
  'map',
  'slice',
  'splice',
  'toReversed',
  'toSorted',
  'toSpliced',
]);

const toArray = value => (Array.isArray(value) ? value : []);

const unwrapParentheses = node =>
  node?.kind === 'JS_PARENTHESIZED_EXPRESSION' ? unwrapParentheses(node.expression) : node;

const isFunctionNode = node =>
  node?.kind === 'JS_ARROW_FUNCTION_EXPRESSION' ||
  node?.kind === 'JS_FUNCTION_EXPRESSION' ||
  node?.kind === 'JS_FUNCTION_DECLARATION';

/** The first statement list of a return/else wrapper, or the node itself. */
const wrappedStatement = node => node?.statement ?? node?.body ?? node?.else ?? node;

/** Collects the values a block body returns, ignoring nested functions. */
const collectReturns = (node, out, depth) => {
  if (node === undefined || node === null || depth > 3) {
    return;
  }
  switch (node.kind) {
    case 'JS_RETURN_STATEMENT': {
      const value = unwrapParentheses(node.argument);
      if (value !== undefined && value !== null) out.push(value);
      return;
    }
    case 'JS_IF_STATEMENT': {
      collectReturns(wrappedStatement(node.consequent), out, depth + 1);
      collectReturns(wrappedStatement(node.alternate), out, depth + 1);
      return;
    }
    case 'JS_BLOCK_STATEMENT':
    case 'JS_STATEMENT_LIST': {
      for (const statement of toArray(node.statements)) {
        collectReturns(statement, out, depth + 1);
      }
      return;
    }
    default:
  }
};

/** Every value the selector can return. */
const returnedValues = selector => {
  if (!isFunctionNode(selector)) {
    return [];
  }

  const { body } = selector;
  if (body?.kind !== 'JS_FUNCTION_BODY') {
    const value = unwrapParentheses(body);
    return value === undefined || value === null ? [] : [value];
  }

  const values = [];
  for (const statement of toArray(body.statements)) {
    collectReturns(statement, values, 0);
  }
  return values;
};

const freshValueReason = value => {
  switch (value?.kind) {
    case 'JS_OBJECT_EXPRESSION':
      return 'returns a new object';
    case 'JS_ARRAY_EXPRESSION':
      return 'returns a new array';
    case 'JS_LOGICAL_EXPRESSION': {
      const fallback = unwrapParentheses(value.right);
      if (fallback?.kind === 'JS_OBJECT_EXPRESSION') {
        return 'falls back to a new object';
      }
      if (fallback?.kind === 'JS_ARRAY_EXPRESSION') {
        return 'falls back to a new array';
      }
      return undefined;
    }
    case 'JS_CALL_EXPRESSION': {
      const callee = value.callee;
      if (callee?.kind !== 'JS_STATIC_MEMBER_EXPRESSION') {
        return undefined;
      }
      const method = callee.member?.text;
      return method !== undefined && arrayProducingMethods.has(method)
        ? `returns a new array from \`.${method}()\``
        : undefined;
    }
    default:
      return undefined;
  }
};

const isShallowWrapped = selector =>
  selector?.kind === 'JS_CALL_EXPRESSION' && selector.callee?.text === 'useShallow';

const enclosingFunction = node => {
  let current = node.parent;
  for (let depth = 0; current !== undefined && current !== null && depth < 32; depth += 1) {
    if (isFunctionNode(current)) return current;
    current = current.parent;
  }
  return undefined;
};

/** Every subscription to one store hook inside a function, in source order. */
const storeHookCalls = (root, hookName) => {
  const calls = [];
  const visit = node => {
    if (node === undefined || node === null) return;
    if (node.kind === 'JS_CALL_EXPRESSION' && node.callee?.text === hookName) {
      calls.push(node);
    }
    // A nested function is its own scope: its subscriptions belong to it.
    if (node !== root && isFunctionNode(node)) return;
    const children = typeof node.children === 'function' ? node.children() : undefined;
    for (const child of toArray(children)) {
      visit(child);
    }
  };
  visit(root);
  return calls;
};

export const noFreshSelectorValue = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node) {
    const calleeText = node.callee?.text;
    if (calleeText === undefined || !storeHookName.test(calleeText)) {
      return;
    }

    const selector = node.arguments?.args?.[0];
    if (selector === undefined || isShallowWrapped(selector)) {
      return;
    }

    const reason = returnedValues(selector).map(freshValueReason).find(value => value !== undefined);
    if (reason === undefined) {
      return;
    }

    registerDiagnostic(
      node,
      'error',
      `This store selector ${reason} on every call, so it needs \`useShallow\` — ` +
        '`useAppStore(useShallow(state => ({ ... })))`. Without it React throws ' +
        '"The result of getSnapshot should be cached to avoid an infinite loop".'
    );
  },
});

const MAX_SCOPE_HOOK_CACHE_ENTRIES = 500;
const scopeHookCache = new Map();

const getScopeHookSummary = (scope, hookName) => {
  const key = `${hookName}\0${scope.text}`;
  const cached = scopeHookCache.get(key);
  if (cached !== undefined) return cached;

  const calls = storeHookCalls(scope, hookName);
  const summary = {
    count: calls.length,
    firstText: calls[0]?.text,
  };
  scopeHookCache.set(key, summary);
  if (scopeHookCache.size > MAX_SCOPE_HOOK_CACHE_ENTRIES) {
    const oldest = scopeHookCache.keys().next().value;
    if (typeof oldest === 'string') scopeHookCache.delete(oldest);
  }
  return summary;
};

export const noRepeatedStoreSubscription = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node) {
    const hookName = node.callee?.text;
    if (hookName === undefined || !storeHookName.test(hookName)) {
      return;
    }

    const scope = enclosingFunction(node);
    if (scope === undefined) {
      return;
    }

    const calls = getScopeHookSummary(scope, hookName);
    if (calls.count < 2) {
      return;
    }

    // Visits do not share node identity, so report once from the call whose
    // source text matches the first one. Identical duplicates each report.
    if (calls.firstText !== node.text) {
      return;
    }

    registerDiagnostic(
      node,
      'error',
      `This function subscribes to \`${hookName}\` ${calls.count} times, so every store write runs ` +
        `${calls.count} selectors and ${calls.count} listeners. Read them with one selector — ` +
        `\`const { a, b } = ${hookName}(useShallow(state => ({ a: state.a, b: state.b })))\`.`
    );
  },
});
