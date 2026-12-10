import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiKey,
  type ApiKeyCollection,
  type BlockchainMember,
  type BlockchainMemberUpdate,
  type ClientOptions,
  type ConsortiumMember,
  type NameAvailability,
  type NameAvailabilityRequest,
  type OperationResult,
  type ResourceProviderOperation,
  type ResourceTypeSku,
  type TransactionNode,
  type TransactionNodeUpdate,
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

/** Semantic MCP server exposing every operation of the Azure Blockchain API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-blockchain-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Microsoft Azure subscription id");
const resourceGroupName = z.string().min(1).describe("The resource group that contains the resource");
const blockchainMemberName = z.string().min(1).describe("Blockchain member name");
const transactionNodeName = z.string().min(1).describe("Transaction node name");
const locationName = z.string().min(1).describe("Azure location name, e.g. southeastasia");

const firewallRuleSchema = z
  .object({
    endIpAddress: z.string().optional().describe("End IP address of the firewall rule range"),
    ruleName: z.string().optional().describe("Name of the firewall rule"),
    startIpAddress: z.string().optional().describe("Start IP address of the firewall rule range"),
  })
  .strict();

const apiKeySchema = z
  .object({
    keyName: z.string().optional().describe("API key name"),
    value: z.string().optional().describe("API key value"),
  })
  .strict();

const memberPropertiesSchema = z
  .object({
    consortium: z.string().optional().describe("Consortium of the blockchain member"),
    consortiumManagementAccountPassword: z.string().optional().describe("Consortium management account password"),
    consortiumMemberDisplayName: z.string().optional().describe("Display name of the member in the consortium"),
    consortiumRole: z.string().optional().describe("Role of the member in the consortium"),
    firewallRules: z.array(firewallRuleSchema).optional().describe("Firewall rules"),
    password: z.string().optional().describe("Basic auth password of the blockchain member"),
    protocol: z.enum(["NotSpecified", "Parity", "Quorum", "Corda"]).optional().describe("Blockchain protocol"),
    validatorNodesSku: z
      .object({ capacity: z.number().int().optional().describe("Nodes capacity") })
      .strict()
      .optional()
      .describe("Validator nodes Sku"),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.string().optional().describe("Sku name"),
    tier: z.string().optional().describe("Sku tier"),
  })
  .strict();

const blockchainMemberSchema = z
  .object({
    location: z.string().optional().describe("GEO location of the blockchain service"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: memberPropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const blockchainMemberUpdateSchema = z
  .object({
    properties: z
      .object({
        firewallRules: z.array(firewallRuleSchema).optional().describe("Firewall rules"),
        password: z.string().optional().describe("Basic auth password"),
        consortiumManagementAccountPassword: z
          .string()
          .optional()
          .describe("Consortium management account password"),
      })
      .strict()
      .optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const transactionNodePropertiesSchema = z
  .object({
    firewallRules: z.array(firewallRuleSchema).optional().describe("Firewall rules"),
    password: z.string().optional().describe("Basic auth password of the transaction node"),
  })
  .strict();

const transactionNodeSchema = z
  .object({
    location: z.string().optional().describe("Transaction node location"),
    properties: transactionNodePropertiesSchema.optional(),
  })
  .strict();

const transactionNodeUpdateSchema = z
  .object({ properties: transactionNodePropertiesSchema.optional() })
  .strict();

const nameAvailabilityRequestSchema = z
  .object({
    name: z.string().optional().describe("Name to check"),
    type: z.string().optional().describe("Type of the resource to check"),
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
  const operationsListSchema = z.object({}).strict();

  const subscriptionSchema = z.object({ subscriptionId }).strict();

  const operationResultSchema = z
    .object({ subscriptionId, locationName, operationId: z.string().min(1).describe("Operation id") })
    .strict();

  const locationQuerySchema = z.object({ subscriptionId, locationName }).strict();

  const checkNameAvailabilitySchema = z
    .object({ subscriptionId, locationName, body: nameAvailabilityRequestSchema })
    .strict();

  const memberListSchema = z.object({ subscriptionId, resourceGroupName }).strict();

  const memberSchema = z.object({ subscriptionId, resourceGroupName, blockchainMemberName }).strict();

  const memberCreateSchema = z
    .object({ subscriptionId, resourceGroupName, blockchainMemberName, body: blockchainMemberSchema })
    .strict();

  const memberUpdateSchema = z
    .object({ subscriptionId, resourceGroupName, blockchainMemberName, body: blockchainMemberUpdateSchema })
    .strict();

  const memberRegenerateSchema = z
    .object({ subscriptionId, resourceGroupName, blockchainMemberName, body: apiKeySchema })
    .strict();

  const nodeSchema = z
    .object({ subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName })
    .strict();

  const nodeCreateSchema = z
    .object({
      subscriptionId,
      resourceGroupName,
      blockchainMemberName,
      transactionNodeName,
      body: transactionNodeSchema,
    })
    .strict();

  const nodeUpdateSchema = z
    .object({
      subscriptionId,
      resourceGroupName,
      blockchainMemberName,
      transactionNodeName,
      body: transactionNodeUpdateSchema,
    })
    .strict();

  const nodeRegenerateSchema = z
    .object({ subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName, body: apiKeySchema })
    .strict();

  return [
    {
      name: "operations_list",
      description:
        "Lists the available operations of the Microsoft.Blockchain resource provider from GET /providers/Microsoft.Blockchain/operations.",
      method: "GET",
      path: "/providers/Microsoft.Blockchain/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (): Promise<{ value?: ResourceProviderOperation[]; nextLink?: string }> =>
            client.operationsList()
        ),
    },
    {
      name: "blockchain_members_list_all",
      description:
        "Lists every blockchain member in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/blockchainMembers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/blockchainMembers",
      operationId: "BlockchainMembers_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) => client.blockchainMembersListAll(parsed.subscriptionId)),
    },
    {
      name: "blockchain_member_operation_results_get",
      description:
        "Gets the async operation result of a blockchain member from GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/blockchainMemberOperationResults/{operationId}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/blockchainMemberOperationResults/{operationId}",
      operationId: "BlockchainMemberOperationResults_Get",
      inputSchema: operationResultSchema,
      handler: (input) =>
        run(
          operationResultSchema,
          input,
          async (parsed): Promise<OperationResult | undefined> =>
            client.blockchainMemberOperationResultsGet(
              parsed.subscriptionId,
              parsed.locationName,
              parsed.operationId
            )
        ),
    },
    {
      name: "locations_check_name_availability",
      description:
        "Checks whether a blockchain member name is available from POST /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/checkNameAvailability.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/checkNameAvailability",
      operationId: "Locations_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<NameAvailability> =>
            client.locationsCheckNameAvailability(
              parsed.subscriptionId,
              parsed.locationName,
              parsed.body as NameAvailabilityRequest
            )
        ),
    },
    {
      name: "locations_list_consortiums",
      description:
        "Lists the available consortiums for a subscription from POST /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/listConsortiums.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/listConsortiums",
      operationId: "Locations_ListConsortiums",
      inputSchema: locationQuerySchema,
      handler: (input) =>
        run(locationQuerySchema, input, async (parsed) =>
          client.locationsListConsortiums(parsed.subscriptionId, parsed.locationName)
        ),
    },
    {
      name: "skus_list",
      description:
        "Lists the Skus of the Microsoft.Blockchain resource type from GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/skus.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/skus",
      operationId: "Skus_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<{ value?: ResourceTypeSku[] }> => client.skusList(parsed.subscriptionId)
        ),
    },
    {
      name: "blockchain_members_list",
      description:
        "Lists the blockchain members of a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers",
      operationId: "BlockchainMembers_List",
      inputSchema: memberListSchema,
      handler: (input) =>
        run(memberListSchema, input, async (parsed) =>
          client.blockchainMembersList(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "blockchain_members_delete",
      description:
        "Deletes a blockchain member from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}",
      operationId: "BlockchainMembers_Delete",
      inputSchema: memberSchema,
      handler: (input) =>
        run(memberSchema, input, async (parsed): Promise<string> => {
          await client.blockchainMembersDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.blockchainMemberName
          );
          return "deleted";
        }),
    },
    {
      name: "blockchain_members_get",
      description:
        "Gets details about a blockchain member from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}",
      operationId: "BlockchainMembers_Get",
      inputSchema: memberSchema,
      handler: (input) =>
        run(
          memberSchema,
          input,
          async (parsed): Promise<BlockchainMember> =>
            client.blockchainMembersGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName
            )
        ),
    },
    {
      name: "blockchain_members_update",
      description:
        "Updates a blockchain member from PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}",
      operationId: "BlockchainMembers_Update",
      inputSchema: memberUpdateSchema,
      handler: (input) =>
        run(
          memberUpdateSchema,
          input,
          async (parsed): Promise<BlockchainMember> =>
            client.blockchainMembersUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName,
              parsed.body as BlockchainMemberUpdate
            )
        ),
    },
    {
      name: "blockchain_members_create",
      description:
        "Creates a blockchain member from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}",
      operationId: "BlockchainMembers_Create",
      inputSchema: memberCreateSchema,
      handler: (input) =>
        run(
          memberCreateSchema,
          input,
          async (parsed): Promise<BlockchainMember> =>
            client.blockchainMembersCreate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName,
              parsed.body as BlockchainMember
            )
        ),
    },
    {
      name: "blockchain_members_list_consortium_members",
      description:
        "Lists the consortium members of a blockchain member from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/consortiumMembers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/consortiumMembers",
      operationId: "BlockchainMembers_ListConsortiumMembers",
      inputSchema: memberSchema,
      handler: (input) =>
        run(
          memberSchema,
          input,
          async (parsed): Promise<{ value?: ConsortiumMember[]; nextLink?: string }> =>
            client.blockchainMembersListConsortiumMembers(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName
            )
        ),
    },
    {
      name: "blockchain_members_list_api_keys",
      description:
        "Lists the API keys of a blockchain member from POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/listApiKeys.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/listApiKeys",
      operationId: "BlockchainMembers_ListApiKeys",
      inputSchema: memberSchema,
      handler: (input) =>
        run(
          memberSchema,
          input,
          async (parsed): Promise<ApiKeyCollection> =>
            client.blockchainMembersListApiKeys(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName
            )
        ),
    },
    {
      name: "blockchain_members_regenerate_api_keys",
      description:
        "Regenerates the API keys of a blockchain member from POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/regenerateApiKeys.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/regenerateApiKeys",
      operationId: "BlockchainMembers_ListRegenerateApiKeys",
      inputSchema: memberRegenerateSchema,
      handler: (input) =>
        run(
          memberRegenerateSchema,
          input,
          async (parsed): Promise<ApiKeyCollection> =>
            client.blockchainMembersRegenerateApiKeys(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName,
              parsed.body as ApiKey
            )
        ),
    },
    {
      name: "transaction_nodes_list",
      description:
        "Lists the transaction nodes of a blockchain member from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes",
      operationId: "TransactionNodes_List",
      inputSchema: memberSchema,
      handler: (input) =>
        run(
          memberSchema,
          input,
          async (parsed): Promise<{ value?: TransactionNode[]; nextLink?: string }> =>
            client.transactionNodesList(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName
            )
        ),
    },
    {
      name: "transaction_nodes_delete",
      description:
        "Deletes a transaction node from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}",
      operationId: "TransactionNodes_Delete",
      inputSchema: nodeSchema,
      handler: (input) =>
        run(nodeSchema, input, async (parsed): Promise<string> => {
          await client.transactionNodesDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.blockchainMemberName,
            parsed.transactionNodeName
          );
          return "deleted";
        }),
    },
    {
      name: "transaction_nodes_get",
      description:
        "Gets the details of a transaction node from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}",
      operationId: "TransactionNodes_Get",
      inputSchema: nodeSchema,
      handler: (input) =>
        run(
          nodeSchema,
          input,
          async (parsed): Promise<TransactionNode> =>
            client.transactionNodesGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName,
              parsed.transactionNodeName
            )
        ),
    },
    {
      name: "transaction_nodes_update",
      description:
        "Updates a transaction node from PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}",
      operationId: "TransactionNodes_Update",
      inputSchema: nodeUpdateSchema,
      handler: (input) =>
        run(
          nodeUpdateSchema,
          input,
          async (parsed): Promise<TransactionNode> =>
            client.transactionNodesUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName,
              parsed.transactionNodeName,
              parsed.body as TransactionNodeUpdate
            )
        ),
    },
    {
      name: "transaction_nodes_create",
      description:
        "Creates or updates a transaction node from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}",
      operationId: "TransactionNodes_Create",
      inputSchema: nodeCreateSchema,
      handler: (input) =>
        run(
          nodeCreateSchema,
          input,
          async (parsed): Promise<TransactionNode> =>
            client.transactionNodesCreate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName,
              parsed.transactionNodeName,
              parsed.body as TransactionNode
            )
        ),
    },
    {
      name: "transaction_nodes_list_api_keys",
      description:
        "Lists the API keys of a transaction node from POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}/listApiKeys.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}/listApiKeys",
      operationId: "TransactionNodes_ListApiKeys",
      inputSchema: nodeSchema,
      handler: (input) =>
        run(
          nodeSchema,
          input,
          async (parsed): Promise<ApiKeyCollection> =>
            client.transactionNodesListApiKeys(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName,
              parsed.transactionNodeName
            )
        ),
    },
    {
      name: "transaction_nodes_regenerate_api_keys",
      description:
        "Regenerates the API keys of a transaction node from POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}/regenerateApiKeys.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}/regenerateApiKeys",
      operationId: "TransactionNodes_ListRegenerateApiKeys",
      inputSchema: nodeRegenerateSchema,
      handler: (input) =>
        run(
          nodeRegenerateSchema,
          input,
          async (parsed): Promise<ApiKeyCollection> =>
            client.transactionNodesRegenerateApiKeys(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.blockchainMemberName,
              parsed.transactionNodeName,
              parsed.body as ApiKey
            )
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
