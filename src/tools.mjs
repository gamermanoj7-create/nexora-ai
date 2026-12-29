const TOOL_REGISTRY = Object.freeze({
  web_search: Object.freeze({
    name: "web_search",
    description: "Search the web using Tavily",
    requiresUserOptIn: true,
    maxAttempts: 2
  })
});

function toolError(message, status = 503, attempts = 0) {
  const error = new Error(message);
  error.status = status;
  error.attempts = attempts;
  error.publicMessage = message;
  return error;
}

function normalizeResults(data) {
  if (!Array.isArray(data?.results)) return [];

  return data.results.slice(0, 5).map(item => {
    if (!item || typeof item !== "object") return null;

    let url;
    try {
      url = new URL(String(item.url || ""));
    } catch {
      return null;
    }

    if (!["https:", "http:"].includes(url.protocol)) return null;

    return {
      title: String(item.title || "Web source").slice(0, 200),
      url: url.href,
      content: String(item.content || "").slice(0, 1200)
    };
  }).filter(Boolean);
}

export function listAvailableTools() {
  return Object.values(TOOL_REGISTRY).map(tool => ({
    name: tool.name,
    description: tool.description,
    requiresUserOptIn: tool.requiresUserOptIn
  }));
}

export async function executeTool(name, input, env, options = {}) {
  const tool = TOOL_REGISTRY[name];

  if (!tool) {
    throw toolError("Requested tool is not available.", 400);
  }

  if (tool.requiresUserOptIn && options.userOptIn !== true) {
    throw toolError("Explicit user permission is required.", 403);
  }

  if (name !== "web_search") {
    throw toolError("Tool execution is not implemented.", 501);
  }

  const query = typeof input?.query === "string"
    ? input.query.trim().slice(0, 500)
    : "";

  if (!query) {
    throw toolError("A valid search query is required.", 400);
  }

  if (!env?.TAVILY_API_KEY) {
    throw toolError(
      "Web Search is not configured. Add the TAVILY_API_KEY secret.",
      503
    );
  }

  const fetchImpl = options.fetchImpl || fetch;
  let lastError;

  for (let attempt = 1; attempt <= tool.maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
      ? options.timeoutMs
      : 12000;
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl("https://api.tavily.com/search", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.TAVILY_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          query,
          search_depth: "basic",
          max_results: 5,
          include_answer: false,
          include_raw_content: false
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;

        if (retryable && attempt < tool.maxAttempts) {
          lastError = toolError(
            "Web Search is temporarily unavailable.",
            503,
            attempt
          );
          continue;
        }

        throw toolError(
          "Web Search is temporarily unavailable. Please try again.",
          503,
          attempt
        );
      }

      let data;
      try {
        data = await response.json();
      } catch {
        throw toolError("Web Search returned an invalid response.", 502, attempt);
      }

      return {
        tool: name,
        status: "completed",
        attempts: attempt,
        results: normalizeResults(data)
      };
    } catch (error) {
      if (error.status) throw error;

      lastError = toolError(
        "Web Search is temporarily unavailable. Please try again.",
        503,
        attempt
      );

      if (attempt === tool.maxAttempts) {
        lastError.attempts = attempt;
        throw lastError;
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError || toolError("Web Search failed.", 503);
}
