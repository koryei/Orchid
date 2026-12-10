import type { z } from "zod";
import { invokeWithSchema } from "./call-tool";

/**
 * Builds a promise-safe MCP tool handler from a Zod schema and an SDK call.
 *
 * `resolveClient` picks the client to use: the caller-supplied one when
 * present, otherwise a lazily created shared default.
 */
export function makeHandler<S extends z.ZodTypeAny, C>(
  schema: S,
  resolveClient: (client?: C) => C,
  run: (input: z.infer<S>, client: C) => Promise<unknown>
): (input: unknown, client?: C) => Promise<unknown> {
  return (input: unknown, client?: C): Promise<unknown> =>
    invokeWithSchema(schema, input, client, (parsed, explicit) =>
      run(parsed, resolveClient(explicit))
    );
}
