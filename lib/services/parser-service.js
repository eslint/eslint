/**
 * @fileoverview ESLint Parser
 * @author Nicholas C. Zakas
 */
/* eslint class-methods-use-this: off -- Anticipate future constructor arguments. */

"use strict";

//-----------------------------------------------------------------------------
// Types
//-----------------------------------------------------------------------------

/** @typedef {import("../linter/vfile.js").VFile} VFile */
/** @typedef {import("@eslint/core").Language} Language */
/** @typedef {import("@eslint/core").LanguageOptions} LanguageOptions */
/** @typedef {import("@eslint/core").ParseResult} ParseResult */

//-----------------------------------------------------------------------------
// Helpers
//-----------------------------------------------------------------------------

/**
 * Converts the result of `Language#parse()` into the result of a parser
 * service method.
 * @param {VFile} file The file that was parsed.
 * @param {{language:Language,languageOptions:LanguageOptions}} config The configuration to use.
 * @param {ParseResult} result The result of parsing.
 * @returns {Object} An object with the parsed source code or errors.
 */
function processParseResult(file, config, result) {
	const { language, languageOptions } = config;

	if (result.ok) {
		return {
			ok: true,
			sourceCode: language.createSourceCode(file, result, {
				languageOptions,
			}),
		};
	}

	// if we made it to here there was an error
	return {
		ok: false,
		errors: result.errors.map(error => ({
			ruleId: null,
			fatal: true,
			severity: 2,
			message: `Parsing error: ${error.message}`,
			line: error.line,
			column: error.column,
		})),
	};
}

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

/**
 * The parser for ESLint.
 */
class ParserService {
	/**
	 * Parses the given file synchronously.
	 * @param {VFile} file The file to parse.
	 * @param {{language:Language,languageOptions:LanguageOptions}} config The configuration to use.
	 * @returns {Object} An object with the parsed source code or errors.
	 * @throws {Error} If the parser returns a promise.
	 */
	parseSync(file, config) {
		const { language, languageOptions } = config;
		const result = language.parse(file, { languageOptions });

		if (typeof result.then === "function") {
			throw new Error(
				"Unsupported: Language parser returned a promise. Use an asynchronous method such as `Linter#verifyAsync()` instead.",
			);
		}

		return processParseResult(file, config, result);
	}

	/**
	 * Parses the given file, allowing the language's `parse()` method to
	 * return either a parse result or a promise for a parse result.
	 * @param {VFile} file The file to parse.
	 * @param {{language:Language,languageOptions:LanguageOptions}} config The configuration to use.
	 * @returns {Promise<Object>} A promise for an object with the parsed source code or errors.
	 */
	async parse(file, config) {
		const { language, languageOptions } = config;
		const result = await language.parse(file, { languageOptions });

		return processParseResult(file, config, result);
	}
}

module.exports = { ParserService };
