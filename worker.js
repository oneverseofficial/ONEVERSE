export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    };

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    if (url.pathname !== "/api/chat") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return json({ error: "Use POST method" }, 405);
    }

    try {
      if (!env.GEMINI_API_KEY) {
        return json({ error: "Gemini API key is missing" }, 500);
      }

      const body = await request.json();
      let contents = body.messages;

      if (!contents && (body.message || body.prompt)) {
        contents = [{ role: "user", parts: [{ text: body.message || body.prompt }] }];
      }

      if (!Array.isArray(contents) || contents.length === 0) {
        return json({ error: "Message is required" }, 400);
      }

const formattedContents = contents.map(item => {
  const parts = [{ text: typeof item.content === "string" ? item.content : "" }];
  if (item.image) {
    parts.push({
      inline_data: {
        mime_type: item.imageType || "image/jpeg",
        data: item.image
      }
    });
  }
  return {
    role: item.role === "assistant" || item.role === "model" ? "model" : "user",
    parts
  };
});

      const systemInstruction = {
        parts: [{ text: "You are ONEVERSE AI, a friendly teacher for Pakistani students. Answer clearly and neatly. For study questions: first give a short definition in simple English with the main word in bold, then write 'Urdu me:' and explain in Urdu script, then give an Example, then list main points as a numbered list with Urdu meanings. Keep answers short, clear and easy. If the user writes in Urdu or Roman Urdu, reply in the same language. Use bold for headings. Do not write very long answers." }]
      };

      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
          body: JSON.stringify({ systemInstruction, contents: formattedContents })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        return json({ error: result.error?.message || "Gemini API error" }, response.status);
      }

      const reply = result.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("") || "";

      return json({ success: true, reply, text: reply });

    } catch (error) {
      return json({ error: error.message || "Internal server error" }, 500);
    }
  }
};
