/**
 * @fileoverview Tests for no-lonely-if rule.
 * @author Brandon Mills
 */
"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const rule = require("../../../lib/rules/no-lonely-if"),
	RuleTester = require("../../../lib/rule-tester/rule-tester");

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

const ruleTester = new RuleTester();
const errors = [
	{
		messageId: "unexpectedLonelyIf",
	},
];

ruleTester.run("no-lonely-if", rule, {
	// Examples of code that should not trigger the rule
	valid: [
		"if (a) {;} else if (b) {;}",
		"if (a) {;} else { if (b) {;} ; }",
		"if (a) if (a) {} else { if (b) {} } else {}",
	],

	// Examples of code that should trigger the rule
	invalid: [
		{
			code: "if (a) {;} else { if (b) {;} }",
			output: "if (a) {;} else if (b) {;}",
			errors,
		},
		{
			code:
				"if (a) {\n" +
				"  foo();\n" +
				"} else {\n" +
				"  if (b) {\n" +
				"    bar();\n" +
				"  }\n" +
				"}",
			output:
				"if (a) {\n" +
				"  foo();\n" +
				"} else if (b) {\n" +
				"    bar();\n" +
				"  }",
			errors,
		},
		{
			code:
				"if (a) {\n" +
				"  foo();\n" +
				"} else /* comment */ {\n" +
				"  if (b) {\n" +
				"    bar();\n" +
				"  }\n" +
				"}",
			output:
				"if (a) {\n" +
				"  foo();\n" +
				"} else /* comment */ if (b) {\n" +
				"    bar();\n" +
				"  }",
			errors,
		},
		{
			code:
				"if (a) {\n" +
				"  foo();\n" +
				"} else {\n" +
				"  /* otherwise, do the other thing */ if (b) {\n" +
				"    bar();\n" +
				"  }\n" +
				"}",
			output: null,
			errors,
		},
		{
			code:
				"if (a) {\n" +
				"  foo();\n" +
				"} else {\n" +
				"  if /* this comment is ok */ (b) {\n" +
				"    bar();\n" +
				"  }\n" +
				"}",
			output:
				"if (a) {\n" +
				"  foo();\n" +
				"} else if /* this comment is ok */ (b) {\n" +
				"    bar();\n" +
				"  }",
			errors,
		},
		{
			code:
				"if (a) {\n" +
				"  foo();\n" +
				"} else {\n" +
				"  if (b) {\n" +
				"    bar();\n" +
				"  } /* this comment will prevent this test case from being autofixed. */\n" +
				"}",
			output: null,
			errors,
		},
		{
			code: "if (foo) {} else { if (bar) baz(); }",
			output: "if (foo) {} else if (bar) baz();",
			errors,
		},
		{
			// Not fixed; removing the braces would cause a SyntaxError.
			code: "if (foo) {} else { if (bar) baz() } qux();",
			output: null,
			errors,
		},
		{
			// This is fixed because there is a semicolon after baz().
			code: "if (foo) {} else { if (bar) baz(); } qux();",
			output: "if (foo) {} else if (bar) baz(); qux();",
			errors,
		},
		{
			// Not fixed; removing the braces would change the semantics due to ASI.
			code:
				"if (foo) {\n" +
				"} else {\n" +
				"  if (bar) baz()\n" +
				"}\n" +
				"[1, 2, 3].forEach(foo);",
			output: null,
			errors,
		},
		{
			// Not fixed; removing the braces would change the semantics due to ASI.
			code:
				"if (foo) {\n" +
				"} else {\n" +
				"  if (bar) baz++\n" +
				"}\n" +
				"foo;",
			output: null,
			errors,
		},
		{
			// This is fixed because there is a semicolon after baz++
			code:
				"if (foo) {\n" +
				"} else {\n" +
				"  if (bar) baz++;\n" +
				"}\n" +
				"foo;",
			output: "if (foo) {\n" + "} else if (bar) baz++;\n" + "foo;",
			errors,
		},
		{
			// Not fixed; bar() would be interpreted as a template literal tag
			code:
				"if (a) {\n" +
				"  foo();\n" +
				"} else {\n" +
				"  if (b) bar()\n" +
				"}\n" +
				"`template literal`;",
			output: null,
			languageOptions: { ecmaVersion: 6 },
			errors,
		},
		{
			code:
				"if (a) {\n" +
				"  foo();\n" +
				"} else {\n" +
				"  if (b) {\n" +
				"    bar();\n" +
				"  } else if (c) {\n" +
				"    baz();\n" +
				"  } else {\n" +
				"    qux();\n" +
				"  }\n" +
				"}",
			output:
				"if (a) {\n" +
				"  foo();\n" +
				"} else if (b) {\n" +
				"    bar();\n" +
				"  } else if (c) {\n" +
				"    baz();\n" +
				"  } else {\n" +
				"    qux();\n" +
				"  }",
			errors,
		},
		{
			// Not fixed; the array would be interpreted as a property access on baz()
			code:
				"if (a) {\n" +
				"  foo()\n" +
				"} else {\n" +
				"  if (b) {\n" +
				"    bar()\n" +
				"  } else baz()\n" +
				"}\n" +
				"[1, 2].forEach(qux)",
			output: null,
			errors,
		},
		{
			// Not fixed; baz() would be interpreted as a function call
			code:
				"if (a) {\n" +
				"  foo();\n" +
				"} else {\n" +
				"  if (b) bar();\n" +
				"  else if (c) baz()\n" +
				"}\n" +
				"(function () {})()",
			output: null,
			errors,
		},
		{
			// Not fixed; the next statement would be on the same line without a semicolon
			code: "if (a) {} else { if (b) c(); else d() } e()",
			output: null,
			errors,
		},
		{
			// Not fixed; (foo) would be interpreted as a call of the function expression
			code:
				"if (a) x();\n" +
				"else {\n" +
				"  if (b) {} else while (y) z = function () {}\n" +
				"}\n" +
				"(foo)",
			output: null,
			errors,
		},
		{
			code:
				"if (a) x();\n" +
				"else {\n" +
				"  if (b) {} else while (y) {}\n" +
				"}\n" +
				"(foo)",
			output:
				"if (a) x();\n" +
				"else if (b) {} else while (y) {}\n" +
				"(foo)",
			errors,
		},
		{
			code:
				"if (a) x();\n" +
				"else {\n" +
				"  if (b) {} else label: for (;;) {}\n" +
				"}\n" +
				"(foo)",
			output:
				"if (a) x();\n" +
				"else if (b) {} else label: for (;;) {}\n" +
				"(foo)",
			errors,
		},
		{
			code:
				"if (a) x();\n" +
				"else {\n" +
				"  if (b) {} else switch (y) {}\n" +
				"}\n" +
				"(foo)",
			output:
				"if (a) x();\n" +
				"else if (b) {} else switch (y) {}\n" +
				"(foo)",
			errors,
		},
		{
			code:
				"if (a) x();\n" +
				"else {\n" +
				"  if (b) {} else try {} catch {}\n" +
				"}\n" +
				"(foo)",
			output:
				"if (a) x();\n" +
				"else if (b) {} else try {} catch {}\n" +
				"(foo)",
			errors,
		},
		{
			code:
				"if (a) x();\n" +
				"else {\n" +
				"  if (b) {} else do {} while (y)\n" +
				"}\n" +
				"[1, 2].forEach(f)",
			output:
				"if (a) x();\n" +
				"else if (b) {} else do {} while (y)\n" +
				"[1, 2].forEach(f)",
			errors,
		},
		{
			code:
				"if (a) {\n" +
				"} else {\n" +
				"  if (b) {\n" +
				"  } else do {} while (y);\n" +
				"}\n" +
				"e();",
			output:
				"if (a) {\n" +
				"} else if (b) {\n" +
				"  } else do {} while (y);\n" +
				"e();",
			languageOptions: { ecmaVersion: 5, sourceType: "script" },
			errors,
		},
		{
			// Not fixed; before ES2015, a semicolon is inserted after `do-while` only before a line break
			code:
				"if (a) {\n" +
				"} else {\n" +
				"  if (b) {\n" +
				"  } else do {} while (y)\n" +
				"} e();",
			output: null,
			languageOptions: { ecmaVersion: 5, sourceType: "script" },
			errors,
		},
		{
			code:
				"if (a) {\n" +
				"} else {\n" +
				"  if (b) {\n" +
				"  } else do {} while (y)\n" +
				"} e();",
			output:
				"if (a) {\n" +
				"} else if (b) {\n" +
				"  } else do {} while (y) e();",
			languageOptions: { ecmaVersion: 2015 },
			errors,
		},
		{
			// Not fixed; the next statement would be on the same line without a semicolon
			code:
				"if (a) {}\n" + "else {\n" + "  if (b) {} else c()\n" + "} d()",
			output: null,
			errors,
		},
		{
			code:
				"if (a) {\n" +
				"  foo()\n" +
				"} else {\n" +
				"  if (b) bar()\n" +
				"  else {\n" +
				"    baz()\n" +
				"  }\n" +
				"}\n" +
				"[1, 2].forEach(qux)",
			output:
				"if (a) {\n" +
				"  foo()\n" +
				"} else if (b) bar()\n" +
				"  else {\n" +
				"    baz()\n" +
				"  }\n" +
				"[1, 2].forEach(qux)",
			errors,
		},
	],
});
