/**
 * Semantic MCP server for the Internet Archive Wayback Machine availability API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { WaybackClient, type AvailabilityResults, type ClientOptions } from "./client.js";

/** HTTP status codes accepted by the availability filters. */
export const STATUS_CODES = [
  200, 201, 202, 203, 204, 205, 206, 300, 301, 302, 303, 304, 305, 306, 307, 308, 400, 401, 402, 403, 404, 405, 406,
  407, 408, 409, 410, 411, 412, 413, 414, 415, 416, 417, 418, 421, 426, 428, 429, 431, 500, 501, 502, 503, 504, 505,
  506, 507, 511,
] as const;

const closestSchema = z
  .enum(["either", "before", "after"])
  .describe("Direction used when matching archived timestamps: before, after, or either (default).");

const callbackSchema = z
  .string()
  .min(1)
  .describe("JavaScript function name for a JSON-P response; results are wrapped as callback(data).");

const timeoutSchema = z
  .number()
  .positive()
  .describe("Maximum seconds to wait for the underlying CDX lookup. Defaults to 5.0.");

const timestampSchema = z
  .string()
  .min(1)
  .regex(/^\d{4}(-\d{2}(-\d{2}([T:]\d{2}:\d{2}(:\d{2}[Zz]?|([+-]\d{2}:\d{2}))?)?)?)?$/, {
    message: "Timestamp must be YYYY, YYYY-MM, YYYY-MM-DD, YYYY-MM-DDTHH:mm:SSz or YYYY-MM-DD:HH:mm+00:00",
  })
  .describe("Timestamp requested in ISO 8601 format: YYYY, YYYY-MM, YYYY-MM-DD, YYYY-MM-DDTHH:mm:SSz or YYYY-MM-DD:HH:mm+00:00.");

const statusCodeSchema = z
  .array(z.number().int().refine((value) => (STATUS_CODES as readonly number[]).includes(value), {
    message: "Unsupported HTTP status code",
  }))
  .describe("HTTP status codes to filter by; only results with these codes are returned.");

const tagSchema = z
  .string()
  .min(1)
  .describe("Optional tag with any value, returned with the results to help collate input and output values.");

const urlSchema = z.string().min(1).describe("The URL to query, for example http://www.entish.org.");

/** Query input for GET /wayback/v1/available. */
export const availableQueryInput = z
  .object({
    url: urlSchema,
    timestamp: timestampSchema.optional(),
    callback: callbackSchema.optional(),
    timeout: timeoutSchema.optional(),
    closest: closestSchema.optional(),
    status_code: statusCodeSchema.optional(),
    tag: tagSchema.optional(),
  })
  .strict();

/** A single availability question inside the POST body. */
export const availabilityRequestSchema = z
  .object({
    url: urlSchema,
    timestamp: timestampSchema.optional(),
    closest: closestSchema.optional(),
    tag: tagSchema.optional(),
  })
  .strict();

/** Body input for POST /wayback/v1/available. */
export const availableBodyInput = z
  .object({
    requests: z
      .array(availabilityRequestSchema)
      .min(1)
      .describe("One or more availability questions, each with at least a URL."),
    timestamp: timestampSchema.optional(),
    callback: callbackSchema.optional(),
    timeout: timeoutSchema.optional(),
    closest: closestSchema.optional(),
    status_code: statusCodeSchema.optional(),
    tag: tagSchema.optional(),
  })
  .strict();

export type AvailableQueryInput = z.infer<typeof availableQueryInput>;
export type AvailableBodyInput = z.infer<typeof availableBodyInput>;
export type AvailabilityRequestInput = z.infer<typeof availabilityRequestSchema>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: WaybackClient): readonly McpTool[] {
  return [
    {
      name: "wayback_available_get",
      description:
        "Check whether one URL is archived in the Wayback Machine using query parameters, returning the closest snapshots and their tags.",
      method: "GET",
      path: "/wayback/v1/available",
      operationId: "getWaybackAvailable",
      inputSchema: availableQueryInput,
      handler: async (input: unknown): Promise<AvailabilityResults> =>
        client.getAvailable(availableQueryInput.parse(input)),
    },
    {
      name: "wayback_available_post",
      description:
        "Check whether many URLs are archived in the Wayback Machine in one call, sending the list of availability requests as a JSON body.",
      method: "POST",
      path: "/wayback/v1/available",
      operationId: "postWaybackAvailable",
      inputSchema: availableBodyInput,
      handler: async (input: unknown): Promise<AvailabilityResults> =>
        client.postAvailable(availableBodyInput.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new WaybackClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new WaybackClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
