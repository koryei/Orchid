import { z } from "zod";
import {
  buildMcpServer,
  buildToolCatalogue,
  textResult,
  type McpServer,
  type McpTool,
  type McpToolResult,
  type ToolFactory,
} from "@factory/core/mcp";
import { SDK_ENDPOINTS, SecurityCenterClient, operationName, pathParameters } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export type McpToolResultEnvelope = McpToolResult;

/** A semantic MCP tool bound to one OpenAPI operation. */
export type McpToolDefinition = McpTool;

const SERVER_NAME = "apisguru-apis-azure.com-security-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_INPUT_LENGTH = 2_048;
const MAX_ODATA_LENGTH = 512;
const MAX_ERROR_TEXT = 512;

/** Reject path traversal, encoded separators and control characters. */
const SAFE_SEGMENT = /^(?!.*(?:\.\.|%2e|%2f|%5c|[\\/]|[\u0000-\u001f\u007f]))[^]{1,512}$/;
const SUBSCRIPTION_ID = /^[0-9a-fA-F-]{1,64}$/;
const REGION_NAME = /^[a-z]{2,}(?:[a-z0-9]{2,})?$/;

function segment(description: string): z.ZodString {
  return z.string().min(1).max(MAX_INPUT_LENGTH).regex(SAFE_SEGMENT, "Unsafe path parameter value rejected.").describe(description);
}

/** Schema and prose of one path parameter. */
interface ParamRule {
  readonly schema: z.ZodTypeAny;
  readonly description: string;
}

function identifier(description: string): ParamRule {
  return { schema: segment(description), description };
}

/** Rules for every path parameter of the OpenAPI document. */
const PARAMS: Readonly<Record<string, ParamRule>> = {
  subscriptionId: {
    schema: z.string().min(1).max(64).regex(SUBSCRIPTION_ID, "Unsafe subscription id rejected."),
    description: "Azure subscription ID (a GUID).",
  },
  resourceGroupName: identifier("The name of the resource group within the user's subscription."),
  ascLocation: {
    schema: z.string().max(64).regex(REGION_NAME, "Unsafe location name rejected."),
    description: "The location where ASC stores the data of the subscription (home region).",
  },
  alertName: identifier("Name of the alert object."),
  alertUpdateActionType: { schema: z.enum(["Dismiss", "Reactivate"]), description: "Type of the action to do on the alert." },
  taskName: identifier("Name of the task object (a GUID)."),
  taskUpdateActionType: {
    schema: z.enum(["Activate", "Dismiss", "Start", "Resolve", "Close"]),
    description: "Type of the action to do on the task.",
  },
  jitNetworkAccessPolicyName: identifier("Name of a Just-in-Time access configuration policy."),
  jitNetworkAccessPolicyInitiateType: { schema: z.enum(["initiate"]), description: "Type of the action to do on the JIT access policy." },
  connectionType: { schema: z.enum(["Internal", "External"]), description: "The type of allowed connections." },
  discoveredSecuritySolutionName: identifier("Name of a discovered security solution."),
  externalSecuritySolutionsName: identifier("Name of an external security solution."),
  topologyResourceName: identifier("Name of a topology resources collection."),
};

function ruleFor(name: string): ParamRule {
  return PARAMS[name] ?? identifier(`Path parameter ${name}.`);
}

/**
 * Convert any thrown value into a bounded, secret-free error result.
 *
 * The HTTP status is read from the error's `status` field, so the prefix
 * survives even when the error class is re-instantiated across module graphs.
 */
