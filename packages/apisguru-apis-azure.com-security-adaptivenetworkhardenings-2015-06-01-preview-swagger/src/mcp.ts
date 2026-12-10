import { z } from "zod";
import {
  AdaptiveNetworkHardeningsClient,
  ApiError,
  type AdaptiveNetworkHardening,
  type AdaptiveNetworkHardeningEnforceRequest,
  type AdaptiveNetworkHardeningsList,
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

/** Semantic MCP server exposing every operation of the Adaptive Network Hardenings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-adaptivenetworkhardenings-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .regex(
    /^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/,
    "subscriptionId must be a GUID"
  )
  .describe("Azure subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "resourceGroupName contains invalid characters")
  .describe("The name of the resource group within the user's subscription. The name is case insensitive.");

const resourceNamespaceSchema = z.string().min(1).describe("The Namespace of the resource.");

const resourceTypeSchema = z.string().min(1).describe("The type of the resource.");

const resourceNameSchema = z.string().min(1).describe("Name of the resource.");

const adaptiveNetworkHardeningResourceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Adaptive Network Hardening resource.");

const extendedResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceNamespace: resourceNamespaceSchema,
    resourceType: resourceTypeSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const adaptiveNetworkHardeningSchema = extendedResourceSchema
  .extend({ adaptiveNetworkHardeningResourceName: adaptiveNetworkHardeningResourceNameSchema })
  .strict();

const ruleSchema = z
  .object({
    destinationPort: z.number().int().min(0).max(65535).optional().describe("The destination port of the rule."),
    direction: z.enum(["Inbound", "Outbound"]).optional().describe("The rule's direction."),
    ipAddresses: z
      .array(z.string())
      .optional()
      .describe("The remote IP addresses allowed to communicate on the rule's destination port and protocol."),
    name: z.string().optional().describe("The name of the rule."),
    protocols: z.array(z.enum(["TCP", "UDP"])).optional().describe("The rule's transport protocols."),
  })
  .strict();

const enforceRequestSchema: z.ZodType<AdaptiveNetworkHardeningEnforceRequest> = z
  .object({
    networkSecurityGroups: z
      .array(z.string())
      .describe(
        "The Azure resource IDs of the effective network security groups that will be updated with the created security rules from the Adaptive Network Hardening rules"
      ),
    rules: z.array(ruleSchema).describe("The rules to enforce"),
  })
  .strict();

const enforceSchema = adaptiveNetworkHardeningSchema
  .extend({ body: enforceRequestSchema.describe("The rules to enforce on the NSG(s) listed in the request.") })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AdaptiveNetworkHardeningsClient): readonly McpTool[] {
  return [
    {
      name: "adaptive_network_hardenings_list_by_extended_resource",
      description: "Gets a list of Adaptive Network Hardenings resources in scope of an extended resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings",
      operationId: "AdaptiveNetworkHardenings_ListByExtendedResource",
      inputSchema: extendedResourceSchema,
      handler: (input) =>
        run(
          extendedResourceSchema,
          input,
          async (parsed): Promise<AdaptiveNetworkHardeningsList> => client.listByExtendedResource(parsed)
        ),
    },
    {
      name: "adaptive_network_hardenings_get",
      description: "Gets a single Adaptive Network Hardening resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings/{adaptiveNetworkHardeningResourceName}",
      operationId: "AdaptiveNetworkHardenings_Get",
      inputSchema: adaptiveNetworkHardeningSchema,
      handler: (input) =>
        run(
          adaptiveNetworkHardeningSchema,
          input,
          async (parsed): Promise<AdaptiveNetworkHardening> => client.get(parsed)
        ),
    },
    {
      name: "adaptive_network_hardenings_enforce",
      description: "Enforces the given rules on the NSG(s) listed in the request.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings/{adaptiveNetworkHardeningResourceName}/{adaptiveNetworkHardeningEnforceAction}",
      operationId: "AdaptiveNetworkHardenings_Enforce",
      inputSchema: enforceSchema,
      handler: (input) =>
        run(enforceSchema, input, async (parsed): Promise<null> => {
          await client.enforce(parsed, parsed.body);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AdaptiveNetworkHardeningsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AdaptiveNetworkHardeningsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AdaptiveNetworkHardeningsClient());
