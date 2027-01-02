/**
 * @fileoverview Rule to flag use of variables before they are defined
 * @author Ilya Volodin
 */

"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const { getVariableByName } = require("./utils/ast-utils");

//------------------------------------------------------------------------------
// Types
//------------------------------------------------------------------------------

/** @typedef {import("eslint-scope").Scope} Scope */
/** @typedef {import("eslint-scope").Reference} Reference */

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

const SENTINEL_TYPE =
	/^(?:(?:Function|Class)(?:Declaration|Expression)|ArrowFunctionExpression|CatchClause|ImportDeclaration|ExportNamedDeclaration)$/u;
const FOR_IN_OF_TYPE = /^For(?:In|Of)Statement$/u;

/**
 * Parses a given value as options.
 * @param {any} options A value to parse.
 * @returns {Object} The parsed options.
 */
function parseOptions(options) {
	if (typeof options === "object" && options !== null) {
		return options;
	}

	const functions = typeof options === "string" ? options !== "nofunc" : true;

	return {
		functions,
		classes: true,
		variables: true,
		allowNamedExports: false,
		enums: true,
		typedefs: true,
		ignoreTypeReferences: true,
	};
}

/**
 * Checks whether or not a given location is inside of the range of a given node.
 * @param {ASTNode} node An node to check.
 * @param {number} location A location to check.
 * @returns {boolean} `true` if the location is inside of the range of the node.
 */
function isInRange(node, location) {
	return node && node.range[0] <= location && location <= node.range[1];
}

/**
 * Checks whether or not a given location is inside of the range of a class static initializer.
 * Static initializers are static blocks and initializers of static fields.
 * @param {ASTNode} node `ClassBody` node to check static initializers.
 * @param {number} location A location to check.
 * @returns {boolean} `true` if the location is inside of a class static initializer.
 */
function isInClassStaticInitializerRange(node, location) {
	return node.body.some(
		classMember =>
			(classMember.type === "StaticBlock" &&
				isInRange(classMember, location)) ||
			(classMember.type === "PropertyDefinition" &&
				classMember.static &&
				classMember.value &&
				isInRange(classMember.value, location)),
	);
}

/**
 * Checks whether a given scope is the scope of a class static initializer.
 * Static initializers are static blocks and initializers of static fields.
 * @param {Scope} scope A scope to check.
 * @returns {boolean} `true` if the scope is a class static initializer scope.
 */
function isClassStaticInitializerScope(scope) {
	if (scope.type === "class-static-block") {
		return true;
	}

	if (scope.type === "class-field-initializer") {
		// `scope.block` is PropertyDefinition#value node
		const propertyDefinition = scope.block.parent;

		return propertyDefinition.static;
	}

	return false;
}

/**
 * Checks whether a given variable is ever reassigned (ignoring initialization).
 * @param {import("eslint-scope").Variable} variable The variable to check.
 * @returns {boolean} `true` if the variable has a non-init write reference.
 */
function isReassigned(variable) {
	return variable.references.some(ref => ref.isWrite() && !ref.init);
}

/**
 * Checks whether a given AST node is a function expression or arrow function.
 * @param {ASTNode} node The node to check.
 * @returns {boolean} `true` if the node is a `FunctionExpression` or `ArrowFunctionExpression`.
 */
function isFunctionLiteral(node) {
	return (
		node.type === "FunctionExpression" ||
		node.type === "ArrowFunctionExpression"
	);
}

/**
 * Checks whether any argument before the given index is a spread element.
 * @param {ASTNode[]} args The argument list of a call expression.
 * @param {number} index The index to check up to (exclusive).
 * @returns {boolean} `true` if a `SpreadElement` appears before `index`.
 */
function hasSpreadBefore(args, index) {
	for (let i = 0; i < index; i++) {
		if (args[i].type === "SpreadElement") {
			return true;
		}
	}

	return false;
}

