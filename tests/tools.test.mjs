import test from "node:test";
import assert from "node:assert/strict";
import { executeTool, listAvailableTools } from "../src/tools.mjs";

const env = { TAVILY_API_KEY: "test-key" };

function okResponse(results = []) {
  return new Response(JSON.stringify({ results }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });
}

test("Only implemented tools are listed", () => {
  assert.deepEqual(
    listAvailableTools().map(tool => tool.name),
    ["web_search"]
  );
});

test("Unknown tools are rejected", async () => {
  await assert.rejects(
    executeTool("code_runner", {}, env),
    /not available/
  );
});

test("Search requires explicit user opt-in", async () => {
  await assert.rejects(
    executeTool("web_search", { query: "AI" }, env),
    /permission is required/
  );
});

test("Search query is required", async () => {
  await assert.rejects(
    executeTool("web_search", { query: " " }, env, { userOptIn: true }),
    /valid search query/
  );
});

test("Missing API key fails safely", async () => {
  await assert.rejects(
    executeTool("web_search", { query: "AI" }, {}, { userOptIn: true }),
    /not configured/
  );
});

test("Search returns sanitized results", async () => {
  const result = await executeTool(
    "web_search",
    { query: "AI tools" },
    env,
    {
      userOptIn: true,
      fetchImpl: async () => okResponse([
        { title: "Example", url: "https://example.com", content: "Evidence" },
        { title: "Bad URL", url: "javascript:alert(1)", content: "Ignore" },
        { title: "No URL", content: "Ignore" }
      ])
    }
  );

  assert.equal(result.status, "completed");
  assert.equal(result.attempts, 1);
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].url, "https://example.com/");
});

test("Temporary server error retries once", async () => {
  let calls = 0;

  const result = await executeTool(
    "web_search",
    { query: "AI" },
    env,
    {
      userOptIn: true,
      fetchImpl: async () => {
        calls++;
        return calls === 1
          ? new Response("temporary error", { status: 503 })
          : okResponse([]);
      }
    }
  );

  assert.equal(calls, 2);
  assert.equal(result.attempts, 2);
  assert.equal(result.status, "completed");
});

test("Permanent client error does not retry", async () => {
  let calls = 0;

  await assert.rejects(
    executeTool(
      "web_search",
      { query: "AI" },
      env,
      {
        userOptIn: true,
        fetchImpl: async () => {
          calls++;
          return new Response("bad request", { status: 400 });
        }
      }
    ),
    /temporarily unavailable/
  );

  assert.equal(calls, 1);
});

test("Network failure retries only within the attempt limit", async () => {
  let calls = 0;

  await assert.rejects(
    executeTool(
      "web_search",
      { query: "AI" },
      env,
      {
        userOptIn: true,
        fetchImpl: async () => {
          calls++;
          throw new Error("network down");
        }
      }
    ),
    error => error.attempts === 2
  );

  assert.equal(calls, 2);
});

test("Empty search results remain a completed execution", async () => {
  const result = await executeTool(
    "web_search",
    { query: "AI" },
    env,
    { userOptIn: true, fetchImpl: async () => okResponse([]) }
  );

  assert.equal(result.status, "completed");
  assert.deepEqual(result.results, []);
});

test("Request timeout aborts and retries only within the attempt limit", async () => {
  let calls = 0;

  await assert.rejects(
    executeTool(
      "web_search",
      { query: "AI" },
      env,
      {
        userOptIn: true,
        timeoutMs: 10,
        fetchImpl: async (_url, options) => {
          calls++;
          return new Promise((resolve, reject) => {
            if (options.signal.aborted) {
              const error = new Error("aborted");
              error.name = "AbortError";
              reject(error);
              return;
            }

            options.signal.addEventListener("abort", () => {
              const error = new Error("aborted");
              error.name = "AbortError";
              reject(error);
            }, { once: true });
          });
        }
      }
    ),
    error => error.attempts === 2
  );

  assert.equal(calls, 2);
});

test("Malformed JSON response fails safely without retry", async () => {
  let calls = 0;

  await assert.rejects(
    executeTool(
      "web_search",
      { query: "AI" },
      env,
      {
        userOptIn: true,
        fetchImpl: async () => {
          calls++;
          return new Response("{invalid json", {
            status: 200,
            headers: { "Content-Type": "application/json" }
          });
        }
      }
    ),
    error => error.status === 502 && error.attempts === 1
  );

  assert.equal(calls, 1);
});
