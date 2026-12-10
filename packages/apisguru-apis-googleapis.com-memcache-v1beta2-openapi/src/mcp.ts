import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplyParametersRequest,
  type ApplySoftwareUpdateRequest,
  type Instance,
  type JsonObject,
  type ListInstancesResponse,
  type ListLocationsResponse,
  type ListOperationsResponse,
  type Operation,
  type RescheduleMaintenanceRequest,
  type UpdateParametersRequest,
  type UpgradeInstanceRequest,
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

/** Semantic MCP server exposing every operation of the Memcached API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-memcache-v1beta2-openapi";
const SERVER_VERSION = "0.1.0";

const commonQuery = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  callback: z.string().optional().describe("JSONP callback name"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket for the request"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
  uploadProtocol: z.string().optional().describe("Upload protocol for media"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  key: z.string().optional().describe("API key overriding the client key"),
  accessToken: z.string().optional().describe("Access token overriding the client token"),
};

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.string(), z.unknown());

const nodeIds = z.array(z.string().min(1)).describe("Nodes the request applies to");

const applySoftwareUpdateSchema = z
  .object({
    instance: z.string().min(1).describe("Resource name of the Memcached instance"),
    body: z
      .object({
        applyAll: z.boolean().optional().describe("Apply the update to all nodes"),
        nodeIds: nodeIds.optional(),
      })
      .strict()
      .optional()
      .describe("ApplySoftwareUpdateRequest payload"),
    ...commonQuery,
  })
  .strict();

const rescheduleMaintenanceSchema = z
  .object({
    instance: z.string().min(1).describe("Memcache instance resource name"),
    body: z
      .object({
        rescheduleType: z
          .enum(["RESCHEDULE_TYPE_UNSPECIFIED", "IMMEDIATE", "NEXT_AVAILABLE_WINDOW", "SPECIFIC_TIME"])
          .optional()
          .describe("How to reschedule the maintenance"),
        scheduleTime: z.string().optional().describe("RFC 3339 timestamp for SPECIFIC_TIME"),
      })
      .strict()
      .optional()
      .describe("RescheduleMaintenanceRequest payload"),
    ...commonQuery,
  })
  .strict();

const operationNameSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource"),
    ...commonQuery,
  })
  .strict();

const patchInstanceSchema = z
  .object({
    name: z.string().min(1).describe("Instance resource name"),
    updateMask: z.string().optional().describe("Mask of fields to update"),
    body: z.record(z.string(), z.unknown()).optional().describe("Instance payload"),
    ...commonQuery,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: z.string().min(1).describe("The resource that owns the locations collection"),
    filter: z.string().optional().describe("A filter to narrow down results"),
    pageSize: z.number().int().min(1).optional().describe("Maximum number of results to return"),
    pageToken: z.string().optional().describe("Token received from a previous list call"),
    ...commonQuery,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation's parent resource"),
    filter: z.string().optional().describe("The standard list filter"),
    pageSize: z.number().int().min(1).optional().describe("The standard list page size"),
    pageToken: z.string().optional().describe("The standard list page token"),
    ...commonQuery,
  })
  .strict();

const applyParametersSchema = z
  .object({
    name: z.string().min(1).describe("Resource name of the Memcached instance"),
    body: z
      .object({
        applyAll: z.boolean().optional().describe("Apply the parameter group to all nodes"),
        nodeIds: nodeIds.optional(),
      })
      .strict()
      .optional()
      .describe("ApplyParametersRequest payload"),
    ...commonQuery,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to cancel"),
    body: jsonObjectSchema.optional().describe("CancelOperationRequest payload"),
    ...commonQuery,
  })
  .strict();

const updateParametersSchema = z
  .object({
    name: z.string().min(1).describe("Resource name of the Memcached instance"),
    body: z
      .object({
        parameters: z
          .object({ id: z.string().optional(), params: z.record(z.string(), z.string()).optional() })
          .strict()
          .optional()
          .describe("The parameters to apply to the instance"),
        updateMask: z.string().optional().describe("Mask of fields to update"),
      })
      .strict()
      .optional()
      .describe("UpdateParametersRequest payload"),
    ...commonQuery,
  })
  .strict();

const upgradeInstanceSchema = z
  .object({
    name: z.string().min(1).describe("Memcache instance resource name"),
    body: z
      .object({
        memcacheVersion: z
          .enum(["MEMCACHE_VERSION_UNSPECIFIED", "MEMCACHE_1_5", "MEMCACHE_1_6_15"])
          .optional()
          .describe("Target memcached engine version"),
      })
      .strict()
      .optional()
      .describe("UpgradeInstanceRequest payload"),
    ...commonQuery,
  })
  .strict();

const listInstancesSchema = z
  .object({
    parent: z.string().min(1).describe("The instance location, e.g. projects/p/locations/us-central1"),
    filter: z.string().optional().describe("List filter"),
    orderBy: z.string().optional().describe("Sort results: name, name desc or empty"),
    pageSize: z.number().int().min(1).optional().describe("Maximum number of items to return"),
    pageToken: z.string().optional().describe("Token from a previous list call"),
    ...commonQuery,
  })
  .strict();

const createInstanceSchema = z
  .object({
    parent: z.string().min(1).describe("The instance location, e.g. projects/p/locations/us-central1"),
    instanceId: z.string().min(1).max(40).optional().describe("Logical name of the Memcached instance"),
    body: z.record(z.string(), z.unknown()).optional().describe("Instance payload"),
    ...commonQuery,
  })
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

function queryOf(parsed: Record<string, unknown>): {
  xgafv?: string;
  alt?: string;
  fields?: string;
  callback?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  uploadProtocol?: string;
  oauthToken?: string;
  key?: string;
  accessToken?: string;
} {
  const pick = <T>(value: unknown): T | undefined => (value === undefined ? undefined : (value as T));
  return {
    xgafv: pick<string>(parsed.xgafv),
    alt: pick<string>(parsed.alt),
    fields: pick<string>(parsed.fields),
    callback: pick<string>(parsed.callback),
    prettyPrint: pick<boolean>(parsed.prettyPrint),
    quotaUser: pick<string>(parsed.quotaUser),
    uploadType: pick<string>(parsed.uploadType),
    uploadProtocol: pick<string>(parsed.uploadProtocol),
    oauthToken: pick<string>(parsed.oauthToken),
    key: pick<string>(parsed.key),
    accessToken: pick<string>(parsed.accessToken),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "memcache_apply_software_update",
      description: "Updates software on the selected nodes of the Instance.",
      method: "POST",
      path: "/v1beta2/{instance}:applySoftwareUpdate",
      operationId: "memcache.projects.locations.instances.applySoftwareUpdate",
      inputSchema: applySoftwareUpdateSchema,
      handler: (input) =>
        run(applySoftwareUpdateSchema, input, async (p): Promise<Operation> =>
          client.applySoftwareUpdate(
            p.instance,
            (p.body ?? {}) as ApplySoftwareUpdateRequest,
            queryOf(p)
          )
        ),
    },
    {
      name: "memcache_reschedule_maintenance",
      description: "Performs the apply phase of the RescheduleMaintenance verb.",
      method: "POST",
      path: "/v1beta2/{instance}:rescheduleMaintenance",
      operationId: "memcache.projects.locations.instances.rescheduleMaintenance",
      inputSchema: rescheduleMaintenanceSchema,
      handler: (input) =>
        run(rescheduleMaintenanceSchema, input, async (p): Promise<Operation> =>
          client.rescheduleMaintenance(p.instance, (p.body ?? {}) as RescheduleMaintenanceRequest, queryOf(p))
        ),
    },
    {
      name: "memcache_delete_operation",
      description: "Deletes a long-running operation the client is no longer interested in.",
      method: "DELETE",
      path: "/v1beta2/{name}",
      operationId: "memcache.projects.locations.operations.delete",
      inputSchema: operationNameSchema,
      handler: (input) =>
        run(operationNameSchema, input, async (p): Promise<JsonObject> => client.deleteOperation(p.name, queryOf(p))),
    },
    {
      name: "memcache_get_operation",
      description: "Gets the latest state of a long-running operation.",
      method: "GET",
      path: "/v1beta2/{name}",
      operationId: "memcache.projects.locations.operations.get",
      inputSchema: operationNameSchema,
      handler: (input) =>
        run(operationNameSchema, input, async (p): Promise<Operation> => client.getOperation(p.name, queryOf(p))),
    },
    {
      name: "memcache_patch_instance",
      description: "Updates an existing Instance in a given project and location.",
      method: "PATCH",
      path: "/v1beta2/{name}",
      operationId: "memcache.projects.locations.instances.patch",
      inputSchema: patchInstanceSchema,
      handler: (input) =>
        run(patchInstanceSchema, input, async (p): Promise<Operation> =>
          client.patchInstance(p.name, (p.body ?? {}) as Instance, p.updateMask, queryOf(p))
        ),
    },
    {
      name: "memcache_list_locations",
      description: "Lists information about the supported locations for this service.",
      method: "GET",
      path: "/v1beta2/{name}/locations",
      operationId: "memcache.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (p): Promise<ListLocationsResponse> =>
          client.listLocations(
            p.name,
            { filter: p.filter, pageSize: p.pageSize, pageToken: p.pageToken },
            queryOf(p)
          )
        ),
    },
    {
      name: "memcache_list_operations",
      description: "Lists operations that match the specified filter in the request.",
      method: "GET",
      path: "/v1beta2/{name}/operations",
      operationId: "memcache.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (p): Promise<ListOperationsResponse> =>
          client.listOperations(
            p.name,
            { filter: p.filter, pageSize: p.pageSize, pageToken: p.pageToken },
            queryOf(p)
          )
        ),
    },
    {
      name: "memcache_apply_parameters",
      description: "Restarts the set of specified nodes to update them to the current parameter set.",
      method: "POST",
      path: "/v1beta2/{name}:applyParameters",
      operationId: "memcache.projects.locations.instances.applyParameters",
      inputSchema: applyParametersSchema,
      handler: (input) =>
        run(applyParametersSchema, input, async (p): Promise<Operation> =>
          client.applyParameters(p.name, (p.body ?? {}) as ApplyParametersRequest, queryOf(p))
        ),
    },
    {
      name: "memcache_cancel_operation",
      description: "Starts asynchronous cancellation on a long-running operation.",
      method: "POST",
      path: "/v1beta2/{name}:cancel",
      operationId: "memcache.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (p): Promise<JsonObject> =>
          client.cancelOperation(p.name, p.body ?? {}, queryOf(p))
        ),
    },
    {
      name: "memcache_update_parameters",
      description: "Stages updated Memcached parameters for an existing instance.",
      method: "PATCH",
      path: "/v1beta2/{name}:updateParameters",
      operationId: "memcache.projects.locations.instances.updateParameters",
      inputSchema: updateParametersSchema,
      handler: (input) =>
        run(updateParametersSchema, input, async (p): Promise<Operation> =>
          client.updateParameters(p.name, (p.body ?? {}) as UpdateParametersRequest, queryOf(p))
        ),
    },
    {
      name: "memcache_upgrade_instance",
      description: "Upgrades the Memcache instance to a newer memcached engine version.",
      method: "POST",
      path: "/v1beta2/{name}:upgrade",
      operationId: "memcache.projects.locations.instances.upgrade",
      inputSchema: upgradeInstanceSchema,
      handler: (input) =>
        run(upgradeInstanceSchema, input, async (p): Promise<Operation> =>
          client.upgradeInstance(p.name, (p.body ?? {}) as UpgradeInstanceRequest, queryOf(p))
        ),
    },
    {
      name: "memcache_list_instances",
      description: "Lists Instances in a given location.",
      method: "GET",
      path: "/v1beta2/{parent}/instances",
      operationId: "memcache.projects.locations.instances.list",
      inputSchema: listInstancesSchema,
      handler: (input) =>
        run(listInstancesSchema, input, async (p): Promise<ListInstancesResponse> =>
          client.listInstances(
            p.parent,
            { filter: p.filter, orderBy: p.orderBy, pageSize: p.pageSize, pageToken: p.pageToken },
            queryOf(p)
          )
        ),
    },
    {
      name: "memcache_create_instance",
      description: "Creates a new Instance in a given location.",
      method: "POST",
      path: "/v1beta2/{parent}/instances",
      operationId: "memcache.projects.locations.instances.create",
      inputSchema: createInstanceSchema,
      handler: (input) =>
        run(createInstanceSchema, input, async (p): Promise<Operation> =>
          client.createInstance(p.parent, p.instanceId, (p.body ?? {}) as Instance, queryOf(p))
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
