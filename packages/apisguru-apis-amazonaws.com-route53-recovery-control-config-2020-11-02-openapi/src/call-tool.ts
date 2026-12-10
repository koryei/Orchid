import { z } from "zod";

/** A runnable function taking parsed input plus an optional client. */
export type Runner<T, C> = (parsed: T, client: C | undefined) => Promise<unknown>;

/**
 * Validates `input` with `schema` and forwards the parsed value to `run`.
 *
 * Zod's `parse` throws synchronously, which would escape a `Promise`-returning
 * handler as a plain exception. Deferring through `Promise.resolve().then`
 * turns every validation failure into a rejection instead, so callers can
 * always `await` the result and never see a synchronous throw.
 */
export function invokeWithSchema<S extends z.ZodTypeAny, C>(
  schema: S,
  input: unknown,
  client: C | undefined,
  run: Runner<z.infer<S>, C>
): Promise<unknown> {
  return Promise.resolve().then(() => run(schema.parse(input) as z.infer<S>, client));
}
