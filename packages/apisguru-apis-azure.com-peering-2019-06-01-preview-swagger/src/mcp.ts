import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationListResult,
  type Peering,
  type PeeringListResult,
  type PeeringLocationListResult,
  type PeerAsn,
  type PeerAsnListResult,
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

/** Semantic MCP server exposing every operation of the Azure Peering API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-peering-2019-06-01-preview-swagger";
const SERVER_VERSION = "2019-06-01-preview";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription ID overriding the client default");

const peerAsnName = z.string().min(1).describe("The peer ASN name");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const peeringName = z.string().min(1).describe("The name of the peering");
const kind = z.enum(["Direct", "Exchange"]).describe("The kind of the peering");

const jsonObject = z.record(z.string(), z.unknown());

const resourcePayload = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
  })
  .catchall(z.unknown());

const peerAsnBody = resourcePayload
  .extend({
    properties: z
      .object({
        peerAsn: z.number().int().optional(),
        peerContactInfo: z
          .object({
            emails: z.array(z.string()).optional(),
            phone: z.array(z.string()).optional(),
          })
          .strict()
          .optional(),
        peerName: z.string().optional(),
        validationState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .describe("The peer ASN resource payload");

const peeringBody = resourcePayload
  .extend({
    kind: kind.optional(),
    location: z.string().optional(),
    properties: jsonObject.optional(),
    sku: z
      .object({
        family: z.string().optional(),
        name: z.string().optional(),
        size: z.string().optional(),
        tier: z.string().optional(),
      })
      .strict()
      .optional(),
    tags: z.record(z.string(), z.string()).optional(),
  })
  .describe("The peering resource payload");

const resourceTagsBody = z
  .object({
    tags: z.record(z.string(), z.string()).optional(),
  })
  .strict()
  .describe("The resource tags payload");

const operationsListSchema = z.object({ subscriptionId }).strict();
const legacyPeeringsListSchema = z
  .object({
    peeringLocation: z.string().min(1).describe("The location of the peering"),
    kind,
    subscriptionId,
  })
  .strict();
const peerAsnsListSchema = z.object({ subscriptionId }).strict();
const peerAsnTargetSchema = z.object({ peerAsnName, subscriptionId }).strict();
const peerAsnWriteSchema = z.object({ peerAsnName, body: peerAsnBody, subscriptionId }).strict();
const peeringLocationsListSchema = z.object({ kind, subscriptionId }).strict();
const peeringGroupListSchema = z.object({ resourceGroupName, subscriptionId }).strict();
const peeringTargetSchema = z.object({ resourceGroupName, peeringName, subscriptionId }).strict();
const peeringUpdateSchema = z
  .object({ resourceGroupName, peeringName, body: resourceTagsBody, subscriptionId })
  .strict();
const peeringWriteSchema = z
  .object({ resourceGroupName, peeringName, body: peeringBody, subscriptionId })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "operations_list",
      description: "List all available API operations for peering resources.",
      method: "GET",
      path: "/providers/Microsoft.Peering/operations",
      operationId: "operationsList",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "legacy_peerings_list",
      description: "List legacy peerings under a subscription matching a peering location and kind.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings",
      operationId: "legacyPeeringsList",
      inputSchema: legacyPeeringsListSchema,
      handler: (input) =>
        run(
          legacyPeeringsListSchema,
          input,
          async (parsed): Promise<PeeringListResult> =>
            client.legacyPeeringsList({
              peeringLocation: parsed.peeringLocation,
              kind: parsed.kind,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "peer_asns_list_by_subscription",
      description: "List all peer ASNs under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns",
      operationId: "peerAsnsListBySubscription",
      inputSchema: peerAsnsListSchema,
      handler: (input) =>
        run(
          peerAsnsListSchema,
          input,
          async (parsed): Promise<PeerAsnListResult> =>
            client.peerAsnsListBySubscription({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "peer_asns_delete",
      description: "Delete an existing peer ASN with the specified name under a subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "peerAsnsDelete",
      inputSchema: peerAsnTargetSchema,
      handler: (input) =>
        run(peerAsnTargetSchema, input, async (parsed): Promise<null> => {
          await client.peerAsnsDelete({
            peerAsnName: parsed.peerAsnName,
            subscriptionId: parsed.subscriptionId,
          });
          return null;
        }),
    },
    {
      name: "peer_asns_get",
      description: "Get the peer ASN with the specified name under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "peerAsnsGet",
      inputSchema: peerAsnTargetSchema,
      handler: (input) =>
        run(
          peerAsnTargetSchema,
          input,
          async (parsed): Promise<PeerAsn> =>
            client.peerAsnsGet({
              peerAsnName: parsed.peerAsnName,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "peer_asns_create_or_update",
      description: "Create a new peer ASN or update an existing peer ASN with the specified name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "peerAsnsCreateOrUpdate",
      inputSchema: peerAsnWriteSchema,
      handler: (input) =>
        run(
          peerAsnWriteSchema,
          input,
          async (parsed): Promise<PeerAsn> =>
            client.peerAsnsCreateOrUpdate({
              peerAsnName: parsed.peerAsnName,
              body: parsed.body,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "peering_locations_list",
      description: "List all available peering locations for the specified kind of peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations",
      operationId: "peeringLocationsList",
      inputSchema: peeringLocationsListSchema,
      handler: (input) =>
        run(
          peeringLocationsListSchema,
          input,
          async (parsed): Promise<PeeringLocationListResult> =>
            client.peeringLocationsList({ kind: parsed.kind, subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "peerings_list_by_subscription",
      description: "List all peerings under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
      operationId: "peeringsListBySubscription",
      inputSchema: peerAsnsListSchema,
      handler: (input) =>
        run(
          peerAsnsListSchema,
          input,
          async (parsed): Promise<PeeringListResult> =>
            client.peeringsListBySubscription({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "peerings_list_by_resource_group",
      description: "List all peerings under a subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
      operationId: "peeringsListByResourceGroup",
      inputSchema: peeringGroupListSchema,
      handler: (input) =>
        run(
          peeringGroupListSchema,
          input,
          async (parsed): Promise<PeeringListResult> =>
            client.peeringsListByResourceGroup({
              resourceGroupName: parsed.resourceGroupName,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "peerings_delete",
      description: "Delete an existing peering with the specified name under a subscription and resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "peeringsDelete",
      inputSchema: peeringTargetSchema,
      handler: (input) =>
        run(peeringTargetSchema, input, async (parsed): Promise<null> => {
          await client.peeringsDelete({
            resourceGroupName: parsed.resourceGroupName,
            peeringName: parsed.peeringName,
            subscriptionId: parsed.subscriptionId,
          });
          return null;
        }),
    },
    {
      name: "peerings_get",
      description: "Get an existing peering with the specified name under a subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "peeringsGet",
      inputSchema: peeringTargetSchema,
      handler: (input) =>
        run(
          peeringTargetSchema,
          input,
          async (parsed): Promise<Peering> =>
            client.peeringsGet({
              resourceGroupName: parsed.resourceGroupName,
              peeringName: parsed.peeringName,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "peerings_update",
      description: "Update tags for a peering with the specified name under a subscription and resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "peeringsUpdate",
      inputSchema: peeringUpdateSchema,
      handler: (input) =>
        run(
          peeringUpdateSchema,
          input,
          async (parsed): Promise<Peering> =>
            client.peeringsUpdate({
              resourceGroupName: parsed.resourceGroupName,
              peeringName: parsed.peeringName,
              body: parsed.body,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "peerings_create_or_update",
      description: "Create a new peering or update an existing peering with the specified name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "peeringsCreateOrUpdate",
      inputSchema: peeringWriteSchema,
      handler: (input) =>
        run(
          peeringWriteSchema,
          input,
          async (parsed): Promise<Peering> =>
            client.peeringsCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              peeringName: parsed.peeringName,
              body: parsed.body,
              subscriptionId: parsed.subscriptionId,
            })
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
