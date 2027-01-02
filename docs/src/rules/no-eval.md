---
title: no-eval
rule_type: suggestion
related_rules:
- no-implied-eval
further_reading:
- https://ericlippert.com/2003/11/01/eval-is-evil-part-one/
- https://javascriptweblog.wordpress.com/2010/04/19/how-evil-is-eval/
---


JavaScript's `eval()` function is potentially dangerous and is often misused. Using `eval()` on untrusted code can open a program up to several different injection attacks. The use of `eval()` in most contexts can be substituted for a better, alternative approach to a problem.

```js
const obj = { x: "foo" },
    key = "x",
    value = eval("obj." + key);
```

## Rule Details

This rule is aimed at preventing potentially dangerous, unnecessary, and slow code by disallowing the use of the `eval()` function. As such, it will report whenever the `eval()` function is used, including direct calls, indirect calls, and references to `eval` (including via `window`, `global`, `globalThis`, or global `this`).

Examples of **incorrect** code for this rule:

::: incorrect { "sourceType": "script" }

```js
/*eslint no-eval: "error"*/

const obj = { x: "foo" },
    key = "x",
    value = eval("obj." + key);

(0, eval)("const a = 0");

const foo = eval;
foo("const a = 0");

// This `this` is the global object.
this.eval("const a = 0");

globalThis.eval("const a = 0");
```

:::

Example of additional **incorrect** code for this rule with the `window` global variable:

::: incorrect

```js
/*eslint no-eval: "error"*/
/*global window*/

window.eval("const a = 0");
```

:::

Example of additional **incorrect** code for this rule with the `global` global variable:

::: incorrect

```js
/*eslint no-eval: "error"*/
/*global global*/

global.eval("const a = 0");
```

:::

Examples of **correct** code for this rule:

::: correct { "sourceType": "script" }

```js
/*eslint no-eval: "error"*/

const obj = { x: "foo" },
    key = "x",
    value = obj[key];

class A {
    foo() {
        // This is a user-defined method.
        this.eval("const a = 0");
    }

    eval() {
    }

    static {
        // This is a user-defined static method.
        this.eval("const a = 0");
    }

    static eval() {
    }
}
```

:::

## Options

This rule has an object option:

* `"allowIndirect": false` (default) disallows both direct and indirect calls to `eval()`.
* `"allowIndirect": true` allows [indirect `eval()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/eval#direct_and_indirect_eval) calls and only disallows direct calls.

### allowIndirect

Indirect calls to `eval()` are less dangerous than direct calls to `eval()` because they execute in the global scope rather than the local scope and cannot dynamically modify local variables. Because of this, they also do not negatively impact performance to the same degree as direct `eval()`.

Example of **incorrect** code for this rule with the `{ "allowIndirect": true }` option:

::: incorrect

```js
/*eslint no-eval: ["error", { "allowIndirect": true }]*/

const obj = { x: "foo" },
    key = "x",
    value = eval("obj." + key);
```

:::

Examples of **correct** code for this rule with the `{ "allowIndirect": true }` option:

::: correct { "sourceType": "script" }

```js
/*eslint no-eval: ["error", { "allowIndirect": true }]*/

(0, eval)("const a = 0");

const foo = eval;
foo("const a = 0");

this.eval("const a = 0");

globalThis.eval("const a = 0");

eval?.("const a = 0");
```

:::

::: correct

```js
/*eslint no-eval: ["error", { "allowIndirect": true }]*/
/*global window*/

window.eval("const a = 0");
```

:::

::: correct

```js
/*eslint no-eval: ["error", { "allowIndirect": true }]*/
/*global global*/

global.eval("const a = 0");
```

:::

## Known Limitations

* This rule reports every `eval()` call even if `eval` is shadowed by a local variable or parameter, because the shadowed binding could still hold a reference to the built-in `eval` function, resulting in a direct `eval`:

  ```js
  module.exports = function(eval) {
      // If the value of this `eval` is the built-in `eval` function,
      // this is a direct `eval` call.
      eval("const a = 0");
  };
  ```

* This rule cannot detect indirect `eval` when the global object is aliased to another variable:

  ```js
  const foo = window;
  foo.eval("const a = 0");
  ```

## When Not To Use It

If your codebase intentionally relies on `eval()` to dynamically evaluate code (for example, in a REPL or interactive code playground), you can disable this rule. If you only use indirect `eval()`, consider enabling the `allowIndirect` option instead of disabling the rule completely.
