/**
 * @fileoverview SourceCodeVisitor class
 * @author Nicholas C. Zakas
 */

"use strict";

//-----------------------------------------------------------------------------
// Helpers
//-----------------------------------------------------------------------------

const emptyArray = Object.freeze([]);

/**
 * Maps listener functions to the ID of the rule that registered them, so that
 * errors thrown from a listener can be attributed to the correct rule without
 * wrapping every listener in a closure. A `WeakMap` is used rather than a
 * property on the function itself because the function is owned by the rule,
 * and adding properties to it could surprise the rule's author.
 * @type {WeakMap<Function, string>}
 */
const listenerRuleIds = new WeakMap();

/**
 * Gets the ID of the rule that registered a listener function, if known.
 * @param {Function} func The listener function to look up.
 * @returns {string|undefined} The rule ID, or `undefined` if the function isn't associated with a rule.
 */
function getListenerRuleId(func) {
	return listenerRuleIds.get(func);
}

/**
 * Associates a listener function with the rule that registered it.
 * @param {Function} func The listener function.
 * @param {string} ruleId The ID of the rule that registered the listener.
 * @returns {void}
 */
function setListenerRuleId(func, ruleId) {
	listenerRuleIds.set(func, ruleId);
}

/**
 * Attaches a rule ID to a thrown value so that the rule responsible for an
 * error can be reported.
 *
 * The `ruleId` is assigned unconditionally for object values, matching the
 * behavior of the wrapper this replaces, which always overwrote any existing
 * `ruleId` with the rule whose listener threw.
 * @param {any} error The thrown value.
 * @param {string} ruleId The ID of the rule that threw.
 * @returns {void}
 */
function attachRuleId(error, ruleId) {
	/*
	 * Rules can throw primitives, which can't carry a `ruleId`. Assigning to
	 * one throws a `TypeError` in strict mode, which would replace the value
	 * the rule actually threw, so such values are left as-is.
	 */
	if (
		error !== null &&
		(typeof error === "object" || typeof error === "function")
	) {
		error.ruleId = ruleId;
	}
}

/**
 * Attributes an error thrown from a listener function to the rule that
 * registered the listener, if known.
 * @param {any} error The thrown value.
 * @param {Function} func The listener function that threw the error.
 * @returns {void}
 */
function attributeError(error, func) {
	const ruleId = listenerRuleIds.get(func);

	if (ruleId !== void 0) {
		attachRuleId(error, ruleId);
	}
}

/**
 * Waits for a pending function result and then calls the remaining
 * functions in order, waiting for each one that returns a promise.
 * @param {Function[]} funcs The functions to call.
 * @param {number} index The index of the function that returned `pending`.
 * @param {PromiseLike<any>} pending The pending result of `funcs[index]`.
 * @param {any[]} args The arguments to pass to the functions.
 * @returns {Promise<void>} A promise that is fulfilled when all functions
 * have completed.
 * @throws {any} Any error thrown or rejected by a called function,
 * annotated with the ID of the rule that registered the function when known.
 */
async function continueCall(funcs, index, pending, args) {
	try {
		await pending;
	} catch (err) {
		attributeError(err, funcs[index]);
		throw err;
	}

	for (let i = index + 1; i < funcs.length; i++) {
		const func = funcs[i];

		try {
			await func(...args);
		} catch (err) {
			attributeError(err, func);
			throw err;
		}
	}
}

//------------------------------------------------------------------------------
// Exports
//------------------------------------------------------------------------------

/**
 * A structure to hold a list of functions to call for a given name.
 * This is used to allow multiple rules to register functions for a given name
 * without having to know about each other.
 */
class SourceCodeVisitor {
	/**
	 * The functions to call for a given name.
	 * @type {Map<string, Function[]>}
	 */
	#functions = new Map();

	/**
	 * Adds a function to the list of functions to call for a given name.
	 * @param {string} name The name of the function to call.
	 * @param {Function} func The function to call.
	 * @returns {void}
	 */
	add(name, func) {
		const funcs = this.#functions.get(name);

		if (funcs) {
			funcs.push(func);
		} else {
			this.#functions.set(name, [func]);
		}
	}

	/**
	 * Gets the list of functions to call for a given name.
	 * @param {string} name The name of the function to call.
	 * @returns {Function[]} The list of functions to call.
	 */
	get(name) {
		return this.#functions.get(name) ?? emptyArray;
	}

	/**
	 * Iterates over all names and calls the callback with the name.
	 * @param {(name:string) => void} callback The callback to call for each name.
	 * @returns {void}
	 */
	forEachName(callback) {
		this.#functions.forEach((funcs, name) => {
			callback(name);
		});
	}

	/**
	 * Calls the functions for a given name with the given arguments.
	 * @param {string} name The name of the function to call.
	 * @param {any[]} args The arguments to pass to the function.
	 * @returns {void}
	 * @throws {any} Any error thrown by a called function, annotated with
	 * the ID of the rule that registered the function when known.
	 */
	callSync(name, ...args) {
		const funcs = this.#functions.get(name);

		if (!funcs) {
			return;
		}

		// Fast path for the overwhelmingly common one-argument call.
		if (args.length === 1) {
			const arg = args[0];

			for (let i = 0; i < funcs.length; i++) {
				const func = funcs[i];

				try {
					func(arg);
				} catch (err) {
					attributeError(err, func);
					throw err;
				}
			}
			return;
		}

		for (let i = 0; i < funcs.length; i++) {
			const func = funcs[i];

			try {
				func(...args);
			} catch (err) {
				attributeError(err, func);
				throw err;
			}
		}
	}

	/**
	 * Calls the functions for a given name with the given arguments, waiting
	 * for any function that returns a promise to settle before calling the
	 * next one. Functions are always called sequentially in the order they
	 * were added.
	 *
	 * To avoid the overhead of promises when no function is asynchronous,
	 * this method only returns a promise if at least one function returned
	 * a promise. Otherwise, it returns `undefined`.
	 * @param {string} name The name of the function to call.
	 * @param {any[]} args The arguments to pass to the function.
	 * @returns {Promise<void>|undefined} A promise that is fulfilled when all
	 * functions have completed if any function returned a promise, otherwise
	 * `undefined`.
	 * @throws {any} Any error thrown by a called function, annotated with
	 * the ID of the rule that registered the function when known. Errors from
	 * rejected promises are annotated the same way and cause the returned
	 * promise to be rejected.
	 */
	call(name, ...args) {
		const funcs = this.#functions.get(name);

		if (!funcs) {
			return void 0;
		}

		// Fast path for the overwhelmingly common one-argument call.
		if (args.length === 1) {
			const arg = args[0];

			for (let i = 0; i < funcs.length; i++) {
				const func = funcs[i];
				let result;

				try {
					result = func(arg);
				} catch (err) {
					attributeError(err, func);
					throw err;
				}

				if (result && typeof result.then === "function") {
					return continueCall(funcs, i, result, args);
				}
			}

			return void 0;
		}

		for (let i = 0; i < funcs.length; i++) {
			const func = funcs[i];
			let result;

			try {
				result = func(...args);
			} catch (err) {
				attributeError(err, func);
				throw err;
			}

			if (result && typeof result.then === "function") {
				return continueCall(funcs, i, result, args);
			}
		}

		return void 0;
	}
}

module.exports = {
	SourceCodeVisitor,
	getListenerRuleId,
	setListenerRuleId,
	attachRuleId,
};
