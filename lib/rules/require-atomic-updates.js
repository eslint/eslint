/**
 * @fileoverview disallow assignments that can lead to race conditions due to usage of `await` or `yield`
 * @author Teddy Katz
 * @author Toru Nagashima
 */
"use strict";

/**
 * Make the map from identifiers to each reference.
 * @param {escope.Scope} scope The scope to get references.
 * @param {Map<Identifier, escope.Reference>} [outReferenceMap] The map from identifier nodes to each reference object.
 * @returns {Map<Identifier, escope.Reference>} `referenceMap`.
 */
function createReferenceMap(scope, outReferenceMap = new Map()) {
	for (const reference of scope.references) {
		if (reference.resolved === null) {
			continue;
		}

		outReferenceMap.set(reference.identifier, reference);
	}
	for (const childScope of scope.childScopes) {
		if (childScope.type !== "function") {
			createReferenceMap(childScope, outReferenceMap);
		}
	}

	return outReferenceMap;
}

/**
 * Get `reference.writeExpr` of a given reference.
 * If it's the read reference of MemberExpression in LHS, returns RHS in order to address `a.b = await a`
 * @param {escope.Reference} reference The reference to get.
 * @returns {Expression|null} The `reference.writeExpr`.
 */
function getWriteExpr(reference) {
	if (reference.writeExpr) {
		return reference.writeExpr;
	}
	let node = reference.identifier;

	while (node) {
		const t = node.parent.type;

		if (t === "AssignmentExpression" && node.parent.left === node) {
			return node.parent.right;
		}
		if (t === "MemberExpression" && node.parent.object === node) {
			node = node.parent;
			continue;
		}

		break;
	}

	return null;
}

/**
 * Checks if an expression is a variable that can only be observed within the given function.
 * @param {Variable|null} variable The variable to check
 * @param {boolean} isMemberAccess If `true` then this is a member access.
 * @returns {boolean} `true` if the variable is local to the given function, and is never referenced in a closure.
 */
function isLocalVariableWithoutEscape(variable, isMemberAccess) {
	if (!variable) {
		return false; // A global variable which was not defined.
	}

	// If the reference is a property access and the variable is a parameter, it handles the variable is not local.
	if (isMemberAccess && variable.defs.some(d => d.type === "Parameter")) {
		return false;
	}

	const functionScope = variable.scope.variableScope;

	return variable.references.every(
		reference => reference.from.variableScope === functionScope,
	);
}

const LOOP_TYPES = new Set([
	"WhileStatement",
	"DoWhileStatement",
	"ForStatement",
	"ForInStatement",
	"ForOfStatement",
]);

/**
 * Tracks segment operations and runs fixed-point dataflow analysis for a resumable function.
 */
class FunctionAnalyzer {
	static getDisposableScopeOwner(declaration) {
		const { parent } = declaration;

		if (
			parent.type === "BlockStatement" ||
			(parent.type === "ForStatement" && parent.init === declaration) ||
			(parent.type === "ForOfStatement" && parent.left === declaration)
		) {
			return parent;
		}

		/* c8 ignore next */
		return null;
	}

	static createEmptyState() {
		return {
			hasRead: new Set(),
			outdated: new Set(),
			activeScopes: new Set(),
		};
	}

	static cloneState(state) {
		return {
			hasRead: new Set(state.hasRead),
			outdated: new Set(state.outdated),
			activeScopes: new Set(state.activeScopes),
		};
	}

	static mergeState(target, source) {
		let changed = false;

		for (const variable of source.hasRead) {
			if (!target.hasRead.has(variable)) {
				target.hasRead.add(variable);
				changed = true;
			}
		}
		for (const variable of source.outdated) {
			if (!target.outdated.has(variable)) {
				target.outdated.add(variable);
				changed = true;
			}
		}
		for (const scope of source.activeScopes) {
			if (!target.activeScopes.has(scope)) {
				target.activeScopes.add(scope);
				changed = true;
			}
		}

		return changed;
	}

	static applyOutdated(state) {
		for (const variable of state.hasRead) {
			state.outdated.add(variable);
		}
	}

	constructor(codePath, functionNode, referenceMap) {
		this.codePath = codePath;
		this.functionNode = functionNode;
		this.referenceMap = referenceMap;
		this.activeLanes = [];
		this.segmentMap = new Map();
		this.assignmentReferences = new Map();
		this.writeChecks = [];
		this.enteredScopes = new Set();
		this.disposableScopeNodes = new Set();
		this.tryHandlerSegments = new Map();
		this.tryFinalizerLeavingSegments = new Map();
		this.tryPreFinalizerCount = new Map();
		this.finalizerStartedSegments = new Map();
	}

