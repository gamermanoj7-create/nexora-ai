import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../src/brain.js", import.meta.url),
  "utf8"
);

const brain = await import(
  "data:text/javascript;base64," +
  Buffer.from(source).toString("base64")
);

const { analyzeBrainTask, routeBrainTask } = brain;

test("English coding prompt routes correctly", () => {
  assert.equal(analyzeBrainTask("Fix this JavaScript bug").mode, "coding");
});

test("Bengali coding prompt routes correctly", () => {
  assert.equal(
    analyzeBrainTask("আমার ওয়েবসাইটের বাগ ঠিক করো").mode,
    "coding"
  );
});

test("Business prompt routes correctly", () => {
  assert.equal(
    analyzeBrainTask("How can I increase business revenue?").mode,
    "business"
  );
});

test("Research prompt routes correctly", () => {
  assert.equal(analyzeBrainTask("Research latest AI tools").mode, "research");
});

test("Sales prompt routes correctly", () => {
  assert.equal(
    analyzeBrainTask("I need lead generation for my agency").mode,
    "sales"
  );
});

test("Personal assistant prompt routes correctly", () => {
  assert.equal(
    analyzeBrainTask("Help me organize my daily plan").mode,
    "personal"
  );
});

test("Creative prompt routes correctly", () => {
  assert.equal(analyzeBrainTask("Write a poem").mode, "creative");
});

test("Debug intent is detected", () => {
  assert.equal(analyzeBrainTask("Fix this error").intent, "debug");
});

test("Compare intent is detected", () => {
  assert.equal(
    analyzeBrainTask("Compare React vs Vue").intent,
    "compare"
  );
});

test("Planning intent is detected", () => {
  assert.equal(
    analyzeBrainTask("Plan a roadmap step by step").intent,
    "plan"
  );
});

test("Explain intent is detected", () => {
  assert.equal(
    analyzeBrainTask("Explain how this works").intent,
    "explain"
  );
});

test("Complex task is detected", () => {
  assert.equal(
    analyzeBrainTask(
      "Build a complete system with automation and integration step by step"
    ).complexity,
    "complex"
  );
});

test("Research task is at least medium complexity", () => {
  assert.equal(
    analyzeBrainTask("Research latest AI tools").complexity,
    "medium"
  );
});

test("Web Search is selected only when explicitly enabled", () => {
  const result = analyzeBrainTask("Research AI", { searchEnabled: true });
  assert.deepEqual(result.selectedTools, ["web_search"]);
  assert.equal(result.toolStatus, "enabled");
});

test("Web Search remains disabled by default", () => {
  const result = analyzeBrainTask("Explain AI");
  assert.deepEqual(result.selectedTools, []);
  assert.equal(result.toolStatus, "not_enabled");
});

test("Truthy non-boolean search option does not enable search", () => {
  assert.deepEqual(
    analyzeBrainTask("Research AI", { searchEnabled: "true" }).selectedTools,
    []
  );
});

test("Task plan is returned as an array", () => {
  const result = analyzeBrainTask("Fix this JavaScript bug");
  assert.ok(Array.isArray(result.plan));
  assert.ok(result.plan.length >= 2);
});

test("Empty prompt safely uses general mode", () => {
  const result = analyzeBrainTask("");
  assert.equal(result.mode, "general");
  assert.equal(result.confidence, 0);
});

test("Non-string prompt safely uses general mode", () => {
  assert.equal(analyzeBrainTask(null).mode, "general");
});

test("Legacy API keeps exactly its original three fields", () => {
  const result = routeBrainTask("Write JavaScript code");
  assert.deepEqual(
    Object.keys(result).sort(),
    ["instruction", "mode", "task"]
  );
  assert.equal(result.mode, "coding");
});
