/**
 * @fileoverview The instance of Ajv validator.
 * @author Evgeny Poberezkin
 */
"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const Ajv = require("ajv");
const addFormats = require("ajv-formats");
const stringify = require("json-stable-stringify-without-jsonify");
const metaSchema = require("../../conf/json-schema-draft-04.json");

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

/*
 * Rule schemas in the ecosystem were written for Ajv v6, configured to support
 * JSON Schema draft-04. Everything in this file exists to make Ajv v8 treat
 * those schemas the same way.
 */

/**
 * Keywords whose values are maps from arbitrary names to subschemas. The keys
 * of these maps are user-defined names and must not be treated as keywords.
 * @type {Set<string>}
 */
const subschemaMapKeywords = new Set([
	"properties",
	"patternProperties",
	"definitions",
	"$defs",
	"dependencies",
]);

/**
 * Keywords whose values are plain data rather than schemas.
 * @type {Set<string>}
 */
const dataKeywords = new Set(["enum", "const", "default", "examples"]);

/**
 * The types that can be used in the `type` keyword.
 * @type {Set<string>}
 */
const knownTypes = new Set([
	"array",
	"boolean",
	"integer",
	"null",
	"number",
	"object",
	"string",
]);

/**
 * The formats supported by Ajv v6. Schemas with other formats are invalid.
 * @type {string[]}
 */
const formats = [
	"date",
	"date-time",
	"email",
	"hostname",
	"ipv4",
	"ipv6",
	"json-pointer",
	"json-pointer-uri-fragment",
	"regex",
	"relative-json-pointer",
	"time",
	"uri",
	"uri-reference",
	"uri-template",
	"url",
	"uuid",
];

// Unlike `ajv-formats`, Ajv v6 allowed times without a time zone.
const TIME_FORMAT =
	/^(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)?$/iu;

// Unlike `ajv-formats`, Ajv v6 allowed whitespace between the date and the time.
const DATE_TIME_FORMAT =
	/^\d{4}-[01]\d-[0-3]\d[t\s](?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)$/iu;

/**
 * Checks whether a value is a non-null object that is not an array.
 * @param {any} value The value to check.
 * @returns {boolean} `true` if the value is a non-null, non-array object.
 */
