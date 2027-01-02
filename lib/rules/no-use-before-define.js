/**
 * @fileoverview Rule to flag use of variables before they are defined
 * @author Ilya Volodin
 */

"use strict";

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
const { getStaticPropertyName, isFunction } = require("./utils/ast-utils");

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
		ignoreSelfReferencesInCallbacks: false,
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
 * Check if the given reference is evaluated before the first `await`-point in a function body,
 * without descending into nested functions (they have their own execution context).
 * @param {ASTNode} functionNode The function node to search.
 * @param {Reference} reference The reference to check against the first await-point.
 * @returns {boolean} `true` if the reference occurs before and with the first await-point, `false` otherwise.
 */
function isEvaluatedBeforeFirstAwait(functionNode, reference) {
	let firstAwaitNode = null;

	/**
	 * Visits each node in the AST recursively to find the first await-point.
	 * @param {ASTNode} node Function node to visit.
	 * @returns {void}
	 */
	function visit(node) {
		if (!node || typeof node.type !== "string") {
			return;
		}

		if (node !== functionNode && isFunction(node)) {
			return;
		}

		const isAwaitPoint =
			node.type === "AwaitExpression" ||
			(node.type === "ForOfStatement" && node.await);

		if (
			isAwaitPoint &&
			(firstAwaitNode === null || node.range[0] < firstAwaitNode.range[0])
		) {
			firstAwaitNode = node;
		}

		for (const key of Object.keys(node)) {
			if (key === "parent") {
				continue;
			}

			const child = node[key];

			if (Array.isArray(child)) {
				child.forEach(visit);
			} else if (child && typeof child.type === "string") {
				visit(child);
			}
		}
	}

	visit(functionNode);

	if (firstAwaitNode === null) {
		return true;
	}

	const isInAwaitExpression =
		firstAwaitNode.type === "AwaitExpression"
			? isInRange(firstAwaitNode, reference.identifier.range[0])
			: isInRange(firstAwaitNode.right, reference.identifier.range[0]);

	return (
		reference.identifier.range[1] < firstAwaitNode.range[0] ||
		isInAwaitExpression
	);
}

/**
 * Checks whether a class or object method is called in the initializer of a variable.
 * @param {ASTNode} node The function node of the class method to check.
 * @param {ASTNode} varNode The `VariableDeclarator` node whose initializer may call the method.
 * @param {Scope} scope The scope in which the initializer is evaluated.
 * @param {Reference} reference A reference to check against the first await-point.
 * @returns {boolean} `true` if the class or object method is called in the initializer of the variable.
 */
function isClassOrObjectMethodCalledInInitializer(
	node,
	varNode,
	scope,
	reference,
) {
	if (
		node.generator ||
		!varNode?.init ||
		varNode.init.type !== "CallExpression"
	) {
		return false;
	}

	const callee = varNode.init.callee;

	const upperScope = scope.upper;
	const upperScopeNode = upperScope.block;

	if (upperScope.type === "class") {
		if (node.parent.type !== "MethodDefinition") {
			return false;
		}

		if (node.async && !isEvaluatedBeforeFirstAwait(node, reference)) {
			return false;
		}

		const methodName = getStaticPropertyName(node.parent);

		if (methodName === null) {
			return false;
		}

		let calledMethodName = null;

		if (callee.type === "MemberExpression") {
			calledMethodName = getStaticPropertyName(callee);

			if (
				["call", "apply"].includes(getStaticPropertyName(callee)) &&
				callee.object.type === "MemberExpression"
			) {
				calledMethodName = getStaticPropertyName(callee.object);
			}
		}

		if (
			callee.type === "CallExpression" &&
			callee.callee.type === "MemberExpression" &&
			getStaticPropertyName(callee.callee) === "bind" &&
			callee.callee.object.type === "MemberExpression"
		) {
			calledMethodName = getStaticPropertyName(callee.callee.object);
		}

		if (calledMethodName === null) {
			return false;
		}

		if (
			upperScopeNode &&
			upperScopeNode.type === "ClassExpression" &&
			upperScopeNode.parent &&
			upperScopeNode.parent.type === "Property"
		) {
			const propertyName = getStaticPropertyName(upperScopeNode.parent);

			let calledPropertyName = callee;

			while (calledPropertyName.object.type === "MemberExpression") {
				calledPropertyName = calledPropertyName.object;
			}

			if (!calledPropertyName) {
				return false;
			}

			return (
				getStaticPropertyName(calledPropertyName) === propertyName &&
				calledMethodName === methodName
			);
		}

		return calledMethodName === methodName;
	}

	if (node.parent && node.parent.type === "Property") {
		if (node.async && !isEvaluatedBeforeFirstAwait(node, reference)) {
			return false;
		}

		const propertyName = getStaticPropertyName(node.parent);

		return getStaticPropertyName(callee) === propertyName;
	}

	return false;
}

