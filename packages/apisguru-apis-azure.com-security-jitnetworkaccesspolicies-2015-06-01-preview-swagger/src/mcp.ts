import { z } from "zod";
import {
  ApiError,
  JitNetworkAccessPoliciesClient,
  type JitNetworkAccessPoliciesList,
  type JitNetworkAccessPolicy,
  type JitNetworkAccessPolicyInitiateRequest,
  type JitNetworkAccessRequest,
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

/** Semantic MCP server exposing every operation of the JIT policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-jitnetworkaccesspolicies-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .regex(/^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/, "subscriptionId must be an Azure subscription GUID")
  .describe("Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/, "resourceGroupName must match ^[-\\w\\._\\(\\)]+$")
  .describe("The name of the resource group within the user's subscription. The name is case insensitive.");
const ascLocationSchema = z
  .string()
  .min(1)
  .describe("The location where ASC stores the data of the subscription. Can be retrieved from Get locations.");
const jitNetworkAccessPolicyNameSchema = z
  .string()
  .min(1)
  .describe("Name of a Just-in-Time access configuration policy.");
const jitNetworkAccessPolicyInitiateTypeSchema = z
  .enum(["initiate"])
  .describe("Type of the action to do on the Just-in-Time access policy.");

const portNumberSchema = z.number().int().min(0).max(65535).describe("Port number, between 0 and 65535.");

const jitNetworkAccessPortRuleSchema = z
  .object({
    allowedSourceAddressPrefix: z
      .string()
      .optional()
      .describe('Mutually exclusive with "allowedSourceAddressPrefixes". IP address or CIDR.'),
    allowedSourceAddressPrefixes: z
      .array(z.string())
      .optional()
      .describe('Mutually exclusive with "allowedSourceAddressPrefix".'),
    maxRequestAccessDuration: z
      .string()
      .min(1)
      .describe("Maximum duration requests can be made for, in ISO 8601 duration format."),
    number: portNumberSchema,
    protocol: z.enum(["TCP", "UDP", "*"]).describe("Protocol of the port rule."),
  })
  .strict();

const jitNetworkAccessPolicyVirtualMachineSchema = z
  .object({
    id: z.string().min(1).describe("Resource ID of the virtual machine that is linked to this policy."),
    ports: z.array(jitNetworkAccessPortRuleSchema).describe("Port configurations for the virtual machine."),
    publicIpAddress: z
      .string()
      .optional()
      .describe("Public IP address of the Azure Firewall that is linked to this policy, if applicable."),
  })
  .strict();

const jitNetworkAccessRequestPortSchema = z
  .object({
    allowedSourceAddressPrefix: z.string().optional().describe("Allowed source address prefix."),
    allowedSourceAddressPrefixes: z.array(z.string()).optional().describe("Allowed source address prefixes."),
    endTimeUtc: z.string().describe("The date and time at which the request ends in UTC."),
    mappedPort: z.number().int().optional().describe("The port mapped in the Azure Firewall, if applicable."),
    number: portNumberSchema,
    status: z.enum(["Revoked", "Initiated"]).describe("The status of the port."),
    statusReason: z
      .enum(["Expired", "UserRequested", "NewerRequestInitiated"])
      .describe("A description of why the status has its value."),
  })
  .strict();

const jitNetworkAccessRequestVirtualMachineSchema = z
  .object({
    id: z.string().min(1).describe("Resource ID of the virtual machine that is linked to this policy."),
    ports: z.array(jitNetworkAccessRequestPortSchema).describe("The ports that were opened for the virtual machine."),
  })
  .strict();

const jitNetworkAccessRequestSchema = z
  .object({
    justification: z.string().optional().describe("The justification for making the initiate request."),
    requestor: z.string().min(1).describe("The identity of the person who made the request."),
    startTimeUtc: z.string().describe("The start time of the request in UTC."),
    virtualMachines: z.array(jitNetworkAccessRequestVirtualMachineSchema),
  })
  .strict();

const jitNetworkAccessPolicyPropertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("The provisioning state of the Just-in-Time policy."),
    requests: z.array(jitNetworkAccessRequestSchema).optional(),
    virtualMachines: z
      .array(jitNetworkAccessPolicyVirtualMachineSchema)
      .describe("Configurations for Microsoft.Compute/virtualMachines resource type."),
  })
  .strict();

const jitNetworkAccessPolicySchema: z.ZodType<JitNetworkAccessPolicy> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    kind: z.string().optional().describe("Kind of the resource."),
    location: z.string().optional().describe("Location where the resource is stored."),
    name: z.string().optional().describe("Resource name."),
    properties: jitNetworkAccessPolicyPropertiesSchema,
    type: z.string().optional().describe("Resource type."),
  })
  .strict() as unknown as z.ZodType<JitNetworkAccessPolicy>;

const jitNetworkAccessPolicyInitiatePortSchema = z
  .object({
    allowedSourceAddressPrefix: z
      .string()
      .optional()
      .describe("Source of the allowed traffic. Defaults to the source IP of the initiate request."),
    endTimeUtc: z.string().min(1).describe("The time to close the request in UTC."),
    number: portNumberSchema,
  })
  .strict();

const jitNetworkAccessPolicyInitiateVirtualMachineSchema = z
  .object({
    id: z.string().min(1).describe("Resource ID of the virtual machine that is linked to this policy."),
    ports: z.array(jitNetworkAccessPolicyInitiatePortSchema).describe("The ports to open for the resource with the id."),
  })
  .strict();

const initiateRequestSchema: z.ZodType<JitNetworkAccessPolicyInitiateRequest> = z
  .object({
    justification: z.string().optional().describe("The justification for making the initiate request."),
    virtualMachines: z
      .array(jitNetworkAccessPolicyInitiateVirtualMachineSchema)
      .describe("A list of virtual machines and ports to open access for."),
  })
  .strict() as unknown as z.ZodType<JitNetworkAccessPolicyInitiateRequest>;

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const subscriptionRegionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, ascLocation: ascLocationSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const resourceGroupRegionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
  })
  .strict();

const policyKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    jitNetworkAccessPolicyName: jitNetworkAccessPolicyNameSchema,
  })
  .strict();

const policyCreateSchema = policyKeySchema
  .extend({ body: jitNetworkAccessPolicySchema.describe("Parameters supplied to create or update a JIT policy.") })
  .strict();

const policyInitiateSchema = policyKeySchema
  .extend({
    jitNetworkAccessPolicyInitiateType: jitNetworkAccessPolicyInitiateTypeSchema,
    body: initiateRequestSchema.describe("Body supplied to the initiate action."),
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
export function createMcpTools(client: JitNetworkAccessPoliciesClient): readonly McpTool[] {
  return [
    {
      name: "jit_network_access_policies_list",
      description: "Policies for protecting resources using Just-in-Time access control on a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies",
      operationId: "JitNetworkAccessPolicies_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<JitNetworkAccessPoliciesList> => client.list(parsed.subscriptionId)
        ),
    },
    {
      name: "jit_network_access_policies_list_by_region",
      description: "Policies for protecting resources using Just-in-Time access control for the subscription, location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies",
      operationId: "JitNetworkAccessPolicies_ListByRegion",
      inputSchema: subscriptionRegionScopeSchema,
      handler: (input) =>
        run(
          subscriptionRegionScopeSchema,
          input,
          async (parsed): Promise<JitNetworkAccessPoliciesList> =>
            client.listByRegion(parsed.subscriptionId, parsed.ascLocation)
        ),
    },
    {
      name: "jit_network_access_policies_list_by_resource_group",
      description: "Policies for protecting resources using Just-in-Time access control for a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies",
      operationId: "JitNetworkAccessPolicies_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<JitNetworkAccessPoliciesList> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "jit_network_access_policies_list_by_resource_group_and_region",
      description: "Policies for protecting resources using Just-in-Time access control for a resource group and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies",
      operationId: "JitNetworkAccessPolicies_ListByResourceGroupAndRegion",
      inputSchema: resourceGroupRegionScopeSchema,
      handler: (input) =>
        run(
          resourceGroupRegionScopeSchema,
          input,
          async (parsed): Promise<JitNetworkAccessPoliciesList> =>
            client.listByResourceGroupAndRegion(parsed.subscriptionId, parsed.resourceGroupName, parsed.ascLocation)
        ),
    },
    {
      name: "jit_network_access_policies_delete",
      description: "Delete a Just-in-Time access control policy.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}",
      operationId: "JitNetworkAccessPolicies_Delete",
      inputSchema: policyKeySchema,
      handler: (input) =>
        run(policyKeySchema, input, async (parsed): Promise<null> => {
          await client.remove(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ascLocation,
            parsed.jitNetworkAccessPolicyName
          );
          return null;
        }),
    },
    {
      name: "jit_network_access_policies_get",
      description: "Get a Just-in-Time access control policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}",
      operationId: "JitNetworkAccessPolicies_Get",
      inputSchema: policyKeySchema,
      handler: (input) =>
        run(
          policyKeySchema,
          input,
          async (parsed): Promise<JitNetworkAccessPolicy> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.jitNetworkAccessPolicyName
            )
        ),
    },
    {
      name: "jit_network_access_policies_create_or_update",
      description: "Create a policy for protecting resources using Just-in-Time access control.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}",
      operationId: "JitNetworkAccessPolicies_CreateOrUpdate",
      inputSchema: policyCreateSchema,
      handler: (input) =>
        run(
          policyCreateSchema,
          input,
          async (parsed): Promise<JitNetworkAccessPolicy> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.jitNetworkAccessPolicyName,
              parsed.body
            )
        ),
    },
    {
      name: "jit_network_access_policies_initiate",
      description: "Initiate a JIT access from a specific Just-in-Time policy configuration.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}",
      operationId: "JitNetworkAccessPolicies_Initiate",
      inputSchema: policyInitiateSchema,
      handler: (input) =>
        run(
          policyInitiateSchema,
          input,
          async (parsed): Promise<JitNetworkAccessRequest> =>
            client.initiate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.jitNetworkAccessPolicyName,
              parsed.jitNetworkAccessPolicyInitiateType,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: JitNetworkAccessPoliciesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new JitNetworkAccessPoliciesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new JitNetworkAccessPoliciesClient());
