/**
 * @fileoverview The Markdown renderer for the documentation pages.
 *
 * Documentation pages are rendered with markdown-it (rather than Astro's
 * built-in Markdown support) because rule examples, alerts, and the tabs for
 * package manager commands are markdown-it plugins, and so that the generated
 * markup and heading IDs of the existing pages stay the same.
 * @author Nicholas C. Zakas
 */

/*
 * The line number plugin is modified from
 * https://github.com/vuejs/vitepress/blob/main/src/node/markdown/plugins/lineNumbers.ts
 *
 * MIT License
 *
 * Copyright (c) 2019-present, Yuxi (Evan) You
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

//-----------------------------------------------------------------------------
// Imports
//-----------------------------------------------------------------------------

import { createRequire } from "node:module";
import { slug } from "github-slugger";
import { load as loadYaml } from "js-yaml";
import MarkdownIt from "markdown-it";
import markdownItAnchor from "markdown-it-anchor";
import markdownItContainer from "markdown-it-container";
import { CONTEXT } from "./environment.js";
import { flags } from "./flags.js";

/*
 * These are CommonJS modules. The tools are shared with the scripts in the
 * root of the repository, and Prism must be the same instance that
 * `prism-eslint-hook` adds its hook to.
 */
const require = createRequire(import.meta.url);
const Prism = require("prismjs");
const loadLanguages = require("prismjs/components/");
const typescriptESLintParser = require("@typescript-eslint/parser");
const markdownItRuleExample = require("../../tools/markdown-it-rule-example.cjs");
const prismESLintHook = require("../../tools/prism-eslint-hook.cjs");
const conversions = require("../_data/conversions.json");

//-----------------------------------------------------------------------------
// Type Definitions
//-----------------------------------------------------------------------------

/** @typedef {import("markdown-it").Token} MarkdownItToken */

/**
 * @typedef {Object} RenderEnvironment
 * @property {string} title The title of the page being rendered.
 * @property {Record<string, Object>} rulesMeta The metadata of all rules,
 *      keyed by rule name.
 */

/**
 * @typedef {Object} RenderResult
 * @property {string} html The HTML.
 * @property {string[]} imagePaths The relative paths of the images in the page.
 */

//-----------------------------------------------------------------------------
// Helpers: Syntax Highlighting
//-----------------------------------------------------------------------------

prismESLintHook.installPrismESLintMarkerHook();

/**
 * Highlights the code in a code block.
 * @param {MarkdownIt} md markdown-it
 * @param {string} str code
 * @param {string} lang code language
 * @returns {string} highlighted result wrapped in pre
 */
function highlight(md, str, lang) {
	let result;

	if (lang) {
		try {
			loadLanguages([lang]);
			result = Prism.highlight(str, Prism.languages[lang], lang);
		} catch (err) {
			console.log(lang, err); // eslint-disable-line no-console -- Shown in the build log

			// we still want to wrap the result later
			result = md.utils.escapeHtml(str);
		}
	} else {
		result = md.utils.escapeHtml(str);
	}

	return `<pre class="language-${lang}"><code>${result}</code></pre>`;
}

/**
 * Adds line numbers to code blocks.
 * @param {MarkdownIt} md markdown-it
 * @returns {void}
 */
function lineNumberPlugin(md) {
	const fence = md.renderer.rules.fence;

	md.renderer.rules.fence = (...args) => {
		const [tokens, idx] = args;
		const lang = tokens[idx].info.trim();
		const rawCode = fence(...args);
		const code = rawCode.slice(
			rawCode.indexOf("<code>"),
			rawCode.indexOf("</code>"),
		);
		const lines = code.split("\n");
		const lineNumbersCode = [...Array(lines.length - 1)]
			.map(
				(line, index) =>
					`<span class="line-number">${index + 1}</span><br>`,
			)
			.join("");

		const lineNumbersWrapperCode = `<div class="line-numbers-wrapper" aria-hidden="true">${lineNumbersCode}</div>`;

		return rawCode
			.replace(/<\/pre>\n/u, `${lineNumbersWrapperCode}</pre>`)
			.replace(/"(language-\S*?)"/u, '"$1 line-numbers-mode"')
			.replace(/<code>/u, `<code class="language-${lang}">`);
	};
}

/**
 * Wraps code blocks in a container and adds a copy button. The code blocks
 * of rule examples are wrapped by the rule example container instead.
 * @param {MarkdownIt} md markdown-it
 * @returns {void}
 */