/**
 * Resolves the callee of a `CallExpression` to its function AST node when it can be
 * determined statically (a function literal, a non-reassigned function declaration,
 * or a non-reassigned variable initialized to a function literal).
 * @param {ASTNode} callNode The `CallExpression` node.
 * @param {import("../types").SourceCode} sourceCode The source code object.
 * @returns {ASTNode|null} The function node if resolved, otherwise `null`.
 */
function getCalleeFunction(callNode, sourceCode) {
	const { callee } = callNode;

	if (isFunctionLiteral(callee)) {
		return callee;
	}

	if (callee.type !== "Identifier") {
		return null;
	}

	const variable = getVariableByName(
		sourceCode.getScope(callee),
		callee.name,
	);

	if (!variable || variable.defs.length !== 1 || isReassigned(variable)) {
		return null;
	}

	const def = variable.defs[0];

	if (def.type === "FunctionName") {
		return def.node;
	}

	if (
		def.type === "Variable" &&
		def.node.init &&
		isFunctionLiteral(def.node.init)
	) {
		return def.node.init;
	}

	return null;
}

/**
 * Checks whether a given scope is the scope of an immediately invoked function
 * or a callback function argument that is synchronously invoked by the callee.
 * The body of such a function is evaluated where the call appears, so it belongs
 * to the execution context that contains it.
 *
 * Generators are excluded because calling a generator function only creates an iterator,
 * and the body isn't evaluated until the iterator is advanced. All async functions are excluded
 * as well, regardless of whether they contain `await`: code after an `await` is evaluated in a
 * later job, and telling which references are evaluated before the first `await` would require
 * code path analysis.
 * @param {Scope} scope A scope to check.
 * @param {import("../types").SourceCode} sourceCode The source code object.
 * @param {Map<ASTNode, Set<number>>} visited Visited `(functionNode, paramIndex)` pairs for cycle detection.
 * @returns {boolean} `true` if the scope is synchronously invoked at its call site.
 */
function isImmediatelyInvokedFunctionScope(scope, sourceCode, visited) {
	if (scope.type !== "function") {
		return false;
	}

	// `scope.block` is a function node
	const node = scope.block;

	if (node.generator || node.async) {
		return false;
	}

	const parent = node.parent;

	if (parent.type !== "CallExpression") {
		return false;
	}

	if (parent.callee === node) {
		return true;
	}

	const argIndex = parent.arguments.indexOf(node);

	if (argIndex === -1 || hasSpreadBefore(parent.arguments, argIndex)) {
		return false;
	}

	const calleeFunc = getCalleeFunction(parent, sourceCode);

	return (
		calleeFunc !== null &&
		// eslint-disable-next-line no-use-before-define -- due to mutual recursion with isInSameExecutionContext
		isParameterSynchronouslyInvoked(
			calleeFunc,
			argIndex,
			sourceCode,
			visited,
		)
	);
}

/**
 * Checks whether a given scope is evaluated within the same execution context
 * as a target scope.
 * @param {Scope} fromScope The starting scope.
 * @param {Scope} targetScope The target scope.
 * @param {import("../types").SourceCode} sourceCode The source code object.
 * @param {Map<ASTNode, Set<number>>} visited Visited `(functionNode, paramIndex)` pairs for cycle detection.
 * @returns {boolean} `true` if `fromScope` executes within `targetScope`.
 */
function isInSameExecutionContext(fromScope, targetScope, sourceCode, visited) {
	let scope = fromScope;

	// Scope#variableScope represents execution context
	while (targetScope.variableScope !== scope.variableScope) {
		if (
			isClassStaticInitializerScope(scope.variableScope) ||
			isImmediatelyInvokedFunctionScope(
				scope.variableScope,
				sourceCode,
				visited,
			)
		) {
			scope = scope.variableScope.upper;
		} else {
			return false;
		}
	}

	return true;
}

