import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityCenterClient,
  operationName,
  pathParameters,
  redactSecrets,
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

/** Semantic MCP server exposing every operation of the Security Center API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest accepted free-form string input (bounds ReDoS and payload size). */
const MAX_INPUT_LENGTH = 2_048;
/** Longest accepted OData expression. */
const MAX_ODATA_LENGTH = 512;
/** Longest error text echoed back to a caller. */
const MAX_ERROR_TEXT = 512;

/** Reject path traversal, encoded separators and control characters. */
const SAFE_SEGMENT = /^(?!.*(?:\.\.|%2e|%2f|%5c|[\\/]|[\u0000-\u001f\u007f]))[^]{1,512}$/;

/** Azure subscription identifier (a GUID). */
const SUBSCRIPTION_ID = /^[0-9a-fA-F-]{1,64}$/;
/** Azure region name. */
const REGION_NAME = /^[a-z]{2,}(?:[a-z0-9]{2,})?$/;
/** ARM resource id: bounded, dot-free, control-character free. */
const ARM_ID = /^(?!.*(?:\.\.|[\u0000-\u001f\u007f\\]))[^]{1,512}$/;

/** Per path parameter constraint: the schema plus its prose description. */
interface ParamRule {
  readonly schema: z.ZodTypeAny;
  readonly description: string;
}

function segment(description: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(MAX_INPUT_LENGTH)
    .regex(SAFE_SEGMENT, "Unsafe path parameter value rejected.")
    .describe(description);
}

function armId(description: string): z.ZodString {
  return z.string().min(1).max(MAX_INPUT_LENGTH).regex(ARM_ID, "Unsafe resource id rejected.").describe(description);
}

function identifier(description: string): ParamRule {
  return { schema: segment(description), description };
}

/** Rules for every path parameter of the OpenAPI document. */
const PARAMS: Readonly<Record<string, ParamRule>> = {
  subscriptionId: {
    schema: z.string().regex(SUBSCRIPTION_ID, "Unsafe subscription id rejected."),
    description: "Azure subscription ID (a GUID).",
  },
  resourceGroupName: identifier("The name of the resource group within the user's subscription (case insensitive)."),
  ascLocation: {
    schema: z.string().max(64).regex(REGION_NAME, "Unsafe location name rejected."),
    description: "The location where ASC stores the data of the subscription (home region).",
  },
  alertName: identifier("Name of the alert object."),
  alertUpdateActionType: {
    schema: z.enum(["Dismiss", "Reactivate"]),
    description: "Type of the action to do on the alert.",
  },
  taskName: identifier("Name of the task object (a GUID)."),
  taskUpdateActionType: {
    schema: z.enum(["Activate", "Dismiss", "Start", "Resolve", "Close"]),
    description: "Type of the action to do on the task.",
  },
  jitNetworkAccessPolicyName: identifier("Name of a Just-in-Time access configuration policy."),
  jitNetworkAccessPolicyInitiateType: {
    schema: z.enum(["initiate"]),
    description: "Type of the action to do on the JIT access policy.",
  },
  connectionType: { schema: z.enum(["Internal", "External"]), description: "The type of allowed connections." },
  discoveredSecuritySolutionName: identifier("Name of a discovered security solution."),
  externalSecuritySolutionsName: identifier("Name of an external security solution."),
  topologyResourceName: identifier("Name of a topology resources collection."),
};

/** Rule for a path parameter, falling back to a safe generic segment. */
function ruleFor(name: string): ParamRule {
  return PARAMS[name] ?? identifier(`Path parameter ${name}.`);
}

const odataShape = {
  filter: z.string().max(MAX_ODATA_LENGTH).optional().describe("OData filter. Optional."),
  select: z.string().max(MAX_ODATA_LENGTH).optional().describe("OData select. Optional."),
  expand: z.string().max(MAX_ODATA_LENGTH).optional().describe("OData expand. Optional."),
};

const portNumber = z.number().int().min(0).max(65535).describe("Port number.");

const jitPort = z
  .object({
    allowedSourceAddressPrefix: z.string().max(MAX_ODATA_LENGTH).optional(),
    allowedSourceAddressPrefixes: z.array(z.string().max(MAX_ODATA_LENGTH)).max(32).optional(),
    maxRequestAccessDuration: z.string().max(64).describe("Maximum duration requests can be made for (ISO 8601)."),
    number: portNumber,
    protocol: z.enum(["TCP", "UDP", "*"]),
  })
  .strict();

const jitMachine = z
  .object({
    id: armId("Resource ID of the virtual machine that is linked to this policy."),
    ports: z.array(jitPort).max(64).describe("Port configurations for the virtual machine."),
  })
  .strict();