function isPlainObject(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Creates a new object by mapping the values of another object.
 * Inherited properties are included because Ajv v6 respected them.
 * @param {Object} object The object to map.
 * @param {(value: any) => any} mapper Maps a value.
 * @returns {Object} The new object.
 */
function mapValues(object, mapper) {
	const result = {};

	// eslint-disable-next-line guard-for-in -- Inherited properties are intentionally included.
	for (const key in object) {
		result[key] = mapper(object[key]);
	}

	return result;
}

/**
 * Converts a schema to an equivalent schema that Ajv v8 accepts.
 *
 * Keywords that are removed because of an invalid value are kept if the value is
 * an object: the containing object might then not be a schema but a container of
 * schemas (e.g. `{ shared: { required: { type: "string" } } }`) targeted by a `$ref`.
 * @param {any} schema The schema to normalize. It is not modified.
 * @returns {any} The normalized schema.
 * @throws {Error} If the schema has different `id` and `$id`.
 */
function normalizeSchema(schema) {
	if (Array.isArray(schema)) {
		return schema.map(normalizeSchema);
	}

	if (!isPlainObject(schema)) {
		return schema;
	}

	const result = mapValues(schema, value => value);

	for (const [key, value] of Object.entries(result)) {
		if (dataKeywords.has(key)) {
			continue;
		}

		if (subschemaMapKeywords.has(key)) {
			result[key] = mapValues(value, normalizeSchema);
		} else {
			result[key] = normalizeSchema(value);
		}
	}

	// `id` was renamed to `$id`
	if (typeof result.id === "string") {
		if (typeof result.$id === "string" && result.$id !== result.id) {
			throw new Error("schema $id is different from id");
		}
		result.$id = result.id;
		delete result.id;
	}

	// Only used to validate the schema itself, see `validateSchema` below
	if (typeof result.$schema === "string") {
		delete result.$schema;
	}

	// Boolean `exclusiveMinimum` and `exclusiveMaximum` were replaced by numbers
	for (const [exclusiveKey, key] of [
		["exclusiveMinimum", "minimum"],
		["exclusiveMaximum", "maximum"],
	]) {
		if (typeof result[exclusiveKey] === "boolean") {
			if (result[exclusiveKey] && typeof result[key] === "number") {
				result[exclusiveKey] = result[key];
				delete result[key];
			} else {
				delete result[exclusiveKey];
			}
		}
	}

	// Not a JSON Schema keyword, but Ajv v8 supports it
	if (typeof result.nullable === "boolean") {
		delete result.nullable;
	}

	// The rest are invalid values that were ignored by Ajv v6 but are rejected by Ajv v8
	if (Array.isArray(result.type)) {
		const types = result.type.filter(type => knownTypes.has(type));

		if (types.length > 0) {
			result.type = types;
		}
	} else if (!isPlainObject(result.type) && !knownTypes.has(result.type)) {
		delete result.type;
	}

	if (!Array.isArray(result.required) && !isPlainObject(result.required)) {
		delete result.required;
	}

	if (typeof result.items !== "object" || result.items === null) {
		if (typeof result.items !== "boolean") {
			delete result.items;
		}
	}

	if (typeof result.additionalProperties === "string") {
		delete result.additionalProperties;
	}

	if (
		typeof result.uniqueItems !== "undefined" &&
		!isPlainObject(result.uniqueItems)
	) {
		result.uniqueItems = Boolean(result.uniqueItems);
	}

	return result;
}

/**
 * Rewrites error messages to match those from Ajv v6. The messages are shown to
 * users as is, and tests of many plugins check for their exact text.
 * @param {Object[]|null|undefined} errors The errors from Ajv. They are modified in place.
 * @returns {void}
 */
function restoreErrorMessages(errors) {
	for (const error of errors ?? []) {
		switch (error.keyword) {
			case "anyOf":
				error.message = "should match some schema in anyOf";
				break;

			case "contains":
				error.message = "should contain a valid item";
				break;

			case "maxLength":
				error.message = `should NOT be longer than ${error.params.limit} characters`;
				break;

			case "minLength":
				error.message = `should NOT be shorter than ${error.params.limit} characters`;
				break;

			case "propertyNames":
				error.message = `property name '${error.params.propertyName}' is invalid`;
				break;

			default:
				error.message = error.message.replace(/^must /u, "should ");
				break;
		}
	}
}

/**
 * Wraps a compiled validation function to restore the error messages from Ajv v6.
 * @param {Function} originalValidate The validation function compiled by Ajv.
 * @returns {Function} The wrapped function. Like the original one, it sets its `errors` property.
 */
function wrapValidator(originalValidate) {
	/**
	 * Validates data against the compiled schema.
	 * @param {any} data The data to validate.
	 * @returns {boolean} `true` if the data is valid.
	 */
	function validate(data) {
		const valid = originalValidate(data);

		restoreErrorMessages(originalValidate.errors);
		validate.errors = originalValidate.errors;

		return valid;
	}

	validate.errors = null;

	return validate;
}

/**
 * Creates a logger for Ajv.
 * @param {boolean} strictDefaults Whether to throw an error if a default is ignored.
 * @returns {Object} The logger.
 */
function createLogger(strictDefaults) {
	/* eslint-disable no-console -- Same as Ajv's default logger. */
	return {
		log: (...args) => console.log(...args),
		error: (...args) => console.error(...args),
		warn(message, ...args) {
			const strictModeMessage = /^strict mode: (.*)$/su.exec(
				message,
			)?.[1];

			if (message.startsWith("DEPRECATED:")) {
				// `ignoreKeywordsWithRef` is deprecated, but there is no alternative
				return;
			}

			if (typeof strictModeMessage === "undefined") {
				console.warn(message, ...args);
			} else if (
				strictDefaults &&
				strictModeMessage.startsWith("default is ignored")
			) {
				throw new Error(strictModeMessage);
			}

			// Other strict mode checks didn't exist in Ajv v6
		},
	};
	/* eslint-enable no-console -- Same as Ajv's default logger. */
}

//------------------------------------------------------------------------------
// Public Interface
//------------------------------------------------------------------------------

/**
 * Creates an Ajv instance.
 * @param {Object} [options] The options.
 * @param {boolean} [options.strictDefaults=false] Whether compiling a schema should throw an error if one of its defaults is ignored.
 * @returns {import("ajv").Ajv} The Ajv instance.
 */
module.exports = ({ strictDefaults = false } = {}) => {
	const ajv = new Ajv({
		meta: false,
		useDefaults: true,
		validateSchema: false,
		verbose: true,

		// Allow `Infinity` and `NaN`
		strictNumbers: false,

		// Allow patterns that are invalid with the `u` flag
		unicodeRegExp: false,

		// Ignore other keywords next to `$ref`, as specified in draft-04
		ignoreKeywordsWithRef: true,

		/*
		 * With `true`, unknown keywords and other strict mode violations would be errors.
		 * With `false`, unknown formats and ignored defaults wouldn't be errors.
		 * The logger decides what to do with the violations.
		 */
		strictSchema: "log",
		strictTypes: false,
		strictTuples: false,
		logger: createLogger(strictDefaults),
	});

	addFormats(ajv, { mode: "fast", formats });
	ajv.addFormat("time", TIME_FORMAT);
	ajv.addFormat("date-time", DATE_TIME_FORMAT);

	// Ignore references that can't be resolved (`missingRefs: "ignore"` in Ajv v6)
	const refDefinition = ajv.getKeyword("$ref");

	ajv.removeKeyword("$ref");
	ajv.addKeyword({
		...refDefinition,
		code(context, ...args) {
			try {
				refDefinition.code(context, ...args);
			} catch (error) {
				if (!(error instanceof Ajv.MissingRefError)) {
					throw error;
				}
				ajv.logger.warn(error.message);
			}
		},
	});

	/*
	 * The defaults were removed from the meta-schema file because they would be
	 * assigned to rule options if a rule's schema has a `$ref` to the meta-schema.
	 */
	ajv.addMetaSchema(normalizeSchema(metaSchema));

	/*
	 * Ajv v8 caches compiled schemas by identity, while Ajv v6 cached them by content.
	 * Always passing the same object for the same content restores that. It's important for
	 * performance, and so that equal schemas with the same `id` aren't considered duplicates.
	 */
	const normalizedSchemas = new Map();
	const validators = new Map();
	const compile = ajv.compile.bind(ajv);

	ajv.compile = schema => {
		const key = stringify(schema);

		if (!normalizedSchemas.has(key)) {
			normalizedSchemas.set(key, normalizeSchema(schema));
		}

		if (!validators.has(key)) {
			validators.set(
				key,
				wrapValidator(compile(normalizedSchemas.get(key))),
			);
		}

		return validators.get(key);
	};

	// Validate the original schema, as normalization hides some of the problems.
	ajv.validateSchema = schema => {
		const valid = ajv.validate(schema.$schema || metaSchema.id, schema);

		restoreErrorMessages(ajv.errors);

		return valid;
	};

	return ajv;
};
