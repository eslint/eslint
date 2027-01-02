---
title: max-classes-per-file
rule_type: suggestion
---


Files containing multiple classes can often result in a less navigable
and poorly structured codebase. Best practice is to keep each file
limited to a single responsibility.

## Rule Details

This rule enforces that each file may contain only a maximum number of classes (default `1`). By default, both class declarations and class expressions are counted.

Examples of **incorrect** code for this rule:

::: incorrect

```js
/*eslint max-classes-per-file: "error"*/

class Foo {}
class Bar {}
```

:::

::: incorrect

```js
/*eslint max-classes-per-file: "error"*/

class Foo {}
const Bar = class {};
```

:::

Examples of **correct** code for this rule:

::: correct

```js
/*eslint max-classes-per-file: "error"*/

class Foo {}
```

:::

## Options

This rule may be configured with either an object or a number.

If the option is an object, it may contain one or both of:

* `"ignoreExpressions"`: a boolean option (default `false`) to ignore class expressions.
* `"max"`: a positive integer (default `1`) specifying the maximum number of classes.

For example:

```json
{
    "max-classes-per-file": ["error", 1]
}
```

```json
{
    "max-classes-per-file": [
        "error",
        { "ignoreExpressions": true, "max": 2 }
    ]
}
```

### max

Examples of **incorrect** code for this rule with the `max` option set to `2`:

::: incorrect

```js
/* eslint max-classes-per-file: ["error", 2] */

class Foo {}
class Bar {}
class Baz {}
```

:::

Examples of **correct** code for this rule with the `max` option set to `2`:

::: correct

```js
/* eslint max-classes-per-file: ["error", 2] */

class Foo {}
class Bar {}
```

:::

### ignoreExpressions

Examples of **incorrect** code for this rule with the `ignoreExpressions` option set to `true`:

::: incorrect

```js
/* eslint max-classes-per-file: ["error", { "ignoreExpressions": true }] */

class Foo {}
class Bar {}
const Baz = class {};
```

:::

Examples of **correct** code for this rule with the `ignoreExpressions` option set to `true`:

::: correct

```js
/* eslint max-classes-per-file: ["error", { "ignoreExpressions": true }] */

class VisitorFactory {
    forDescriptor(descriptor) {
        return class {
            visit(node) {
                return `Visiting ${descriptor}.`;
            }
        };
    }
}
```

:::

## When Not To Use It

You can disable this rule if you intentionally organize multiple related classes (such as custom error classes or internal helper classes) in a single file.
