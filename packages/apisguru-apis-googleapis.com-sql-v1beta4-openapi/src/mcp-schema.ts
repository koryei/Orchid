import { z } from "zod";
import { pathParamNames, type EndpointSpec } from "./endpoints";

/** Path parameter: a plain identifier, never a traversal or control sequence. */
export const pathParam = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "must be a plain identifier");

/** Query parameter: scalar JSON value. */
export const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

/** Build the strict input schema of one endpoint from its path template. */
export function inputSchemaFor(endpoint: EndpointSpec) {
  const names = pathParamNames(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = pathParam;
  }
  const pathSchema = z.object(shape).strict();
  return z
    .object({
      path: names.length === 0 ? pathSchema.optional() : pathSchema,
      query: z.record(z.string(), queryValue).optional(),
      body: z.unknown().optional(),
      signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
    })
    .strict();
}
