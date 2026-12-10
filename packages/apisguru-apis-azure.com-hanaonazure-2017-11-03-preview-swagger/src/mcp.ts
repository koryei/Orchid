import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type HanaInstance,
  type SapMonitor,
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

/** Semantic MCP server exposing every operation of the HANA on Azure API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hanaonazure-2017-11-03-preview-swagger";
const SERVER_VERSION = "2017-11-03-preview";

const subscriptionId = z.string().min(1).describe("Azure subscription ID (GUID) that owns the resources");
const resourceGroupName = z.string().min(1).describe("Name of the Azure resource group");
const hanaInstanceName = z.string().min(1).describe("Name of the SAP HANA on Azure instance");
const sapMonitorName = z.string().min(1).describe("Name of the SAP monitor resource");

const tagsSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Tags field applied to the resource"),
  })
  .strict();

const hanaInstanceBodySchema = z
  .object({
    location: z.string().min(1).describe("Azure region of the HANA instance"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        partnerNodeId: z.string().optional().describe("ARM ID of the partner HANA instance"),
        hardwareProfile: z
          .object({ hanaInstanceSize: z.string().optional(), hardwareType: z.string().optional() })
          .optional(),
        networkProfile: z
          .object({
            circuitId: z.string().optional(),
            networkInterfaces: z.array(z.object({ ipAddress: z.string().optional() })).optional(),
          })
          .optional(),
        osProfile: z
          .object({
            computerName: z.string().optional(),
            sshPublicKey: z.string().optional(),
          })
          .optional(),
        storageProfile: z
          .object({
            nfsIpAddress: z.string().optional(),
            osDisks: z
              .array(z.object({ diskSizeGB: z.number().optional(), name: z.string().optional() }))
              .optional(),
          })
          .optional(),
      })
      .optional()
      .describe("HANA instance properties"),
  })
  .strict();

const sapMonitorBodySchema = z
  .object({
    location: z.string().min(1).describe("Azure region of the SAP monitor"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        enableCustomerAnalytics: z.boolean().optional(),
        hanaDbCredentialsMsiId: z.string().optional(),
        hanaDbName: z.string().optional(),
        hanaDbPassword: z.string().optional(),
        hanaDbPasswordKeyVaultUrl: z.string().optional(),
        hanaDbSqlPort: z.number().int().optional(),
        hanaDbUsername: z.string().optional(),
        hanaHostname: z.string().optional(),
        hanaSubnet: z.string().optional(),
        keyVaultId: z.string().optional(),
        logAnalyticsWorkspaceArmId: z.string().optional(),
        logAnalyticsWorkspaceId: z.string().optional(),
        logAnalyticsWorkspaceSharedKey: z.string().optional(),
      })
      .optional()
      .describe("SAP monitor properties"),
  })
  .strict();

const emptySchema = z.object({}).strict();
const subscriptionPath = z.object({ subscriptionId }).strict();
const groupPath = z.object({ subscriptionId, resourceGroupName }).strict();
const hanaPath = z.object({ subscriptionId, resourceGroupName, hanaInstanceName }).strict();
const monitorPath = z.object({ subscriptionId, resourceGroupName, sapMonitorName }).strict();
const hanaTagsPath = z.object({ subscriptionId, resourceGroupName, hanaInstanceName, body: tagsSchema }).strict();
const monitorTagsPath = z
  .object({ subscriptionId, resourceGroupName, sapMonitorName, body: tagsSchema })
  .strict();
const hanaCreatePath = z
  .object({ subscriptionId, resourceGroupName, hanaInstanceName, body: hanaInstanceBodySchema })
  .strict();
const monitorCreatePath = z
  .object({ subscriptionId, resourceGroupName, sapMonitorName, body: sapMonitorBodySchema })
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

const endpointByOperationId = new Map<string, { method: string; path: string }>(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, { method: endpoint.method, path: endpoint.path }])
);

function bind<Schema extends z.ZodTypeAny>(
  operationId: string,
  name: string,
  description: string,
  inputSchema: Schema,
  handler: (input: unknown) => Promise<McpToolResult>
): McpTool {
  const endpoint = endpointByOperationId.get(operationId);
  if (!endpoint) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return { name, description, method: endpoint.method, path: endpoint.path, operationId, inputSchema, handler };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    bind(
      "Operations_List",
      "operations_list",
      "List every SAP HANA management operation supported by the HANA resource provider.",
      emptySchema,
      (input) => run(emptySchema, input, async () => client.operationsList())
    ),
    bind(
      "HanaInstances_List",
      "hana_instances_list",
      "List all SAP HANA instances in the given subscription with their properties.",
      subscriptionPath,
      (input) => run(subscriptionPath, input, async (parsed) => client.hanaInstancesList(parsed.subscriptionId))
    ),
    bind(
      "SapMonitors_List",
      "sap_monitors_list",
      "List all SAP monitors in the given subscription with their properties.",
      subscriptionPath,
      (input) => run(subscriptionPath, input, async (parsed) => client.sapMonitorsList(parsed.subscriptionId))
    ),
    bind(
      "HanaInstances_ListByResourceGroup",
      "hana_instances_list_by_resource_group",
      "List all SAP HANA instances inside one subscription and resource group.",
      groupPath,
      (input) =>
        run(groupPath, input, async (parsed) =>
          client.hanaInstancesListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        )
    ),
    bind(
      "HanaInstances_Delete",
      "hana_instances_delete",
      "Delete a SAP HANA instance (long running) and return the operation status.",
      hanaPath,
      (input) =>
        run(hanaPath, input, async (parsed) =>
          client.hanaInstancesDelete(parsed.subscriptionId, parsed.resourceGroupName, parsed.hanaInstanceName)
        )
    ),
    bind(
      "HanaInstances_Get",
      "hana_instances_get",
      "Get the properties of a single SAP HANA instance.",
      hanaPath,
      (input) =>
        run(hanaPath, input, async (parsed) =>
          client.hanaInstancesGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.hanaInstanceName)
        )
    ),
    bind(
      "HanaInstances_Update",
      "hana_instances_update",
      "Patch the tags field of a SAP HANA instance.",
      hanaTagsPath,
      (input) =>
        run(hanaTagsPath, input, async (parsed) =>
          client.hanaInstancesUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.hanaInstanceName,
            parsed.body
          )
        )
    ),
    bind(
      "HanaInstances_Create",
      "hana_instances_create",
      "Create a SAP HANA instance (long running) from a HANA instance payload.",
      hanaCreatePath,
      (input) =>
        run(hanaCreatePath, input, async (parsed) =>
          client.hanaInstancesCreate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.hanaInstanceName,
            parsed.body as HanaInstance
          )
        )
    ),
    bind(
      "HanaInstances_Restart",
      "hana_instances_restart",
      "Restart a SAP HANA instance (long running) and return the operation status.",
      hanaPath,
      (input) =>
        run(hanaPath, input, async (parsed) =>
          client.hanaInstancesRestart(parsed.subscriptionId, parsed.resourceGroupName, parsed.hanaInstanceName)
        )
    ),
    bind(
      "HanaInstances_Shutdown",
      "hana_instances_shutdown",
      "Shut down a SAP HANA instance (long running) and return the operation status.",
      hanaPath,
      (input) =>
        run(hanaPath, input, async (parsed) =>
          client.hanaInstancesShutdown(parsed.subscriptionId, parsed.resourceGroupName, parsed.hanaInstanceName)
        )
    ),
    bind(
      "HanaInstances_Start",
      "hana_instances_start",
      "Start a SAP HANA instance (long running) and return the operation status.",
      hanaPath,
      (input) =>
        run(hanaPath, input, async (parsed) =>
          client.hanaInstancesStart(parsed.subscriptionId, parsed.resourceGroupName, parsed.hanaInstanceName)
        )
    ),
    bind(
      "SapMonitors_Delete",
      "sap_monitors_delete",
      "Delete a SAP monitor (long running) and return the operation status.",
      monitorPath,
      (input) =>
        run(monitorPath, input, async (parsed) =>
          client.sapMonitorsDelete(parsed.subscriptionId, parsed.resourceGroupName, parsed.sapMonitorName)
        )
    ),
    bind(
      "SapMonitors_Get",
      "sap_monitors_get",
      "Get the properties of a single SAP monitor.",
      monitorPath,
      (input) =>
        run(monitorPath, input, async (parsed) =>
          client.sapMonitorsGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.sapMonitorName)
        )
    ),
    bind(
      "SapMonitors_Update",
      "sap_monitors_update",
      "Patch the tags field of a SAP monitor.",
      monitorTagsPath,
      (input) =>
        run(monitorTagsPath, input, async (parsed) =>
          client.sapMonitorsUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.sapMonitorName,
            parsed.body
          )
        )
    ),
    bind(
      "SapMonitors_Create",
      "sap_monitors_create",
      "Create a SAP monitor (long running) from a SAP monitor payload.",
      monitorCreatePath,
      (input) =>
        run(monitorCreatePath, input, async (parsed) =>
          client.sapMonitorsCreate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.sapMonitorName,
            parsed.body as SapMonitor
          )
        )
    ),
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