function preWrapperPlugin(md) {
	const defaultFenceRenderer = md.renderer.rules.fence;

	md.renderer.rules.fence = (...args) => {
		const [tokens, index] = args;

		if (/^\s*(?:in)?correct(?!\S)/u.test(tokens[index - 1]?.info ?? "")) {
			return defaultFenceRenderer(...args);
		}

		return `
<div class="code-wrapper">
    ${defaultFenceRenderer(...args)}
    <button class="copy-btn" aria-labelledby="copy-button-label">
        <span hidden id="copy-button-label">Copy code to clipboard</span>
        <svg width="20" height="20" viewBox="0 0 20 20" role="img" aria-label="copy" fill="none" focusable="false">
            <path d="M4.16667 12.5H3.33333C2.89131 12.5 2.46738 12.3244 2.15482 12.0118C1.84226 11.6993 1.66667 11.2754 1.66667 10.8333V3.33332C1.66667 2.8913 1.84226 2.46737 2.15482 2.15481C2.46738 1.84225 2.89131 1.66666 3.33333 1.66666H10.8333C11.2754 1.66666 11.6993 1.84225 12.0118 2.15481C12.3244 2.46737 12.5 2.8913 12.5 3.33332V4.16666M9.16667 7.49999H16.6667C17.5871 7.49999 18.3333 8.24618 18.3333 9.16666V16.6667C18.3333 17.5871 17.5871 18.3333 16.6667 18.3333H9.16667C8.24619 18.3333 7.5 17.5871 7.5 16.6667V9.16666C7.5 8.24618 8.24619 7.49999 9.16667 7.49999Z" stroke="currentColor" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
    </button>
</div>
`;
	};
}

//-----------------------------------------------------------------------------
// Helpers: Images
//-----------------------------------------------------------------------------

/**
 * Lets Astro process the images that have relative paths. Astro replaces the
 * `__ASTRO_IMAGE_` attribute with the attributes of the processed image when
 * the page is rendered, as it does for its built-in Markdown support.
 * @param {MarkdownIt} md markdown-it
 * @returns {void}
 */
function imagePlugin(md) {
	const defaultImageRenderer = md.renderer.rules.image;

	md.renderer.rules.image = (tokens, index, options, env, self) => {
		const token = tokens[index];
		const src = token.attrGet("src");

		if (!/^\.\.?\//u.test(src)) {
			return defaultImageRenderer(tokens, index, options, env, self);
		}

		const attributes = {
			...Object.fromEntries(token.attrs),
			alt: self.renderInlineAsText(token.children, options, env),
			index: env.imagePaths.length,
		};

		env.imagePaths.push(src);

		return `<img __ASTRO_IMAGE_="${md.utils.escapeHtml(JSON.stringify(attributes))}">`;
	};
}

//-----------------------------------------------------------------------------
// Helpers: Alerts
//-----------------------------------------------------------------------------

/**
 * Generates HTML markup for an inline alert.
 * @param {"warning"|"tip"|"important"} type The type of alert to create.
 * @param {Array<MarkdownItToken>} tokens Array of MarkdownIt tokens to use.
 * @param {number} index The index of the current token in the tokens array.
 * @returns {string} The markup for the alert.
 */
function generateAlertMarkup(type, tokens, index) {
	if (tokens[index].nesting === 1) {
		return `
                <aside role="note" class="alert alert--${type}">
                    <svg class="alert__icon" aria-hidden="true" focusable="false" width="19" height="20" viewBox="0 0 19 20" fill="none">
                        <path d="M9.49999 6.66667V10M9.49999 13.3333H9.50832M17.8333 10C17.8333 14.6024 14.1024 18.3333 9.49999 18.3333C4.89762 18.3333 1.16666 14.6024 1.16666 10C1.16666 5.39763 4.89762 1.66667 9.49999 1.66667C14.1024 1.66667 17.8333 5.39763 17.8333 10Z" stroke="currentColor" stroke-width="1.66667" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                    <div class="alert__content">
                        <span class="alert__type">${type[0].toUpperCase()}${type.slice(1)}</span>
                        <div class="alert__text">
            `.trim();
	}

	return `
                        </div>
                    </div>
                </aside>
        `.trim();
}

//-----------------------------------------------------------------------------
// Helpers: Rule Examples
//-----------------------------------------------------------------------------

/**
 * Encodes text in the base 64 format used in playground URL params.
 * @param {string} text Text to be encoded to base 64.
 * @see https://github.com/eslint/eslint.org/blob/1b2f2aabeac2955a076d61788da8a0008bca6fb6/src/playground/utils/unicode.js
 * @returns {string} The base 64 encoded equivalent of the text.
 */
function encodeToBase64(text) {
	return btoa(unescape(encodeURIComponent(text)));
}

