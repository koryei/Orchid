import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type InstanceFailoverGroup,
  type InstanceFailoverGroupListResult,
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

/** Semantic MCP server exposing every operation of the instance failover groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-instancefailovergroups-2017-10-01-preview-swagger";
const SERVER_VERSION = "2017-10-01-preview";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The name of the resource group that contains the resource");
const locationName = z.string().min(1).describe("The name of the region where the resource is located");
const failoverGroupName = z.string().min(1).describe("The name of the failover group");

const managedInstancePairInfo = z
  .object({
    partnerManagedInstanceId: z.string().optional().describe("Id of partner Managed Instance in pair"),
    primaryManagedInstanceId: z.string().optional().describe("Id of Primary Managed Instance in pair"),
  })
  .strict();

const partnerRegionInfo = z
  .object({
    location: z.string().optional().describe("Geo location of the partner managed instances"),
    replicationRole: z.enum(["Primary", "Secondary"]).optional().describe("Replication role of the partner"),
  })
  .strict();

const readOnlyEndpoint = z
  .object({
    failoverPolicy: z.enum(["Disabled", "Enabled"]).optional().describe("Failover policy of the read-only endpoint"),
  })
  .strict();

const readWriteEndpoint = z
  .object({
    failoverPolicy: z.enum(["Manual", "Automatic"]).describe("Failover policy of the read-write endpoint"),
    failoverWithDataLossGracePeriodMinutes: z
      .number()
      .int()
      .optional()
      .describe("Grace period before failover with data loss is attempted"),
  })
  .strict();

const instanceFailoverGroupProperties = z
  .object({
    managedInstancePairs: z.array(managedInstancePairInfo).describe("List of managed instance pairs"),
    partnerRegions: z.array(partnerRegionInfo).describe("Partner region information for the failover group"),
    readOnlyEndpoint: readOnlyEndpoint.optional(),
    readWriteEndpoint: readWriteEndpoint,
    replicationRole: z.enum(["Primary", "Secondary"]).optional().describe("Local replication role"),
    replicationState: z.string().optional().describe("Replication state of the failover group instance"),
  })
  .strict();

const instanceFailoverGroup = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: instanceFailoverGroupProperties.optional(),
  })
  .strict();

const locationScopeSchema = z.object({ subscriptionId, resourceGroupName, locationName }).strict();
const failoverGroupScopeSchema = z
  .object({ subscriptionId, resourceGroupName, locationName, failoverGroupName })
  .strict();
const createOrUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, locationName, failoverGroupName, body: instanceFailoverGroup })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "instance_failover_groups_list_by_location",
      description: "Lists the instance failover groups in a location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups",
      operationId: "InstanceFailoverGroups_ListByLocation",
      inputSchema: locationScopeSchema,
      handler: (input) =>
        run(
          locationScopeSchema,
          input,
          async (parsed): Promise<InstanceFailoverGroupListResult> =>
            client.listByLocation({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              locationName: parsed.locationName,
            })
        ),
    },
    {
      name: "instance_failover_groups_delete",
      description: "Deletes an instance failover group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}",
      operationId: "InstanceFailoverGroups_Delete",
      inputSchema: failoverGroupScopeSchema,
      handler: (input) =>
        run(failoverGroupScopeSchema, input, async (parsed): Promise<void> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            locationName: parsed.locationName,
            failoverGroupName: parsed.failoverGroupName,
          });
        }),
    },
    {
      name: "instance_failover_groups_get",
      description: "Gets an instance failover group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}",
      operationId: "InstanceFailoverGroups_Get",
      inputSchema: failoverGroupScopeSchema,
      handler: (input) =>
        run(
          failoverGroupScopeSchema,
          input,
          async (parsed): Promise<InstanceFailoverGroup> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              locationName: parsed.locationName,
              failoverGroupName: parsed.failoverGroupName,
            })
        ),
    },
    {
      name: "instance_failover_groups_create_or_update",
      description: "Creates or updates an instance failover group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}",
      operationId: "InstanceFailoverGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<InstanceFailoverGroup> =>
            client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                locationName: parsed.locationName,
                failoverGroupName: parsed.failoverGroupName,
              },
              parsed.body as InstanceFailoverGroup
            )
        ),
    },
    {
      name: "instance_failover_groups_failover",
      description: "Fails over from the current primary managed instance to this managed instance.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}/failover",
      operationId: "InstanceFailoverGroups_Failover",
      inputSchema: failoverGroupScopeSchema,
      handler: (input) =>
        run(
          failoverGroupScopeSchema,
          input,
          async (parsed): Promise<InstanceFailoverGroup> =>
            client.failover({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              locationName: parsed.locationName,
              failoverGroupName: parsed.failoverGroupName,
            })
        ),
    },
    {
      name: "instance_failover_groups_force_failover_allow_data_loss",
      description:
        "Fails over from the current primary managed instance to this managed instance. This operation might result in data loss.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}/forceFailoverAllowDataLoss",
      operationId: "InstanceFailoverGroups_ForceFailoverAllowDataLoss",
      inputSchema: failoverGroupScopeSchema,
      handler: (input) =>
        run(
          failoverGroupScopeSchema,
          input,
          async (parsed): Promise<InstanceFailoverGroup> =>
            client.forceFailoverAllowDataLoss({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              locationName: parsed.locationName,
              failoverGroupName: parsed.failoverGroupName,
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
