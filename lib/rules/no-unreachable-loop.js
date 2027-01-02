/**
 * @fileoverview Rule to disallow loops with a body that allows only one iteration
 * @author Milos Djermanovic
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const astUtils = require("./utils/ast-utils");

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

const allLoopTypes = [
	"WhileStatement",
	"DoWhileStatement",
	"ForStatement",
	"ForInStatement",
	"ForOfStatement",
];

/**
 * Finds the loop that the given `continue` statement continues.
 * @param {ASTNode} node The `ContinueStatement` node.
 * @returns {ASTNode} The loop statement node.
 */
function getContinuedLoop(node) {
	let current = node.parent;

	if (!node.label) {
		while (!astUtils.isLoop(current)) {
			current = current.parent;
		}
		return current;
	}

	while (
		current.type !== "LabeledStatement" ||
		current.label.name !== node.label.name
	) {
		current = current.parent;
	}

	// A loop can have more than one label.
	while (current.type === "LabeledStatement") {
		current = current.body;
	}
	return current;
}

/**
 * Determines whether a `finally` block always overrides the given `continue` statement,
 * as in `try { continue; } finally { break; }`.
 * @param {ASTNode} node The `ContinueStatement` node.
 * @param {ASTNode} loop The loop statement that `node` continues.
 * @param {SourceCode} sourceCode The source code object.
 * @returns {boolean} `true` if control never gets from `node` to the next iteration of `loop`.
 */
function isOverriddenByFinally(node, loop, sourceCode) {
	for (
		let child = node, parent = node.parent;
		child !== loop;
		child = parent, parent = parent.parent
	) {
		if (
			parent.type === "TryStatement" &&
			parent.finalizer &&
			parent.finalizer !== child &&
			!sourceCode.isEndReachable(parent.finalizer)
		) {
			return true;
		}
	}

	return false;
}

/**
 * Creates an array with elements from the first given array that are not included in the second given array.
 * @param {Array} arrA The array to compare from.
 * @param {Array} arrB The array to compare against.
 * @returns {Array} a new array that represents `arrA \ arrB`.
 */
function getDifference(arrA, arrB) {
	return arrA.filter(a => !arrB.includes(a));
}

//------------------------------------------------------------------------------
// Rule Definition
//------------------------------------------------------------------------------

/** @type {import('../types').Rule.RuleModule} */
module.exports = {
	meta: {
		type: "problem",

		defaultOptions: [{ ignore: [] }],

		docs: {
			description:
				"Disallow loops with a body that allows only one iteration",
			recommended: false,
			url: "https://eslint.org/docs/latest/rules/no-unreachable-loop",
		},

		schema: [
			{
				type: "object",
				properties: {
					ignore: {
						type: "array",
						items: {
							enum: allLoopTypes,
						},
						uniqueItems: true,
					},
				},
				additionalProperties: false,
			},
		],

		messages: {
			invalid: "Invalid loop. Its body allows only one iteration.",
		},
	},

	create(context) {
		const [{ ignore: ignoredLoopTypes }] = context.options;
		const loopTypesToCheck = getDifference(allLoopTypes, ignoredLoopTypes);
		const loopSelector = loopTypesToCheck.join(",");

		if (!loopSelector) {
			return {};
		}

		const { sourceCode } = context;
		const loops = [];
		const continuedLoops = new Set();

		return {
			[loopSelector](node) {
				// Ignore unreachable loops, as their bodies never run at all.
				if (sourceCode.isReachable(node)) {
					loops.push(node);
				}
			},

			ContinueStatement(node) {
				if (!sourceCode.isReachable(node)) {
					return;
				}

				const loop = getContinuedLoop(node);

				if (!isOverriddenByFinally(node, loop, sourceCode)) {
					continuedLoops.add(loop);
				}
			},

			"Program:exit"() {
				for (const node of loops) {
					/*
					 * The second iteration is reachable only from the end of the
					 * loop's body or from a `continue` statement.
					 */
					if (
						!sourceCode.isEndReachable(node.body) &&
						!continuedLoops.has(node)
					) {
						context.report({ node, messageId: "invalid" });
					}
				}
			},
		};
	},
};
