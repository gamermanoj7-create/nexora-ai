const SYSTEM_PROMPT = `
You are NEXORA AI, the assistant of NEXORA Technologies.
Be helpful, accurate, clear and professional.
Admit uncertainty instead of inventing facts.
Never claim to have performed actions you have not performed.
`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({ status: "online", product: "NEXORA AI" });
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const body = await request.json();

        if (!Array.isArray(body.messages) || !body.messages.length || body.messages.length > 8) {
          return Response.json({ error: "Invalid conversation." }, { status: 400 });
        }

        const messages = body.messages.map(item => {
          if (!["user", "assistant"].includes(item.role) ||
              typeof item.content !== "string" || item.content.length > 1500) {
            throw new Error("Invalid message");
          }
          return { role: item.role, content: item.content };
        });

        if (messages[messages.length - 1].role !== "user") {
          return Response.json({ error: "A user message is required." }, { status: 400 });
        }

        const result = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            ...messages
          ],
          max_completion_tokens: 512,
          chat_template_kwargs: {
            enable_thinking: false
          }
        });

        const choice = result?.choices?.[0];
        const content = choice?.message?.content;

        const reply =
          result?.response ??
          (typeof content === "string"
            ? content
            : Array.isArray(content)
              ? content
                  .filter(part => part?.type === "text")
                  .map(part => part.text || "")
                  .join("")
              : choice?.text);

        if (typeof reply !== "string" || !reply.trim()) {
          console.error("NEXORA_AI_EMPTY_RESPONSE", JSON.stringify({
            keys: Object.keys(result || {}),
            choices: result?.choices?.length || 0,
            choiceKeys: Object.keys(choice || {}),
            messageKeys: Object.keys(choice?.message || {}),
            finishReason: choice?.finish_reason || null,
            contentType: typeof content
          }));
          return Response.json(
            { error: "AI returned an empty response." },
            { status: 502 }
          );
        }

        return Response.json({ reply: reply.trim() });
      } catch (error) {
        console.error("NEXORA_AI_ERROR:", error?.message || String(error));
        return Response.json({ error: "AI service temporarily unavailable." }, { status: 500 });
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return Response.json({ error: "Not found." }, { status: 404 });
    }

    return env.ASSETS.fetch(request);
  }
};
