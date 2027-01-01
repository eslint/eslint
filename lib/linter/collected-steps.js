/**
 * @fileoverview Recorder for the steps of a source code walk.
 * @author Nicholas C. Zakas
 */

"use strict";

//-----------------------------------------------------------------------------
// Typedefs
//-----------------------------------------------------------------------------

/**
 * @import { SourceCode } from "@eslint/core";
 * @import { WalkCallback } from "../languages/js/source-code/source-code.js";
 */

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

/**
 * Records the steps of a walk so that they can be taken later. This has the
 * same `walk()` method as `SourceCode`, which replays the recorded steps.
 */
class CollectedSteps {
	/**
	 * The node of each visit and the name of each call.
	 * @type {Array<Object|string>}
	 */
	#targets = [];

	/**
	 * The phase of each visit and the arguments of each call.
	 * @type {Array<1|2|Array<any>|undefined>}
	 */
	#details = [];

	/**
	 * The parents that were passed for visits, by step index. Only created for
	 * languages that pass parents.
	 * @type {Map<number, Object>|undefined}
	 */
	#parents;

	/**
	 * Creates a new instance.
	 * @param {SourceCode} sourceCode The source code to collect the steps of.
	 */
	constructor(sourceCode) {
		sourceCode.walk({
			enter: (node, parent) => this.#add(node, 1, parent),
			exit: (node, parent) => this.#add(node, 2, parent),
			call: (name, args) => this.#add(name, args),
		});
	}

	/**
	 * Adds a step.
	 * @param {Object|string} target The node or method name.
	 * @param {1|2|Array<any>|undefined} detail The phase or arguments.
	 * @param {Object} [parent] The parent of the node.
	 * @returns {void}
	 */
	#add(target, detail, parent) {
		if (parent !== void 0) {
			this.#parents ??= new Map();
			this.#parents.set(this.#targets.length, parent);
		}

		this.#targets.push(target);
		this.#details.push(detail);
	}

	/**
	 * Replays the steps.
	 * @param {WalkCallback} callback The methods to call for each step.
	 * @returns {void}
	 */
	walk(callback) {
		const targets = this.#targets;
		const details = this.#details;
		const parents = this.#parents;

		for (let i = 0; i < targets.length; i++) {
			const target = targets[i];
			const detail = details[i];

			if (typeof target === "string") {
				callback.call(target, detail);
			} else if (detail === 1) {
				callback.enter(target, parents?.get(i));
			} else {
				callback.exit(target, parents?.get(i));
			}
		}
	}
}

module.exports = { CollectedSteps };
