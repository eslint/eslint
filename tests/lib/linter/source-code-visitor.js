/**
 * @fileoverview Tests for SourceCodeVisitor.
 * @author Nicholas C. Zakas
 */
"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const assert = require("node:assert"),
	sinon = require("sinon"),
	{
		SourceCodeVisitor,
		setListenerRuleId,
	} = require("../../../lib/linter/source-code-visitor");

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

/**
 * First test function
 * @returns {void}
 */
function func1() {}

/**
 * Second test function
 * @returns {void}
 */
function func2() {}

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

describe("SourceCodeVisitor", () => {
	let visitor;

	beforeEach(() => {
		visitor = new SourceCodeVisitor();
	});

	describe("add()", () => {
		it("should add a function for a name that doesn't already exist", () => {
			visitor.add("test", func1);

			const functions = visitor.get("test");
			assert.strictEqual(functions.length, 1);
			assert.strictEqual(functions[0], func1);
		});

		it("should add a function to an existing list of functions", () => {
			visitor.add("test", func1);
			visitor.add("test", func2);

			const functions = visitor.get("test");
			assert.strictEqual(functions.length, 2);
			assert.strictEqual(functions[0], func1);
			assert.strictEqual(functions[1], func2);
		});

		it("should add functions for different names", () => {
			visitor.add("test1", func1);
			visitor.add("test2", func2);

			const functions1 = visitor.get("test1");
			const functions2 = visitor.get("test2");

			assert.strictEqual(functions1.length, 1);
			assert.strictEqual(functions1[0], func1);

			assert.strictEqual(functions2.length, 1);
			assert.strictEqual(functions2[0], func2);
		});
	});

	describe("get()", () => {
		it("should return an empty frozen array when no functions exist for a name", () => {
			const functions = visitor.get("nonexistent");

			assert.strictEqual(functions.length, 0);
			assert.throws(() => {
				functions.push(() => {});
			}, TypeError);
		});

		it("should return all functions for a name", () => {
			visitor.add("test", func1);
			visitor.add("test", func2);

			const functions = visitor.get("test");

			assert.strictEqual(functions.length, 2);
			assert.strictEqual(functions[0], func1);
			assert.strictEqual(functions[1], func2);
		});
	});

	describe("forEachName()", () => {
		it("should not call callback when there are no functions", () => {
			const callback = sinon.spy();

			visitor.forEachName(callback);

			assert.strictEqual(callback.callCount, 0);
		});

		it("should call callback once for each unique name", () => {
			const callback = sinon.spy();

			visitor.add("test1", func1);
			visitor.add("test2", func1);
			visitor.add("test1", func2);

			visitor.forEachName(callback);

			assert.strictEqual(callback.callCount, 2);
			assert(callback.firstCall.calledWith("test1"));
			assert(callback.secondCall.calledWith("test2"));
		});
	});

	describe("callSync()", () => {
		it("should not error when no functions exist for a name", () => {
			// Should not throw an error
			visitor.callSync("nonexistent", {});
		});

		it("should call all functions for a name with the arguments", () => {
			const spyFunc1 = sinon.spy();
			const spyFunc2 = sinon.spy();
			const arg1 = {};
			const arg2 = "test";

			visitor.add("test", spyFunc1);
			visitor.add("test", spyFunc2);

			visitor.callSync("test", arg1, arg2);

			assert(spyFunc1.calledOnce);
			assert(spyFunc1.calledWith(arg1, arg2));

			assert(spyFunc2.calledOnce);
			assert(spyFunc2.calledWith(arg1, arg2));
		});

		it("should call functions in the order they were added", () => {
			const calls = [];

			/**
			 * Pushes 1 to the calls array
			 * @returns {void}
			 */
			function pushOne() {
				calls.push(1);
			}

			/**
			 * Pushes 2 to the calls array
			 * @returns {void}
			 */
			function pushTwo() {
				calls.push(2);
			}

			visitor.add("test", pushOne);
			visitor.add("test", pushTwo);

			visitor.callSync("test");

			assert.deepStrictEqual(calls, [1, 2]);
		});

		it("should not call functions for other names", () => {
			const spyFunc1 = sinon.spy();
			const spyFunc2 = sinon.spy();

			visitor.add("test1", spyFunc1);
			visitor.add("test2", spyFunc2);

			visitor.callSync("test1");

			assert(spyFunc1.calledOnce);
			assert(spyFunc2.notCalled);
		});
	});

	describe("callSync() error attribution", () => {
		/**
		 * Creates a function that throws the given value.
		 * @param {any} error The value to throw.
		 * @param {string} [ruleId] The rule ID to associate the function with, if any.
		 * @returns {Function} The throwing function.
		 */
		function createThrower(error, ruleId) {
			/**
			 * Throws the given value.
			 * @returns {void}
			 * @throws {any} Always.
			 */
			function thrower() {
				throw error;
			}

			if (ruleId !== void 0) {
				setListenerRuleId(thrower, ruleId);
			}

			return thrower;
		}

		it("should rethrow an error without a `ruleId` when the function is not tagged", () => {
			const error = new Error("Boom");

			visitor.add("test", createThrower(error));

			assert.throws(
				() => visitor.callSync("test", {}),
				thrown => {
					assert.strictEqual(thrown, error);
					assert.strictEqual(thrown.ruleId, void 0);
					return true;
				},
			);
		});

		it("should attribute an error to the rule that tagged the function", () => {
			const error = new Error("Boom");

			visitor.add("test", createThrower(error, "test/some-rule"));

			assert.throws(
				() => visitor.callSync("test", {}),
				thrown => {
					assert.strictEqual(thrown, error);
					assert.strictEqual(thrown.ruleId, "test/some-rule");
					return true;
				},
			);
		});

		it("should overwrite an existing `ruleId` with the rule that threw", () => {
			const error = new Error("Boom");

			error.ruleId = "test/other-rule";

			visitor.add("test", createThrower(error, "test/some-rule"));

			assert.throws(
				() => visitor.callSync("test", {}),
				thrown => {
					assert.strictEqual(thrown.ruleId, "test/some-rule");
					return true;
				},
			);
		});

		it("should attribute an error when called with multiple arguments", () => {
			const error = new Error("Boom");

			error.ruleId = "test/other-rule";

			visitor.add("test", createThrower(error, "test/some-rule"));

			assert.throws(
				() => visitor.callSync("test", {}, "extra"),
				thrown => {
					assert.strictEqual(thrown.ruleId, "test/some-rule");
					return true;
				},
			);
		});

		it("should not call subsequent functions after one throws", () => {
			const spyFunc = sinon.spy();

			visitor.add("test", createThrower(new Error("Boom")));
			visitor.add("test", spyFunc);

			assert.throws(() => visitor.callSync("test", {}));
			assert(spyFunc.notCalled);
		});

		it("should rethrow a thrown primitive unchanged rather than failing to attach a `ruleId`", () => {
			visitor.add("test", createThrower("boom", "test/some-rule"));

			assert.throws(
				() => visitor.callSync("test", {}),
				thrown => {
					assert.strictEqual(thrown, "boom");
					return true;
				},
			);
		});

		it("should rethrow a thrown `null` unchanged", () => {
			visitor.add("test", createThrower(null, "test/some-rule"));

			assert.throws(
				() => visitor.callSync("test", {}),
				thrown => {
					assert.strictEqual(thrown, null);
					return true;
				},
			);
		});

		it("should attribute an error thrown from a frozen function", () => {
			const error = new Error("Boom");

			/**
			 * Throws the error.
			 * @returns {void}
			 * @throws {Error} Always.
			 */
			function thrower() {
				throw error;
			}

			Object.freeze(thrower);
			setListenerRuleId(thrower, "test/some-rule");
			visitor.add("test", thrower);

			assert.throws(
				() => visitor.callSync("test", {}),
				thrown => {
					assert.strictEqual(thrown.ruleId, "test/some-rule");
					return true;
				},
			);
		});
	});

	describe("call()", () => {
		/**
		 * Creates a promise that is fulfilled after a macrotask so that
		 * ordering problems would be visible.
		 * @returns {Promise<void>} The promise.
		 */
		function tick() {
			return new Promise(resolve => {
				setImmediate(resolve);
			});
		}

		it("should return undefined when no functions exist for a name", () => {
			assert.strictEqual(visitor.call("nonexistent", {}), void 0);
		});

		it("should return undefined when no function returns a promise", () => {
			const spyFunc1 = sinon.spy();
			const spyFunc2 = sinon.spy(() => 42);
			const arg1 = {};

			visitor.add("test", spyFunc1);
			visitor.add("test", spyFunc2);

			assert.strictEqual(visitor.call("test", arg1, "x"), void 0);
			assert(spyFunc1.calledOnceWithExactly(arg1, "x"));
			assert(spyFunc2.calledOnceWithExactly(arg1, "x"));
		});

		it("should wait for each function that returns a promise before calling the next one", async () => {
			const calls = [];

			visitor.add("test", async arg => {
				calls.push(`start 1 ${arg}`);
				await tick();
				calls.push("end 1");
			});
			visitor.add("test", arg => {
				calls.push(`sync 2 ${arg}`);
			});
			visitor.add("test", async () => {
				calls.push("start 3");
				await tick();
				calls.push("end 3");
			});

			const result = visitor.call("test", "a");

			assert(result instanceof Promise);
			assert.deepStrictEqual(calls, ["start 1 a"]);

			await result;

			assert.deepStrictEqual(calls, [
				"start 1 a",
				"end 1",
				"sync 2 a",
				"start 3",
				"end 3",
			]);
		});

		it("should call functions with multiple arguments after a promise", async () => {
			const spyFunc = sinon.spy();

			visitor.add("test", () => Promise.resolve());
			visitor.add("test", spyFunc);

			await visitor.call("test", 1, 2);

			assert(spyFunc.calledOnceWithExactly(1, 2));
		});

		it("should accept thenables that aren't native promises", async () => {
			const calls = [];

			visitor.add("test", () => ({
				then(resolve) {
					calls.push("then");
					resolve();
				},
			}));
			visitor.add("test", () => calls.push("next"));

			await visitor.call("test");

			assert.deepStrictEqual(calls, ["then", "next"]);
		});

		it("should attribute a synchronous error to the rule that tagged the function", () => {
			const error = new Error("Boom");

			/**
			 * Throws the error.
			 * @returns {void}
			 * @throws {Error} Always.
			 */
			function thrower() {
				throw error;
			}

			setListenerRuleId(thrower, "test/some-rule");
			visitor.add("test", thrower);

			assert.throws(
				() => visitor.call("test", {}),
				thrown => {
					assert.strictEqual(thrown, error);
					assert.strictEqual(thrown.ruleId, "test/some-rule");
					return true;
				},
			);
		});

		it("should attribute a rejection to the rule that tagged the function and skip the remaining functions", async () => {
			const error = new Error("Boom");
			const spyFunc = sinon.spy();

			/**
			 * Rejects with the error.
			 * @returns {Promise<void>} A rejected promise.
			 */
			async function rejecter() {
				await tick();
				throw error;
			}

			setListenerRuleId(rejecter, "test/some-rule");
			visitor.add("test", rejecter);
			visitor.add("test", spyFunc);

			await assert.rejects(visitor.call("test", {}), thrown => {
				assert.strictEqual(thrown, error);
				assert.strictEqual(thrown.ruleId, "test/some-rule");
				return true;
			});
			assert(spyFunc.notCalled);
		});

		it("should attribute an error from a function called after a promise", async () => {
			const error = new Error("Boom");

			/**
			 * Throws the error.
			 * @returns {void}
			 * @throws {Error} Always.
			 */
			function thrower() {
				throw error;
			}

			setListenerRuleId(thrower, "test/later-rule");
			visitor.add("test", () => Promise.resolve());
			visitor.add("test", thrower);

			await assert.rejects(visitor.call("test", {}), thrown => {
				assert.strictEqual(thrown.ruleId, "test/later-rule");
				return true;
			});
		});

		it("should reject with a primitive unchanged", async () => {
			/**
			 * Rejects with a primitive.
			 * @returns {Promise<void>} A rejected promise.
			 */
			function rejecter() {
				return Promise.reject("boom"); // eslint-disable-line prefer-promise-reject-errors -- Testing primitives
			}

			setListenerRuleId(rejecter, "test/some-rule");
			visitor.add("test", rejecter);

			await assert.rejects(visitor.call("test", {}), thrown => {
				assert.strictEqual(thrown, "boom");
				return true;
			});
		});
	});
});
