/**
 * @fileoverview Reports useless `catch` clauses that just rethrow their error.
 * @author Teddy Katz
 */

"use strict";

const astUtils = require("./utils/ast-utils");

/** @typedef {import("eslint-scope").Scope} Scope */
/** @typedef {import("eslint-scope").Reference} Reference */

/**
 * Tokens that continue the previous statement when they start an expression.
 * Same set as `no-else-return`: (, [, /, +, `, or -.
 */
const CONTINUATION_PATTERN = /^[([/+`-]/u;

/**
 * Checks whether an expression statement starts with a token that continues the previous statement.
 * @param {ASTNode} stmt The statement to check.
 * @param {SourceCode} sourceCode The source code object.
 * @returns {boolean} `true` if the statement starts with `(`, `[`, `/`, `+`, `` ` ``, or `-`.
 */
function startsWithContinuationToken(stmt, sourceCode) {
	if (!stmt || stmt.type !== "ExpressionStatement") {
		return false;
	}

	const stmtFirstToken = sourceCode.getFirstToken(stmt);

	return CONTINUATION_PATTERN.test(stmtFirstToken.value);
}

/**
 * Returns the list of statements that contains a node.
 * `SwitchCase` stores that list on `consequent` rather than `body`.
 * @param {ASTNode} node A statement-list parent.
 * @returns {ASTNode[]} The statements.
 */
function getStatementList(node) {
	return node.type === "SwitchCase" ? node.consequent : node.body;
}

/**
 * Checks whether the fixer would delete a comment.
 * Comments inside the `try` block are kept. A `finally` block removes only the
 * `catch` clause, so comments outside that clause stay.
 * @param {SourceCode} sourceCode The source code object.
 * @param {ASTNode} catchNode The catch clause.
 * @returns {boolean} `true` if applying the fix would remove a comment.
 */
function hasCommentsThatWouldBeRemoved(sourceCode, catchNode) {
	if (sourceCode.getCommentsInside(catchNode).length > 0) {
		return true;
	}

	const tryStatement = catchNode.parent;

	// Only the catch clause is removed, so comments around the try block stay.
	if (tryStatement.finalizer) {
		return false;
	}

	const tryBlock = tryStatement.block;
	const openingBrace = sourceCode.getFirstToken(tryBlock);
	const closingBrace = sourceCode.getLastToken(tryBlock);

	return sourceCode
		.getCommentsInside(tryStatement)
		.some(
			comment =>
				comment.range[0] < openingBrace.range[1] ||
				comment.range[1] > closingBrace.range[0],
		);
}

/**
 * Checks whether the try block directly declares `using` or `await using`.
 * Unwrapping those changes when the resource is disposed, and it is a syntax
 * error at script top level or directly in a `case`.
 * @param {ASTNode} tryBlock The try block.
 * @returns {boolean} `true` if a direct using declaration is present.
 */
function hasDirectUsingDeclaration(tryBlock) {
	return tryBlock.body.some(
		statement =>
			statement.type === "VariableDeclaration" &&
			(statement.kind === "using" || statement.kind === "await using"),
	);
}

/**
 * Checks whether the try block directly declares a function but has no scope of its own.
 * This is the case when `ecmaVersion` is less than 6. The collision checks can't
 * see such a function, and unwrapping it would change when it is hoisted.
 * @param {Scope} scope The surrounding scope.
 * @param {ASTNode} tryBlock The try block.
 * @returns {boolean} `true` if a direct function declaration is not block-scoped.
 */
function hasUnscopedFunctionDeclaration(scope, tryBlock) {
	return (
		tryBlock.body.some(
			statement => statement.type === "FunctionDeclaration",
		) && !scope.childScopes.some(({ block }) => block === tryBlock)
	);
}

/**
 * Checks whether a statement is a string literal expression.
 * A following string is not yet a directive, so `astUtils.isDirective()`
 * does not match a string that unwrapping would turn into one.
 * @param {ASTNode | undefined} statement The statement to check.
 * @returns {boolean} `true` if the statement is a string literal expression.
 */
function isStringLiteralStatement(statement) {
	return (
		!!statement &&
		statement.type === "ExpressionStatement" &&
		statement.expression.type === "Literal" &&
		typeof statement.expression.value === "string"
	);
}

/**
 * Checks whether a statement is a `try` that a fix could replace with nothing.
 * Such a statement can't be relied on to end a directive prologue, because
 * fixes for sibling statements can be applied in the same pass.
 * @param {ASTNode} statement The statement to check.
 * @returns {boolean} `true` if the statement is an empty `try` without a `finally` block.
 */
function isEmptyTryStatement(statement) {
	return (
		statement.type === "TryStatement" &&
		!statement.finalizer &&
		statement.block.body.length === 0
	);
}

/**
 * Checks whether unwrapping the try block would turn a string into a directive.
 * This happens when the try is in a function or script, every statement before
 * it is a directive or an empty try, and either the try body starts with a
 * string or the body is empty and the next statement, ignoring other empty
 * tries, is a string.
 * @param {ASTNode} tryStatement The try statement.
 * @param {ASTNode[]} statementList The list that contains the try statement.
 * @returns {boolean} `true` if unwrapping would extend the directive prologue.
 */
function wouldIntroduceDirective(tryStatement, statementList) {
	const parent = tryStatement.parent;
	const canHoldDirectives =
		parent.type === "Program" ||
		(parent.type === "BlockStatement" &&
			astUtils.isFunction(parent.parent));

	if (!canHoldDirectives) {
		return false;
	}

	const index = statementList.indexOf(tryStatement);

	if (
		!statementList
			.slice(0, index)
			.every(
				statement =>
					astUtils.isDirective(statement) ||
					isEmptyTryStatement(statement),
			)
	) {
		return false;
	}

	const body = tryStatement.block.body;

	if (isStringLiteralStatement(body[0])) {
		return true;
	}

	if (body.length > 0) {
		return false;
	}

	/*
	 * An empty body contributes no statement. Removing the try, along with any
	 * empty tries after it, leaves the following string in the prologue.
	 */
	const nextStatement = statementList
		.slice(index + 1)
		.find(statement => !isEmptyTryStatement(statement));

	return isStringLiteralStatement(nextStatement);
}

/**
 * Names declared directly in a block. Unwrapping the block moves these into the surrounding scope.
 * @param {Scope} scope The surrounding scope.
 * @param {ASTNode} block The block that would be removed.
 * @returns {string[]} The declared names.
 */
function getBlockBindingNames(scope, block) {
	const blockScope = scope.childScopes.find(
		({ block: blockNode }) => blockNode === block,
	);

	return blockScope ? blockScope.variables.map(({ name }) => name) : [];
}

/**
 * Checks whether a reference is a direct `eval` call.
 * Indirect calls, including optional `eval?.()`, do not see local bindings.
 * @param {Reference} reference A scope reference.
 * @returns {boolean} `true` if the reference is a direct eval call.
 */
function isDirectEvalReference(reference) {
	const id = reference.identifier;

	return (
		astUtils.isSpecificId(id, "eval") &&
		astUtils.isCallee(id) &&
		!id.parent.optional
	);
}

/**
 * Checks whether a direct `eval` outside the try block can see bindings merged
 * into the given scope. An eval inside the try block already sees them.
 * @param {Scope} scope The scope that would receive the bindings.
 * @param {ASTNode} tryBlock The try block.
 * @returns {boolean} `true` if such an eval exists.
 */
function hasDirectEvalOutsideTry(scope, tryBlock) {
	const [start, end] = tryBlock.range;
	const scopes = [scope];

	while (scopes.length > 0) {
		const current = scopes.pop();
		const blockRange = current.block.range;

		// Nested scopes created inside the try already see its bindings.
		if (blockRange[0] >= start && blockRange[1] <= end) {
			continue;
		}

		if (
			current.references.some(
				reference =>
					isDirectEvalReference(reference) &&
					(reference.identifier.range[0] < start ||
						reference.identifier.range[1] > end),
			)
		) {
			return true;
		}

		scopes.push(...current.childScopes);
	}

	return false;
}

/**
 * Checks whether unwrapping would publish the try block's bindings.
 * Global and module scopes expose every block binding. A direct `eval`
 * outside the try can see names merged into the surrounding scope.
 * @param {Scope} scope The scope that would receive the bindings.
 * @param {ASTNode} tryBlock The try block.
 * @param {string[]} names Bindings declared in the try block.
 * @returns {boolean} `true` if the braces should be kept.
 */
function wouldExposeBindings(scope, tryBlock, names) {
	if (names.length === 0) {
		return false;
	}

	return (
		scope.type === "global" ||
		scope.type === "module" ||
		hasDirectEvalOutsideTry(scope, tryBlock)
	);
}

/**
 * Checks whether the try block should stay wrapped so the fix keeps the same behavior.
 * @param {ASTNode} tryStatement The try statement.
 * @param {ASTNode[]} statementList The list that contains the try statement.
 * @param {SourceCode} sourceCode The source code object.
 * @returns {boolean} `true` if the braces should be kept.
 */
function shouldKeepBlock(tryStatement, statementList, sourceCode) {
	const tryBlock = tryStatement.block;
	const index = statementList.indexOf(tryStatement);
	const nextStatement = statementList[index + 1];
	const nextToken = sourceCode.getTokenAfter(tryStatement);

	/*
	 * The last statement in the try block may rely on `}` to end it. Check the
	 * next token because a `case` or `default` can also follow on the same line.
	 */
	if (
		nextToken &&
		!astUtils.isClosingBraceToken(nextToken) &&
		astUtils.isTokenOnSameLine(tryStatement, nextToken)
	) {
		return true;
	}

	if (
		startsWithContinuationToken(tryBlock.body[0], sourceCode) ||
		startsWithContinuationToken(nextStatement, sourceCode)
	) {
		return true;
	}

	if (hasDirectUsingDeclaration(tryBlock)) {
		return true;
	}

	return wouldIntroduceDirective(tryStatement, statementList);
}

//------------------------------------------------------------------------------
// Rule Definition
//------------------------------------------------------------------------------

/** @type {import('../types').Rule.RuleModule} */
module.exports = {
	meta: {
		type: "suggestion",

		docs: {
			description: "Disallow unnecessary `catch` clauses",
			recommended: true,
			url: "https://eslint.org/docs/latest/rules/no-useless-catch",
		},

		fixable: "code",

		schema: [],

		messages: {
			unnecessaryCatchClause: "Unnecessary catch clause.",
			unnecessaryCatch: "Unnecessary try/catch wrapper.",
		},
	},

	create(context) {
		/*
		 * Fixes in one pass are checked against the original scope, so two
		 * sibling tries can both look safe and then declare the same name.
		 * Track names already merged by an earlier fix in this pass.
		 */
		const claimedNames = new Map();

		return {
			CatchClause(node) {
				if (
					node.param &&
					node.param.type === "Identifier" &&
					node.body.body.length &&
					node.body.body[0].type === "ThrowStatement" &&
					node.body.body[0].argument.type === "Identifier" &&
					node.body.body[0].argument.name === node.param.name
				) {
					const sourceCode = context.sourceCode;
					const canFix =
						node.body.body.length === 1 &&
						!hasCommentsThatWouldBeRemoved(sourceCode, node);

					if (node.parent.finalizer) {
						context.report({
							node,
							messageId: "unnecessaryCatchClause",
							fix: canFix ? fixer => fixer.remove(node) : null,
						});
					} else {
						context.report({
							node: node.parent,
							messageId: "unnecessaryCatch",
							fix: canFix
								? function (fixer) {
										const tryStatement = node.parent;
										const tryBlock = tryStatement.block;
										const currentScope =
											sourceCode.getScope(tryStatement);

										const firstToken =
											sourceCode.getFirstToken(tryBlock);
										const lastToken =
											sourceCode.getLastToken(tryBlock);
										const parent = tryStatement.parent;
										const isInStatementList =
											astUtils.STATEMENT_LIST_PARENTS.has(
												parent.type,
											);
										const tryBlockText = sourceCode
											.getText()
											.slice(
												firstToken.range[1],
												lastToken.range[0],
											);

										/*
										 * Not a statement list, or unwrapping
										 * would change behavior or cause a name
										 * collision.
										 */
										if (
											!isInStatementList ||
											shouldKeepBlock(
												tryStatement,
												getStatementList(parent),
												sourceCode,
											) ||
											hasUnscopedFunctionDeclaration(
												currentScope,
												tryBlock,
											) ||
											!astUtils.isSafeFromNameCollisions(
												tryBlock,
												currentScope,
											)
										) {
											return fixer.replaceText(
												tryStatement,
												`{${tryBlockText}}`,
											);
										}

										const names = getBlockBindingNames(
											currentScope,
											tryBlock,
										);

										/*
										 * Unwrapping into a global or module
										 * scope, or into a scope that direct
										 * eval can see, publishes these names.
										 */
										if (
											wouldExposeBindings(
												currentScope,
												tryBlock,
												names,
											)
										) {
											return fixer.replaceText(
												tryStatement,
												`{${tryBlockText}}`,
											);
										}

										const claimed =
											claimedNames.get(currentScope) ||
											new Set();

										/*
										 * An earlier fix in this pass already
										 * merges one of these names. Keep the
										 * braces so the name stays in its block.
										 */
										if (
											names.some(name =>
												claimed.has(name),
											)
										) {
											return fixer.replaceText(
												tryStatement,
												`{${tryBlockText}}`,
											);
										}

										names.forEach(name =>
											claimed.add(name),
										);
										claimedNames.set(currentScope, claimed);

										return fixer.replaceText(
											tryStatement,
											tryBlockText,
										);
									}
								: null,
						});
					}
				}
			},
		};
	},
};
