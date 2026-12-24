import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { graph, layout } from "../shared/graph";
import type { Bindings } from "./index";

export async function generateDiagram(env: Bindings, input: unknown) {
  const { prompt } = z.object({ prompt: z.string().trim().min(8).max(2000) }).parse(input);
  if (!env.GROQ_API_KEY || !env.GROQ_MODEL)
    throw new HTTPException(503, { message: "Diagram generation is not configured." });
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.GROQ_MODEL,
      response_format: { type: "json_object" },
      max_completion_tokens: 2400,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "Create an architecture diagram. Return JSON only with nodes [{id,label,shape}] and edges [{source,target,label}]. Use 2 to 16 nodes, unique short alphanumeric identifiers and only valid references. Allowed shapes: rectangle, rounded, ellipse, diamond, text, frame, service, database, cloud, api, queue, cache, user, lock."
        },
        { role: "user", content: prompt }
      ]
    }),
    signal: AbortSignal.timeout(20000)
  }).catch(() => null);
  if (response?.status === 429)
    throw new HTTPException(429, { message: "Diagram generation is busy. Try again shortly." });
  if (!response?.ok)
    throw new HTTPException(502, { message: "Diagram generation is temporarily unavailable." });
  try {
    const result = await response.json<{ choices: { message: { content: string } }[] }>();
    const parsed = graph.parse(JSON.parse(result.choices[0].message.content));
    if (parsed.nodes.length < 2 || parsed.nodes.length > 16 || parsed.edges.length > 32)
      throw Error("Graph bounds");
    return layout(parsed);
  } catch {
    throw new HTTPException(502, {
      message: "The model returned an invalid diagram. Try a shorter prompt."
    });
  }
}
