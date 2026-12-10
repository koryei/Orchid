import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientStatusResponse,
  type GoogleQueryParams,
  type ValueMatcher,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Traffic Director API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-trafficdirector-v2-openapi";
const SERVER_VERSION = "0.0.1";

const googleRe2Schema = z
  .object({
    maxProgramSize: z.number().int().nonnegative().optional().describe("Maximum RE2 program size."),
  })
  .strict();

const regexMatcherSchema = z
  .object({
    googleRe2: googleRe2Schema.optional().describe("Google's RE2 regex engine configuration."),
    regex: z.string().optional().describe("Regex match string, supported by the configured engine."),
  })
  .strict();

const stringMatcherSchema = z
  .object({
    exact: z.string().optional().describe("The input string must match exactly."),
    ignoreCase: z.boolean().optional().describe("Case-insensitive exact/prefix/suffix matching."),
    prefix: z.string().optional().describe("The input string must have this prefix."),
    regex: z.string().optional().describe("Deprecated unsafe regex match."),
    safeRegex: regexMatcherSchema.optional().describe("Safe RE2 regex match."),
    suffix: z.string().optional().describe("The input string must have this suffix."),
  })
  .strict();

const doubleRangeSchema = z
  .object({
    end: z.number().optional().describe("End of the range (exclusive)."),
    start: z.number().optional().describe("Start of the range (inclusive)."),
  })
  .strict();

const doubleMatcherSchema = z
  .object({
    exact: z.number().optional().describe("Exact double value to match."),
    range: doubleRangeSchema.optional().describe("Half-open range [start, end) to match."),
  })
  .strict();

const valueMatcherSchema: z.ZodType<ValueMatcher> = z.lazy(() =>
  z
    .object({
      boolMatch: z.boolean().optional().describe("Matches when the target is this bool value."),
      doubleMatch: doubleMatcherSchema.optional().describe("Matches double values."),
      listMatch: z
        .object({ oneOf: valueMatcherSchema.optional() })
        .strict()
        .optional()
        .describe("Matches list values."),
      nullMatch: z.record(z.never()).optional().describe("Matches a NullValue."),
      presentMatch: z.boolean().optional().describe("Matches when the path refers to a primitive value."),
      stringMatch: stringMatcherSchema.optional().describe("Matches string values."),
    })
    .strict()
);

const structMatcherSchema = z
  .object({
    path: z
      .array(z.object({ key: z.string().optional() }).strict())
      .optional()
      .describe("Path used to retrieve the value from the Struct."),
    value: valueMatcherSchema.optional().describe("Matcher applied to the retrieved value."),
  })
  .strict();

const nodeMatcherSchema = z
  .object({
    nodeId: stringMatcherSchema.optional().describe("Match criteria on the node id."),
    nodeMetadatas: z.array(structMatcherSchema).optional().describe("Match criteria on node metadata."),
  })
  .strict();

const googleQuerySchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    accessToken: z.string().optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
    callback: z.string().optional().describe("JSONP callback name."),
    fields: z.string().optional().describe("Selector for the fields to include in a partial response."),
    key: z.string().optional().describe("API key identifying the calling project."),
    oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
    quotaUser: z.string().optional().describe("Arbitrary string used for quota purposes."),
    uploadProtocol: z.string().optional().describe("Upload protocol for media."),
    uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  })
  .strict();

const clientStatusSchema = z
  .object({
    nodeMatchers: z
      .array(nodeMatcherSchema)
      .optional()
      .describe(
        "Management server match criteria used to identify clients. The match follows OR semantics across entries."
      ),
    query: googleQuerySchema.optional().describe("Standard Google API query parameters."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "discovery_client_status",
      description:
        "Report the xDS (CDS/LDS/RDS/SRDS) configuration and sync status of the Envoy clients matching the supplied node matchers. Calls POST /v2/discovery:client_status.",
      method: "POST",
      path: "/v2/discovery:client_status",
      operationId: "trafficdirector.discovery.client_status",
      inputSchema: clientStatusSchema,
      handler: (input) =>
        run(clientStatusSchema, input, async (parsed): Promise<ClientStatusResponse> => {
          const query: GoogleQueryParams | undefined = parsed.query;
          return client.clientStatus({
            body: parsed.nodeMatchers === undefined ? undefined : { nodeMatchers: parsed.nodeMatchers },
            query,
          });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
