import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Quota, type QuotaList } from "./client";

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

/** Semantic MCP server exposing every operation of the quotas API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-quotas-2015-06-15-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/locations/{location}/quotas";
const ITEM_PATH = `${COLLECTION_PATH}/{resourceName}`;

const subscriptionSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const locationSchema = z.string().min(1).describe("Location of the resource, for example local");

const apiVersionSchema = z.string().min(1).optional().describe("Client API version, defaults to 2015-06-15");

const collectionSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    location: locationSchema,
    filter: z.string().min(1).optional().describe("OData filter parameter"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    location: locationSchema,
    resourceName: z.string().min(1).describe("Name of the resource"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const migrationPhaseSchema = z.enum(["None", "Prepare", "Commit", "Abort"]);

const quotaPropertiesSchema = z
  .object({
    maxLoadBalancersPerSubscription: z
      .number()
      .int()
      .optional()
      .describe("Maximum number of load balancers a tenant subscription can provision"),
    maxNicsPerSubscription: z
      .number()
      .int()
      .optional()
      .describe("Maximum number of NICs a tenant subscription can provision"),
    maxPublicIpsPerSubscription: z
      .number()
      .int()
      .optional()
      .describe("Maximum number of public IP addresses a tenant subscription can provision"),
    maxSecurityGroupsPerSubscription: z
      .number()
      .int()
      .optional()
      .describe("Maximum number of security groups a tenant subscription can provision"),
    maxVirtualNetworkGatewayConnectionsPerSubscription: z
      .number()
      .int()
      .optional()
      .describe("Maximum number of virtual network gateway connections a tenant subscription can provision"),
    maxVirtualNetworkGatewaysPerSubscription: z
      .number()
      .int()
      .optional()
      .describe("Maximum number of virtual network gateways a tenant subscription can provision"),
    maxVnetsPerSubscription: z
      .number()
      .int()
      .optional()
      .describe("Maximum number of virtual networks a tenant subscription can provision"),
    migrationPhase: migrationPhaseSchema.optional().describe("State of migration"),
    provisioningState: z.string().optional().describe("The provisioning state"),
  })
  .strict();

const quotaSchema = z
  .object({
    id: z.string().optional().describe("URI of the resource"),
    location: z.string().optional().describe("Region location of resource"),
    name: z.string().optional().describe("Name of the resource"),
    tags: z.record(z.string()).optional().describe("List of key value pairs"),
    type: z.string().optional().describe("Type of resource"),
    properties: quotaPropertiesSchema.optional().describe("Properties of a quota"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    location: locationSchema,
    resourceName: z.string().min(1).describe("Name of the resource"),
    body: quotaSchema.describe("New network quota to create"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "quotas_list",
      description: "List all network quotas for a subscription and location (GET quotas).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "Quotas_List",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<QuotaList> => client.quotasList(parsed)),
    },
    {
      name: "quotas_get",
      description: "Get a network quota by name (GET quotas/{resourceName}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "Quotas_Get",
      inputSchema: itemSchema,
      handler: (input) => run(itemSchema, input, async (parsed): Promise<Quota> => client.quotasGet(parsed)),
    },
    {
      name: "quotas_delete",
      description: "Delete a network quota by name (DELETE quotas/{resourceName}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "Quotas_Delete",
      inputSchema: itemSchema,
      handler: (input) => run(itemSchema, input, async (parsed): Promise<void> => client.quotasDelete(parsed)),
    },
    {
      name: "quotas_create_or_update",
      description: "Create or update a network quota (PUT quotas/{resourceName}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "Quotas_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Quota> => client.quotasCreateOrUpdate(parsed)),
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
