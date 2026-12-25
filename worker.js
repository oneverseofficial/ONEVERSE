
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
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    if (url.pathname === "/" && request.method === "GET") {
      return json({
        name: "ONEVERSE AI",
        status: "online",
        endpoint: "/api/chat"
      });
    }

    if (url.pathname !== "/api/chat") {
      return json({ error: "Endpoint not found" }, 404);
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
        contents = [{
          role: "user",
          parts: [{ text: body.message || body.prompt }]
        }];
      }

      if (!Array.isArray(contents) || contents.length === 0) {
        return json({ error: "Message is required" }, 400);
      }

      const formattedContents = contents.map(item => ({
        role: item.role === "assistant" || item.role === "model"
          ? "model"
          : "user",
        parts: [{
          text: typeof item.content === "string"
            ? item.content
            : item.parts?.[0]?.text || item.text || ""
        }]
      }));

      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            contents: formattedContents
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        return json({
          error: result.error?.message || "Gemini API error"
        }, response.status);
      }

      const reply =
        result.candidates?.[0]?.content?.parts
          ?.map(part => part.text || "")
          .join("") || "";

      return json({
        success: true,
        reply,
        text: reply
      });

    } catch (error) {
      return json({
        error: error.message || "Internal server error"
      }, 500);
    }
  }
};
