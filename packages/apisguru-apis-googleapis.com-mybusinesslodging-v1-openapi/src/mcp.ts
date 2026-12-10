import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GetGoogleUpdatedLodgingResponse,
  type Lodging,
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

/** Semantic MCP server exposing every operation of the My Business Lodging API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-mybusinesslodging-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  key: z.string().min(1).optional().describe("API key identifying the calling project"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  prettyPrint: z.boolean().optional().describe("Indent the response for readability"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media"),
};

const nameField = z
  .string()
  .min(1)
  .regex(/^locations\/[^/]+\/lodging$/, "must look like locations/{location_id}/lodging")
  .describe("Google identifier for this location in the form locations/{location_id}/lodging");

const lodgingBodySchema: z.ZodType<Lodging> = z
  .object({ name: z.string().min(1).optional() })
  .catchall(z.unknown()) as z.ZodType<Lodging>;

const getLodgingSchema = z
  .object({
    name: nameField,
    readMask: z.string().min(1).optional().describe('Fields to return, "*" for all fields'),
    ...commonShape,
  })
  .strict();

const updateLodgingSchema = z
  .object({
    name: nameField,
    updateMask: z.string().min(1).optional().describe('Fields to update, "*" for all fields'),
    body: lodgingBodySchema.describe("Lodging resource to write"),
    ...commonShape,
  })
  .strict();

const getGoogleUpdatedSchema = z
  .object({
    name: nameField,
    readMask: z.string().min(1).optional().describe('Fields to return, "*" for all fields'),
    ...commonShape,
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
      name: "locations_get_lodging",
      description: "Returns the Lodging of a specific location (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "mybusinesslodging.locations.getLodging",
      inputSchema: getLodgingSchema,
      handler: (input) =>
        run(getLodgingSchema, input, async (parsed): Promise<Lodging> => client.getLodging(parsed)),
    },
    {
      name: "locations_update_lodging",
      description: "Updates the Lodging of a specific location (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "mybusinesslodging.locations.updateLodging",
      inputSchema: updateLodgingSchema,
      handler: (input) =>
        run(updateLodgingSchema, input, async (parsed): Promise<Lodging> => client.updateLodging(parsed)),
    },
    {
      name: "locations_lodging_get_google_updated",
      description: "Returns the Google updated Lodging of a specific location (GET /v1/{name}:getGoogleUpdated).",
      method: "GET",
      path: "/v1/{name}:getGoogleUpdated",
      operationId: "mybusinesslodging.locations.lodging.getGoogleUpdated",
      inputSchema: getGoogleUpdatedSchema,
      handler: (input) =>
        run(
          getGoogleUpdatedSchema,
          input,
          async (parsed): Promise<GetGoogleUpdatedLodgingResponse> => client.getGoogleUpdatedLodging(parsed)
        ),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions };
