/**
 * @fileoverview Content loader for the documentation pages.
 *
 * The pages are the Markdown files in the directories of `src` that don't
 * contain the code of the site, such as `src/rules` and `src/use`. Each one
 * is published at the same path with an `.html` extension, so
 * `src/rules/semi.md` becomes `/rules/semi.html`. Pages are rendered with
 * markdown-it (see `markdown.mjs`).
 * @author Nicholas C. Zakas
 */

//-----------------------------------------------------------------------------
// Imports
//-----------------------------------------------------------------------------

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Loader, LoaderContext } from "astro/loaders";
import { load as loadYaml } from "js-yaml";
import rulesMeta from "../_data/rules_meta.json";
import { renderMarkdown } from "./markdown.mjs";

//-----------------------------------------------------------------------------
// Data
//-----------------------------------------------------------------------------

const SOURCE_DIR = "src";

// directories of `src` that don't contain documentation pages
const IGNORED_DIRS = new Set([
	"assets",
	"components",
	"integrations",
	"layouts",
	"lib",
	"library",
	"pages",
	"scripts",
]);

const FRONT_MATTER = /^---\r?\n(?<yaml>[\s\S]*?)\r?\n---\r?\n?/u;

//-----------------------------------------------------------------------------
// Helpers
//-----------------------------------------------------------------------------

/**
 * Determines if a file in the source directory is a documentation page.
 * @param relativePath The path of the file from the source directory, with
 *      forward slashes.
 * @returns `true` if the file is a documentation page.
 */
function isPage(relativePath: string): boolean {
	const [dir] = relativePath.split("/");

	return (
		relativePath.endsWith(".md") &&
		!dir.startsWith("_") &&
		!IGNORED_DIRS.has(dir)
	);
}

//-----------------------------------------------------------------------------
// Exports
//-----------------------------------------------------------------------------

/**
 * Creates the loader.
 * @returns The loader.
 */
export function docsLoader(): Loader {
	return {
		name: "eslint-docs-loader",

		async load(context: LoaderContext) {
			const {
				config,
				store,
				parseData,
				generateDigest,
				logger,
				watcher,
			} = context;
			const root = fileURLToPath(config.root);
			const sourceDir = path.resolve(root, SOURCE_DIR);

			/**
			 * Loads one page into the store, or removes it if it was deleted.
			 * @param relativePath The path of the file from the source
			 *      directory, with forward slashes.
			 */
			async function syncFile(relativePath: string): Promise<void> {
				// `rules/semi.md` -> `rules/semi`
				const id = relativePath.slice(0, -".md".length);
				const filePath = `${SOURCE_DIR}/${relativePath}`;
				let source;

				try {
					source = await fs.readFile(
						path.join(sourceDir, relativePath),
						"utf8",
					);
				} catch {
					store.delete(id);
					return;
				}

				const match = FRONT_MATTER.exec(source);
				const frontmatter =
					(match && loadYaml(match.groups!.yaml)) || {};
				const content = match ? source.slice(match[0].length) : source;

				// index pages are published as directories: `use/index` -> `/use/`
				const url = /(?:^|\/)index$/u.test(id)
					? `/${id.slice(0, -"index".length)}`
					: `/${id}.html`;

				const data = await parseData({
					id,
					data: { ...frontmatter, url, inputPath: filePath },
					filePath,
				});

				store.set({
					id,
					data,
					body: content,
					filePath,
					digest: generateDigest(source),
					rendered: {
						html: renderMarkdown(content, {
							title: frontmatter.title,
							rulesMeta,
						}),
					},
				});
			}

			store.clear();

			const files = (await fs.readdir(sourceDir, { recursive: true }))
				.map(file => file.replaceAll("\\", "/"))
				.filter(isPage);

			await Promise.all(files.map(syncFile));
			logger.info(`Loaded ${files.length} pages`);

			// keep pages up-to-date while the dev server is running
			if (watcher) {
				// changes to a file are applied in order so that a slow load
				// can never overwrite the result of a later change or deletion
				const pending = new Map<string, Promise<void>>();
				const onChange = (changedPath: string) => {
					const relativePath = path
						.relative(sourceDir, changedPath)
						.replaceAll("\\", "/");

					if (
						relativePath.startsWith("..") ||
						!isPage(relativePath)
					) {
						return;
					}

					pending.set(
						relativePath,
						(pending.get(relativePath) ?? Promise.resolve())
							.then(() => syncFile(relativePath))
							.catch(error => logger.error(String(error))),
					);
				};

				watcher.add(sourceDir);
				watcher.on("add", onChange);
				watcher.on("change", onChange);
				watcher.on("unlink", onChange);
			}
		},
	};
}
