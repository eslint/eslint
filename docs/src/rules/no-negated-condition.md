---
title: no-negated-condition
rule_type: suggestion
---


Negated conditions can make code harder to read. You can often make the code clearer by inverting the condition and swapping the two branches.

## Rule Details

This rule disallows negated conditions in ternary expressions and in `if` statements with an `else` branch. A condition is negated if its outermost operator is `!`, `!=`, or `!==`.

The rule allows a negated condition followed by `else if`. In a chain that ends with `else`, it checks only the last condition.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint no-negated-condition: "error"*/

if (!a) {
    doSomething();
} else {
    doSomethingElse();
}

if (a != b) {
    doSomething();
} else {
    doSomethingElse();
}

if (a !== b) {
    doSomething();
} else {
    doSomethingElse();
}

// The rule reports only !user.isAdmin.
if (!user) {
    showLogin();
} else if (!user.isAdmin) {
    showDashboard();
} else {
    showAdminPanel();
}

const result = !a ? c : b;
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint no-negated-condition: "error"*/

if (!a) {
    doSomething();
}

if (!user) {
    showLogin();
} else if (user.isAdmin) {
    showAdminPanel();
} else {
    showDashboard();
}

if (a != b) {
    doSomething();
}

const result = a ? b : c;
```

:::

## Options

This rule has no options.

## When Not To Use It

If you prefer to handle failure cases first, as in `if (!isValid) { ... } else { ... }`, you can disable this rule.
