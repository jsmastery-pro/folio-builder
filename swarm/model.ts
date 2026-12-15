import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { ResponseInputContent } from "openai/resources/responses/responses";
import type { z } from "zod";

import type { Budget } from "./budget.ts";
import { MODEL, PRICE } from "./config.ts";

/**
 * The runner's own model calls. A plain OpenAI client on purpose: the app's client
 * traces every call to PostHog, and the runner must never send PostHog anything.
 */
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/** Turns off screenshots if the model refuses images, so a run doesn't fail on it. */
let imagesAllowed = process.env.SWARM_SCREENSHOTS !== "0";

export async function askModel<T extends z.ZodType>(params: {
  budget: Budget;
  userKey: string;
  instructions: string;
  text: string;
  image?: Buffer;
  schema: T;
  name: string;
}): Promise<z.infer<T>> {
  const content: ResponseInputContent[] = [{ type: "input_text", text: params.text }];
  if (params.image && imagesAllowed) {
    content.push({ type: "input_image", image_url: `data:image/jpeg;base64,${params.image.toString("base64")}`, detail: "low" });
  }
  let response;
  try {
    response = await client.responses.parse({
      model: MODEL,
      reasoning: { effort: "low" },
      instructions: params.instructions,
      input: [{ role: "user", content }],
      text: { format: zodTextFormat(params.schema, params.name) },
      store: false,
    });
  } catch (error) {
    if (imagesAllowed && params.image && /image/i.test(String(error))) {
      imagesAllowed = false;
      console.warn("The model refused the screenshot; continuing with page snapshots only.");
      return askModel({ ...params, image: undefined });
    }
    throw error;
  }
  const usage = response.usage;
  if (usage) {
    const cached = usage.input_tokens_details?.cached_tokens ?? 0;
    const usd =
      ((usage.input_tokens - cached) * PRICE.input + cached * PRICE.cachedInput + usage.output_tokens * PRICE.output) / 1_000_000;
    params.budget.addRunner(params.userKey, usd);
  }
  if (!response.output_parsed) throw new Error(`The model returned nothing usable (status ${response.status}).`);
  return response.output_parsed as z.infer<T>;
}
