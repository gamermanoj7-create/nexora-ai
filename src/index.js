const SYSTEM_PROMPT = `
You are NEXORA AI, the assistant of NEXORA Technologies.
Be helpful, accurate, clear and professional.
Admit uncertainty instead of inventing facts.
Never claim to have performed actions you have not performed.
`;

const FREE_DAILY_LIMIT = 20;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

function todayIndia() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

async function authenticate(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (!token || !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
    return null;
  }

  const response = await fetch(
    `${env.SUPABASE_URL}/auth/v1/user`,
    {
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`
      }
    }
  );

  if (!response.ok) return null;

  const user = await response.json();
  if (!user?.id || !user?.email) return null;

  await env.DB.prepare(`
    INSERT INTO users (id, email, password_hash, plan)
    VALUES (?, ?, '', 'free')
    ON CONFLICT(id) DO UPDATE SET email = excluded.email
  `).bind(user.id, user.email).run();

  return { id: user.id, email: user.email };
}

async function requireUser(request, env) {
  const user = await authenticate(request, env);
  return user || null;
}

async function handleChat(request, env, user) {
  const body = await request.json();
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const conversationId = String(body.conversationId || "");
  const title = String(body.title || "New Conversation").slice(0, 120);
  const regenerate = body.regenerate === true;

  if (!prompt || prompt.length > 1500 || !conversationId || conversationId.length > 100) {
    return json({ error: "Invalid message." }, 400);
  }

  let conversation = await env.DB.prepare(`
    SELECT id FROM conversations WHERE id = ? AND user_id = ?
  `).bind(conversationId, user.id).first();

  if (!conversation) {
    await env.DB.prepare(`
      INSERT INTO conversations (id, user_id, title)
      VALUES (?, ?, ?)
    `).bind(conversationId, user.id, title).run();
  } else {
    await env.DB.prepare(`
      UPDATE conversations SET title = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND user_id = ?
    `).bind(title, conversationId, user.id).run();
  }

  const usageDate = todayIndia();

  const reservation = await env.DB.prepare(`
    INSERT INTO usage (id, user_id, usage_date, request_count)
    VALUES (?, ?, ?, 1)
    ON CONFLICT(user_id, usage_date)
    DO UPDATE SET request_count = request_count + 1
    WHERE request_count < ?
    RETURNING request_count
  `).bind(crypto.randomUUID(), user.id, usageDate, FREE_DAILY_LIMIT).first();

  if (!reservation) {
    return json({
      error: "Daily free limit reached. You have used all 20 messages for today.",
      limit: FREE_DAILY_LIMIT
    }, 429);
  }

  try {
    const history = await env.DB.prepare(`
      SELECT role, content FROM messages
      WHERE conversation_id = ?
      ORDER BY rowid DESC LIMIT 8
    `).bind(conversationId).all();

    const previous = (history.results || []).reverse().map(item => ({
      role: item.role,
      content: item.content
    }));

    let messages;

    if (regenerate) {
      // Regenerate from the last user message, without the old AI reply.
      const context = previous.at(-1)?.role === "assistant"
        ? previous.slice(0, -1)
        : previous;

      if (context.at(-1)?.role !== "user") {
        await env.DB.prepare(`
          UPDATE usage SET request_count = MAX(0, request_count - 1)
          WHERE user_id = ? AND usage_date = ?
        `).bind(user.id, usageDate).run();

        return json({ error: "No recent user message to regenerate." }, 400);
      }

      messages = context.slice(-8);
    } else {
      messages = [...previous, { role: "user", content: prompt }].slice(-8);
    }

    const result = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...messages
      ],
      max_completion_tokens: 512,
      chat_template_kwargs: { enable_thinking: false }
    });

    const choice = result?.choices?.[0];
    const content = choice?.message?.content;
    const reply = result?.response ??
      (typeof content === "string"
        ? content
        : Array.isArray(content)
          ? content.filter(p => p?.type === "text").map(p => p.text || "").join("")
          : choice?.text);

    if (typeof reply !== "string" || !reply.trim()) {
      throw new Error("AI returned an empty response.");
    }

    const statements = [];

    if (regenerate) {
      // Replace the old reply only after AI generation succeeds.
      statements.push(env.DB.prepare(`
        DELETE FROM messages
        WHERE id = (
          SELECT id FROM messages
          WHERE conversation_id = ?
          ORDER BY rowid DESC LIMIT 1
        )
        AND role = 'assistant'
      `).bind(conversationId));
    } else {
      statements.push(env.DB.prepare(`
        INSERT INTO messages (id, conversation_id, role, content)
        VALUES (?, ?, 'user', ?)
      `).bind(crypto.randomUUID(), conversationId, prompt));
    }

    statements.push(env.DB.prepare(`
      INSERT INTO messages (id, conversation_id, role, content)
      VALUES (?, ?, 'assistant', ?)
    `).bind(crypto.randomUUID(), conversationId, reply.trim()));

    await env.DB.prepare(`
      UPDATE conversations SET updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND user_id = ?
    `).bind(conversationId, user.id).run();

    // D1 batch keeps message replacement/insertion transactional.
    await env.DB.batch(statements);

    return json({
      reply: reply.trim(),
      usage: reservation.request_count,
      limit: FREE_DAILY_LIMIT
    });
  } catch (error) {
    try {
      await env.DB.prepare(`
        UPDATE usage SET request_count = MAX(0, request_count - 1)
        WHERE user_id = ? AND usage_date = ?
      `).bind(user.id, usageDate).run();
    } catch (refundError) {
      console.error("NEXORA_QUOTA_REFUND_ERROR:", refundError?.message || String(refundError));
    }

    console.error("NEXORA_AI_ERROR:", error?.message || String(error));
    return json({ error: "AI service temporarily unavailable." }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/api/health") {
      return json({ status: "online", product: "NEXORA AI" });
    }

    if (path === "/api/config") {
      if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
        return json({ error: "Authentication configuration missing." }, 503);
      }
      return json({
        supabaseUrl: env.SUPABASE_URL,
        supabaseKey: env.SUPABASE_PUBLISHABLE_KEY
      });
    }

    if (!path.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    if (path === "/api/chat" && request.method === "POST") {
      try {
        const user = await requireUser(request, env);
        if (!user) return json({ error: "Please sign in to continue." }, 401);
        return await handleChat(request, env, user);
      } catch (error) {
        console.error("NEXORA_CHAT_ERROR:", error?.message || String(error));
        return json({ error: "Unable to process your message." }, 500);
      }
    }

    if (path === "/api/me" && request.method === "GET") {
      const user = await requireUser(request, env);
      if (!user) return json({ error: "Unauthorized." }, 401);

      const usage = await env.DB.prepare(`
        SELECT request_count FROM usage
        WHERE user_id = ? AND usage_date = ?
      `).bind(user.id, todayIndia()).first();

      return json({
        user,
        plan: "free",
        used: usage?.request_count || 0,
        limit: FREE_DAILY_LIMIT
      });
    }

    if (path === "/api/conversations" && request.method === "GET") {
      const user = await requireUser(request, env);
      if (!user) return json({ error: "Unauthorized." }, 401);

      const result = await env.DB.prepare(`
        SELECT id, title, created_at AS createdAt, updated_at AS updatedAt
        FROM conversations WHERE user_id = ?
        ORDER BY updated_at DESC LIMIT 100
      `).bind(user.id).all();

      return json({ conversations: result.results || [] });
    }

    const conversationMatch = path.match(/^\/api\/conversations\/([^/]+)$/);

    if (conversationMatch) {
      const user = await requireUser(request, env);
      if (!user) return json({ error: "Unauthorized." }, 401);

      const id = decodeURIComponent(conversationMatch[1]);
      const conversation = await env.DB.prepare(`
        SELECT id, title, created_at AS createdAt, updated_at AS updatedAt
        FROM conversations WHERE id = ? AND user_id = ?
      `).bind(id, user.id).first();

      if (!conversation) return json({ error: "Conversation not found." }, 404);

      if (request.method === "DELETE") {
        await env.DB.prepare(`
          DELETE FROM conversations WHERE id = ? AND user_id = ?
        `).bind(id, user.id).run();
        return json({ success: true });
      }

      if (request.method === "GET") {
        const result = await env.DB.prepare(`
          SELECT role, content, created_at AS createdAt
          FROM messages WHERE conversation_id = ?
          ORDER BY created_at ASC, rowid ASC
        `).bind(id).all();

        return json({
          conversation,
          messages: result.results || []
        });
      }
    }

    return json({ error: "Not found." }, 404);
  }
};
