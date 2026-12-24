import { z } from "zod";

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());
const schema = z.object({
  VITE_SUPABASE_URL: optional(z.url()),
  VITE_SUPABASE_PUBLISHABLE_KEY: optional(z.string().min(1))
});

export function browserEnvironment(input: Record<string, unknown>) {
  return schema.parse(input);
}
export const publicEnvironment = browserEnvironment(import.meta.env);
