/**
 * @fileoverview Tests for CollectedSteps.
 * @author Nicholas C. Zakas
 */
"use strict";

//------------------------------------------------------------------------------
// Requirements
//------------------------------------------------------------------------------

const assert = require("chai").assert,
	sinon = require("sinon"),
	{ CollectedSteps } = require("../../../lib/linter/collected-steps");

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

/**
 * Replays collected steps and records the callback methods that are called.
 * @param {CollectedSteps} steps The steps to replay.
 * @returns {Array<Array<any>>} The method name and arguments of each call.
 */
function replay(steps) {
	const log = [];

	steps.walk({
		enter: (node, parent) => log.push(["enter", node, parent]),
		exit: (node, parent) => log.push(["exit", node, parent]),
		call: (name, args) => log.push(["call", name, args]),
	});

	return log;
}

//------------------------------------------------------------------------------
// Tests
//------------------------------------------------------------------------------

describe("CollectedSteps", () => {
	const child = { type: "Identifier" };
	const root = { type: "Program", body: [child] };

	describe("new CollectedSteps()", () => {
		it("should walk the source code once, when created", () => {
			const sourceCode = { walk: sinon.spy() };
			const steps = new CollectedSteps(sourceCode);

			sinon.assert.calledOnce(sourceCode.walk);

			replay(steps);
			replay(steps);

			sinon.assert.calledOnce(sourceCode.walk);
		});

		it("should call walk() as a method of the source code", () => {
			const sourceCode = { walk: sinon.spy() };

			assert.instanceOf(new CollectedSteps(sourceCode), CollectedSteps);
			sinon.assert.calledOn(sourceCode.walk, sourceCode);
		});

		it("should propagate errors thrown by the source code", () => {
			const error = new Error("oops");

			assert.throws(
				() =>
					new CollectedSteps({
						walk() {
							throw error;
						},
					}),
				error,
			);
		});
	});

	describe("walk()", () => {
		it("should replay steps in the order they were collected", () => {
			const steps = new CollectedSteps({
				walk(callback) {
					callback.call("start", ["a", "b"]);
					callback.enter(root);
					callback.enter(child);
					callback.exit(child);
					callback.exit(root);
					callback.call("end", []);
				},
			});

			assert.deepStrictEqual(replay(steps), [
				["call", "start", ["a", "b"]],
				["enter", root, void 0],
				["enter", child, void 0],
				["exit", child, void 0],
				["exit", root, void 0],
				["call", "end", []],
			]);
		});

		it("should replay the same nodes and argument arrays without copying them", () => {
			const args = [child];
			const steps = new CollectedSteps({
				walk(callback) {
					callback.enter(root);
					callback.call("custom", args);
				},
			});
			const log = replay(steps);

			assert.strictEqual(log[0][1], root);
			assert.strictEqual(log[1][2], args);
		});

		it("should replay parents only for the visits that provided them", () => {
			const steps = new CollectedSteps({
				walk(callback) {
					callback.enter(root);
					callback.call("custom", ["a"]);
					callback.enter(child, root);
					callback.exit(child, root);
					callback.exit(root);
				},
			});
			const log = replay(steps);

			assert.deepStrictEqual(log, [
				["enter", root, void 0],
				["call", "custom", ["a"]],
				["enter", child, root],
				["exit", child, root],
				["exit", root, void 0],
			]);
			assert.strictEqual(log[2][2], root);
		});

		it("should replay calls without arguments", () => {
			const steps = new CollectedSteps({
				walk(callback) {
					callback.call("custom");
				},
			});

			assert.deepStrictEqual(replay(steps), [["call", "custom", void 0]]);
		});

		it("should replay the same steps each time", () => {
			const steps = new CollectedSteps({
				walk(callback) {
					callback.enter(root);
					callback.enter(child, root);
					callback.exit(child, root);
					callback.exit(root);
				},
			});
			const first = replay(steps);

			assert.lengthOf(first, 4);
			assert.deepStrictEqual(replay(steps), first);
		});

		it("should not call any methods when no steps were collected", () => {
			assert.deepStrictEqual(
				replay(new CollectedSteps({ walk() {} })),
				[],
			);
		});

		it("should stop replaying when a callback method throws", () => {
			const error = new Error("oops");
			const exit = sinon.spy();
			const steps = new CollectedSteps({
				walk(callback) {
					callback.enter(root);
					callback.exit(root);
				},
			});

			assert.throws(
				() =>
					steps.walk({
						enter() {
							throw error;
						},
						exit,
						call() {},
					}),
				error,
			);
			sinon.assert.notCalled(exit);
		});
	});
});
