import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the VTEX Profile System API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-profile-system-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const PROFILES = "/api/storage/profile-system/profiles";
const PROSPECTS = "/api/storage/profile-system/prospects";

const profileId = z
  .string()
  .min(1)
  .describe("Client profile ID (or alternative key value) from the create profile response.");
const addressId = z.string().min(1).describe("Address ID from the create client address response.");
const addressVersionId = z
  .string()
  .min(1)
  .describe("Address version ID returned in the address `version` field.");
const profileVersionId = z
  .string()
  .min(1)
  .describe("Profile version ID returned in the profile `version` field.");
const prospectId = z.string().min(1).describe("Prospect ID from the create prospect response.");
const alternativeKey = z
  .string()
  .min(1)
  .optional()
  .describe("Profile field used as profileId instead of the ID: `email` or `document`.");
const ttl = z
  .number()
  .int()
  .positive()
  .optional()
  .describe("Time to live, in days, of the created or updated document.");
const reason = z.string().min(1).describe("Reason for requesting unmasked data.");
const onBehalfOf = z
  .string()
  .min(1)
  .optional()
  .describe("Identification of the unmasked information requester.");

const jsonObject = z
  .record(z.unknown())
  .describe("JSON document payload; fields follow the account's custom schema.");
const freeForm = z.unknown().describe("Free-form JSON payload accepted by this operation.");
const addressBody = z
  .object({
    postalCode: z.string().min(1),
    countryName: z.string().min(1),
    administrativeAreaLevel1: z.string().min(1),
    locality: z.string().min(1),
    localityAreaLevel1: z.string().min(1),
    route: z.string().min(1),
    streetNumber: z.string().min(1),
    countryCode: z.string().min(1).optional(),
  })
  .passthrough()
  .describe("Address document matching the address schema.");

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly invoke: (input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  def: ToolDefinition<Schema>
): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, (parsed) => def.invoke.call(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(client, {
      name: "create_client_profile",
      description: "Create a new client profile and return its generated profile ID.",
      method: "POST",
      path: PROFILES,
      operationId: "CreateClientProfile",
      inputSchema: z.object({ body: jsonObject, ttl }).strict(),
      invoke: async (input) => client.createClientProfile(input.body, { ttl: input.ttl }),
    }),
    makeTool(client, {
      name: "create_or_update_profile_schema",
      description: "Create or replace the account profile schema.",
      method: "PUT",
      path: `${PROFILES}/schema`,
      operationId: "CreateOrUpdateProfileSchema",
      inputSchema: z.object({ body: jsonObject }).strict(),
      invoke: async (input) => client.createOrUpdateProfileSchema(input.body),
    }),
    makeTool(client, {
      name: "delete_client_profile",
      description: "Delete a client profile by profile ID.",
      method: "DELETE",
      path: `${PROFILES}/{profileId}`,
      operationId: "DeleteClientProfile",
      inputSchema: z.object({ profileId }).strict(),
      invoke: async (input) => client.deleteClientProfile(input.profileId),
    }),
    makeTool(client, {
      name: "get_profile",
      description: "Get the masked profile of a client by profile ID.",
      method: "GET",
      path: `${PROFILES}/{profileId}`,
      operationId: "GetProfile",
      inputSchema: z.object({ profileId, alternativeKey }).strict(),
      invoke: async (input) =>
        client.getProfile(input.profileId, { alternativeKey: input.alternativeKey }),
    }),
    makeTool(client, {
      name: "update_client_profile",
      description: "Update one or more fields of an existing client profile.",
      method: "PATCH",
      path: `${PROFILES}/{profileId}`,
      operationId: "UpdateClientProfile",
      inputSchema: z.object({ profileId, body: jsonObject, alternativeKey, ttl }).strict(),
      invoke: async (input) =>
        client.updateClientProfile(input.profileId, input.body, {
          alternativeKey: input.alternativeKey,
          ttl: input.ttl,
        }),
    }),
    makeTool(client, {
      name: "get_unmasked_profile",
      description: "Get the unmasked profile of a client by profile ID.",
      method: "GET",
      path: `${PROFILES}/{profileId}/unmask`,
      operationId: "GetUnmaskedProfile",
      inputSchema: z.object({ profileId, reason, onBehalfOf, alternativeKey }).strict(),
      invoke: async (input) =>
        client.getUnmaskedProfile(input.profileId, {
          reason: input.reason,
          onBehalfOf: input.onBehalfOf,
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "get_profile_by_version",
      description: "Get the masked profile of a client at a specific version.",
      method: "GET",
      path: `${PROFILES}/{profileId}/versions/{profileVersionId}`,
      operationId: "GetProfileByVersion",
      inputSchema: z.object({ profileId, profileVersionId }).strict(),
      invoke: async (input) => client.getProfileByVersion(input.profileId, input.profileVersionId),
    }),
    makeTool(client, {
      name: "get_unmasked_profile_by_version",
      description: "Get the unmasked profile of a client at a specific version.",
      method: "GET",
      path: `${PROFILES}/{profileId}/versions/{profileVersionId}/unmask`,
      operationId: "GetUnmaskedProfileByVersion",
      inputSchema: z.object({ profileId, profileVersionId, reason }).strict(),
      invoke: async (input) =>
        client.getUnmaskedProfileByVersion(input.profileId, input.profileVersionId, {
          reason: input.reason,
        }),
    }),
    makeTool(client, {
      name: "get_client_addresses",
      description: "Get the masked addresses of a client by profile ID.",
      method: "GET",
      path: `${PROFILES}/{profileId}/addresses`,
      operationId: "GetClientAddresses",
      inputSchema: z.object({ profileId, alternativeKey }).strict(),
      invoke: async (input) =>
        client.getClientAddresses(input.profileId, { alternativeKey: input.alternativeKey }),
    }),
    makeTool(client, {
      name: "create_client_address",
      description: "Create an address for a client and return its generated address ID.",
      method: "POST",
      path: `${PROFILES}/{profileId}/addresses`,
      operationId: "CreateClientAddress",
      inputSchema: z.object({ profileId, body: addressBody, alternativeKey }).strict(),
      invoke: async (input) =>
        client.createClientAddress(input.profileId, input.body, {
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "get_unmasked_client_addresses",
      description: "Get the unmasked addresses of a client by profile ID.",
      method: "GET",
      path: `${PROFILES}/{profileId}/addresses/unmask`,
      operationId: "GetUnmaskedClientAddresses",
      inputSchema: z.object({ profileId, alternativeKey }).strict(),
      invoke: async (input) =>
        client.getUnmaskedClientAddresses(input.profileId, {
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "get_address",
      description: "Get the masked address of a client by profile ID and address ID.",
      method: "GET",
      path: `${PROFILES}/{profileId}/addresses/{addressId}`,
      operationId: "GetAddress",
      inputSchema: z.object({ profileId, addressId, alternativeKey }).strict(),
      invoke: async (input) =>
        client.getAddress(input.profileId, input.addressId, {
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "update_client_address",
      description: "Update one or more fields of an existing client address.",
      method: "PATCH",
      path: `${PROFILES}/{profileId}/addresses/{addressId}`,
      operationId: "UpdateClientAddress",
      inputSchema: z.object({ profileId, addressId, body: jsonObject, alternativeKey }).strict(),
      invoke: async (input) =>
        client.updateClientAddress(input.profileId, input.addressId, input.body, {
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "delete_address",
      description: "Delete a client address by profile ID and address ID.",
      method: "DELETE",
      path: `${PROFILES}/{profileId}/addresses/{addressId}`,
      operationId: "DeleteAddress",
      inputSchema: z.object({ profileId, addressId, alternativeKey }).strict(),
      invoke: async (input) =>
        client.deleteAddress(input.profileId, input.addressId, {
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "get_unmasked_address",
      description: "Get the unmasked address of a client by profile ID and address ID.",
      method: "GET",
      path: `${PROFILES}/{profileId}/addresses/{addressId}/unmask`,
      operationId: "GetUnmaskedAddress",
      inputSchema: z.object({ profileId, addressId, reason, onBehalfOf, alternativeKey }).strict(),
      invoke: async (input) =>
        client.getUnmaskedAddress(input.profileId, input.addressId, {
          reason: input.reason,
          onBehalfOf: input.onBehalfOf,
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "get_address_by_version",
      description: "Get a specific masked address version of a client.",
      method: "GET",
      path: `${PROFILES}/{profileId}/addresses/{addressId}/versions/{addressVersionId}`,
      operationId: "GetAddressByVersion",
      inputSchema: z
        .object({ profileId, addressId, addressVersionId, reason, onBehalfOf, alternativeKey })
        .strict(),
      invoke: async (input) =>
        client.getAddressByVersion(input.profileId, input.addressId, input.addressVersionId, {
          reason: input.reason,
          onBehalfOf: input.onBehalfOf,
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "get_unmasked_address_by_version",
      description: "Get a specific unmasked address version of a client.",
      method: "GET",
      path: `${PROFILES}/{profileId}/addresses/{addressId}/versions/{addressVersionId}/unmask`,
      operationId: "GetUnmaskedAddressByVersion",
      inputSchema: z
        .object({ profileId, addressId, addressVersionId, reason, onBehalfOf, alternativeKey })
        .strict(),
      invoke: async (input) =>
        client.getUnmaskedAddressByVersion(
          input.profileId,
          input.addressId,
          input.addressVersionId,
          {
            reason: input.reason,
            onBehalfOf: input.onBehalfOf,
            alternativeKey: input.alternativeKey,
          }
        ),
    }),
    makeTool(client, {
      name: "get_purchase_information",
      description: "Get the masked purchase information of a client by profile ID.",
      method: "GET",
      path: `${PROFILES}/{profileId}/purchase-info`,
      operationId: "GetPurchaseInformation",
      inputSchema: z.object({ profileId, alternativeKey }).strict(),
      invoke: async (input) =>
        client.getPurchaseInformation(input.profileId, {
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "update_purchase_information",
      description: "Update one or more fields of a client's purchase information.",
      method: "PATCH",
      path: `${PROFILES}/{profileId}/purchase-info`,
      operationId: "UpdatePurchaseInformation",
      inputSchema: z.object({ profileId, body: freeForm, alternativeKey }).strict(),
      invoke: async (input) =>
        client.updatePurchaseInformation(input.profileId, input.body, {
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "create_purchase_information",
      description: "Create purchase information for a client profile.",
      method: "POST",
      path: `${PROFILES}/{profileId}/purchase-info`,
      operationId: "CreatePurchaseInformation",
      inputSchema: z.object({ profileId, body: freeForm, alternativeKey }).strict(),
      invoke: async (input) =>
        client.createPurchaseInformation(input.profileId, input.body, {
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "delete_purchase_information",
      description: "Delete the purchase information of a client by profile ID.",
      method: "DELETE",
      path: `${PROFILES}/{profileId}/purchase-info`,
      operationId: "DeletePurchaseInformation",
      inputSchema: z.object({ profileId, alternativeKey }).strict(),
      invoke: async (input) =>
        client.deletePurchaseInformation(input.profileId, {
          alternativeKey: input.alternativeKey,
        }),
    }),
    makeTool(client, {
      name: "get_unmasked_purchase_information",
      description: "Get the unmasked purchase information of a client by profile ID.",
      method: "GET",
      path: `${PROFILES}/{profileId}/purchase-info/unmask`,
      operationId: "GetUnmaskedPurchaseInformation",
      inputSchema: z.object({ profileId, reason, onBehalfOf }).strict(),
      invoke: async (input) =>
        client.getUnmaskedPurchaseInformation(input.profileId, {
          reason: input.reason,
          onBehalfOf: input.onBehalfOf,
        }),
    }),
    makeTool(client, {
      name: "create_prospect",
      description: "Create a new prospect and return its generated prospect ID.",
      method: "POST",
      path: PROSPECTS,
      operationId: "CreateProspect",
      inputSchema: z.object({ body: jsonObject }).strict(),
      invoke: async (input) => client.createProspect(input.body),
    }),
    makeTool(client, {
      name: "get_prospect",
      description: "Get the masked prospect by prospect ID.",
      method: "GET",
      path: `${PROSPECTS}/{prospectId}`,
      operationId: "GetProspect",
      inputSchema: z.object({ prospectId }).strict(),
      invoke: async (input) => client.getProspect(input.prospectId),
    }),
    makeTool(client, {
      name: "update_prospect",
      description: "Update one or more fields of an existing prospect.",
      method: "PATCH",
      path: `${PROSPECTS}/{prospectId}`,
      operationId: "UpdateProspect",
      inputSchema: z.object({ prospectId, body: freeForm }).strict(),
      invoke: async (input) => client.updateProspect(input.prospectId, input.body),
    }),
    makeTool(client, {
      name: "delete_prospect",
      description: "Delete a prospect by prospect ID.",
      method: "DELETE",
      path: `${PROSPECTS}/{prospectId}`,
      operationId: "DeleteProspect",
      inputSchema: z.object({ prospectId }).strict(),
      invoke: async (input) => client.deleteProspect(input.prospectId),
    }),
    makeTool(client, {
      name: "get_unmasked_prospect",
      description: "Get the unmasked prospect by prospect ID.",
      method: "GET",
      path: `${PROSPECTS}/{prospectId}/unmask`,
      operationId: "GetUnmaskedProspect",
      inputSchema: z.object({ prospectId, reason }).strict(),
      invoke: async (input) =>
        client.getUnmaskedProspect(input.prospectId, { reason: input.reason }),
    }),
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

export type { ClientOptions };