	findThrowTarget(node) {
		let child = node;
		let current = node.parent;

		while (current && current !== this.functionNode) {
			if (current.type === "TryStatement") {
				if (child === current.block) {
					if (current.handler) {
						return { tryNode: current, kind: "handler" };
					}
					if (current.finalizer) {
						return { tryNode: current, kind: "finalizer" };
					}
				} else if (child === current.handler && current.finalizer) {
					return { tryNode: current, kind: "finalizer" };
				}
			}

			child = current;
			current = current.parent;
		}

		return null;
	}

	getContinueInfo(continueNode) {
		const exitedScopes = [];
		const labelName = continueNode.label ? continueNode.label.name : null;
		let current = continueNode.parent;

		while (current && current !== this.functionNode) {
			const { type } = current;

			if (LOOP_TYPES.has(type)) {
				let isTarget = !labelName;

				if (labelName) {
					let labelNode = current.parent;

					while (labelNode && labelNode.type === "LabeledStatement") {
						if (labelNode.label.name === labelName) {
							isTarget = true;
							break;
						}
						labelNode = labelNode.parent;
					}
				}

				if (isTarget) {
					if (type === "ForOfStatement") {
						if (current.await) {
							return {
								exitedScopes,
								suspends: true,
								targetLoop: current,
							};
						}
						if (
							current.left.type === "VariableDeclaration" &&
							current.left.kind === "await using"
						) {
							exitedScopes.push(current);
						}
					}

					return {
						exitedScopes,
						suspends: false,
						targetLoop: current,
					};
				}
			}

			if (
				type === "BlockStatement" ||
				type === "ForStatement" ||
				type === "ForOfStatement"
			) {
				exitedScopes.push(current);
			}

			current = current.parent;
		}

		/* c8 ignore next */
		return { exitedScopes, suspends: false, targetLoop: null };
	}

	getEnclosingActiveScopes(scopeNode, activeScopes) {
		const enclosing = new Set();
		let current = scopeNode.parent;

		while (current && current !== this.functionNode) {
			if (activeScopes.has(current)) {
				enclosing.add(current);
			}
			current = current.parent;
		}

		return enclosing;
	}

	enterLane(segment) {
		const { activeLanes } = this;
		const emptyIndex = activeLanes.indexOf(null);

		if (emptyIndex !== -1) {
			activeLanes[emptyIndex] = segment;
			return emptyIndex;
		}

		activeLanes.push(segment);
		return activeLanes.length - 1;
	}

	leaveLane(segment) {
		const { activeLanes } = this;
		const index = activeLanes.indexOf(segment);

		if (index !== -1) {
			activeLanes[index] = null;
			while (activeLanes.length > 0 && activeLanes.at(-1) === null) {
				activeLanes.pop();
			}
		}
	}

	trackFinalizerStart(segment, node) {
		if (
			node.parent &&
			node.parent.type === "TryStatement" &&
			node.parent.finalizer === node &&
			!this.enteredScopes.has(node)
		) {
			let started = this.finalizerStartedSegments.get(node.parent);

			if (!started) {
				started = [];
				this.finalizerStartedSegments.set(node.parent, started);
			}
			started.push(segment);
		}
	}

	recordOp(op) {
		for (const segment of this.activeLanes) {
			const segmentMeta = this.segmentMap.get(segment);

			if (segmentMeta) {
				segmentMeta.ops.push(op);
				if (op.type === "writeCheck") {
					segmentMeta.hasWriteChecks = true;
				}
			}
		}
	}

	onSegmentStart(segment, node) {
		const lane = this.enterLane(segment);

		this.trackFinalizerStart(segment, node);
		this.segmentMap.set(segment, {
			startNode: node,
			isExitScope: this.enteredScopes.has(node),
			lane,
			enclosingScopes: null,
			inState: FunctionAnalyzer.createEmptyState(),
			ops: [],
			hasWriteChecks: false,
		});
	}

	onUnreachableSegmentStart(segment, node) {
		this.enterLane(segment);
		this.trackFinalizerStart(segment, node);
	}

