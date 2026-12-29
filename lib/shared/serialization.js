/**
 * @fileoverview Serialization utils.
 * @author Bryan Mishkin
 */

"use strict";

/**
 * Check if a value is a primitive, a plain object created by the Object constructor, or a null-prototype object.
 * @param {any} val the value to check
 * @returns {boolean} `true` if so
 * @private
 */
function isSerializablePrimitiveOrPlainObject(val) {
	return (
		val === null ||
		typeof val === "string" ||
		typeof val === "boolean" ||
		typeof val === "number" ||
		(typeof val === "object" &&
			(val.constructor === Object ||
				Object.getPrototypeOf(val) === null)) ||
		Array.isArray(val)
	);
}

/**
 * Check if a value is serializable.
 * Functions or objects like RegExp cannot be serialized by JSON.stringify().
 * Inspired by: https://stackoverflow.com/questions/30579940/reliable-way-to-check-if-objects-is-serializable-in-javascript
 * @param {any} val The value
 * @param {Set<Object>} seenObjects Objects already seen in this path from the root object.
 * @returns {boolean} `true` if the value is serializable
 */
function isSerializable(val, seenObjects = new Set()) {
	if (!isSerializablePrimitiveOrPlainObject(val)) {
		return false;
	}
	if (typeof val === "object" && val !== null) {
		if (seenObjects.has(val)) {
			/*
			 * Since this is a depth-first traversal, encountering
			 * the same object again means there is a circular reference.
			 * Objects with circular references are not serializable.
			 */
			return false;
		}
		for (const property in val) {
			if (Object.hasOwn(val, property)) {
				if (!isSerializablePrimitiveOrPlainObject(val[property])) {
					return false;
				}
				if (
					typeof val[property] === "object" &&
					val[property] !== null
				) {
					if (
						/*
						 * We're creating a new Set of seen objects because we want to
						 * ensure that `val` doesn't appear again in this path, but it can appear
						 * in other paths. This allows for reusing objects in the graph, as long as
						 * there are no cycles.
						 */
						!isSerializable(
							val[property],
							new Set([...seenObjects, val]),
						)
					) {
						return false;
					}
				}
			}
		}
	}
	return true;
}

/**
 * Converts a value to a JSON string, replacing circular object references with `"[Circular]"`.
 * @param {any} val The value to serialize.
 * @param {number|string} [space] Indentation space passed to `JSON.stringify()`.
 * @returns {string|undefined} The JSON string representation of `val`.
 */
function stringifyValue(val, space) {
	const ancestors = [];

	/**
	 * Replacer function for `JSON.stringify()` that replaces circular references.
	 * @this {Object}
	 * @param {string} key The property key being serialized.
	 * @param {any} value The property value being serialized.
	 * @returns {any} The value or `"[Circular]"` if `value` is an ancestor.
	 */
	function replacer(key, value) {
		if (typeof value !== "object" || value === null) {
			return value;
		}

		while (ancestors.length > 0 && ancestors.at(-1) !== this) {
			ancestors.pop();
		}

		if (ancestors.includes(value)) {
			return "[Circular]";
		}

		ancestors.push(value);
		return value;
	}

	return JSON.stringify(val, replacer, space);
}

module.exports = {
	isSerializable,
	stringifyValue,
};
