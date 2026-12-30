/**
 * @fileoverview Content loader for the documentation pages.
 *
 * The pages are the Markdown files in `src/content/docs`. Each one is
 * published at the same path, so `rules/semi.md` becomes `/rules/semi`. Pages
 * are rendered with markdown-it (see `markdown.js`), and Astro processes the
 * images that they link to with relative paths.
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
import { renderMarkdown } from "./markdown.js";

//-----------------------------------------------------------------------------
// Data
//-----------------------------------------------------------------------------

const SOURCE_DIR = "src/content/docs";

// decides whether the examples of a rule link to the Playground
const RULES_META_FILE = "src/_data/rules_meta.json";

const FRONT_MATTER = /^---\r?\n(?<yaml>[\s\S]*?)\r?\n---\r?\n?/u;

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
			const rulesMetaPath = path.resolve(root, RULES_META_FILE);
			const readRulesMeta = async () =>
				JSON.parse(await fs.readFile(rulesMetaPath, "utf8"));
			let rulesMeta = await readRulesMeta();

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
				} catch (error) {
					// other failures must not silently drop the page
					if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
						throw error;
					}

					store.delete(id);
					return;
				}

				const match = FRONT_MATTER.exec(source);
				const frontmatter = ((match && loadYaml(match.groups!.yaml)) ||
					{}) as { title: string };
				const content = match ? source.slice(match[0].length) : source;

				// index pages are published as directories: `use/index` -> `/use/`
				const url = /(?:^|\/)index$/u.test(id)
					? `/${id.slice(0, -"index".length)}`
					: `/${id}`;

				const data = await parseData({
					id,
					data: { ...frontmatter, url, inputPath: filePath },
					filePath,
				});

				const { html, imagePaths } = renderMarkdown(content, {
					title: frontmatter.title,
					rulesMeta,
				});

				store.set({
					id,
					data,
					body: content,
					filePath,

					// the store ignores an entry whose digest is unchanged, and
					// the HTML also depends on the metadata of the rules
					digest: generateDigest(source + html),
					rendered: { html, metadata: { imagePaths } },
					assetImports: imagePaths,
				});
			}

			store.clear();

			const files = (await fs.readdir(sourceDir, { recursive: true }))
				.map(file => file.replaceAll("\\", "/"))
				.filter(file => file.endsWith(".md"));

			await Promise.all(files.map(syncFile));
			logger.info(`Loaded ${files.length} pages`);

			// keep pages up-to-date while the dev server is running
			if (watcher) {
				// changes to a file are applied in order so that a slow load
				// can never overwrite the result of a later change or deletion
				const pending = new Map<string, Promise<void>>();
				const queueSync = (relativePath: string) => {
					pending.set(
						relativePath,
						(pending.get(relativePath) ?? Promise.resolve())
							.then(() => syncFile(relativePath))
							.catch(error => logger.error(String(error))),
					);
				};
				const reloadRules = async () => {
					const oldRulesMeta = rulesMeta;

					rulesMeta = await readRulesMeta();

					// pages only depend on whether their rule has metadata
					for (const [id, { data }] of store.entries()) {
						const title = String(data.title);

						if (
							Object.hasOwn(oldRulesMeta, title) !==
							Object.hasOwn(rulesMeta, title)
						) {
							queueSync(`${id}.md`);
						}
					}
				};
				const onChange = (changedPath: string) => {
					if (path.resolve(changedPath) === rulesMetaPath) {
						reloadRules().catch(error =>
							logger.error(String(error)),
						);
						return;
					}

					const relativePath = path
						.relative(sourceDir, changedPath)
						.replaceAll("\\", "/");

					if (
						relativePath.startsWith("..") ||
						!relativePath.endsWith(".md")
					) {
						return;
					}

					queueSync(relativePath);
				};

				watcher.add([sourceDir, rulesMetaPath]);
				watcher.on("add", onChange);
				watcher.on("change", onChange);
				watcher.on("unlink", onChange);
			}
		},
	};
}
