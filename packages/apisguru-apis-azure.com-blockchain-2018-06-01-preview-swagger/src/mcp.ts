import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { assertPathSegment, redactSecrets } from "./security";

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

const MAX_IDENTIFIER = 256;
const MAX_TAG_VALUE = 1024;
const MAX_SECRET = 512;
const MAX_COLLECTION = 64;

const FORBIDDEN_KEYS = ["__proto__", "constructor", "prototype"];

function isSafeKey(key: string): boolean {
  return !FORBIDDEN_KEYS.includes(key);
}

/** A path parameter that must be one safe, bounded URL segment. */
function pathParam(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER)
    .refine((value: string) => {
      try {
        assertPathSegment(value, "parameter");
        return true;
      } catch {
        return false;
      }
    }, "must be a single safe path segment without traversal or control characters")
    .describe(description);
}

/**
 * A bounded string map that can never pollute a prototype.
 *
 * The raw input is inspected before any assignment, and the result is built
 * with `Object.defineProperty`, so `__proto__` / `constructor` / `prototype`
 * keys are refused instead of being written onto the parsed object.
 */
function safeRecord(max: number): z.ZodType<Record<string, string>, z.ZodTypeDef, unknown> {
  return z
    .unknown()
    .superRefine((value: unknown, ctx: z.RefinementCtx) => {
      if (value === null || typeof value !== "object" || Array.isArray(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "expected an object of strings" });
        return;
      }
      const keys = Object.keys(value);
      if (keys.length > MAX_COLLECTION) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "too many entries" });
        return;
      }
      for (const key of keys) {
        if (!isSafeKey(key)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "forbidden key" });
          return;
        }
        if (key.length > MAX_IDENTIFIER) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "entry key too long" });
          return;
        }
        const entry = (value as Record<string, unknown>)[key];
        if (typeof entry !== "string" || entry.length > max) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "entry must be a bounded string" });
          return;
        }
      }
    })
    .transform((value: unknown): Record<string, string> => {
      const source = value as Record<string, string>;
      const out: Record<string, string> = {};
      for (const key of Object.keys(source)) {
        Object.defineProperty(out, key, {
          value: source[key],
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      return out;
    });
}

const subscriptionId = pathParam("The Microsoft Azure subscription id");
const resourceGroupName = pathParam("The resource group that contains the resource");
const blockchainMemberName = pathParam("Blockchain member name");
const transactionNodeName = pathParam("Transaction node name");
const locationName = pathParam("Azure location name, e.g. southeastasia");
const operationIdParam = pathParam("Operation id");

const firewallRuleSchema = z
  .object({
    endIpAddress: z.string().max(64).optional().describe("End IP address of the firewall rule range"),
    ruleName: z.string().max(MAX_IDENTIFIER).optional().describe("Name of the firewall rule"),
    startIpAddress: z.string().max(64).optional().describe("Start IP address of the firewall rule range"),
  })
  .strict();

const firewallRulesSchema = z.array(firewallRuleSchema).max(MAX_COLLECTION).describe("Firewall rules");

const apiKeySchema = z
  .object({
    keyName: z.string().max(MAX_IDENTIFIER).optional().describe("API key name"),
    value: z.string().max(MAX_SECRET).optional().describe("API key value"),
  })
  .strict();

const memberPropertiesSchema = z
  .object({
    consortium: z.string().max(MAX_IDENTIFIER).optional().describe("Consortium of the blockchain member"),
    consortiumManagementAccountPassword: z
      .string()
      .max(MAX_SECRET)
      .optional()
      .describe("Consortium management account password"),
    consortiumMemberDisplayName: z
      .string()
      .max(MAX_IDENTIFIER)
      .optional()
      .describe("Display name of the member in the consortium"),
    consortiumRole: z.string().max(MAX_IDENTIFIER).optional().describe("Role of the member in the consortium"),
    firewallRules: firewallRulesSchema.optional(),
    password: z.string().max(MAX_SECRET).optional().describe("Basic auth password of the blockchain member"),
    protocol: z.enum(["NotSpecified", "Parity", "Quorum", "Corda"]).optional().describe("Blockchain protocol"),
    validatorNodesSku: z
      .object({ capacity: z.number().int().min(0).max(1000).optional().describe("Nodes capacity") })
      .strict()
      .optional()
      .describe("Validator nodes Sku"),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.string().max(MAX_IDENTIFIER).optional().describe("Sku name"),
    tier: z.string().max(MAX_IDENTIFIER).optional().describe("Sku tier"),
  })
  .strict();

const blockchainMemberSchema = z
  .object({
    location: z.string().max(MAX_IDENTIFIER).optional().describe("GEO location of the blockchain service"),
    tags: safeRecord(MAX_TAG_VALUE).optional().describe("Resource tags"),
    properties: memberPropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const blockchainMemberUpdateSchema = z
  .object({
    properties: z
      .object({
        firewallRules: firewallRulesSchema.optional(),
        password: z.string().max(MAX_SECRET).optional().describe("Basic auth password"),
        consortiumManagementAccountPassword: z
          .string()
          .max(MAX_SECRET)
          .optional()
          .describe("Consortium management account password"),
      })
      .strict()
      .optional(),
    tags: safeRecord(MAX_TAG_VALUE).optional().describe("Resource tags"),
  })
  .strict();

const transactionNodePropertiesSchema = z
  .object({
    firewallRules: firewallRulesSchema.optional(),
    password: z.string().max(MAX_SECRET).optional().describe("Basic auth password of the transaction node"),
  })
  .strict();

const transactionNodeSchema = z
  .object({
    location: z.string().max(MAX_IDENTIFIER).optional().describe("Transaction node location"),
    properties: transactionNodePropertiesSchema.optional(),
  })
  .strict();

const transactionNodeUpdateSchema = z.object({ properties: transactionNodePropertiesSchema.optional() }).strict();

const nameAvailabilityRequestSchema = z
  .object({
    name: z.string().max(MAX_IDENTIFIER).optional().describe("Name to check"),
    type: z.string().max(MAX_IDENTIFIER).optional().describe("Type of the resource to check"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/**
 * Convert any failure into a bounded, secret-free tool result.
 *
 * Zod issues are summarised structurally (never by echoing the offending
 * input), and messages are truncated and redacted, so a hostile payload can
 * neither leak a token nor flood the caller with a huge error string.
 */
function errorResult(error: unknown): McpToolResult {
  let message: string;
  let status = 0;
  if (error instanceof z.ZodError) {
    const first = error.issues[0];
    const pathText = first ? first.path.join(".") : "";
    const codeText = first ? first.code : "invalid_input";
    message = `Invalid input${pathText ? ` at ${pathText}` : ""}: ${codeText}`;
  } else if (error instanceof ApiError) {
    status = error.status;
    message = error.message;
  } else if (error instanceof Error) {
    message = error.message;
  } else {
    message = "Unknown error";
  }
  const safe = redactSecrets(message, []).slice(0, 200);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const operationsListSchema = z.object({}).strict();

  const subscriptionSchema = z.object({ subscriptionId }).strict();

  const operationResultSchema = z.object({ subscriptionId, locationName, operationId: operationIdParam }).strict();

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
      handler: (input) => run(operationsListSchema, input, async () => client.operationsList()),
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
        run(operationResultSchema, input, async (parsed) =>
          client.blockchainMemberOperationResultsGet(parsed.subscriptionId, parsed.locationName, parsed.operationId)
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
        run(checkNameAvailabilitySchema, input, async (parsed) =>
          client.locationsCheckNameAvailability(parsed.subscriptionId, parsed.locationName, parsed.body)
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
        run(subscriptionSchema, input, async (parsed) => client.skusList(parsed.subscriptionId)),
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
        run(memberSchema, input, async (parsed) =>
          client.blockchainMembersGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.blockchainMemberName)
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
        run(memberUpdateSchema, input, async (parsed) =>
          client.blockchainMembersUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.blockchainMemberName,
            parsed.body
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
        run(memberCreateSchema, input, async (parsed) =>
          client.blockchainMembersCreate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.blockchainMemberName,
            parsed.body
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
        run(memberSchema, input, async (parsed) =>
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
        run(memberSchema, input, async (parsed) =>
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
        run(memberRegenerateSchema, input, async (parsed) =>
          client.blockchainMembersRegenerateApiKeys(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.blockchainMemberName,
            parsed.body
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
        run(memberSchema, input, async (parsed) =>
          client.transactionNodesList(parsed.subscriptionId, parsed.resourceGroupName, parsed.blockchainMemberName)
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
        run(nodeSchema, input, async (parsed) =>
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
        run(nodeUpdateSchema, input, async (parsed) =>
          client.transactionNodesUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.blockchainMemberName,
            parsed.transactionNodeName,
            parsed.body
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
        run(nodeCreateSchema, input, async (parsed) =>
          client.transactionNodesCreate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.blockchainMemberName,
            parsed.transactionNodeName,
            parsed.body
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
        run(nodeSchema, input, async (parsed) =>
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
        run(nodeRegenerateSchema, input, async (parsed) =>
          client.transactionNodesRegenerateApiKeys(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.blockchainMemberName,
            parsed.transactionNodeName,
            parsed.body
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