// markdown-it plugin options for playground-linked code blocks in rule examples.
const ruleExampleOptions = markdownItRuleExample({
	open({ type, code, languageOptions, env, codeBlockToken }) {
		const isTypeScriptCode =
			codeBlockToken.info === "ts" || codeBlockToken.info === "tsx";

		prismESLintHook.addContentMustBeMarked(
			codeBlockToken.content,
			isTypeScriptCode
				? { ...languageOptions, parser: typescriptESLintParser }
				: languageOptions,
		);

		const isRuleRemoved = !Object.hasOwn(env.rulesMeta, env.title);

		const tsLanguageOptions = {
			languageOptions: {
				...languageOptions,
				parser: "@typescript-eslint/parser",
				parserOptions: {
					ecmaFeatures: {
						jsx: true,
					},
				},
			},
		};

		const languageOptionsForPlayground = languageOptions
			? { languageOptions }
			: void 0;

		if (isRuleRemoved) {
			return `<div class="${type}">`;
		}

		// See https://github.com/eslint/eslint.org/blob/29e1d8a000592245e4a30c1996e794643e9b263a/src/playground/App.js#L91-L105
		const state = encodeToBase64(
			JSON.stringify({
				options: isTypeScriptCode
					? tsLanguageOptions
					: languageOptionsForPlayground,
				text: code,
			}),
		);
		const prefix =
			CONTEXT && CONTEXT !== "deploy-preview" ? "" : "https://eslint.org";

		return `
                        <div class="${type}">
                            <a class="c-btn c-btn--secondary c-btn--playground" href="${prefix}/play#${state}" target="_blank">
                                Open in Playground
                            </a>
            `.trim();
	},
	close() {
		return "</div>";
	},
});

//-----------------------------------------------------------------------------
// Helpers: Generated Blocks
//-----------------------------------------------------------------------------

/*
 * A code block whose language is one of the names below isn't shown as code.
 * Instead, its content is YAML containing the options for some generated
 * markup that takes the place of the code block. For example, this shows how
 * to install ESLint with each package manager:
 *
 *     ```npm_tabs
 *     command: install
 *     packages: [eslint]
 *     args: [--save-dev]
 *     ```
 */

const PACKAGE_MANAGERS = [
	{ name: "npm", run: "npx", conversions: "Npm" },
	{ name: "yarn", run: "yarn dlx", conversions: "Yarn" },
	{ name: "pnpm", run: "pnpm dlx", conversions: "Pnpm" },
	{ name: "bun", run: "bunx", conversions: "Bun" },
];

/**
 * Creates tabs that show the same command for each package manager.
 * @param {Array<string>} commands The command for each package manager, in
 *      the order of `PACKAGE_MANAGERS`.
 * @param {string|undefined} comment A comment to show above each command.
 * @param {function(string): string} renderCode Renders a shell code block.
 * @returns {string} The markup for the tabs.
 */
function createPackageManagerTabs(commands, comment, renderCode) {
	const prefix = comment ? `# ${comment}\n` : "";
	const tabs = PACKAGE_MANAGERS.map(
		({ name }) => `<button class="c-tabs__tab" data-tab>${name}</button>`,
	).join("\n");
	const panels = PACKAGE_MANAGERS.map(
		({ name }, index) => `
<div class="c-tabs__tabpanel" data-tabpanel>
<h3 class="h6 c-tabs__tabpanel__title">${name}</h3>
${renderCode(`${prefix}${commands[index]}\n`)}
</div>`,
	).join("");

	return `
<div class="c-tabs" data-tabs>
<div class="c-tabs__tablist" data-tablist hidden>
${tabs}
</div>${panels}
</div>
`;
}

