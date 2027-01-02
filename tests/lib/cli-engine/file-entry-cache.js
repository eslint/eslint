/**
 * @fileoverview Unit tests for file entry cache.
 * @author James Garbutt
 */
"use strict";

//-----------------------------------------------------------------------------
// Requirements
//-----------------------------------------------------------------------------

const assert = require("chai").assert;
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parse, stringify } = require("flatted");
const sinon = require("sinon");
const { FileEntryCache } = require("../../../lib/cli-engine/file-entry-cache");

//-----------------------------------------------------------------------------
// Helpers
//-----------------------------------------------------------------------------

/**
 * Sets a file's modification time.
 * @param {string} filePath The file path.
 * @param {number} mtime The modification time in milliseconds.
 * @returns {void}
 */
function setMtime(filePath, mtime) {
	const time = new Date(mtime);

	fs.utimesSync(filePath, time, time);
}

//-----------------------------------------------------------------------------
// Tests
//-----------------------------------------------------------------------------

describe("FileEntryCache", () => {
	let testDir;
	let cacheFilePath;
	let filePath;

	beforeEach(() => {
		testDir = fs.mkdtempSync(path.join(os.tmpdir(), "eslint-cache-"));
		cacheFilePath = path.join(testDir, ".eslintcache");
		filePath = path.join(testDir, "a.js");
		fs.writeFileSync(filePath, "let a;");
	});

	afterEach(() => {
		fs.rmSync(testDir, { recursive: true, force: true });
	});

	describe("constructor", () => {
		it("should start empty if the cache file does not exist", () => {
			const cache = new FileEntryCache(cacheFilePath);

			assert.isTrue(cache.getFileDescriptor(filePath).changed);
		});

		it("should start empty if the cache file has invalid syntax", () => {
			fs.writeFileSync(cacheFilePath, "not json");

			const cache = new FileEntryCache(cacheFilePath);

			assert.isTrue(cache.getFileDescriptor(filePath).changed);
		});

		it("should start empty if the cache file has an invalid structure", () => {
			fs.writeFileSync(cacheFilePath, "{}");

			const cache = new FileEntryCache(cacheFilePath);

			assert.isTrue(cache.getFileDescriptor(filePath).changed);
		});

		it("should start empty if the cache file contains a primitive", () => {
			fs.writeFileSync(cacheFilePath, "[1]");

			const cache = new FileEntryCache(cacheFilePath);

			assert.isTrue(cache.getFileDescriptor(filePath).changed);
		});

		it("should start empty if the cache file cannot be read", () => {
			fs.mkdirSync(cacheFilePath);

			const cache = new FileEntryCache(cacheFilePath);

			assert.isTrue(cache.getFileDescriptor(filePath).changed);
		});

		it("should load entries stored as an array of items", () => {
			const { size, mtime } = fs.statSync(filePath);

			fs.writeFileSync(
				cacheFilePath,
				stringify([
					{ key: filePath, value: { size, mtime: mtime.getTime() } },
					null,
					{ value: "no key" },
				]),
			);

			const cache = new FileEntryCache(cacheFilePath);

			assert.isFalse(cache.getFileDescriptor(filePath).changed);
		});

		it("should load entries stored as legacy object map", () => {
			const { size, mtime } = fs.statSync(filePath);
			const otherPath = path.join(testDir, "b.js");

			fs.writeFileSync(otherPath, "let b;");

			const other = fs.statSync(otherPath);

			fs.writeFileSync(
				cacheFilePath,
				stringify({
					[filePath]: { size, mtime: mtime.getTime() },
					[otherPath]: {
						key: otherPath,
						value: {
							size: other.size,
							mtime: other.mtime.getTime(),
						},
					},
				}),
			);

			const cache = new FileEntryCache(cacheFilePath);

			assert.isFalse(cache.getFileDescriptor(filePath).changed);
			assert.isFalse(cache.getFileDescriptor(otherPath).changed);
		});
	});

	describe("getFileDescriptor", () => {
		it("should report a file not in the cache as changed", () => {
			const cache = new FileEntryCache(cacheFilePath);
			const descriptor = cache.getFileDescriptor(filePath);
			const { size, mtime } = fs.statSync(filePath);

			assert.deepStrictEqual(descriptor, {
				key: filePath,
				changed: true,
				meta: { size, mtime: mtime.getTime() },
			});
		});

		it("should keep reporting a file as changed until reconciled", () => {
			const cache = new FileEntryCache(cacheFilePath);

			assert.isTrue(cache.getFileDescriptor(filePath).changed);
			assert.isTrue(cache.getFileDescriptor(filePath).changed);

			cache.reconcile();

			assert.isFalse(cache.getFileDescriptor(filePath).changed);
		});

		it("should persist changes to meta", () => {
			let cache = new FileEntryCache(cacheFilePath);

			cache.getFileDescriptor(filePath).meta.data = { foo: 1 };
			cache.reconcile();

			cache = new FileEntryCache(cacheFilePath);

			const descriptor = cache.getFileDescriptor(filePath);

			assert.isFalse(descriptor.changed);
			assert.deepStrictEqual(descriptor.meta.data, { foo: 1 });
		});

		it("should not compute a hash without useChecksum", () => {
			const cache = new FileEntryCache(cacheFilePath);

			assert.notProperty(cache.getFileDescriptor(filePath).meta, "hash");
		});

		it("should compute an MD5 hash with useChecksum", () => {
			const cache = new FileEntryCache(cacheFilePath, {
				useChecksum: true,
			});

			assert.strictEqual(
				cache.getFileDescriptor(filePath).meta.hash,
				crypto.createHash("md5").update("let a;").digest("hex"),
			);
		});

		describe("without useChecksum", () => {
			let cache;

			beforeEach(() => {
				const initial = new FileEntryCache(cacheFilePath);

				initial.getFileDescriptor(filePath);
				initial.reconcile();
				cache = new FileEntryCache(cacheFilePath);
			});

			it("should report a file as changed if its size changed", () => {
				const { mtime } = fs.statSync(filePath);

				fs.writeFileSync(filePath, "let abc;");
				setMtime(filePath, mtime.getTime());

				assert.isTrue(cache.getFileDescriptor(filePath).changed);
			});

			it("should report a file as changed if its mtime changed", () => {
				setMtime(filePath, fs.statSync(filePath).mtimeMs + 10000);

				assert.isTrue(cache.getFileDescriptor(filePath).changed);
			});

			it("should not report a file as changed if only its contents changed", () => {
				const { mtime } = fs.statSync(filePath);

				fs.writeFileSync(filePath, "let b;");
				setMtime(filePath, mtime.getTime());

				assert.isFalse(cache.getFileDescriptor(filePath).changed);
			});
		});

		describe("with useChecksum", () => {
			let cache;

			beforeEach(() => {
				const initial = new FileEntryCache(cacheFilePath, {
					useChecksum: true,
				});

				initial.getFileDescriptor(filePath);
				initial.reconcile();
				cache = new FileEntryCache(cacheFilePath, {
					useChecksum: true,
				});
			});

			it("should report a file as changed if its size changed", () => {
				fs.writeFileSync(filePath, "let abc;");

				assert.isTrue(cache.getFileDescriptor(filePath).changed);
			});

			it("should report a file as changed if its contents changed", () => {
				const { mtime } = fs.statSync(filePath);

				fs.writeFileSync(filePath, "let b;");
				setMtime(filePath, mtime.getTime());

				assert.isTrue(cache.getFileDescriptor(filePath).changed);
			});

			it("should not report a file as changed if only its mtime changed", () => {
				setMtime(filePath, fs.statSync(filePath).mtimeMs + 10000);

				assert.isFalse(cache.getFileDescriptor(filePath).changed);
			});
		});

		it("should discard a stored hash when not using checksums", () => {
			let cache = new FileEntryCache(cacheFilePath, {
				useChecksum: true,
			});

			cache.getFileDescriptor(filePath);
			cache.reconcile();

			// same size, different contents and mtime
			fs.writeFileSync(filePath, "let b;");
			setMtime(filePath, fs.statSync(filePath).mtimeMs + 10000);

			cache = new FileEntryCache(cacheFilePath);

			const descriptor = cache.getFileDescriptor(filePath);

			assert.isTrue(descriptor.changed);
			assert.notProperty(descriptor.meta, "hash");
			cache.reconcile();

			// back to the contents that the stored hash was computed from
			fs.writeFileSync(filePath, "let a;");

			cache = new FileEntryCache(cacheFilePath, { useChecksum: true });

			assert.isTrue(cache.getFileDescriptor(filePath).changed);
		});

		it("should report a missing file as not found and remove its entry", () => {
			let cache = new FileEntryCache(cacheFilePath);

			cache.getFileDescriptor(filePath);
			cache.reconcile();
			fs.unlinkSync(filePath);

			cache = new FileEntryCache(cacheFilePath);

			const descriptor = cache.getFileDescriptor(filePath);

			assert.isTrue(descriptor.notFound);
			assert.isFalse(descriptor.changed);
			assert.deepStrictEqual(descriptor.meta, {});
			assert.strictEqual(descriptor.err.code, "ENOENT");

			fs.writeFileSync(filePath, "let a;");

			assert.isTrue(cache.getFileDescriptor(filePath).changed);
		});

		it("should report other read errors as found", () => {
			const cache = new FileEntryCache(cacheFilePath);
			// null byte on the end of a path is invalid on all platforms
			const descriptor = cache.getFileDescriptor(`${filePath}\0`);

			assert.isFalse(descriptor.notFound);
			assert.strictEqual(descriptor.err.code, "ERR_INVALID_ARG_VALUE");
		});
	});

	describe("reconcile", () => {
		it("should not write the cache file if nothing changed", () => {
			new FileEntryCache(cacheFilePath).reconcile();

			assert.isFalse(fs.existsSync(cacheFilePath));
		});

		it("should create the cache directory if needed", () => {
			cacheFilePath = path.join(testDir, "nested", "dir", ".eslintcache");

			const cache = new FileEntryCache(cacheFilePath);

			cache.getFileDescriptor(filePath);
			cache.reconcile();

			assert.isTrue(fs.existsSync(cacheFilePath));
		});

		it("should not try to create the cache directory if it already exists", () => {
			const cache = new FileEntryCache(cacheFilePath);
			const mkdirSync = sinon.spy(fs, "mkdirSync");

			try {
				cache.getFileDescriptor(filePath);
				cache.reconcile();

				assert.isTrue(mkdirSync.notCalled);
			} finally {
				mkdirSync.restore();
			}

			assert.isTrue(fs.existsSync(cacheFilePath));
		});

		it("should write entries as an array of items", () => {
			const cache = new FileEntryCache(cacheFilePath);
			const { meta } = cache.getFileDescriptor(filePath);

			cache.reconcile();

			assert.deepStrictEqual(
				parse(fs.readFileSync(cacheFilePath, "utf8")),
				[{ key: filePath, value: meta }],
			);
		});

		it("should remove entries for files that no longer exist", () => {
			const otherPath = path.join(testDir, "b.js");

			fs.writeFileSync(otherPath, "let b;");

			const cache = new FileEntryCache(cacheFilePath);

			cache.getFileDescriptor(filePath);
			cache.getFileDescriptor(otherPath);
			fs.unlinkSync(otherPath);
			cache.reconcile();

			assert.deepStrictEqual(
				parse(fs.readFileSync(cacheFilePath, "utf8")).map(
					item => item.key,
				),
				[filePath],
			);
		});

		it("should keep entries for files that cannot be checked", () => {
			// null byte on the end of a path is invalid on all platforms
			const unreadablePath = `${filePath}\0`;

			fs.writeFileSync(
				cacheFilePath,
				stringify([{ key: unreadablePath, value: { size: 1 } }]),
			);

			const cache = new FileEntryCache(cacheFilePath);

			cache.getFileDescriptor(filePath);
			cache.reconcile();

			assert.deepStrictEqual(
				parse(fs.readFileSync(cacheFilePath, "utf8")).map(
					item => item.key,
				),
				[unreadablePath, filePath],
			);
		});

		it("should not overwrite an existing cache file that could not be read", () => {
			const contents = stringify([
				{ key: path.join(testDir, "b.js"), value: { size: 1 } },
			]);

			fs.writeFileSync(cacheFilePath, contents);

			const readFileSync = sinon
				.stub(fs, "readFileSync")
				.throws(Object.assign(new Error("EIO"), { code: "EIO" }));
			let cache;

			try {
				cache = new FileEntryCache(cacheFilePath);
			} finally {
				readFileSync.restore();
			}

			assert.isTrue(cache.getFileDescriptor(filePath).changed);
			cache.reconcile();

			assert.strictEqual(
				fs.readFileSync(cacheFilePath, "utf8"),
				contents,
			);
		});

		it("should overwrite an existing cache file that could not be parsed", () => {
			fs.writeFileSync(cacheFilePath, "not json");

			const cache = new FileEntryCache(cacheFilePath);
			const { meta } = cache.getFileDescriptor(filePath);

			cache.reconcile();

			assert.deepStrictEqual(
				parse(fs.readFileSync(cacheFilePath, "utf8")),
				[{ key: filePath, value: meta }],
			);
		});

		it("should not throw if writing the cache file fails", () => {
			const cache = new FileEntryCache(cacheFilePath);
			const writeFileSync = sinon
				.stub(fs, "writeFileSync")
				.throws(Object.assign(new Error("EIO"), { code: "EIO" }));

			try {
				cache.getFileDescriptor(filePath);

				// does not throw
				cache.reconcile();

				assert.isTrue(writeFileSync.calledOnce);
			} finally {
				writeFileSync.restore();
			}

			assert.isFalse(fs.existsSync(cacheFilePath));
		});

		it("should not throw if the cache file cannot be written", () => {
			cacheFilePath = path.join(filePath, ".eslintcache");

			const cache = new FileEntryCache(cacheFilePath);

			cache.getFileDescriptor(filePath);

			// does not throw
			cache.reconcile();

			assert.isFalse(fs.existsSync(cacheFilePath));
		});
	});

	describe("handles cache files produced by file-entry-cache", () => {
		const fixtureDir = path.resolve(
			__dirname,
			"../../fixtures/file-entry-cache-interop",
		);
		// The original mtime of the fixture files
		const fixtureMtime = 1796836625451;
		const placeholder = "<FIXTURE_DIR>/";
		let aPath;
		let bPath;
		let fixture;

		/**
		 * Copies the fixture source/cache to the test dir.
		 * @param {string} strategy The cache strategy the fixture was written with.
		 * @returns {string} The cache file contents.
		 */
		function setUpFixture(strategy) {
			aPath = path.join(testDir, "a.js");
			bPath = path.join(testDir, "b.js");

			for (const file of [aPath, bPath]) {
				fs.copyFileSync(
					path.join(fixtureDir, "src", path.basename(file)),
					file,
				);
				setMtime(file, fixtureMtime);
			}

			const escapedDir = JSON.stringify(testDir + path.sep).slice(1, -1);
			const contents = fs
				.readFileSync(
					path.join(fixtureDir, `${strategy}.cache`),
					"utf8",
				)
				.replaceAll(placeholder, escapedDir);

			fs.writeFileSync(cacheFilePath, contents);

			return contents;
		}

		describe("metadata strategy", () => {
			beforeEach(() => {
				fixture = setUpFixture("metadata");
			});

			it("should report unmodified files as unchanged with their cached data", () => {
				const expected = new Map(
					parse(fixture).map(({ key, value }) => [key, value]),
				);
				const cache = new FileEntryCache(cacheFilePath);

				for (const file of [aPath, bPath]) {
					const descriptor = cache.getFileDescriptor(file);

					assert.isFalse(descriptor.changed);
					assert.deepStrictEqual(descriptor.meta, expected.get(file));
				}
			});

			it("should report a modified file as changed", () => {
				const cache = new FileEntryCache(cacheFilePath);

				fs.writeFileSync(aPath, "var foo = 2;\n");
				setMtime(aPath, fixtureMtime + 1000);

				assert.isTrue(cache.getFileDescriptor(aPath).changed);
				assert.isFalse(cache.getFileDescriptor(bPath).changed);
			});

			it("should write a cache file identical to file-entry-cache", () => {
				const cache = new FileEntryCache(cacheFilePath);

				cache.getFileDescriptor(aPath);
				cache.getFileDescriptor(bPath);
				fs.rmSync(cacheFilePath);
				cache.reconcile();

				assert.strictEqual(
					fs.readFileSync(cacheFilePath, "utf8"),
					fixture,
				);
			});
		});

		describe("content strategy", () => {
			beforeEach(() => {
				fixture = setUpFixture("content");
			});

			it("should report unmodified files as unchanged with their cached data", () => {
				const expected = new Map(
					parse(fixture).map(({ key, value }) => [key, value]),
				);
				const cache = new FileEntryCache(cacheFilePath, {
					useChecksum: true,
				});

				for (const file of [aPath, bPath]) {
					const descriptor = cache.getFileDescriptor(file);

					assert.isFalse(descriptor.changed);
					assert.deepStrictEqual(descriptor.meta, expected.get(file));
				}
			});

			it("should report a modified file as changed", () => {
				const cache = new FileEntryCache(cacheFilePath, {
					useChecksum: true,
				});

				fs.writeFileSync(aPath, "var foo = 2;\n");

				assert.isTrue(cache.getFileDescriptor(aPath).changed);
				assert.isFalse(cache.getFileDescriptor(bPath).changed);
			});

			it("should write a cache file identical to file-entry-cache", () => {
				const cache = new FileEntryCache(cacheFilePath, {
					useChecksum: true,
				});

				cache.getFileDescriptor(aPath);
				cache.getFileDescriptor(bPath);
				fs.rmSync(cacheFilePath);
				cache.reconcile();

				assert.strictEqual(
					fs.readFileSync(cacheFilePath, "utf8"),
					fixture,
				);
			});
		});
	});
});
