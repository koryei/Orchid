import { z } from "zod";
import { ComputeClient, SDK_ENDPOINTS, pathParamNames, type QueryValue } from "./client";
import { ApiError } from "./client.part";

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

/** Semantic MCP server exposing every operation of the Azure Compute API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Optional query parameters that may accompany the operations of this API. */
const OPTIONAL_QUERY: readonly { key: string; kind: "string" | "int" | "bool" }[] = [
  { key: "$expand", kind: "string" },
  { key: "$filter", kind: "string" },
  { key: "$top", kind: "int" },
  { key: "$orderby", kind: "string" },
  { key: "skipShutdown", kind: "bool" },
];

/** Query parameters that are mandatory for a given operationId. */
const REQUIRED_QUERY: Readonly<Record<string, readonly string[]>> = {
  VirtualMachineScaleSets_ForceRecoveryServiceFabricPlatformUpdateDomainWalk: ["platformUpdateDomain"],
};

const INT_QUERY: ReadonlySet<string> = new Set(["$top", "platformUpdateDomain"]);

/** Operations that accept a JSON request body. */
const BODY_OPERATIONS: ReadonlySet<string> = new Set([
  "LogAnalytics_ExportRequestRateByInterval",
  "LogAnalytics_ExportThrottledRequests",
  "AvailabilitySets_Update",
  "AvailabilitySets_CreateOrUpdate",
  "DedicatedHostGroups_Update",
  "DedicatedHostGroups_CreateOrUpdate",
  "DedicatedHosts_Update",
  "DedicatedHosts_CreateOrUpdate",
  "Images_Update",
  "Images_CreateOrUpdate",
  "ProximityPlacementGroups_Update",
  "ProximityPlacementGroups_CreateOrUpdate",
  "VirtualMachineScaleSets_Update",
  "VirtualMachineScaleSets_CreateOrUpdate",
  "VirtualMachineScaleSets_ConvertToSinglePlacementGroup",
  "VirtualMachineScaleSets_Deallocate",
  "VirtualMachineScaleSets_DeleteInstances",
  "VirtualMachineScaleSets_UpdateInstances",
  "VirtualMachineScaleSets_PerformMaintenance",
  "VirtualMachineScaleSets_PowerOff",
  "VirtualMachineScaleSets_Redeploy",
  "VirtualMachineScaleSets_Reimage",
  "VirtualMachineScaleSets_ReimageAll",
  "VirtualMachineScaleSets_Restart",
  "VirtualMachineScaleSets_Start",
  "VirtualMachineScaleSetExtensions_CreateOrUpdate",
  "VirtualMachineScaleSetVMs_Update",
  "VirtualMachineScaleSetVMs_Reimage",
  "VirtualMachines_Update",
  "VirtualMachines_CreateOrUpdate",
  "VirtualMachines_Capture",
  "VirtualMachineExtensions_Update",
  "VirtualMachineExtensions_CreateOrUpdate",
  "VirtualMachines_Reimage",
]);

const PARAM_DOCS: Readonly<Record<string, string>> = {
  subscriptionId: "The Azure subscription ID.",
  resourceGroupName: "The name of the resource group.",
  location: "The supported Azure region.",
  vmName: "The name of the virtual machine.",
  vmScaleSetName: "The name of the virtual machine scale set.",
  virtualMachineScaleSetName: "The name of the virtual machine scale set.",
  instanceId: "The instance ID of the virtual machine.",
  availabilitySetName: "The name of the availability set.",
  hostGroupName: "The name of the dedicated host group.",
  hostName: "The name of the dedicated host.",
  imageName: "The name of the image.",
  proximityPlacementGroupName: "The name of the proximity placement group.",
  publisherName: "A valid image publisher.",
  offer: "A valid image offer.",
  skus: "A valid image SKU.",
  type: "The extension image type.",
  version: "The extension or image version.",
  vmssExtensionName: "The name of the VM scale set extension.",
  vmExtensionName: "The name of the virtual machine extension.",
  $expand: "The expand expression to apply on the operation.",
  $filter: "The filter to apply on the operation.",
  $top: "The number of items to return.",
  $orderby: "The ordering expression.",
  skipShutdown: "Request non-graceful VM shutdown when true.",
  platformUpdateDomain: "The platform update domain for a manual recovery walk.",
};

/** Convert an OpenAPI operationId into a snake_case tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function describeParam(key: string): string {
  return PARAM_DOCS[key] ?? `The ${key} value.`;
}

function buildSchema(operationId: string, path: string): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(describeParam(name));
  }
  for (const { key, kind } of OPTIONAL_QUERY) {
    shape[key] =
      kind === "int"
        ? z.number().int().optional().describe(describeParam(key))
        : kind === "bool"
          ? z.boolean().optional().describe(describeParam(key))
          : z.string().optional().describe(describeParam(key));
  }
  for (const key of REQUIRED_QUERY[operationId] ?? []) {
    shape[key] = INT_QUERY.has(key)
      ? z.number().int().describe(describeParam(key))
      : z.string().min(1).describe(describeParam(key));
  }
  if (BODY_OPERATIONS.has(operationId)) {
    shape.body = z.record(z.unknown()).optional().describe("The JSON request payload.");
  }
  return z.object(shape).strict();
}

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ComputeClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint.operationId, endpoint.path);
    const pathKeys = new Set(pathParamNames(endpoint.path));
    return {
      name: toolName(endpoint.operationId),
      description: `Azure Compute ${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const pathParams: Record<string, string> = {};
        const query: Record<string, QueryValue> = {};
        let body: unknown;
        for (const [key, value] of Object.entries(parsed.data)) {
          if (value === undefined) {
            continue;
          }
          if (key === "body") {
            body = value;
          } else if (pathKeys.has(key)) {
            pathParams[key] = String(value);
          } else {
            query[key] = value as QueryValue;
          }
        }
        try {
          const result = await client.request(endpoint.method, endpoint.path, { pathParams, query, body });
          return textResult(result.data ?? { status: result.status });
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ComputeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ComputeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ComputeClient());