/**
 * Checks whether a function node is used as a callback in the initializer of a variable.
 * @param {ASTNode} funcNode The function node to check.
 * @param {ASTNode} varNode The `VariableDeclarator` node whose initializer may call the function.
 * @returns {boolean} `true` if the function is used as a callback in the variable initializer.
 */
function isInInitializerCallback(funcNode, varNode) {
	const { parent } = funcNode;
	let parentNode = parent;

	if (
		(parent.type !== "CallExpression" && parent.type !== "NewExpression") ||
		!parent.arguments.includes(funcNode)
	) {
		return false;
	}

	while (parentNode) {
		if (parentNode === varNode) {
			return true;
		}

		parentNode = parentNode.parent;
	}

	return false;
}

/**
 * Checks whether or not a given reference is in the initializer (CallExpression only) of its declared variable.
 * @param {Reference} reference A reference to check.
 * @param {Object} options The options object.
 * @returns {boolean} `true` if the reference is in variable initializer.
 */
function hasUnsafeReferenceInItsInitializer(reference, options) {
	const scope = reference.from.variableScope;
	if (scope.type !== "function") {
		return false;
	}

	const varNode =
		reference.resolved.defs[0].type === "Variable" &&
		reference.resolved.defs[0].node;

	const node = scope.block;

	const isCallbackOfInitializerCall =
		isInInitializerCallback(node, varNode) &&
		!options.ignoreSelfReferencesInCallbacks;

	const isMethodCalledInInitializer =
		isClassOrObjectMethodCalledInInitializer(
			node,
			varNode,
			scope,
			reference,
		);

	return isCallbackOfInitializerCall || isMethodCalledInInitializer;
}

/**
 * Checks whether a given scope is the scope of an immediately invoked function.
 * The body of an immediately invoked function is evaluated where the function appears,
 * so it belongs to the execution context that contains it.
 *
 * Generators are excluded because calling a generator function only creates an iterator,
 * and the body isn't evaluated until the iterator is advanced.
 * For async functions, it checks whether the reference occurs before the first `await`
 * in the function or not. If it occurs before the first `await`, it is returns `true`
 * otherwise `false`.
 * @param {Scope} scope A scope to check.
 * @param {Reference} reference The reference to check against the execution context.
 * @returns {boolean} `true` if the scope is the scope of an immediately invoked function.
 */
function isImmediatelyInvokedFunctionScope(scope, reference) {
	if (scope.type !== "function") {
		return false;
	}

	// `scope.block` is a function node
	const node = scope.block;

	if (node.parent.type !== "CallExpression" || node.parent.callee !== node) {
		return false;
	}

	if (node.generator) {
		return false;
	}

	if (node.async) {
		return isEvaluatedBeforeFirstAwait(node, reference);
	}

	return true;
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
 * The same applies to immediately invoked functions, whose bodies are evaluated where the function appears.
 * Example:
 *
 *   const x = 1;
 *
 *   x; // returns `false`
 *   () => x; // returns `true`
 *   (() => x)(); // returns `false`
 *   (() => () => x)(); // returns `true`, the inner function is deferred
 *   (function* () { x; })(); // returns `true`, the body is not evaluated on call
 *   (async () => { x; })(); // returns `false`, the body doesn't contain an `await`
 *   (async () => { x; await y; })(); // returns `false`, the reference occurs before the first `await`
 *   (async () => { await y; x; })(); // returns `true`, the reference occurs after the first `await`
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
 * @returns {boolean} `true` if the reference is from a separate execution context.
 */
function isFromSeparateExecutionContext(reference) {
	const variable = reference.resolved;
	let scope = reference.from;

	// Scope#variableScope represents execution context
	while (variable.scope.variableScope !== scope.variableScope) {
		if (
			isClassStaticInitializerScope(scope.variableScope) ||
			isImmediatelyInvokedFunctionScope(scope.variableScope, reference)
		) {
			scope = scope.variableScope.upper;
		} else {
			return true;
		}
	}

	return false;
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
 * @param {Object} options The rule options.
 * @returns {boolean} `true` if the reference is evaluated during the initialization.
 */
function isEvaluatedDuringInitialization(reference, options) {
	if (isFromSeparateExecutionContext(reference)) {
		if (hasUnsafeReferenceInItsInitializer(reference, options)) {
			return true;
		}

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
							ignoreSelfReferencesInCallbacks: {
								type: "boolean",
							},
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
				ignoreSelfReferencesInCallbacks: false,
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
				isFromSeparateExecutionContext(reference)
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
					(isEvaluatedDuringInitialization(reference, options) &&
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