	enterDisposableScope(node) {
		this.enteredScopes.add(node);

		if (
			node.type === "BlockStatement" &&
			node.parent.type === "TryStatement" &&
			node.parent.finalizer === node
		) {
			const tryNode = node.parent;
			const preCount = this.tryPreFinalizerCount.get(tryNode);
			const started = this.finalizerStartedSegments.get(tryNode);
			const leaving =
				started && preCount && started.length === preCount * 2
					? started.slice(preCount)
					: [...this.activeLanes];

			this.tryFinalizerLeavingSegments.set(tryNode, leaving);
		}
	}

	exitDisposableScope(node) {
		this.enteredScopes.delete(node);

		if (this.disposableScopeNodes.has(node)) {
			this.recordOp({
				type: "disposeScopes",
				scopes: [node],
			});
		}
	}

	getSegmentEnclosingScopes(segmentMeta) {
		if (segmentMeta.enclosingScopes) {
			return segmentMeta.enclosingScopes;
		}

		const enclosing = new Set();
		let current = segmentMeta.isExitScope
			? segmentMeta.startNode.parent
			: segmentMeta.startNode;

		while (current && current !== this.functionNode) {
			if (this.disposableScopeNodes.has(current)) {
				enclosing.add(current);
			}
			current = current.parent;
		}

		segmentMeta.enclosingScopes = enclosing;
		return enclosing;
	}

	visitReversePostOrder(start, visited, postOrder) {
		const { segmentMap } = this;

		if (visited.has(start) || !segmentMap.has(start)) {
			return;
		}

		visited.add(start);
		const callStack = [{ segment: start, index: 0 }];

		while (callStack.length > 0) {
			const frame = callStack.at(-1);
			const { nextSegments } = frame.segment;

			if (frame.index < nextSegments.length) {
				const next = nextSegments[frame.index++];

				if (!visited.has(next) && segmentMap.has(next)) {
					visited.add(next);
					callStack.push({ segment: next, index: 0 });
				}
			} else {
				postOrder.push(frame.segment);
				callStack.pop();
			}
		}
	}

	buildReversePostOrder() {
		const visited = new Set();
		const postOrder = [];

		this.visitReversePostOrder(
			this.codePath.initialSegment,
			visited,
			postOrder,
		);
		for (const segment of this.segmentMap.keys()) {
			this.visitReversePostOrder(segment, visited, postOrder);
		}

		return postOrder.reverse();
	}

	getThrowTargetSegment(throwTarget, sourceLane) {
		if (!throwTarget) {
			return void 0;
		}

		const lanes =
			throwTarget.kind === "handler"
				? this.tryHandlerSegments.get(throwTarget.tryNode)
				: this.tryFinalizerLeavingSegments.get(throwTarget.tryNode);

		if (!lanes) {
			return void 0;
		}

		const targetSegment = lanes[sourceLane % lanes.length];

		return targetSegment && this.segmentMap.has(targetSegment)
			? targetSegment
			: void 0;
	}

	propagateToSegment(targetSegment, state, allowThrow, sourceLane, dirty) {
		const targetMeta = this.segmentMap.get(targetSegment);

		if (state.activeScopes.size === 0) {
			if (FunctionAnalyzer.mergeState(targetMeta.inState, state)) {
				dirty.add(targetSegment);
			}
			return;
		}

		const targetEnclosing = this.getSegmentEnclosingScopes(targetMeta);
		const keptScopes = new Set();
		const exitedScopes = [];

		for (const scope of state.activeScopes) {
			if (targetEnclosing.has(scope)) {
				keptScopes.add(scope);
			} else {
				exitedScopes.push(scope);
			}
		}

		if (exitedScopes.length === 0) {
			if (FunctionAnalyzer.mergeState(targetMeta.inState, state)) {
				dirty.add(targetSegment);
			}
			return;
		}

		const edgeState = {
			hasRead: state.hasRead,
			outdated: new Set(state.outdated),
			activeScopes: keptScopes,
		};

		FunctionAnalyzer.applyOutdated(edgeState);

		if (FunctionAnalyzer.mergeState(targetMeta.inState, edgeState)) {
			dirty.add(targetSegment);
		}

		if (!allowThrow) {
			return;
		}

		for (const scope of exitedScopes) {
			const throwSeg = this.getThrowTargetSegment(
				this.findThrowTarget(scope),
				sourceLane,
			);

			if (!throwSeg || throwSeg === targetSegment) {
				continue;
			}

			this.propagateToSegment(
				throwSeg,
				{
					hasRead: state.hasRead,
					outdated: edgeState.outdated,
					activeScopes: this.getEnclosingActiveScopes(
						scope,
						state.activeScopes,
					),
				},
				false,
				sourceLane,
				dirty,
			);
		}
	}