/**
 * Checks whether a function synchronously invokes the parameter at `paramIndex`
 * (either directly or by forwarding it to another function that does so).
 * @param {ASTNode} funcNode The function AST node.
 * @param {number} paramIndex The 0-based runtime argument index.
 * @param {import("../types").SourceCode} sourceCode The source code object.
 * @param {Map<ASTNode, Set<number>>} visited Visited `(functionNode, paramIndex)` pairs for cycle detection.
 * @returns {boolean} `true` if the parameter is invoked in the function's execution context.
 */
function isParameterSynchronouslyInvoked(
	funcNode,
	paramIndex,
	sourceCode,
	visited,
) {
	if (funcNode.generator || funcNode.async) {
		return false;
	}

	// Skip TypeScript `this` parameter when mapping argument index to parameter index.
	const hasThisParam =
		funcNode.params[0] &&
		funcNode.params[0].type === "Identifier" &&
		funcNode.params[0].name === "this";
	const mappedIndex = hasThisParam ? paramIndex + 1 : paramIndex;

	if (mappedIndex >= funcNode.params.length) {
		return false;
	}

	let visitedParams = visited.get(funcNode);

	if (!visitedParams) {
		visitedParams = new Set();
		visited.set(funcNode, visitedParams);
	} else if (visitedParams.has(mappedIndex)) {
		return false;
	}

	visitedParams.add(mappedIndex);

	try {
		const param = funcNode.params[mappedIndex];
		const paramNode =
			param.type === "AssignmentPattern" ? param.left : param;

		if (paramNode.type !== "Identifier") {
			return false;
		}

		const funcScope = sourceCode.getScope(funcNode);
		const paramVar = funcScope.set.get(paramNode.name);

		if (!paramVar || paramVar.defs.length !== 1 || isReassigned(paramVar)) {
			return false;
		}

		for (const ref of paramVar.references) {
			if (ref.init) {
				continue;
			}

			const parent = ref.identifier.parent;

			if (parent.type !== "CallExpression") {
				continue;
			}

			if (
				!isInSameExecutionContext(
					ref.from,
					funcScope,
					sourceCode,
					visited,
				)
			) {
				continue;
			}

			if (parent.callee === ref.identifier) {
				return true;
			}

			const forwardedIndex = parent.arguments.indexOf(ref.identifier);

			if (
				forwardedIndex !== -1 &&
				!hasSpreadBefore(parent.arguments, forwardedIndex)
			) {
				const innerFunc = getCalleeFunction(parent, sourceCode);

				if (
					innerFunc &&
					isParameterSynchronouslyInvoked(
						innerFunc,
						forwardedIndex,
						sourceCode,
						visited,
					)
				) {
					return true;
				}
			}
		}

		return false;
	} finally {
		visitedParams.delete(mappedIndex);
	}
}

/**
 * Checks whether a given reference is evaluated in an execution context
 * that isn't the one where the variable it refers to is defined.
 * Execution contexts are:
 * - top-level
 * - functions
 * - class field initializers (implicit functions)
 * - class static blocks (implicit functions)
 * Static class field initializers and class static blocks are automatically run during the class definition evaluation,
 * and therefore we'll consider them as a part of the parent execution context.
 * The same applies to immediately invoked functions and callback arguments synchronously invoked by their callee,
 * whose bodies are evaluated where the call appears.
 * Example:
 *
 *   const x = 1;
 *
 *   x; // returns `false`
 *   () => x; // returns `true`
 *   (() => x)(); // returns `false`
 *   (() => () => x)(); // returns `true`, the inner function is deferred
 *   (fn => fn())(() => x); // returns `false`, the callback is invoked immediately
 *   (fn => () => fn())(() => x); // returns `true`, the callback invocation is deferred
 *   (function* () { x; })(); // returns `true`, the body is not evaluated on call
 *   (async () => { x; })(); // returns `true`, the body may be evaluated in a later job
 *
 *   class C {
 *       field = x; // returns `true`
 *       static field = x; // returns `false`
 *
 *       method() {
 *           x; // returns `true`
 *       }
 *
 *       static method() {
 *           x; // returns `true`
 *       }
 *
 *       static {
 *           x; // returns `false`
 *       }
 *   }
 * @param {Reference} reference A reference to check.
 * @param {import("../types").SourceCode} sourceCode The source code object.
 * @returns {boolean} `true` if the reference is from a separate execution context.
 */