function toolError(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = raw.length > MAX_ERROR_TEXT ? `${raw.slice(0, MAX_ERROR_TEXT)}...` : raw;
  const candidate = error === null || typeof error !== "object" ? undefined : (error as { status?: unknown }).status;
  const status = typeof candidate === "number" ? candidate : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

const odataShape = {
  filter: z.string().max(MAX_ODATA_LENGTH).optional().describe("OData filter. Optional."),
  select: z.string().max(MAX_ODATA_LENGTH).optional().describe("OData select. Optional."),
  expand: z.string().max(MAX_ODATA_LENGTH).optional().describe("OData expand. Optional."),
};

const portNumber = z.number().int().min(0).max(65535).describe("Port number.");

const jitPort = z.object({
  allowedSourceAddressPrefix: z.string().max(MAX_ODATA_LENGTH).optional(),
  allowedSourceAddressPrefixes: z.array(z.string().max(MAX_ODATA_LENGTH)).max(32).optional(),
  maxRequestAccessDuration: z.string().max(64).describe("Maximum duration requests can be made for (ISO 8601)."),
  number: portNumber,
  protocol: z.enum(["TCP", "UDP", "*"]),
}).strict();

const jitMachine = z.object({
  id: segment("Resource ID of the virtual machine that is linked to this policy."),
  ports: z.array(jitPort).max(64).describe("Port configurations for the virtual machine."),
}).strict();

/** Bodies accepted by the operations flagged `b` in the SDK table. */
const BODIES: Readonly<Record<string, z.ZodTypeAny>> = {
  JitNetworkAccessPolicies_CreateOrUpdate: z.object({
    id: z.string().max(MAX_INPUT_LENGTH).optional(),
    name: z.string().max(MAX_INPUT_LENGTH).optional(),
    type: z.string().max(MAX_INPUT_LENGTH).optional(),
    kind: z.string().max(MAX_INPUT_LENGTH).optional(),
    location: z.string().max(MAX_INPUT_LENGTH).optional(),
    properties: z.object({ virtualMachines: z.array(jitMachine).max(64) }).strict(),
  }).strict().describe("The Just-in-Time access control policy to create."),
  JitNetworkAccessPolicies_Initiate: z.object({
    virtualMachines: z.array(z.object({
      id: segment("Resource ID of the virtual machine that is linked to this policy."),
      ports: z.array(z.object({
        allowedSourceAddressPrefix: z.string().max(MAX_ODATA_LENGTH).optional(),
        endTimeUtc: z.string().max(64).describe("The time to close the request in UTC."),
        number: portNumber,
      }).strict()).max(64),
    }).strict()).max(64),
  }).strict().describe("The request body to initiate JIT access."),
};

/** Endpoints taking all three OData parameters. */
const ODATA: ReadonlySet<string> = new Set([
  "Alerts_List",
  "Alerts_ListByResourceGroup",
  "Alerts_ListSubscriptionLevelAlertsByRegion",
  "Alerts_ListResourceGroupLevelAlertsByRegion",
]);

/** Endpoints taking `$filter` only. */
const FILTER_ONLY: ReadonlySet<string> = new Set(["Tasks_List", "Tasks_ListByHomeRegion", "Tasks_ListByResourceGroup"]);

/** Human description of one generated tool. */
function describe(operationId: string, method: string, path: string): string {
  return `${operationId.replace(/_/g, " ")} (${method} ${path}).`;
}

/** `Alerts_ListByResourceGroup` -> `alerts_list_by_resource_group`. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

type Method = (...args: unknown[]) => Promise<unknown>;

/** One generated tool factory, built from its endpoint row. */
function buildTool(endpoint: (typeof SDK_ENDPOINTS)[number]): ToolFactory<SecurityCenterClient> {
  const keys = pathParameters(endpoint.path);
  const odata = ODATA.has(endpoint.operationId);
  const filter = odata || FILTER_ONLY.has(endpoint.operationId);
  const bodySchema = BODIES[endpoint.operationId];
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of keys) {
    shape[key] = ruleFor(key).schema;
  }
  if (filter) {
    shape.filter = odataShape.filter;
    if (odata) {
      shape.select = odataShape.select;
      shape.expand = odataShape.expand;
    }
  }
  if (bodySchema !== undefined) {
    shape.body = bodySchema;
  }
  const schema = z.object(shape).strict();
  return (client: SecurityCenterClient) => {
    const methods = client as unknown as Record<string, Method | undefined>;
    const name = operationName(endpoint.operationId);
    return {
      name: toolName(endpoint.operationId),
      description: describe(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return toolError(new Error(parsed.error.issues.slice(0, 8).map((issue) => issue.message).join("; ")));
        }
        const method = methods[name];
        if (method === undefined) {
          return toolError(new Error(`Unsupported operation: ${endpoint.operationId}`));
        }
        const args: unknown[] = keys.map((key) => String(parsed.data[key]));
        if (filter) {
          args.push({ filter: parsed.data.filter, select: parsed.data.select, expand: parsed.data.expand });
        }
        if (bodySchema !== undefined) {
          args.push(parsed.data.body);
        }
        args.push({});
        try {
          return textResult(await method.apply(client, args));
        } catch (error) {
          return toolError(error);
        }
      },
    };
  };
}

/** Tool factories for 100% of the OpenAPI operations. */
const FACTORIES: readonly ToolFactory<SecurityCenterClient>[] = SDK_ENDPOINTS.map(buildTool);

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SecurityCenterClient): readonly McpTool[] {
  return buildToolCatalogue(FACTORIES, client);
}

/** Semantic MCP server over an SDK client. */
export function createMcpServer(client: SecurityCenterClient): McpServer {
  return buildMcpServer({ name: SERVER_NAME, version: SERVER_VERSION, tools: createMcpTools(client) });
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SecurityCenterClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SecurityCenterClient());
