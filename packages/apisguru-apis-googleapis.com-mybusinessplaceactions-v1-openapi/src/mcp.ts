import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Empty,
  type ListPlaceActionLinksResponse,
  type ListPlaceActionTypeMetadataResponse,
  type PlaceActionLink,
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

/** Semantic MCP server exposing every operation of the My Business Place Actions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-mybusinessplaceactions-v1-openapi";
const SERVER_VERSION = "0.0.1";

const placeActionTypeSchema = z.enum([
  "PLACE_ACTION_TYPE_UNSPECIFIED",
  "APPOINTMENT",
  "ONLINE_APPOINTMENT",
  "DINING_RESERVATION",
  "FOOD_ORDERING",
  "FOOD_DELIVERY",
  "FOOD_TAKEOUT",
  "SHOP_ONLINE",
]);

const systemFields = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key identifying the project"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier, up to 40 characters"),
  callback: z.string().optional().describe("JSONP callback name"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  uploadProtocol: z.string().optional().describe("Upload protocol for media requests"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests"),
  accessToken: z.string().min(1).optional().describe("Per-call OAuth access token"),
};

const placeActionLinkSchema = z
  .object({
    createTime: z.string().optional().describe("Output only. Creation time"),
    isEditable: z.boolean().optional().describe("Output only. Whether the link can be edited"),
    isPreferred: z.boolean().optional().describe("Whether the merchant prefers this link"),
    name: z.string().optional().describe("Resource name: locations/{location_id}/placeActionLinks/{id}"),
    placeActionType: placeActionTypeSchema.optional().describe("Type of place action performed by this link"),
    providerType: z
      .enum(["PROVIDER_TYPE_UNSPECIFIED", "MERCHANT", "AGGREGATOR_3P"])
      .optional()
      .describe("Output only. Provider type"),
    updateTime: z.string().optional().describe("Output only. Last modification time"),
    uri: z.string().min(1).optional().describe("The link uri"),
  })
  .strict();

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("Resource name, e.g. locations/123/placeActionLinks/456");

const listMetadataSchema = z
  .object({
    filter: z
      .string()
      .optional()
      .describe("Filter such as location=locations/123 or region_code=US"),
    languageCode: z.string().optional().describe("IETF BCP-47 language code for display names"),
    pageSize: z.number().int().min(1).optional().describe("How many action types per page (default 10)"),
    pageToken: z.string().optional().describe("Token for the next page of metadata"),
    ...systemFields,
  })
  .strict();

const getNameSchema = z
  .object({ name: resourceNameSchema, ...systemFields })
  .strict();

const deleteNameSchema = getNameSchema;

const patchSchema = z
  .object({
    name: resourceNameSchema,
    updateMask: z
      .string()
      .optional()
      .describe("Fields to update; only uri, place_action_type and is_preferred are editable"),
    placeActionLink: placeActionLinkSchema.describe("The place action link to apply"),
    ...systemFields,
  })
  .strict();

const listLinksSchema = z
  .object({
    parent: z.string().min(1).describe("Location resource name: locations/{location_id}"),
    filter: z.string().optional().describe("Filter such as place_action_type=APPOINTMENT"),
    pageSize: z.number().int().min(1).optional().describe("How many links per page (default 10)"),
    pageToken: z.string().optional().describe("Token for the next page of links"),
    ...systemFields,
  })
  .strict();

const createLinkSchema = z
  .object({
    parent: z.string().min(1).describe("Location resource name: locations/{location_id}"),
    placeActionLink: placeActionLinkSchema.describe("The place action link to create"),
    ...systemFields,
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
      name: "list_place_action_type_metadata",
      description:
        "Returns the list of available place action types for a location or country (GET /v1/placeActionTypeMetadata).",
      method: "GET",
      path: "/v1/placeActionTypeMetadata",
      operationId: "mybusinessplaceactions.placeActionTypeMetadata.list",
      inputSchema: listMetadataSchema,
      handler: (input) =>
        run(listMetadataSchema, input, async (parsed): Promise<ListPlaceActionTypeMetadataResponse> =>
          client.listPlaceActionTypeMetadata(parsed)
        ),
    },
    {
      name: "delete_place_action_link",
      description: "Deletes a place action link from the specified location (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "mybusinessplaceactions.locations.placeActionLinks.delete",
      inputSchema: deleteNameSchema,
      handler: (input) =>
        run(deleteNameSchema, input, async (parsed): Promise<Empty> =>
          client.deletePlaceActionLink(parsed.name, parsed)
        ),
    },
    {
      name: "get_place_action_link",
      description: "Gets the specified place action link (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "mybusinessplaceactions.locations.placeActionLinks.get",
      inputSchema: getNameSchema,
      handler: (input) =>
        run(getNameSchema, input, async (parsed): Promise<PlaceActionLink> =>
          client.getPlaceActionLink(parsed.name, parsed)
        ),
    },
    {
      name: "patch_place_action_link",
      description: "Updates the specified place action link and returns it (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "mybusinessplaceactions.locations.placeActionLinks.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<PlaceActionLink> =>
          client.patchPlaceActionLink(parsed.name, parsed.placeActionLink, {
            updateMask: parsed.updateMask,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            callback: parsed.callback,
            xgafv: parsed.xgafv,
            uploadProtocol: parsed.uploadProtocol,
            uploadType: parsed.uploadType,
            accessToken: parsed.accessToken,
          })
        ),
    },
    {
      name: "list_place_action_links",
      description: "Lists the place action links for the specified location (GET /v1/{parent}/placeActionLinks).",
      method: "GET",
      path: "/v1/{parent}/placeActionLinks",
      operationId: "mybusinessplaceactions.locations.placeActionLinks.list",
      inputSchema: listLinksSchema,
      handler: (input) =>
        run(listLinksSchema, input, async (parsed): Promise<ListPlaceActionLinksResponse> =>
          client.listPlaceActionLinks(parsed.parent, parsed)
        ),
    },
    {
      name: "create_place_action_link",
      description:
        "Creates a place action link associated with the specified location and returns it (POST /v1/{parent}/placeActionLinks).",
      method: "POST",
      path: "/v1/{parent}/placeActionLinks",
      operationId: "mybusinessplaceactions.locations.placeActionLinks.create",
      inputSchema: createLinkSchema,
      handler: (input) =>
        run(createLinkSchema, input, async (parsed): Promise<PlaceActionLink> =>
          client.createPlaceActionLink(parsed.parent, parsed.placeActionLink, parsed)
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