function isFromSeparateExecutionContext(reference, sourceCode) {
	return !isInSameExecutionContext(
		reference.from,
		reference.resolved.scope,
		sourceCode,
		new Map(),
	);
}

/**
 * Checks whether or not a given reference is evaluated during the initialization of its variable.
 *
 * This returns `true` in the following cases:
 *
 *     var a = a
 *     var [a = a] = list
 *     var {a = a} = obj
 *     for (var a in a) {}
 *     for (var a of a) {}
 *     var C = class { [C]; };
 *     var C = class { static foo = C; };
 *     var C = class { static { foo = C; } };
 *     class C extends C {}
 *     class C extends (class { static foo = C; }) {}
 *     class C { [C]; }
 * @param {Reference} reference A reference to check.
 * @param {import("../types").SourceCode} sourceCode The source code object.
 * @returns {boolean} `true` if the reference is evaluated during the initialization.
 */
function isEvaluatedDuringInitialization(reference, sourceCode) {
	if (isFromSeparateExecutionContext(reference, sourceCode)) {
		/*
		 * Even if the reference appears in the initializer, it isn't evaluated during the initialization.
		 * For example, `const x = () => x;` is valid.
		 */
		return false;
	}

	const location = reference.identifier.range[1];
	const definition = reference.resolved.defs[0];

	if (definition.type === "ClassName") {
		// `ClassDeclaration` or `ClassExpression`
		const classDefinition = definition.node;

		return (
			isInRange(classDefinition, location) &&
			/*
			 * Class binding is initialized before running static initializers.
			 * For example, `class C { static foo = C; static { bar = C; } }` is valid.
			 */
			!isInClassStaticInitializerRange(classDefinition.body, location)
		);
	}

	let node = definition.name.parent;

	while (node) {
		if (node.type === "VariableDeclarator") {
			if (isInRange(node.init, location)) {
				return true;
			}
			if (
				FOR_IN_OF_TYPE.test(node.parent.parent.type) &&
				isInRange(node.parent.parent.right, location)
			) {
				return true;
			}
			break;
		} else if (node.type === "AssignmentPattern") {
			if (isInRange(node.right, location)) {
				return true;
			}
		} else if (SENTINEL_TYPE.test(node.type)) {
			break;
		}

		node = node.parent;
	}

	return false;
}

/**
 * Checks whether or not a given node is part of a type reference.
 * @param {ASTNode} node `Identifier`, `TSQualifiedName`, or `MemberExpression` node to check.
 * @returns {boolean} `true` if the node is part of a type reference.
 */
function isTypeReference(node) {
	const { parent } = node;

	switch (parent.type) {
		case "TSTypeReference":
		case "TSTypeQuery":
		case "TSClassImplements":
		case "TSInterfaceHeritage":
			return true;

		case "TSQualifiedName":
		case "MemberExpression":
			return isTypeReference(parent);

		default:
			return false;
	}
}

/**
 * Decorators are transpiled such that the decorator is placed after the class declaration
 * So it is considered safe
 * @param {Variable} variable The variable to check.
 * @param {Reference} reference The reference to check.
 * @returns {boolean} `true` if the reference is in a class decorator.
 */
function isClassRefInClassDecorator(variable, reference) {
	if (variable.defs[0].type !== "ClassName") {
		return false;
	}

	if (
		!variable.defs[0].node.decorators ||
		variable.defs[0].node.decorators.length === 0
	) {
		return false;
	}

	for (const deco of variable.defs[0].node.decorators) {
		if (
			reference.identifier.range[0] >= deco.range[0] &&
			reference.identifier.range[1] <= deco.range[1]
		) {
			return true;
		}
	}

	return false;
}

//------------------------------------------------------------------------------
// Rule Definition
//------------------------------------------------------------------------------

/** @type {import('../types').Rule.RuleModule} */
module.exports = {
	meta: {
		type: "problem",

		docs: {
			description:
				"Disallow the use of variables before they are defined",
			dialects: ["JavaScript", "TypeScript"],
			recommended: false,
			url: "https://eslint.org/docs/latest/rules/no-use-before-define",
		},

		schema: [
			{
				oneOf: [
					{
						enum: ["nofunc"],
					},
					{
						type: "object",
						properties: {
							functions: { type: "boolean" },
							classes: { type: "boolean" },
							variables: { type: "boolean" },
							allowNamedExports: { type: "boolean" },
							enums: { type: "boolean" },
							typedefs: { type: "boolean" },
							ignoreTypeReferences: { type: "boolean" },
						},
						additionalProperties: false,
					},
				],
			},
		],

		defaultOptions: [
			{
				classes: true,
				functions: true,
				variables: true,
				allowNamedExports: false,
				enums: true,
				typedefs: true,
				ignoreTypeReferences: true,
			},
		],

		messages: {
			usedBeforeDefined: "'{{name}}' was used before it was defined.",
		},
	},

	create(context) {
		const options = parseOptions(context.options[0]);
		const sourceCode = context.sourceCode;

		/**
		 * Determines whether a given reference should be checked.
		 *
		 * Returns `false` if the reference is:
		 * - initialization's (e.g., `let a = 1`).
		 * - referring to an undefined variable (i.e., if it's an unresolved reference).
		 * - referring to a variable that is defined, but not in the given source code
		 *   (e.g., global environment variable or `arguments` in functions).
		 * - allowed by options.
		 * @param {Reference} reference The reference
		 * @returns {boolean} `true` if the reference should be checked
		 */
		function shouldCheck(reference) {
			if (reference.init) {
				return false;
			}

			const { identifier } = reference;

			if (
				options.allowNamedExports &&
				identifier.parent.type === "ExportSpecifier" &&
				identifier.parent.local === identifier
			) {
				return false;
			}

			const variable = reference.resolved;

			if (!variable || variable.defs.length === 0) {
				return false;
			}

			const definitionType = variable.defs[0].type;

			if (!options.functions && definitionType === "FunctionName") {
				return false;
			}

			if (
				((!options.variables && definitionType === "Variable") ||
					(!options.classes && definitionType === "ClassName")) &&
				// don't skip checking the reference if it's in the same execution context, because of TDZ
				isFromSeparateExecutionContext(reference, sourceCode)
			) {
				return false;
			}

			if (!options.enums && definitionType === "TSEnumName") {
				return false;
			}

			if (!options.typedefs && definitionType === "Type") {
				return false;
			}

			if (options.ignoreTypeReferences && isTypeReference(identifier)) {
				return false;
			}

			// skip nested namespace aliases as variable references
			if (identifier.parent.type === "TSQualifiedName") {
				let currentNode = identifier.parent;

				while (currentNode.type === "TSQualifiedName") {
					currentNode = currentNode.left;
				}

				if (currentNode === identifier) {
					return true;
				}

				return false;
			}

			if (isClassRefInClassDecorator(variable, reference)) {
				return false;
			}

			return true;
		}

		/**
		 * Finds and validates all references in a given scope and its child scopes.
		 * @param {Scope} scope The scope object.
		 * @returns {void}
		 */
		function checkReferencesInScope(scope) {
			scope.references.filter(shouldCheck).forEach(reference => {
				const variable = reference.resolved;
				const definitionIdentifier = variable.defs[0].name;

				if (
					reference.identifier.range[1] <
						definitionIdentifier.range[1] ||
					(isEvaluatedDuringInitialization(reference, sourceCode) &&
						!isTypeReference(reference.identifier))
				) {
					context.report({
						node: reference.identifier,
						messageId: "usedBeforeDefined",
						data: reference.identifier,
					});
				}
			});

			scope.childScopes.forEach(checkReferencesInScope);
		}

		return {
			Program(node) {
				checkReferencesInScope(sourceCode.getScope(node));
			},
		};
	},
};
