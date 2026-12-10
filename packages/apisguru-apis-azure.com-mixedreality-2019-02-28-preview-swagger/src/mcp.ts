import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityResponse,
  type ClientOptions,
  type OperationList,
  type Serial,
  type SpatialAnchorsAccount,
  type SpatialAnchorsAccountKeys,
  type SpatialAnchorsAccountList,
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

/** Semantic MCP server exposing every operation of the Mixed Reality RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mixedreality-2019-02-28-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.MixedReality/operations";
const NAME_AVAILABILITY_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/locations/{location}/checkNameAvailability";
const ACCOUNTS_BY_SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/spatialAnchorsAccounts";
const ACCOUNTS_BY_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts";
const ACCOUNT_PATH = `${ACCOUNTS_BY_GROUP_PATH}/{spatialAnchorsAccountName}`;
const ACCOUNT_KEYS_PATH = `${ACCOUNT_PATH}/keys`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-02-28-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscription ID.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("Name of an Azure resource group.");

const accountNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("Name of a Mixed Reality Spatial Anchors Account.");

const locationSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The location in which uniqueness will be verified.");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a string-to-string map.");

const accountBodySchema = z
  .object({
    location: z.string().min(1).describe("The geo-location where the resource lives."),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        accountDomain: z.string().optional(),
        accountId: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Spatial Anchors Account resource payload.");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    name: z.string().min(1).describe("Resource Name To Verify."),
    type: z
      .string()
      .min(1)
      .describe("Fully qualified resource type which includes provider namespace."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const listBySubscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const listByGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    spatialAnchorsAccountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountWriteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    spatialAnchorsAccountName: accountNameSchema,
    body: accountBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    spatialAnchorsAccountName: accountNameSchema,
    serial: z
      .union([z.literal(1), z.literal(2)])
      .optional()
      .describe("Serial of the key to be regenerated: 1 for Primary, 2 for Secondary."),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      description: `Exposes the available Mixed Reality RP operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "check_name_availability_local",
      description:
        "Checks whether a Spatial Anchors account name is globally unique from POST " +
        `${NAME_AVAILABILITY_PATH}.`,
      method: "POST",
      path: NAME_AVAILABILITY_PATH,
      operationId: "CheckNameAvailabilityLocal",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityResponse> =>
            client.checkNameAvailabilityLocal({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              body: { name: parsed.name, type: parsed.type },
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "spatial_anchors_accounts_list_by_subscription",
      description:
        "Lists Spatial Anchors Accounts by subscription from GET " + `${ACCOUNTS_BY_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: ACCOUNTS_BY_SUBSCRIPTION_PATH,
      operationId: "SpatialAnchorsAccounts_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<SpatialAnchorsAccountList> =>
            client.spatialAnchorsAccountsListBySubscription({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "spatial_anchors_accounts_list_by_resource_group",
      description:
        "Lists Spatial Anchors Accounts by resource group from GET " + `${ACCOUNTS_BY_GROUP_PATH}.`,
      method: "GET",
      path: ACCOUNTS_BY_GROUP_PATH,
      operationId: "SpatialAnchorsAccounts_ListByResourceGroup",
      inputSchema: listByGroupSchema,
      handler: (input) =>
        run(
          listByGroupSchema,
          input,
          async (parsed): Promise<SpatialAnchorsAccountList> =>
            client.spatialAnchorsAccountsListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "spatial_anchors_accounts_get",
      description: "Retrieves a Spatial Anchors Account from GET " + `${ACCOUNT_PATH}.`,
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "SpatialAnchorsAccounts_Get",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<SpatialAnchorsAccount> =>
          client.spatialAnchorsAccountsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            spatialAnchorsAccountName: parsed.spatialAnchorsAccountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "spatial_anchors_accounts_create",
      description: "Creates or updates a Spatial Anchors Account from PUT " + `${ACCOUNT_PATH}.`,
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "SpatialAnchorsAccounts_Create",
      inputSchema: accountWriteSchema,
      handler: (input) =>
        run(accountWriteSchema, input, async (parsed): Promise<SpatialAnchorsAccount> =>
          client.spatialAnchorsAccountsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            spatialAnchorsAccountName: parsed.spatialAnchorsAccountName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "spatial_anchors_accounts_update",
      description: "Updates a Spatial Anchors Account from PATCH " + `${ACCOUNT_PATH}.`,
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "SpatialAnchorsAccounts_Update",
      inputSchema: accountWriteSchema,
      handler: (input) =>
        run(accountWriteSchema, input, async (parsed): Promise<SpatialAnchorsAccount> =>
          client.spatialAnchorsAccountsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            spatialAnchorsAccountName: parsed.spatialAnchorsAccountName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "spatial_anchors_accounts_delete",
      description: "Deletes a Spatial Anchors Account from DELETE " + `${ACCOUNT_PATH}.`,
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "SpatialAnchorsAccounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<undefined> =>
          client.spatialAnchorsAccountsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            spatialAnchorsAccountName: parsed.spatialAnchorsAccountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "spatial_anchors_accounts_get_keys",
      description: "Gets both keys of a Spatial Anchors Account from GET " + `${ACCOUNT_KEYS_PATH}.`,
      method: "GET",
      path: ACCOUNT_KEYS_PATH,
      operationId: "SpatialAnchorsAccounts_GetKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<SpatialAnchorsAccountKeys> =>
          client.spatialAnchorsAccountsGetKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            spatialAnchorsAccountName: parsed.spatialAnchorsAccountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "spatial_anchors_accounts_regenerate_keys",
      description: "Regenerates one key of a Spatial Anchors Account from POST " + `${ACCOUNT_KEYS_PATH}.`,
      method: "POST",
      path: ACCOUNT_KEYS_PATH,
      operationId: "SpatialAnchorsAccounts_RegenerateKeys",
      inputSchema: regenerateKeysSchema,
      handler: (input) =>
        run(
          regenerateKeysSchema,
          input,
          async (parsed): Promise<SpatialAnchorsAccountKeys> =>
            client.spatialAnchorsAccountsRegenerateKeys({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              spatialAnchorsAccountName: parsed.spatialAnchorsAccountName,
              body: { serial: parsed.serial as Serial | undefined },
              apiVersion: parsed.apiVersion,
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
