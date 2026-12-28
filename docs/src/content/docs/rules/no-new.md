---
title: no-new
rule_type: suggestion
---


The goal of using `new` with a constructor is typically to create an object of a particular type and store that object in a variable, such as:

```js
const person = new Person();
```

It's less common to use `new` and not store the result, such as:

```js
new Person();
```

In this case, the created object is thrown away because its reference isn't stored anywhere, and in many cases, this means that the constructor should be replaced with a function that doesn't require `new` to be used.

## Rule Details

This rule disallows standalone `new` statements where the returned object is not assigned, returned, passed as an argument, or otherwise used in an expression.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint no-new: "error"*/

new Thing();

if (condition) {
    new Person();
}
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint no-new: "error"*/

const thing = new Thing();

Foo();

doSomething(new Thing());

function createThing() {
    return new Thing();
}

if (a === new Date()) {
    // ...
}
```

:::

## Options

This rule has no options.

## When Not To Use It

If you intentionally invoke constructors for their side effects without using the returned object, you can disable this rule.
