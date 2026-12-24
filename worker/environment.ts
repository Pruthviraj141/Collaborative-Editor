import { z } from "zod";

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());
export const workerEnvironmentSchema = z.object({
  SUPABASE_URL: optional(z.url()),
  SUPABASE_PUBLISHABLE_KEY: optional(z.string().min(1)),
  SUPABASE_SECRET_KEY: optional(z.string().min(1)),
  GROQ_API_KEY: optional(z.string().min(1)),
  GROQ_MODEL: optional(z.string().min(1)),
  LIVEKIT_URL: optional(z.url()),
  LIVEKIT_API_KEY: optional(z.string().min(1)),
  LIVEKIT_API_SECRET: optional(z.string().min(1)),
  APP_ORIGIN: optional(z.url())
});

// Call per feature; absent optional services must not stop the basic shell.
export function workerEnvironment(input: unknown) {
  return workerEnvironmentSchema.parse(input);
}