/* eslint-disable camelcase -- These are the names of the code blocks in the Markdown files. */
const generatedBlocks = {
	/**
	 * Shows a command of npm, such as `npm install`, for each package manager.
	 * @param {Object} options The options.
	 * @param {string} options.command The npm command. Use "init-create"
	 *      for `npm init <initializer>`.
	 * @param {Array<string>} [options.packages] The packages to pass.
	 * @param {Array<string>} [options.args] The command line flags to pass.
	 * @param {string} [options.comment] A comment to show above the command.
	 * @param {function(string): string} renderCode Renders a shell code block.
	 * @returns {string} The markup.
	 */
	npm_tabs({ command, packages = [], args = [], comment }, renderCode) {
		const commands = PACKAGE_MANAGERS.map(({ name, conversions: key }) => {
			const toCommands = conversions[`to${key}Commands`];
			const toArgs = conversions[`to${key}Args`];
			const isYarn = name === "yarn";

			return [
				name,

				// `yarn global add` rather than `yarn add --global`
				isYarn && args.includes("--global") && toArgs["--global"],
				toCommands[command] ?? command,
				...args
					.filter(arg => !(isYarn && arg === "--global"))
					.map(arg => toArgs[arg] ?? arg),
				...packages.map(packageName =>
					isYarn
						? packageName.replace(
								"@eslint/config@latest",
								"@eslint/config",
							)
						: packageName,
				),
			]
				.filter(Boolean)
				.join(" ");
		});

		return createPackageManagerTabs(commands, comment, renderCode);
	},

	/**
	 * Shows how to run a package's executable with each package manager.
	 * @param {Object} options The options.
	 * @param {string} options.package The package to run.
	 * @param {Array<string>} [options.args] The arguments for the executable.
	 * @param {Array<string>} [options.previousCommands] The words of a
	 *      command whose output is piped into the executable.
	 * @param {string} [options.comment] A comment to show above the command.
	 * @param {function(string): string} renderCode Renders a shell code block.
	 * @returns {string} The markup.
	 */
	npx_tabs(
		{ package: packageName, args = [], previousCommands, comment },
		renderCode,
	) {
		const piped = previousCommands
			? `${previousCommands.join(" ")} | `
			: "";
		const commands = PACKAGE_MANAGERS.map(({ run }) =>
			`${piped}${run} ${packageName} ${args.join(" ")}`.trim(),
		);

		return createPackageManagerTabs(commands, comment, renderCode);
	},

	/**
	 * Lists the feature flags of this version of ESLint.
	 * @param {Object} options The options.
	 * @param {"active"|"inactive"} options.type Which flags to list.
	 * @param {string} options.intro The text to show above the flags.
	 * @param {string} options.empty The text to show when there are no flags.
	 * @returns {string} The markup.
	 */
	flags_table({ type, intro, empty }) {
		const entries = Object.entries(flags[type]);

		if (entries.length === 0) {
			return `<p>${empty}</p>\n`;
		}

		const isInactive = type === "inactive";
		const rows = entries
			.map(([name, data]) =>
				isInactive
					? `<tr><td><code>${name}</code></td><td>${data.description}</td><td>${data.inactivityReason}</td></tr>`
					: `<tr><td><code>${name}</code></td><td>${data}</td></tr>`,
			)
			.join("\n");

		return `<p>${intro}</p>
<table>
<thead>
<tr>
<th>Flag</th>
<th>Description</th>${isInactive ? "\n<th>Inactivity Reason</th>" : ""}
</tr>
</thead>
<tbody>
${rows}
</tbody>
</table>
`;
	},
};
/* eslint-enable camelcase -- End of the code block names. */

/**
 * Replaces the code blocks that are options for generated markup.
 * @param {MarkdownIt} md markdown-it
 * @returns {void}
 */
function generatedBlocksPlugin(md) {
	const fence = md.renderer.rules.fence;

	md.renderer.rules.fence = (tokens, index, options, env, self) => {
		const token = tokens[index];
		const name = token.info.trim();

		if (!Object.hasOwn(generatedBlocks, name)) {
			return fence(tokens, index, options, env, self);
		}

		/**
		 * Renders a shell code block the way one in the page would be.
		 * @param {string} code The code to show.
		 * @returns {string} The markup.
		 */
		function renderCode(code) {
			const Token = token.constructor;
			const codeToken = new Token("fence", "code", 0);

			codeToken.info = "shell";
			codeToken.content = code;

			return fence([codeToken], 0, options, env, self);
		}

		return generatedBlocks[name](loadYaml(token.content), renderCode);
	};
}

//-----------------------------------------------------------------------------
// Renderer
//-----------------------------------------------------------------------------

const md = new MarkdownIt({
	html: true,
	linkify: true,
	typographer: true,
	highlight: (str, lang) => highlight(md, str, lang),
})
	.use(markdownItAnchor, {
		slugify: s => slug(s),
	})
	.use(markdownItContainer, "img-container", {})
	.use(markdownItContainer, "rule-example", ruleExampleOptions)
	.use(markdownItContainer, "warning", {
		render(tokens, idx) {
			return generateAlertMarkup("warning", tokens, idx);
		},
	})
	.use(markdownItContainer, "tip", {
		render(tokens, idx) {
			return generateAlertMarkup("tip", tokens, idx);
		},
	})
	.use(markdownItContainer, "important", {
		render(tokens, idx) {
			return generateAlertMarkup("important", tokens, idx);
		},
	})
	.use(imagePlugin)
	.use(lineNumberPlugin)
	.use(preWrapperPlugin)
	.use(generatedBlocksPlugin)
	.disable("code");

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

/**
 * Renders the Markdown of a documentation page.
 * @param {string} text The Markdown text, without front matter.
 * @param {RenderEnvironment} env Details about the page.
 * @returns {RenderResult} The rendered page.
 */
export function renderMarkdown(text, env) {
	const imagePaths = [];
	const html = md.render(text, { ...env, imagePaths });

	return { html, imagePaths };
}
