---
title: no-label-var
rule_type: suggestion
related_rules:
- no-extra-label
- no-labels
- no-unused-labels
---

Labels in JavaScript have their own namespace separate from variables, functions, and classes. Giving a label the same name as a variable that is already accessible in scope can confuse readers because two different declarations share the same identifier.

## Rule Details

This rule disallows labels that share a name with a variable in the current or an enclosing scope, including function parameters and configured global variables.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint no-label-var: "error"*/

const x = foo;

function bar() {
x:
  for (;;) {
    break x;
  }
}

function baz(y) {
y:
  for (;;) {
    break y;
  }
}

{
  const z = 1;
z:
  while (condition) {
    break z;
  }
}
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint no-label-var: "error"*/

// The variable with the same name as the label is in a separate scope.
function foo() {
  const q = t;
}

function bar() {
q:
  for (;;) {
    break q;
  }
}

const a = 1;

function qux() {
loop:
  for (;;) {
    break loop;
  }
}
```

:::

## Options

This rule has no options.

## When Not To Use It

If you do not mind labels sharing names with variables in scope, you can disable this rule.
