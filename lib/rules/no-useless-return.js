/**
 * @fileoverview Disallow redundant return statements
 * @author Teddy Katz
 */
"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const astUtils = require("./utils/ast-utils"),
	FixTracker = require("./utils/fix-tracker");

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

/**
 * The statements that make an earlier `return` useful, because removing the
 * `return` would let them run. These are omitted:
 *
 * - `FunctionDeclaration` is hoisted, so it isn't affected by a `return`.
 * - `BlockStatement` does nothing itself. The statements inside it are checked.
 * - `BreakStatement` only moves to the next statement.
 * - `ReturnStatement` matters only when it has an argument.
 */
const EFFECTIVE_STATEMENTS = new Set([
	"ClassDeclaration",
	"ContinueStatement",
	"DebuggerStatement",
	"DoWhileStatement",
	"EmptyStatement",
	"ExportAllDeclaration",
	"ExportDefaultDeclaration",
	"ExportNamedDeclaration",
	"ExpressionStatement",
	"ForInStatement",
	"ForOfStatement",
	"ForStatement",
	"IfStatement",
	"ImportDeclaration",
	"LabeledStatement",
	"SwitchStatement",
	"ThrowStatement",
	"TryStatement",
	"VariableDeclaration",
	"WhileStatement",
	"WithStatement",
]);

/**
 * Checks whether it can remove the given return statement or not.
 * @param {ASTNode} node The return statement node to check.
 * @returns {boolean} `true` if the node is removable.
 */
function isRemovable(node) {
	return astUtils.STATEMENT_LIST_PARENTS.has(node.parent.type);
}

/**
 * Checks whether the given return statement is in a `finally` block or not.
 * @param {ASTNode} node The return statement node to check.
 * @returns {boolean} `true` if the node is in a `finally` block.
 */
function isInFinally(node) {
	for (
		let currentNode = node;
		currentNode && currentNode.parent && !astUtils.isFunction(currentNode);
		currentNode = currentNode.parent
	) {
		if (
			currentNode.parent.type === "TryStatement" &&
			currentNode.parent.finalizer === currentNode
		) {
			return true;
		}
	}

	return false;
}

/**
 * Finds the statement that the given `break` statement leaves.
 * @param {ASTNode} node The `BreakStatement` node, which isn't in a loop.
 * @returns {ASTNode} The `SwitchStatement` or `LabeledStatement` node.
 */
function getBreakTarget(node) {
	let current = node.parent;

	while (
		node.label
			? current.type !== "LabeledStatement" ||
				current.label.name !== node.label.name
			: current.type !== "SwitchStatement"
	) {
		current = current.parent;
	}

	return current;
}

/**
 * Checks whether running the given statement itself would have an effect.
 * @param {ASTNode} node The statement node to check.
 * @returns {boolean} `true` if the statement has an effect.
 */
function isEffective(node) {
	return (
		EFFECTIVE_STATEMENTS.has(node.type) ||
		(node.type === "ReturnStatement" && Boolean(node.argument))
	);
}

/**
 * Checks whether the given block has any statement that can run and has an effect.
 * @param {ASTNode} node The `BlockStatement` node to check.
 * @param {SourceCode} sourceCode The source code object.
 * @returns {boolean} `true` if the block has such a statement.
 */
function hasEffect(node, sourceCode) {
	return node.body.some(
		statement =>
			sourceCode.isReachable(statement) &&
			(statement.type === "BlockStatement"
				? hasEffect(statement, sourceCode)
				: isEffective(statement)),
	);
}

/**
 * Finds what happens first if execution continues to the given statements: a
 * statement with an effect runs, or a `break` statement leaves them.
 * @param {Iterable<ASTNode>} statements The statements to check.
 * @param {SourceCode} sourceCode The source code object.
 * @returns {ASTNode|null} The statement with an effect or the `BreakStatement`
 *      node, or `null` if execution continues past the statements.
 */
function findNextStop(statements, sourceCode) {
	for (const statement of statements) {
		if (statement.type === "BlockStatement") {
			const stop = findNextStop(statement.body, sourceCode);

			if (stop) {
				return stop;
			}
		} else if (statement.type === "BreakStatement") {
			/*
			 * An unreachable `break` is ignored, so `case 1: return; break;` is
			 * treated the same as `case 1: return;`.
			 */
			if (sourceCode.isReachable(statement)) {
				return statement;
			}
		} else if (isEffective(statement)) {
			return statement;
		}
	}

	return null;
}