	propagateToThrowTarget(throwTarget, state, sourceLane, dirty) {
		const throwSeg = this.getThrowTargetSegment(throwTarget, sourceLane);

		if (throwSeg) {
			this.propagateToSegment(throwSeg, state, false, sourceLane, dirty);
		}
	}

	executeSegment(segmentMeta, trackedVariables, dirty, outdatedReferences) {
		if (segmentMeta.ops.length === 0) {
			return segmentMeta.inState;
		}

		const state = FunctionAnalyzer.cloneState(segmentMeta.inState);
		const { lane } = segmentMeta;

		for (const op of segmentMeta.ops) {
			switch (op.type) {
				case "read":
					if (trackedVariables.has(op.variable)) {
						state.hasRead.add(op.variable);
						state.outdated.delete(op.variable);
					}
					break;

				case "writeCheck":
					if (
						outdatedReferences &&
						state.outdated.has(op.reference.resolved)
					) {
						outdatedReferences.add(op.reference);
					}
					break;

				case "suspend":
					FunctionAnalyzer.applyOutdated(state);
					if (dirty && op.throwTarget) {
						this.propagateToThrowTarget(
							op.throwTarget,
							state,
							lane,
							dirty,
						);
					}
					break;

				case "declare":
					for (const variable of op.variables) {
						state.hasRead.delete(variable);
						state.outdated.delete(variable);
					}
					break;

				case "addScope":
					state.activeScopes.add(op.scope);
					break;

				case "disposeScopes":
					for (const scope of op.scopes) {
						if (state.activeScopes.delete(scope)) {
							FunctionAnalyzer.applyOutdated(state);
							if (dirty) {
								this.propagateToThrowTarget(
									this.findThrowTarget(scope),
									state,
									lane,
									dirty,
								);
							}
						}
					}
					break;

				/* c8 ignore next */
				default:
					break;
			}
		}

		return state;
	}

	analyze() {
		const { codePath, segmentMap, writeChecks } = this;
		const trackedVariables = new Set();

		for (const { reference } of writeChecks) {
			trackedVariables.add(reference.resolved);
		}

		const rpo = this.buildReversePostOrder();
		const dirty = new Set(rpo);
		const returnedSegments = new Set(codePath.returnedSegments);

		while (dirty.size > 0) {
			for (const segment of rpo) {
				if (!dirty.delete(segment)) {
					continue;
				}

				const segmentMeta = segmentMap.get(segment);
				const outState = this.executeSegment(
					segmentMeta,
					trackedVariables,
					dirty,
					null,
				);

				for (const nextSegment of segment.nextSegments) {
					this.propagateToSegment(
						nextSegment,
						outState,
						true,
						segmentMeta.lane,
						dirty,
					);
				}

				if (
					returnedSegments.has(segment) &&
					outState.activeScopes.size > 0
				) {
					const disposedOutdated = new Set(outState.outdated);

					for (const variable of outState.hasRead) {
						disposedOutdated.add(variable);
					}

					for (const scope of outState.activeScopes) {
						this.propagateToThrowTarget(
							this.findThrowTarget(scope),
							{
								hasRead: outState.hasRead,
								outdated: disposedOutdated,
								activeScopes: this.getEnclosingActiveScopes(
									scope,
									outState.activeScopes,
								),
							},
							segmentMeta.lane,
							dirty,
						);
					}
				}
			}
		}

		const outdatedReferences = new Set();

		for (const segmentMeta of segmentMap.values()) {
			if (segmentMeta.hasWriteChecks) {
				this.executeSegment(
					segmentMeta,
					trackedVariables,
					null,
					outdatedReferences,
				);
			}
		}

		return outdatedReferences;
	}
}

//------------------------------------------------------------------------------
// Rule Definition
//------------------------------------------------------------------------------

