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

test("Complex tasks use plan-execute-verify orchestration", () => {
  const result = analyzeBrainTask(
    "Build a complete system with automation and integration step by step"
  );
  assert.equal(result.orchestration.strategy, "plan_execute_verify");
  assert.deepEqual(result.orchestration.executionSteps, result.plan);
});

test("Simple tasks use guided response orchestration", () => {
  assert.equal(
    analyzeBrainTask("Hello").orchestration.strategy,
    "guided_response"
  );
});

test("Verification checklist adapts to coding tasks", () => {
  const result = analyzeBrainTask("Debug this JavaScript error");
  assert.ok(
    result.orchestration.verificationChecklist.some(item =>
      item.includes("syntax")
    )
  );
});

test("Search tool remains opt-in in orchestration policy", () => {
  const result = analyzeBrainTask("Research current AI tools");
  assert.deepEqual(result.orchestration.toolPolicy.availableTools, ["web_search"]);
  assert.deepEqual(result.orchestration.toolPolicy.selectedTools, []);
  assert.equal(result.orchestration.toolPolicy.explicitUserOptInRequired, true);
});

test("Enabled search has an explicit recovery strategy", () => {
  const result = analyzeBrainTask("Research current AI tools", {
    searchEnabled: true
  });
  assert.deepEqual(result.orchestration.toolPolicy.selectedTools, ["web_search"]);
  assert.match(result.orchestration.recoveryStrategy, /fails/i);
});

test("Insufficient context has a focused clarification recovery path", () => {
  const result = analyzeBrainTask("Help me");
  assert.match(result.orchestration.recoveryStrategy, /one focused question/i);
});

test("Orchestration instruction forbids exposing private reasoning", () => {
  const result = analyzeBrainTask("Explain this concept");
  assert.match(result.instruction, /Do not reveal private chain-of-thought/i);
});