/** Bodies accepted by the operations flagged `b` in the SDK table. */
const BODIES: Readonly<Record<string, z.ZodTypeAny>> = {
  JitNetworkAccessPolicies_CreateOrUpdate: z
    .object({
      id: z.string().max(MAX_INPUT_LENGTH).optional(),
      name: z.string().max(MAX_INPUT_LENGTH).optional(),
      type: z.string().max(MAX_INPUT_LENGTH).optional(),
      kind: z.string().max(MAX_INPUT_LENGTH).optional(),
      location: z.string().max(MAX_INPUT_LENGTH).optional(),
      properties: z
        .object({ virtualMachines: z.array(jitMachine).max(64) })
        .strict()
        .describe("JIT network access policy properties."),
    })
    .strict()
    .describe("The Just-in-Time access control policy to create."),
  JitNetworkAccessPolicies_Initiate: z
    .object({
      virtualMachines: z
        .array(
          z
            .object({
              id: armId("Resource ID of the virtual machine that is linked to this policy."),
              ports: z
                .array(
                  z
                    .object({
                      allowedSourceAddressPrefix: z.string().max(MAX_ODATA_LENGTH).optional(),
                      endTimeUtc: z.string().max(64).describe("The time to close the request in UTC."),
                      number: portNumber,
                    })
                    .strict()
                )
                .max(64),
            })
            .strict()
        )
        .max(64)
        .describe("A list of virtual machines and ports to open access for."),
    })
    .strict()
    .describe("The request body to initiate JIT access."),
};

/** Short human descriptions keyed by operation id. */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  Operations_List: "Exposes all available operations for discovery purposes.",
  Alerts_List: "List all the alerts that are associated with the subscription.",
  Alerts_ListByResourceGroup: "List all the alerts that are associated with the resource group.",
  Alerts_ListSubscriptionLevelAlertsByRegion: "List the subscription alerts stored in a specific location.",
  Alerts_ListResourceGroupLevelAlertsByRegion: "List the resource group alerts stored in a specific location.",
  Alerts_GetSubscriptionLevelAlert: "Get an alert that is associated with a subscription.",
  Alerts_GetResourceGroupLevelAlerts: "Get an alert that is associated a resource group or a resource in it.",
  Alerts_UpdateSubscriptionLevelAlertState: "Update the alert's state.",
  Alerts_UpdateResourceGroupLevelAlertState: "Update the alert's state.",
  AllowedConnections_List: "Gets the list of all possible traffic between resources for the subscription.",
  AllowedConnections_ListByHomeRegion: "Gets the list of all possible traffic between resources for the subscription and location.",
  AllowedConnections_Get: "Gets the list of all possible traffic between resources for the subscription and location, based on connection type.",
  DiscoveredSecuritySolutions_List: "Gets a list of discovered Security Solutions for the subscription.",
  DiscoveredSecuritySolutions_ListByHomeRegion: "Gets a list of discovered Security Solutions for the subscription and location.",
  DiscoveredSecuritySolutions_Get: "Gets a specific discovered Security Solution.",
  ExternalSecuritySolutions_List: "Gets a list of external security solutions for the subscription.",
  ExternalSecuritySolutions_ListByHomeRegion: "Gets a list of external Security Solutions for the subscription and location.",
  ExternalSecuritySolutions_Get: "Gets a specific external Security Solution.",
  JitNetworkAccessPolicies_List: "Policies for protecting resources using Just-in-Time access control.",
  JitNetworkAccessPolicies_ListByRegion: "Policies for protecting resources using Just-in-Time access control, by location.",
  JitNetworkAccessPolicies_ListByResourceGroup: "Policies for protecting resources using Just-in-Time access control for a resource group.",
  JitNetworkAccessPolicies_ListByResourceGroupAndRegion: "Policies for protecting resources using Just-in-Time access control, by resource group and location.",
  JitNetworkAccessPolicies_Get: "Policies for protecting resources using Just-in-Time access control.",
  JitNetworkAccessPolicies_Delete: "Delete a Just-in-Time access control policy.",
  JitNetworkAccessPolicies_CreateOrUpdate: "Create a policy for protecting resources using Just-in-Time access control.",
  JitNetworkAccessPolicies_Initiate: "Initiate a JIT access from a specific Just-in-Time policy configuration.",
  Locations_List: "The location of the responsible ASC of the specific subscription (home region).",
  Locations_Get: "Details of a specific location.",
  Tasks_List: "Recommended tasks that will help improve the security of the subscription proactively.",
  Tasks_ListByHomeRegion: "Recommended tasks that will help improve the security of the subscription proactively.",
  Tasks_ListByResourceGroup: "Recommended tasks that will help improve the security of the subscription proactively.",
  Tasks_GetSubscriptionLevelTask: "Recommended tasks that will help improve the security of the subscription proactively.",
  Tasks_GetResourceGroupLevelTask: "Recommended tasks that will help improve the security of the subscription proactively.",
  Tasks_UpdateSubscriptionLevelTaskState: "Recommended tasks that will help improve the security of the subscription proactively.",
  Tasks_UpdateResourceGroupLevelTaskState: "Recommended tasks that will help improve the security of the subscription proactively.",
  Topology_List: "Gets a list that allows to build a topology view of a subscription.",
  Topology_ListByHomeRegion: "Gets a list that allows to build a topology view of a subscription and location.",
  Topology_Get: "Gets a specific topology component.",
};