/**
 * Iterates over the statements that follow the given statement in its parent.
 * For a statement in a `case`, this includes the later cases it falls through
 * to. This is a generator because callers usually need only the first few.
 * @param {ASTNode} node The statement node.
 * @returns {Iterable<ASTNode>} The following statements.
 */
function* getFollowingStatements(node) {
	const { parent } = node;

	if (parent.type === "BlockStatement" || parent.type === "Program") {
		for (
			let i = parent.body.indexOf(node) + 1;
			i < parent.body.length;
			i++
		) {
			yield parent.body[i];
		}
	} else if (parent.type === "SwitchCase") {
		const { cases } = parent.parent;

		for (
			let i = parent.consequent.indexOf(node) + 1;
			i < parent.consequent.length;
			i++
		) {
			yield parent.consequent[i];
		}
		for (let i = cases.indexOf(parent) + 1; i < cases.length; i++) {
			yield* cases[i].consequent;
		}
	}
}

/**
 * Checks whether the given `return` statement is useless, meaning that no
 * statement with an effect would run after it if it were removed.
 * `return` statements in loops and `finally` blocks are never useless.
 * @param {ASTNode} node The `ReturnStatement` node, which has no argument.
 * @param {SourceCode} sourceCode The source code object.
 * @returns {boolean} `true` if the `return` statement is useless.
 */
function isUselessReturn(node, sourceCode) {
	if (astUtils.isInLoop(node) || isInFinally(node)) {
		return false;
	}

	// The statement that a `break` is leaving, if any.
	let breakTarget = null;

	for (
		let child = node, parent = node.parent;
		parent && !astUtils.isFunction(child);
		child = parent, parent = parent.parent
	) {
		if (child === breakTarget) {
			breakTarget = null;
		}

		if (parent.type === "TryStatement" && parent.finalizer) {
			/*
			 * The `finally` block is ignored for a `return` in the `try` block,
			 * because it runs whether or not the `return` is there.
			 */
			if (
				child === parent.handler &&
				hasEffect(parent.finalizer, sourceCode)
			) {
				return false;
			}

			// If the `finally` block never completes, nothing after it runs.
			if (!sourceCode.isEndReachable(parent.finalizer)) {
				return true;
			}
		}

		if (!breakTarget) {
			const stop = findNextStop(
				getFollowingStatements(child),
				sourceCode,
			);

			if (stop && stop.type !== "BreakStatement") {
				return false;
			}
			breakTarget = stop && getBreakTarget(stop);
		}
	}

	return true;
}

//------------------------------------------------------------------------------
// Rule Definition
//------------------------------------------------------------------------------

/** @type {import('../types').Rule.RuleModule} */
module.exports = {
	meta: {
		type: "suggestion",

		docs: {
			description: "Disallow redundant return statements",
			recommended: false,
			url: "https://eslint.org/docs/latest/rules/no-useless-return",
		},

		fixable: "code",
		schema: [],

		messages: {
			unnecessaryReturn: "Unnecessary return statement.",
		},
	},

	create(context) {
		const sourceCode = context.sourceCode;

		return {
			ReturnStatement(node) {
				if (
					node.argument ||
					// Ignore `return` statements in unreachable places (https://github.com/eslint/eslint/issues/11647).
					!sourceCode.isReachable(node) ||
					!isUselessReturn(node, sourceCode)
				) {
					return;
				}

				context.report({
					node,
					loc: node.loc,
					messageId: "unnecessaryReturn",
					fix(fixer) {
						if (
							isRemovable(node) &&
							!sourceCode.getCommentsInside(node).length
						) {
							/*
							 * Extend the replacement range to include the
							 * entire function to avoid conflicting with
							 * no-else-return.
							 * https://github.com/eslint/eslint/issues/8026
							 */
							return new FixTracker(fixer, sourceCode)
								.retainEnclosingFunction(node)
								.remove(node);
						}
						return null;
					},
				});
			},
		};
	},
};