/** @type {import('../types').Rule.RuleModule} */
module.exports = {
	meta: {
		type: "problem",

		defaultOptions: [
			{
				allowProperties: false,
			},
		],

		docs: {
			description:
				"Disallow assignments that can lead to race conditions due to usage of `await` or `yield`",
			recommended: false,
			url: "https://eslint.org/docs/latest/rules/require-atomic-updates",
		},

		fixable: null,

		schema: [
			{
				type: "object",
				properties: {
					allowProperties: {
						type: "boolean",
					},
				},
				additionalProperties: false,
			},
		],

		messages: {
			nonAtomicUpdate:
				"Possible race condition: `{{value}}` might be reassigned based on an outdated value of `{{value}}`.",
			nonAtomicObjectUpdate:
				"Possible race condition: `{{value}}` might be assigned based on an outdated state of `{{object}}`.",
		},
	},

	create(context) {
		const [{ allowProperties }] = context.options;

		const sourceCode = context.sourceCode;
		let stack = null;

		const listeners = {
			onCodePathStart(codePath, node) {
				const scope = sourceCode.getScope(node);
				const shouldVerify =
					scope.type === "function" &&
					(scope.block.async || scope.block.generator);

				stack = {
					upper: stack,
					functionNode: node,
					analyzer: shouldVerify
						? new FunctionAnalyzer(
								codePath,
								node,
								createReferenceMap(scope),
							)
						: null,
				};
			},

			onCodePathEnd() {
				const { analyzer } = stack;

				stack = stack.upper;

				if (!analyzer || analyzer.writeChecks.length === 0) {
					return;
				}

				const outdatedReferences = analyzer.analyze();

				for (const { reference, writeExpr } of analyzer.writeChecks) {
					if (!outdatedReferences.has(reference)) {
						continue;
					}

					const variable = reference.resolved;

					if (writeExpr.parent.left === reference.identifier) {
						context.report({
							node: writeExpr.parent,
							messageId: "nonAtomicUpdate",
							data: {
								value: variable.name,
							},
						});
					} else if (!allowProperties) {
						context.report({
							node: writeExpr.parent,
							messageId: "nonAtomicObjectUpdate",
							data: {
								value: sourceCode.getText(
									writeExpr.parent.left,
								),
								object: variable.name,
							},
						});
					}
				}
			},

			onCodePathSegmentStart(segment, node) {
				if (stack.analyzer) {
					stack.analyzer.onSegmentStart(segment, node);
				}
			},

			onUnreachableCodePathSegmentStart(segment, node) {
				if (stack.analyzer) {
					stack.analyzer.onUnreachableSegmentStart(segment, node);
				}
			},

			onUnreachableCodePathSegmentEnd(segment) {
				if (stack.analyzer) {
					stack.analyzer.leaveLane(segment);
				}
			},

			onCodePathSegmentEnd(segment) {
				if (stack.analyzer) {
					stack.analyzer.leaveLane(segment);
				}
			},

			BlockStatement(node) {
				if (stack.analyzer) {
					stack.analyzer.enterDisposableScope(node);
				}
			},

			"BlockStatement:exit"(node) {
				if (stack.analyzer) {
					stack.analyzer.exitDisposableScope(node);
				}
			},

			"ForOfStatement > .right:exit"(node) {
				const targetStack =
					stack.functionNode === node ? stack.upper : stack;
				const analyzer = targetStack && targetStack.analyzer;

				if (!analyzer || !node.parent.await) {
					return;
				}

				const forOfNode = node.parent;

				analyzer.recordOp({
					type: "suspend",
					throwTarget: analyzer.findThrowTarget(forOfNode),
				});
				analyzer.disposableScopeNodes.add(forOfNode);
				analyzer.recordOp({
					type: "addScope",
					scope: forOfNode,
				});
			},

			"ForOfStatement > .body:exit"(node) {
				const { analyzer } = stack;

				if (!analyzer) {
					return;
				}

				const forOfNode = node.parent;

				if (forOfNode.await) {
					analyzer.recordOp({
						type: "suspend",
						throwTarget: analyzer.findThrowTarget(forOfNode),
					});
				} else if (
					forOfNode.left.type === "VariableDeclaration" &&
					forOfNode.left.kind === "await using"
				) {
					analyzer.recordOp({
						type: "disposeScopes",
						scopes: [forOfNode],
					});
				}
			},

			/*
			 * Entering a block, a `switch`, a `catch` clause, or a `for` loop creates new bindings.
			 * The per-iteration copies of `for` bindings keep their values, so their state carries over.
			 */
			"BlockStatement, SwitchStatement, CatchClause, ForStatement"(node) {
				const { analyzer } = stack;
				const scope = analyzer && sourceCode.getScope(node);

				if (
					scope &&
					scope.block === node &&
					scope.variables.length > 0
				) {
					analyzer.recordOp({
						type: "declare",
						variables: scope.variables,
					});
				}
			},

			// Each iteration of a `for-in/of` loop with a non-`var` head creates new bindings.
			":matches(ForInStatement, ForOfStatement) > VariableDeclaration.left"(
				node,
			) {
				const { analyzer } = stack;

				if (analyzer && node.kind !== "var") {
					analyzer.recordOp({
						type: "declare",
						variables: sourceCode.getDeclaredVariables(node),
					});
				}
			},

			"VariableDeclarator:exit"(node) {
				const { analyzer } = stack;

				if (!analyzer || node.parent.kind !== "await using") {
					return;
				}

				const owner = FunctionAnalyzer.getDisposableScopeOwner(
					node.parent,
				);

				if (owner) {
					analyzer.disposableScopeNodes.add(owner);
					analyzer.recordOp({
						type: "addScope",
						scope: owner,
					});
				}
			},

			TryStatement(node) {
				const { analyzer } = stack;

				if (analyzer && node.finalizer) {
					analyzer.tryPreFinalizerCount.set(
						node,
						analyzer.activeLanes.length,
					);
				}
			},

			CatchClause(node) {
				const { analyzer } = stack;

				if (analyzer) {
					analyzer.tryHandlerSegments.set(node.parent, [
						...analyzer.activeLanes,
					]);
				}
			},

			ContinueStatement(node) {
				const { analyzer } = stack;

				if (!analyzer || analyzer.disposableScopeNodes.size === 0) {
					return;
				}

				const { exitedScopes, suspends, targetLoop } =
					analyzer.getContinueInfo(node);

				if (exitedScopes.length > 0) {
					analyzer.recordOp({
						type: "disposeScopes",
						scopes: exitedScopes,
					});
				}
				if (suspends && targetLoop) {
					analyzer.recordOp({
						type: "suspend",
						throwTarget: analyzer.findThrowTarget(targetLoop),
					});
				}
			},

			// Handle references to prepare verification.
			Identifier(node) {
				const { analyzer } = stack;
				const reference = analyzer && analyzer.referenceMap.get(node);

				// Ignore if this is not a valid variable reference.
				if (!reference) {
					return;
				}
				const variable = reference.resolved;
				const writeExpr = getWriteExpr(reference);
				const isMemberAccess =
					reference.identifier.parent.type === "MemberExpression";

				// Add a fresh read variable.
				if (
					reference.isRead() &&
					!(writeExpr && writeExpr.parent.operator === "=")
				) {
					analyzer.recordOp({
						type: "read",
						variable,
					});
				}

				/*
				 * Register the variable to verify after ESLint traversed the `writeExpr` node
				 * if this reference is an assignment to a variable which is referred from other closure.
				 */
				if (
					writeExpr &&
					writeExpr.parent.right === writeExpr && // ← exclude variable declarations.
					!(
						// A non-`var` `for-in/of` head creates a new binding.
						writeExpr.parent.left.type === "VariableDeclaration" &&
						writeExpr.parent.left.kind !== "var"
					) &&
					!isLocalVariableWithoutEscape(variable, isMemberAccess)
				) {
					let refs = analyzer.assignmentReferences.get(writeExpr);

					if (!refs) {
						refs = [];
						analyzer.assignmentReferences.set(writeExpr, refs);
					}

					refs.push(reference);
				}
			},

			/*
			 * Verify assignments.
			 * If the reference exists in `outdated` list, report it.
			 */
			":expression:exit"(node) {
				const { analyzer } = stack;

				// analyzer exists if this is in a resumable function scope.
				if (!analyzer) {
					return;
				}

				// Mark the read variables on this code path as outdated.
				if (
					node.type === "AwaitExpression" ||
					node.type === "YieldExpression"
				) {
					analyzer.recordOp({
						type: "suspend",
						throwTarget: null,
					});
				}

				// Verify.
				const references = analyzer.assignmentReferences.get(node);

				if (references) {
					analyzer.assignmentReferences.delete(node);

					for (const reference of references) {
						analyzer.writeChecks.push({
							reference,
							writeExpr: node,
						});
						analyzer.recordOp({
							type: "writeCheck",
							reference,
							writeExpr: node,
						});
					}
				}
			},
		};

		listeners.ForStatement = listeners.ForOfStatement =
			listeners.BlockStatement;
		listeners["ForStatement:exit"] = listeners["ForOfStatement:exit"] =
			listeners["BlockStatement:exit"];

		return listeners;
	},
};
