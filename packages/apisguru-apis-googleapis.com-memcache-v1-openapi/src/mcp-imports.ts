import { z } from "zod";

/** Path parameter: a resource name or identifier without traversal or control characters. */
export const pathParam = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:/~-]*$/, "must be a plain resource name")
  .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."), {
    message: "must not contain traversal segments",
  })
  .describe("Path parameter value");

/** Query parameter: scalar JSON value. */
export const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

/** Input schema shared by every MCP tool: path params, query params and JSON body. */
export const toolInput = z
  .object({
    path: z.record(z.string(), pathParam).optional().describe("Path parameters by name"),
    query: z.record(z.string(), queryValue).optional().describe("Query parameters by name"),
    body: z.unknown().optional().describe("JSON request body"),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  })
  .strict();

/** Parsed tool input shape. */
export type ToolInput = z.infer<typeof toolInput>;
