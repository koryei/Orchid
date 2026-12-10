import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FailoverGroup,
  type FailoverGroupListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL Failover Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-failovergroups-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SCOPE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups";
const GROUP_PATH = `${SCOPE_PATH}/{failoverGroupName}`;
const FAILOVER_PATH = `${GROUP_PATH}/failover`;
const FORCE_FAILOVER_PATH = `${GROUP_PATH}/forceFailoverAllowDataLoss`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2015-05-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z
  .string()
  .min(1)
  .describe("The name of the server containing the failover group");

const failoverGroupNameSchema = z.string().min(1).describe("The name of the failover group");

const readOnlyEndpointSchema = z
  .object({
    failoverPolicy: z.enum(["Disabled", "Enabled"]).optional(),
  })
  .strict()
  .describe("Read-only endpoint of the failover group instance");

const readWriteEndpointSchema = z
  .object({
    failoverPolicy: z.enum(["Manual", "Automatic"]),
    failoverWithDataLossGracePeriodMinutes: z.number().int().min(0).optional(),
  })
  .strict()
  .describe("Read-write endpoint of the failover group instance");

const partnerInfoSchema = z
  .object({
    id: z.string().min(1).describe("Resource identifier of the partner server"),
  })
  .strict();

const failoverGroupPropertiesSchema = z
  .object({
    databases: z.array(z.string()).optional(),
    partnerServers: z.array(partnerInfoSchema),
    readOnlyEndpoint: readOnlyEndpointSchema.optional(),
    readWriteEndpoint: readWriteEndpointSchema,
  })
  .strict();

const failoverGroupSchema = z
  .object({
    tags: z.record(z.string()).optional(),
    properties: failoverGroupPropertiesSchema,
  })
  .strict()
  .describe("A failover group definition");

const failoverGroupUpdateSchema = z
  .object({
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        databases: z.array(z.string()).optional(),
        readOnlyEndpoint: readOnlyEndpointSchema.optional(),
        readWriteEndpoint: readWriteEndpointSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("A failover group update request");

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    failoverGroupName: failoverGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    failoverGroupName: failoverGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: failoverGroupSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    failoverGroupName: failoverGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: failoverGroupUpdateSchema,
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
      name: "failover_groups_list_by_server",
      description: `Lists the failover groups in a server from GET ${SCOPE_PATH}.`,
      method: "GET",
      path: SCOPE_PATH,
      operationId: "FailoverGroups_ListByServer",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<FailoverGroupListResult> =>
          client.failoverGroupsListByServer({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "failover_groups_get",
      description: `Gets a failover group from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "FailoverGroups_Get",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<FailoverGroup> =>
          client.failoverGroupsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            failoverGroupName: parsed.failoverGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "failover_groups_create_or_update",
      description: `Creates or updates a failover group with PUT ${GROUP_PATH}.`,
      method: "PUT",
      path: GROUP_PATH,
      operationId: "FailoverGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<FailoverGroup> =>
          client.failoverGroupsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            failoverGroupName: parsed.failoverGroupName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "failover_groups_update",
      description: `Updates a failover group with PATCH ${GROUP_PATH}.`,
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "FailoverGroups_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<FailoverGroup> =>
          client.failoverGroupsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            failoverGroupName: parsed.failoverGroupName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "failover_groups_delete",
      description: `Deletes a failover group with DELETE ${GROUP_PATH}.`,
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "FailoverGroups_Delete",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<FailoverGroup | undefined> =>
          client.failoverGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            failoverGroupName: parsed.failoverGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "failover_groups_failover",
      description: `Fails over from the current primary server to this server with POST ${FAILOVER_PATH}.`,
      method: "POST",
      path: FAILOVER_PATH,
      operationId: "FailoverGroups_Failover",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<FailoverGroup> =>
          client.failoverGroupsFailover({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            failoverGroupName: parsed.failoverGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "failover_groups_force_failover_allow_data_loss",
      description: `Fails over allowing data loss with POST ${FORCE_FAILOVER_PATH}.`,
      method: "POST",
      path: FORCE_FAILOVER_PATH,
      operationId: "FailoverGroups_ForceFailoverAllowDataLoss",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<FailoverGroup> =>
          client.failoverGroupsForceFailoverAllowDataLoss({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            failoverGroupName: parsed.failoverGroupName,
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