/** `Alerts_ListByResourceGroup` -> `alerts_list_by_resource_group`. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function truncate(text: string): string {
  return text.length > MAX_ERROR_TEXT ? `${text.slice(0, MAX_ERROR_TEXT)}...` : text;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Values that must never be echoed; populated by {@link createMcpTools}. */
const TOOL_SECRETS: (string | undefined)[] = [];

/**
 * Convert any thrown value into a bounded, secret-free error result.
 *
 * Only the message is echoed, never the request headers or token, and it is
 * capped so a hostile upstream body cannot flood the caller.
 */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = truncate(redactSecrets(raw, TOOL_SECRETS));
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** One row of the generated catalogue. */
interface ToolRow {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly keys: readonly string[];
  readonly schema: z.ZodObject<Record<string, z.ZodTypeAny>>;
  readonly filter: boolean;
  readonly body: boolean;
}

/** Endpoints taking all three OData parameters. */
const ODATA: ReadonlySet<string> = new Set([
  "Alerts_List",
  "Alerts_ListByResourceGroup",
  "Alerts_ListSubscriptionLevelAlertsByRegion",
  "Alerts_ListResourceGroupLevelAlertsByRegion",
]);

/** Endpoints taking `$filter` only. */
const FILTER_ONLY: ReadonlySet<string> = new Set([
  "Tasks_List",
  "Tasks_ListByHomeRegion",
  "Tasks_ListByResourceGroup",
]);

function buildRows(): readonly ToolRow[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const keys = pathParameters(endpoint.path);
    const shape: Record<string, z.ZodTypeAny> = {};
    for (const key of keys) {
      shape[key] = ruleFor(key).schema;
    }
    const odata = ODATA.has(endpoint.operationId);
    const filter = odata || FILTER_ONLY.has(endpoint.operationId);
    if (filter) {
      shape.filter = odataShape.filter;
      if (odata) {
        shape.select = odataShape.select;
        shape.expand = odataShape.expand;
      }
    }
    const bodySchema = BODIES[endpoint.operationId];
    const body = bodySchema !== undefined;
    if (bodySchema !== undefined) {
      shape.body = bodySchema;
    }
    return {
      name: toolName(endpoint.operationId),
      description: DESCRIPTIONS[endpoint.operationId] ?? `Calls ${endpoint.method} ${endpoint.path}.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      keys,
      schema: z.object(shape).strict(),
      filter,
      body,
    };
  });
}

const ROWS: readonly ToolRow[] = buildRows();

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const message = parsed.error.issues
      .slice(0, 8)
      .map((issue) => truncate(issue.message))
      .join("; ");
    return errorResult(new Error(message));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SecurityCenterClient): readonly McpTool[] {
  const methods = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
  return ROWS.map((row) => {
    const call = methods[operationName(row.operationId)] as (...args: unknown[]) => Promise<unknown>;
    const handler = async (input: unknown): Promise<McpToolResult> =>
      run(row.schema, input, async (parsed: Record<string, unknown>): Promise<unknown> => {
        const args: unknown[] = row.keys.map((key) => parsed[key]);
        if (row.filter) {
          args.push({ filter: parsed.filter, select: parsed.select, expand: parsed.expand });
        }
        if (row.body) {
          args.push(parsed.body);
        }
        args.push({});
        return call.apply(client, args);
      });
    return {
      name: row.name,
      description: row.description,
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema: row.schema,
      handler,
    };
  });
}

/** Semantic MCP server over an SDK client. */
export function createMcpServer(client: SecurityCenterClient): McpServer {
  const tools = createMcpTools(client);
  const byName: ReadonlyMap<string, McpTool> = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
      if (tool === undefined) {
        return { content: [{ type: "text", text: `Unknown tool: ${truncate(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SecurityCenterClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SecurityCenterClient());
