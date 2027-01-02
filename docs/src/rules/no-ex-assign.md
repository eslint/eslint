---
title: no-ex-assign
rule_type: problem
further_reading:
- https://bocoup.com/blog/the-catch-with-try-catch
---



Reassigning a `catch` parameter can make it harder to diagnose an error. For example, if you replace the caught error with a string, you can no longer use that parameter to access the original stack trace.

## Rule Details

This rule disallows reassigning variables declared by a `catch` clause, including variables declared through destructuring. It allows assigning to properties of the caught object.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint no-ex-assign: "error"*/

try {
    readFile();
} catch (error) {
    error = new Error("Cannot read file");
}

try {
    readFile();
} catch ({ message }) {
    message = "Cannot read file";
}
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint no-ex-assign: "error"*/

try {
    readFile();
} catch (error) {
    const message = `Cannot read file: ${error.message}`;
    log(message);
}

try {
    readFile();
} catch (error) {
    error.context = "Reading file";
    throw error;
}
```

:::

## Options

This rule has no options.

## When Not To Use It

If you intentionally reassign `catch` parameters to normalize thrown values before handling them, you can disable this rule.
