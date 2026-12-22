/**
 * @fileoverview Tests for yoda rule.
 * @author Raphael Pigulla
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------
const rule = require("../../../lib/rules/yoda"),
	RuleTester = require("../../../lib/rule-tester/rule-tester");

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester();

ruleTester.run("yoda", rule, {
	valid: [
		// "never" mode
		{ code: 'if (value === "red") {}', options: ["never"] },
		{ code: "if (value === value) {}", options: ["never"] },
		{ code: "if (value != 5) {}", options: ["never"] },
		{ code: "if (5 & foo) {}", options: ["never"] },
		{ code: "if (5 === 4) {}", options: ["never"] },
		{
			code: "if (value === `red`) {}",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (`red` === `red`) {}",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (`${foo}` === `red`) {}",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: 'if (`${""}` === `red`) {}',
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: 'if (`${"red"}` === foo) {}',
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (b > `a` && b > `a`) {}",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: 'if (`b` > `a` && "b" > "a") {}',
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
		},

		// "always" mode
		{ code: 'if ("blue" === value) {}', options: ["always"] },
		{ code: "if (value === value) {}", options: ["always"] },
		{ code: "if (4 != value) {}", options: ["always"] },
		{ code: "if (foo & 4) {}", options: ["always"] },
		{ code: "if (5 === 4) {}", options: ["always"] },
		{
			code: "if (`red` === value) {}",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (`red` === `red`) {}",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (`red` === `${foo}`) {}",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: 'if (`red` === `${""}`) {}',
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: 'if (foo === `${"red"}`) {}',
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (`a` > b && `a` > b) {}",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: 'if (`b` > `a` && "b" > "a") {}',
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
		},

		// Range exception
		{
			code: 'if ("a" < x && x < MAX ) {}',
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (1 < x && x < MAX ) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if ('a' < x && x < MAX ) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (x < `x` || `x` <= x) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (0 < x && x <= 1) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (0 <= x && x < 1) {}",
			options: ["always", { exceptRange: true }],
		},
		{
			code: "if ('blue' < x.y && x.y < 'green') {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (0 < x[``] && x[``] < 100) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (0 < x[''] && x[``] < 100) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (a < 4 || (b[c[0]].d['e'] < 0 || 1 <= b[c[0]].d['e'])) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (0 <= x['y'] && x['y'] <= 100) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (a < 0 && (0 < b && b < 1)) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if ((0 < a && a < 1) && b < 0) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (-1 < x && x < 0) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (0 <= this.prop && this.prop <= 1) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (0 <= index && index < list.length) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (ZERO <= index && index < 100) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (value <= MIN || 10 < value) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (value <= 0 || MAX < value) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: 'if (0 <= a.b && a["b"] <= 100) {}',
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (0 <= a.b && a[`b`] <= 100) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (-1n < x && x <= 1n) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2020 },
		},
		{
			code: "if (-1n <= x && x < 1n) {}",
			options: ["always", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2020 },
		},
		{
			code: "if (x < `1` || `1` < x) {}",
			options: ["always", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2020 },
		},
		{
			code: "if (1 <= a['/(?<zero>0)/'] && a[/(?<zero>0)/] <= 100) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2018 },
		},
		{
			code: "if (x <= `bar` || `foo` < x) {}",
			options: ["always", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if ('a' < x && x < MAX ) {}",
			options: ["always", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if ('a' < x && x < MAX ) {}",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (MIN < x && x < 'a' ) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (MIN < x && x < 'a' ) {}",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (`blue` < x.y && x.y < `green`) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (0 <= x[`y`] && x[`y`] <= 100) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: 'if (0 <= x[`y`] && x["y"] <= 100) {}',
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if ('a' <= x && x < 'b') {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (x < -1n || 1n <= x) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2020 },
		},
		{
			code: "if (x < -1n || 1n <= x) {}",
			options: ["always", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2020 },
		},
		{
			code: "if (1 < a && a <= 2) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (x < -1 || 1 < x) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (x <= 'bar' || 'foo' < x) {}",
			options: ["always", { exceptRange: true }],
		},
		{
			code: "if (x < 0 || 1 <= x) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if('a' <= x && x < MAX) {}",
			options: ["never", { exceptRange: true }],
		},
		{
			code: "if (0 <= obj?.a && obj?.a < 1) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2020 },
		},

		// onlyEquality
		{
			code: "if (0 < x && x <= 1) {}",
			options: ["never", { onlyEquality: true }],
		},
		{
			code: "if (x !== 'foo' && 'foo' !== x) {}",
			options: ["never", { onlyEquality: true }],
		},
		{
			code: "if (x < 2 && x !== -3) {}",
			options: ["always", { onlyEquality: true }],
		},
		{
			code: "if (x !== `foo` && `foo` !== x) {}",
			options: ["never", { onlyEquality: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
		{
			code: "if (x < `2` && x !== `-3`) {}",
			options: ["always", { onlyEquality: true }],
			languageOptions: { ecmaVersion: 2015 },
		},
	],
	invalid: [
		{
			code: "if (x <= 'foo' || 'bar' < x) {}",
			output: "if ('foo' >= x || 'bar' < x) {}",
			options: ["always", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<=" },
				},
			],
		},
		{
			code: 'if ("red" == value) {}',
			output: 'if (value == "red") {}',
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "==" },
				},
			],
		},
		{
			code: "if (true === value) {}",
			output: "if (value === true) {}",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "if (5 != value) {}",
			output: "if (value != 5) {}",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "!=" },
				},
			],
		},
		{
			code: "if (5n != value) {}",
			output: "if (value != 5n) {}",
			options: ["never"],
			languageOptions: { ecmaVersion: 2020 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "!=" },
				},
			],
		},
		{
			code: "if (null !== value) {}",
			output: "if (value !== null) {}",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "!==" },
				},
			],
		},
		{
			code: 'if ("red" <= value) {}',
			output: 'if (value >= "red") {}',
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (`red` <= value) {}",
			output: "if (value >= `red`) {}",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (`red` <= `${foo}`) {}",
			output: "if (`${foo}` >= `red`) {}",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: 'if (`red` <= `${"red"}`) {}',
			output: 'if (`${"red"}` >= `red`) {}',
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (true >= value) {}",
			output: "if (value <= true) {}",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: ">=" },
				},
			],
		},
		{
			code: "var foo = (5 < value) ? true : false",
			output: "var foo = (value > 5) ? true : false",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "function foo() { return (null > value); }",
			output: "function foo() { return (value < null); }",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: ">" },
				},
			],
		},
		{
			code: "if (-1 < str.indexOf(substr)) {}",
			output: "if (str.indexOf(substr) > -1) {}",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: 'if (value == "red") {}',
			output: 'if ("red" == value) {}',
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "==" },
				},
			],
		},
		{
			code: "if (value == `red`) {}",
			output: "if (`red` == value) {}",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "==" },
				},
			],
		},
		{
			code: "if (value === true) {}",
			output: "if (true === value) {}",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "if (value === 5n) {}",
			output: "if (5n === value) {}",
			options: ["always"],
			languageOptions: { ecmaVersion: 2020 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: 'if (`${"red"}` <= `red`) {}',
			output: 'if (`red` >= `${"red"}`) {}',
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<=" },
				},
			],
		},
		{
			code: "if (a < 0 && 0 <= b && b < 1) {}",
			output: "if (a < 0 && b >= 0 && b < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a && a < 1 && b < 1) {}",
			output: "if (a >= 0 && a < 1 && b < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (1 < a && a < 0) {}",
			output: "if (a > 1 && a < 0) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "0 < a && a < 1",
			output: "a > 0 && a < 1",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "var a = b < 0 || 1 <= b;",
			output: "var a = b < 0 || b >= 1;",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= x && x < -1) {}",
			output: "if (x >= 0 && x < -1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "var a = (b < 0 && 0 <= b);",
			output: "var a = (0 > b && 0 <= b);",
			options: ["always", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "var a = (b < `0` && `0` <= b);",
			output: "var a = (`0` > b && `0` <= b);",
			options: ["always", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "if (`green` < x.y && x.y < `blue`) {}",
			output: "if (x.y > `green` && x.y < `blue`) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "if (0 <= a[b] && a['b'] < 1) {}",
			output: "if (a[b] >= 0 && a['b'] < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a[b] && a[`b`] < 1) {}",
			output: "if (a[b] >= 0 && a[`b`] < 1) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (`0` <= a[b] && a[`b`] < `1`) {}",
			output: "if (a[b] >= `0` && a[`b`] < `1`) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a[b] && a.b < 1) {}",
			output: "if (a[b] >= 0 && a.b < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a[''] && a.b < 1) {}",
			output: "if (a[''] >= 0 && a.b < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a[''] && a[' '] < 1) {}",
			output: "if (a[''] >= 0 && a[' '] < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a[''] && a[null] < 1) {}",
			output: "if (a[''] >= 0 && a[null] < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a[``] && a[null] < 1) {}",
			output: "if (a[``] >= 0 && a[null] < 1) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a[''] && a[b] < 1) {}",
			output: "if (a[''] >= 0 && a[b] < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a[''] && a[b()] < 1) {}",
			output: "if (a[''] >= 0 && a[b()] < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a[``] && a[b()] < 1) {}",
			output: "if (a[``] >= 0 && a[b()] < 1) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a[b()] && a[b()] < 1) {}",
			output: "if (a[b()] >= 0 && a[b()] < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 <= a.null && a[/(?<zero>0)/] <= 1) {}",
			output: "if (a.null >= 0 && a[/(?<zero>0)/] <= 1) {}",
			options: ["never", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2018 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (3 == a) {}",
			output: "if (a == 3) {}",
			options: ["never", { onlyEquality: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "==" },
				},
			],
		},
		{
			code: "foo(3 === a);",
			output: "foo(a === 3);",
			options: ["never", { onlyEquality: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "foo(a === 3);",
			output: "foo(3 === a);",
			options: ["always", { onlyEquality: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "foo(a === `3`);",
			output: "foo(`3` === a);",
			options: ["always", { onlyEquality: true }],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "if (0 <= x && x < 1) {}",
			output: "if (x >= 0 && x < 1) {}",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if ( /* a */ 0 /* b */ < /* c */ foo /* d */ ) {}",
			output: "if ( /* a */ foo /* b */ > /* c */ 0 /* d */ ) {}",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "if ( /* a */ foo /* b */ > /* c */ 0 /* d */ ) {}",
			output: "if ( /* a */ 0 /* b */ < /* c */ foo /* d */ ) {}",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: ">" },
				},
			],
		},
		{
			code: "if (foo()===1) {}",
			output: "if (1===foo()) {}",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "if (foo()     === 1) {}",
			output: "if (1     === foo()) {}",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},

		// https://github.com/eslint/eslint/issues/7326
		{
			code: "while (0 === (a));",
			output: "while ((a) === 0);",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "while (0 === (a = b));",
			output: "while ((a = b) === 0);",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "while ((a) === 0);",
			output: "while (0 === (a));",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "while ((a = b) === 0);",
			output: "while (0 === (a = b));",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "if (((((((((((foo)))))))))) === ((((((5)))))));",
			output: "if (((((((5)))))) === ((((((((((foo)))))))))));",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},

		// Adjacent tokens tests
		{
			code: "function *foo() { yield(1) < a }",
			output: "function *foo() { yield a > (1) }",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "function *foo() { yield((1)) < a }",
			output: "function *foo() { yield a > ((1)) }",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "function *foo() { yield 1 < a }",
			output: "function *foo() { yield a > 1 }",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "function *foo() { yield/**/1 < a }",
			output: "function *foo() { yield/**/a > 1 }",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "function *foo() { yield(1) < ++a }",
			output: "function *foo() { yield++a > (1) }",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "function *foo() { yield(1) < (a) }",
			output: "function *foo() { yield(a) > (1) }",
			options: ["never"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "x=1 < a",
			output: "x=a > 1",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "function *foo() { yield++a < 1 }",
			output: "function *foo() { yield 1 > ++a }",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "function *foo() { yield(a) < 1 }",
			output: "function *foo() { yield 1 > (a) }",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "function *foo() { yield a < 1 }",
			output: "function *foo() { yield 1 > a }",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "function *foo() { yield/**/a < 1 }",
			output: "function *foo() { yield/**/1 > a }",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "function *foo() { yield++a < (1) }",
			output: "function *foo() { yield(1) > ++a }",
			options: ["always"],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "x=a < 1",
			output: "x=1 > a",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "0 < f()in obj",
			output: "f() > 0 in obj",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "1 > x++instanceof foo",
			output: "x++ < 1 instanceof foo",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: ">" },
				},
			],
		},
		{
			code: "x < ('foo')in bar",
			output: "('foo') > x in bar",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "false <= ((x))in foo",
			output: "((x)) >= false in foo",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "x >= (1)instanceof foo",
			output: "(1) <= x instanceof foo",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: ">=" },
				},
			],
		},
		{
			code: "false <= ((x)) in foo",
			output: "((x)) >= false in foo",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "x >= 1 instanceof foo",
			output: "1 <= x instanceof foo",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: ">=" },
				},
			],
		},
		{
			code: "x >= 1/**/instanceof foo",
			output: "1 <= x/**/instanceof foo",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: ">=" },
				},
			],
		},
		{
			code: "(x >= 1)instanceof foo",
			output: "(1 <= x)instanceof foo",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: ">=" },
				},
			],
		},
		{
			code: "(x) >= (1)instanceof foo",
			output: "(1) <= (x)instanceof foo",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: ">=" },
				},
			],
		},
		{
			code: "1 > x===foo",
			output: "x < 1===foo",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: ">" },
				},
			],
		},
		{
			code: "1 > x",
			output: "x < 1",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: ">" },
				},
			],
		},

		{
			code: "if (`green` < x.y && x.y < `blue`) {}",
			output: "if (`green` < x.y && `blue` > x.y) {}",
			options: ["always", { exceptRange: true }],
			languageOptions: { ecmaVersion: 2015 },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "if('a' <= x && x < 'b') {}",
			output: "if('a' <= x && 'b' > x) {}",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "if ('b' <= x && x < 'a') {}",
			output: "if (x >= 'b' && x < 'a') {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if('a' <= x && x < 1) {}",
			output: "if(x >= 'a' && x < 1) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<=" },
				},
			],
		},
		{
			code: "if (0 < a && b < max) {}",
			output: "if (a > 0 && b < max) {}",
			options: ["never", { exceptRange: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "foo()\n0 === [a, b].indexOf(x) && go()",
			output: "foo()\n;[a, b].indexOf(x) === 0 && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "foo()\n0 === (a || b) && go()",
			output: "foo()\n;(a || b) === 0 && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "foo()\n0 === -x && go()",
			output: "foo()\n;-x === 0 && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "a++\n0 === +x && go()",
			output: "a++\n;+x === 0 && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "a--\n0 === -x && go()",
			output: "a--\n;-x === 0 && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "a--\n0 === /a/.lastIndex && go()",
			output: "a--\n;/a/.lastIndex === 0 && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "foo()\n0 === `${a}` && go()",
			output: "foo()\n;`${a}` === 0 && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "foo()\n0 === /a/.lastIndex && go()",
			output: "foo()\n;/a/.lastIndex === 0 && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "foo()\nx === -1 && go()",
			output: "foo()\n;-1 === x && go()",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "foo()\nx === `a` && go()",
			output: "foo()\n;`a` === x && go()",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "1 < {}.x && foo();",
			output: "({}.x > 1) && foo();",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "null > function* () {};",
			output: "(function* () {} < null);",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: ">" },
				},
			],
		},
		{
			code: "0 === async function () {}.length;",
			output: "(async function () {}.length === 0);",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "1 < async",
			output: "async > 1",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "0 === async",
			output: "async === 0",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "foo()\n0 === async",
			output: "foo()\nasync === 0",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "export default 1 < async",
			output: "export default async > 1",
			languageOptions: { sourceType: "module" },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "0 === async\nfunction f() {}",
			output: "async === 0\nfunction f() {}",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "foo()\n0 === async\nfunction f() {}",
			output: "foo()\nasync === 0\nfunction f() {}",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "0 === class {}.name;",
			output: "(class {}.name === 0);",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "export default 1 < function () {}.x;",
			output: "export default (function () {}.x > 1);",
			languageOptions: { sourceType: "module" },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "export default 1 < class {}.x;",
			output: "export default (class {}.x > 1);",
			languageOptions: { sourceType: "module" },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "export default 1 < {}.x;",
			output: "export default {}.x > 1;",
			languageOptions: { sourceType: "module" },
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "const f = () => 1 < {}.x",
			output: "const f = () => ({}.x > 1)",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "foo()\n1 < {}.x && go()",
			output: "foo()\n;({}.x > 1) && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "foo();\n0 === [a, b].indexOf(x) && go();",
			output: "foo();\n[a, b].indexOf(x) === 0 && go();",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "0 === [a, b].indexOf(x) && go()",
			output: "[a, b].indexOf(x) === 0 && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "foo()\n0 === x.y && go()",
			output: "foo()\nx.y === 0 && go()",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "foo()\nx = 0 === [a].indexOf(y)",
			output: "foo()\nx = [a].indexOf(y) === 0",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
		{
			code: "if (1 < {}.x) {}",
			output: "if ({}.x > 1) {}",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "(1 < {}.x) && foo();",
			output: "({}.x > 1) && foo();",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "const f = () => (1 < {}.x)",
			output: "const f = () => ({}.x > 1)",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},
		{
			code: "const f = () => 1 < function () {}.x",
			output: "const f = () => function () {}.x > 1",
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "<" },
				},
			],
		},

		// Preserve the grouping of chained comparisons when swapping operands.
		{
			code: "a === b === false",
			output: "false === (a === b)",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "a < b < 3",
			output: "3 > (a < b)",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		// The fixes overlap, so the inner comparison is fixed on the first pass.
		{
			code: "typeof address === 'object' === false",
			output: "'object' === typeof address === false",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
					endColumn: 38,
				},
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
					endColumn: 28,
				},
			],
		},
		{
			code: "'object' === typeof address === false",
			output: "false === ('object' === typeof address)",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "i < lines.length > 0",
			output: "0 < (i < lines.length)",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: ">" },
				},
			],
		},
		{
			code: "a == b != null",
			output: "null != (a == b)",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "!=" },
				},
			],
		},
		{
			code: "a in b < 3",
			output: "3 > (a in b)",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "<" },
				},
			],
		},
		{
			code: "a instanceof b > 1",
			output: "1 < (a instanceof b)",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: ">" },
				},
			],
		},
		{
			code: "a === b === c === false",
			output: "false === (a === b === c)",
			options: ["always", { onlyEquality: true }],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "a /* comment */ === b === `x`",
			output: "`x` === (a /* comment */ === b)",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "a < b === false",
			output: "false === a < b",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "(a === b) === false",
			output: "false === (a === b)",
			options: ["always"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "left", operator: "===" },
				},
			],
		},
		{
			code: "false === (a === b)",
			output: "(a === b) === false",
			options: ["never"],
			errors: [
				{
					messageId: "expected",
					data: { expectedSide: "right", operator: "===" },
				},
			],
		},
	],
});
