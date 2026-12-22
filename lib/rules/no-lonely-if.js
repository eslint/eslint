/**
 * @fileoverview Rule to disallow if as the only statement in an else block
 * @author Brandon Mills
 */
"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const astUtils = require("./utils/ast-utils");

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

const STATEMENTS_ENDING_WITH_BODY = new Set([
	"ForInStatement",
	"ForOfStatement",
	"ForStatement",
	"LabeledStatement",
	"WhileStatement",
	"WithStatement",
]);

const SELF_TERMINATING_STATEMENTS = new Set([
	"BlockStatement",
	"FunctionDeclaration",
	"SwitchStatement",
	"TryStatement",
]);

/**
 * Gets the statement that ends the given `if` statement, following its `else` branches
 * and the bodies of loops, labeled statements, and `with` statements.
 * @param {ASTNode} node The `IfStatement` node.
 * @returns {ASTNode} The last statement of the `if` statement.
 */
function getLastStatement(node) {
	let lastStatement = node;

	while (
		lastStatement.type === "IfStatement" ||
		STATEMENTS_ENDING_WITH_BODY.has(lastStatement.type)
	) {
		lastStatement =
			lastStatement.type === "IfStatement"
				? lastStatement.alternate || lastStatement.consequent
				: lastStatement.body;
	}

	return lastStatement;
}

//------------------------------------------------------------------------------
// Rule Definition
//------------------------------------------------------------------------------

/** @type {import('../types').Rule.RuleModule} */
module.exports = {
	meta: {
		type: "suggestion",

		docs: {
			description:
				"Disallow `if` statements as the only statement in `else` blocks",
			recommended: false,
			frozen: true,
			url: "https://eslint.org/docs/latest/rules/no-lonely-if",
		},

		schema: [],
		fixable: "code",

		messages: {
			unexpectedLonelyIf:
				"Unexpected if as the only statement in an else block.",
		},
	},

	create(context) {
		const sourceCode = context.sourceCode;

		return {
			IfStatement(node) {
				const parent = node.parent,
					grandparent = parent.parent;

				if (
					parent &&
					parent.type === "BlockStatement" &&
					parent.body.length === 1 &&
					!astUtils.areBracesNecessary(parent, sourceCode) &&
					grandparent &&
					grandparent.type === "IfStatement" &&
					parent === grandparent.alternate
				) {
					context.report({
						node,
						messageId: "unexpectedLonelyIf",
						fix(fixer) {
							const openingElseCurly =
								sourceCode.getFirstToken(parent);
							const closingElseCurly =
								sourceCode.getLastToken(parent);
							const elseKeyword =
								sourceCode.getTokenBefore(openingElseCurly);
							const tokenAfterElseBlock =
								sourceCode.getTokenAfter(closingElseCurly);
							const lastStatement = getLastStatement(node);
							const lastIfToken =
								sourceCode.getLastToken(lastStatement);
							const sourceText = sourceCode.getText();

							// Since ES2015, a semicolon is inserted after `do-while` even without a line break
							const isSelfTerminating =
								SELF_TERMINATING_STATEMENTS.has(
									lastStatement.type,
								) ||
								(lastStatement.type === "DoWhileStatement" &&
									context.languageOptions.ecmaVersion >=
										2015);

							if (
								sourceText
									.slice(
										openingElseCurly.range[1],
										node.range[0],
									)
									.trim() ||
								sourceText
									.slice(
										node.range[1],
										closingElseCurly.range[0],
									)
									.trim()
							) {
								// Don't fix if there are any non-whitespace characters interfering (e.g. comments)
								return null;
							}

							if (
								!isSelfTerminating &&
								lastIfToken.value !== ";" &&
								tokenAfterElseBlock &&
								(closingElseCurly.loc.end.line ===
									tokenAfterElseBlock.loc.start.line ||
									/^[([/+`-]/u.test(
										tokenAfterElseBlock.value,
									) ||
									lastIfToken.value === "++" ||
									lastIfToken.value === "--")
							) {
								/*
								 * If the `if` statement has no block, and is not followed by a semicolon, make sure that fixing
								 * the issue would not change semantics due to ASI. If this would happen, don't do a fix.
								 */
								return null;
							}

							return fixer.replaceTextRange(
								[
									openingElseCurly.range[0],
									closingElseCurly.range[1],
								],
								(elseKeyword.range[1] ===
								openingElseCurly.range[0]
									? " "
									: "") + sourceCode.getText(node),
							);
						},
					});
				}
			},
		};
	},
};
