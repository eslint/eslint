---
title: block-scoped-var
rule_type: suggestion
further_reading:
- https://www.adequatelygood.com/JavaScript-Scoping-and-Hoisting.html
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/var#var_hoisting
---


In JavaScript, `var` declarations are not block-scoped. Variables declared with `var` inside a block are hoisted out of that block, which can lead to unexpected behavior and bugs.

## Rule Details

This rule enforces the use of `var`-declared variables within the block or statement scope in which they are defined (such as `{ ... }` blocks, `for` loops, and `switch` statements), emulating C-style block scope. References to a `var`-declared variable outside its defining scope are reported.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint block-scoped-var: "error"*/

function doIf() {
    if (true) {
        var build = true;
    }

    console.log(build);
}

function doIfElse() {
    if (true) {
        var build = true;
    } else {
        var build = false;
    }
}

function doTryCatch() {
    try {
        var build = 1;
    } catch (e) {
        var f = build;
    }
}

function doFor() {
    for (var x = 1; x < 10; x++) {
        var y = f(x);
    }
    console.log(y);
}

class C {
    static {
        if (something) {
            var build = true;
        }
        build = false;
    }
}
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint block-scoped-var: "error"*/

function doIf() {
    var build;

    if (true) {
        build = true;
    }

    console.log(build);
}

function doIfElse() {
    var build;

    if (true) {
        build = true;
    } else {
        build = false;
    }
}

function doTryCatch() {
    var build;
    var f;

    try {
        build = 1;
    } catch (e) {
        f = build;
    }
}

function doFor() {
    for (var x = 1; x < 10; x++) {
        var y = f(x);
        console.log(y);
    }
}

class C {
    static {
        var build = false;
        if (something) {
            build = true;
        }
    }
}
```

:::

## Options

This rule has no options.

## When Not To Use It

If your codebase already disallows `var` (for example, by enabling the [`no-var`](no-var) rule), you don't need this rule because `let` and `const` are already block-scoped. You can also disable this rule if you intentionally rely on `var` hoisting to access variables outside the block in which they are defined.
