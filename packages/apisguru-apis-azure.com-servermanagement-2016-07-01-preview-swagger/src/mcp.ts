import { z } from "zod";
import {
  ApiError,
  ServerManagementClient,
  type ArmCollection,
  type GatewayParameters,
  type GatewayProfile,
  type GatewayResource,
  type NodeParameters,
  type NodeResource,
  type PowerShellCommandParameters,
  type PowerShellCommandResults,
  type PowerShellCommandStatus,
  type PowerShellSessionResource,
  type PowerShellTabCompletionParameters,
  type PowerShellTabCompletionResults,
  type SessionParameters,
  type SessionResource,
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

/** Semantic MCP server exposing every operation of the Azure Server Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servermanagement-2016-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The resource group name uniquely identifies the resource group within the subscription.");
const gatewayNameSchema = z.string().min(1).max(256).describe("The gateway name (256 characters maximum).");
const nodeNameSchema = z.string().min(1).max(256).describe("The node name (256 characters maximum).");
const sessionSchema = z.string().min(1).describe("The session ID from the user.");
const pssessionSchema = z.string().min(1).describe("The PowerShell session ID from the user.");
const tagsSchema = z.record(z.string()).optional().describe("Resource tags.");

const scopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const gatewayKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    gatewayName: gatewayNameSchema,
  })
  .strict();

const nodeKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
  })
  .strict();

const sessionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
    session: sessionSchema,
  })
  .strict();

const psSessionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
    session: sessionSchema,
    pssession: pssessionSchema,
  })
  .strict();

const gatewayParametersSchema: z.ZodType<GatewayParameters> = z
  .object({
    location: z.string().optional().describe("Location of the resource."),
    tags: tagsSchema,
    properties: z
      .object({
        upgradeMode: z
          .enum(["Manual", "Automatic"])
          .optional()
          .describe("The upgradeMode property gives the flexibility to gateway to auto upgrade itself."),
      })
      .strict()
      .optional()
      .describe("Collection of properties."),
  })
  .strict();

const nodeParametersSchema: z.ZodType<NodeParameters> = z
  .object({
    location: z.string().optional().describe("Location of the resource."),
    tags: tagsSchema,
    properties: z
      .object({
        connectionName: z.string().optional().describe("myhost.domain.com"),
        gatewayId: z.string().optional().describe("Gateway ID which will manage this node."),
        password: z.string().optional().describe("Password associated with user name."),
        userName: z.string().optional().describe("User name to be used to connect to node."),
      })
      .strict()
      .optional()
      .describe("Collection of properties."),
  })
  .strict();

const sessionParametersSchema: z.ZodType<SessionParameters> = z
  .object({
    properties: z
      .object({
        EncryptionCertificateThumbprint: z
          .string()
          .optional()
          .describe("Encryption certificate thumbprint."),
        credentialDataFormat: z.enum(["RsaEncrypted"]).optional().describe("Credential data format."),
        password: z.string().optional().describe("Encrypted password associated with user name."),
        retentionPeriod: z
          .enum(["Session", "Persistent"])
          .optional()
          .describe("Session retention period."),
        userName: z.string().optional().describe("Encrypted user name used to connect to the node."),
      })
      .strict()
      .optional()
      .describe("Collection of properties."),
  })
  .strict();

const invokeCommandSchema: z.ZodType<PowerShellCommandParameters> = z
  .object({
    properties: z
      .object({ command: z.string().optional().describe("Script to execute.") })
      .strict()
      .optional()
      .describe("Collection of properties."),
  })
  .strict();

const tabCompletionSchema: z.ZodType<PowerShellTabCompletionParameters> = z
  .object({ command: z.string().optional().describe("Command to get tab completion for.") })
  .strict();

const gatewayGetSchema = gatewayKeySchema
  .extend({ expand: z.enum(["status", "download"]).optional().describe("Gateway expand option.") })
  .strict();

const gatewayBodySchema = gatewayKeySchema
  .extend({ body: gatewayParametersSchema.describe("Parameters supplied to the gateway operation.") })
  .strict();

const nodeBodySchema = nodeKeySchema
  .extend({ body: nodeParametersSchema.describe("Parameters supplied to the node operation.") })
  .strict();

const sessionBodySchema = sessionKeySchema
  .extend({ body: sessionParametersSchema.describe("Parameters supplied to the CreateOrUpdate operation.") })
  .strict();

const psCommandStatusSchema = psSessionKeySchema
  .extend({
    expand: z.enum(["output"]).optional().describe("Gets current output from an ongoing call."),
  })
  .strict();

const psInvokeCommandSchema = psSessionKeySchema
  .extend({
    body: invokeCommandSchema.describe("Parameters supplied to the Invoke PowerShell Command operation."),
  })
  .strict();

const psTabCompletionSchema = psSessionKeySchema
  .extend({ body: tabCompletionSchema.describe("Parameters supplied to the tab completion call.") })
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
export function createMcpTools(client: ServerManagementClient): readonly McpTool[] {
  return [
    {
      name: "gateway_list",
      description: "Returns gateways in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/gateways",
      operationId: "Gateway_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(
          scopeSchema,
          input,
          async (parsed): Promise<ArmCollection<GatewayResource>> => client.listGateways(parsed.subscriptionId)
        ),
    },
    {
      name: "node_list",
      description: "Lists nodes in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/nodes",
      operationId: "Node_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(
          scopeSchema,
          input,
          async (parsed): Promise<ArmCollection<NodeResource>> => client.listNodes(parsed.subscriptionId)
        ),
    },
    {
      name: "gateway_list_for_resource_group",
      description: "Returns gateways in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways",
      operationId: "Gateway_ListForResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<ArmCollection<GatewayResource>> =>
            client.listGatewaysInResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "gateway_delete",
      description: "Deletes a gateway from a resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}",
      operationId: "Gateway_Delete",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteGateway(parsed.subscriptionId, parsed.resourceGroupName, parsed.gatewayName);
          return null;
        }),
    },
    {
      name: "gateway_get",
      description: "Gets a gateway, optionally expanded with its status or download definition.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}",
      operationId: "Gateway_Get",
      inputSchema: gatewayGetSchema,
      handler: (input) =>
        run(
          gatewayGetSchema,
          input,
          async (parsed): Promise<GatewayResource> =>
            client.getGateway(parsed.subscriptionId, parsed.resourceGroupName, parsed.gatewayName, parsed.expand)
        ),
    },
    {
      name: "gateway_update",
      description: "Updates a gateway belonging to a resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}",
      operationId: "Gateway_Update",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(
          gatewayBodySchema,
          input,
          async (parsed): Promise<GatewayResource | undefined> =>
            client.updateGateway(parsed.subscriptionId, parsed.resourceGroupName, parsed.gatewayName, parsed.body)
        ),
    },
    {
      name: "gateway_create",
      description: "Creates or updates a ManagementService gateway.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}",
      operationId: "Gateway_Create",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(
          gatewayBodySchema,
          input,
          async (parsed): Promise<GatewayResource | undefined> =>
            client.createGateway(parsed.subscriptionId, parsed.resourceGroupName, parsed.gatewayName, parsed.body)
        ),
    },
    {
      name: "gateway_get_profile",
      description: "Gets a gateway profile.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/profile",
      operationId: "Gateway_GetProfile",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(
          gatewayKeySchema,
          input,
          async (parsed): Promise<GatewayProfile | undefined> =>
            client.getGatewayProfile(parsed.subscriptionId, parsed.resourceGroupName, parsed.gatewayName)
        ),
    },
    {
      name: "gateway_regenerate_profile",
      description: "Regenerate a gateway's profile.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/regenerateprofile",
      operationId: "Gateway_RegenerateProfile",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (parsed): Promise<null> => {
          await client.regenerateGatewayProfile(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.gatewayName
          );
          return null;
        }),
    },
    {
      name: "gateway_upgrade",
      description: "Upgrades a gateway.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/upgradetolatest",
      operationId: "Gateway_Upgrade",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (parsed): Promise<null> => {
          await client.upgradeGateway(parsed.subscriptionId, parsed.resourceGroupName, parsed.gatewayName);
          return null;
        }),
    },
    {
      name: "node_list_for_resource_group",
      description: "Lists nodes in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes",
      operationId: "Node_ListForResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<ArmCollection<NodeResource>> =>
            client.listNodesInResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "node_delete",
      description: "Deletes a management node.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}",
      operationId: "Node_Delete",
      inputSchema: nodeKeySchema,
      handler: (input) =>
        run(nodeKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteNode(parsed.subscriptionId, parsed.resourceGroupName, parsed.nodeName);
          return null;
        }),
    },
    {
      name: "node_get",
      description: "Gets a management node.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}",
      operationId: "Node_Get",
      inputSchema: nodeKeySchema,
      handler: (input) =>
        run(
          nodeKeySchema,
          input,
          async (parsed): Promise<NodeResource> =>
            client.getNode(parsed.subscriptionId, parsed.resourceGroupName, parsed.nodeName)
        ),
    },
    {
      name: "node_update",
      description: "Updates a management node.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}",
      operationId: "Node_Update",
      inputSchema: nodeBodySchema,
      handler: (input) =>
        run(
          nodeBodySchema,
          input,
          async (parsed): Promise<NodeResource | undefined> =>
            client.updateNode(parsed.subscriptionId, parsed.resourceGroupName, parsed.nodeName, parsed.body)
        ),
    },
    {
      name: "node_create",
      description: "Creates or updates a management node.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}",
      operationId: "Node_Create",
      inputSchema: nodeBodySchema,
      handler: (input) =>
        run(
          nodeBodySchema,
          input,
          async (parsed): Promise<NodeResource | undefined> =>
            client.createNode(parsed.subscriptionId, parsed.resourceGroupName, parsed.nodeName, parsed.body)
        ),
    },
    {
      name: "session_delete",
      description: "Deletes a session for a node.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}",
      operationId: "Session_Delete",
      inputSchema: sessionKeySchema,
      handler: (input) =>
        run(sessionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteSession(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.nodeName,
            parsed.session
          );
          return null;
        }),
    },
    {
      name: "session_get",
      description: "Gets a session for a node.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}",
      operationId: "Session_Get",
      inputSchema: sessionKeySchema,
      handler: (input) =>
        run(
          sessionKeySchema,
          input,
          async (parsed): Promise<SessionResource> =>
            client.getSession(parsed.subscriptionId, parsed.resourceGroupName, parsed.nodeName, parsed.session)
        ),
    },
    {
      name: "session_create",
      description: "Creates a session for a node.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}",
      operationId: "Session_Create",
      inputSchema: sessionBodySchema,
      handler: (input) =>
        run(
          sessionBodySchema,
          input,
          async (parsed): Promise<SessionResource | undefined> =>
            client.createSession(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.nodeName,
              parsed.session,
              parsed.body
            )
        ),
    },
    {
      name: "power_shell_list_session",
      description: "Gets a list of the active PowerShell sessions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions",
      operationId: "PowerShell_ListSession",
      inputSchema: sessionKeySchema,
      handler: (input) =>
        run(
          sessionKeySchema,
          input,
          async (parsed): Promise<ArmCollection<PowerShellSessionResource>> =>
            client.listPowerShellSessions(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.nodeName,
              parsed.session
            )
        ),
    },
    {
      name: "power_shell_get_command_status",
      description: "Gets the status of a PowerShell command.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}",
      operationId: "PowerShell_GetCommandStatus",
      inputSchema: psCommandStatusSchema,
      handler: (input) =>
        run(
          psCommandStatusSchema,
          input,
          async (parsed): Promise<PowerShellCommandStatus> =>
            client.getPowerShellCommandStatus(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.nodeName,
              parsed.session,
              parsed.pssession,
              parsed.expand
            )
        ),
    },
    {
      name: "power_shell_update_command",
      description: "Updates a running PowerShell command with more data.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}",
      operationId: "PowerShell_UpdateCommand",
      inputSchema: psSessionKeySchema,
      handler: (input) =>
        run(
          psSessionKeySchema,
          input,
          async (parsed): Promise<PowerShellCommandResults | undefined> =>
            client.updatePowerShellCommand(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.nodeName,
              parsed.session,
              parsed.pssession
            )
        ),
    },
    {
      name: "power_shell_create_session",
      description: "Creates a PowerShell session.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}",
      operationId: "PowerShell_CreateSession",
      inputSchema: psSessionKeySchema,
      handler: (input) =>
        run(
          psSessionKeySchema,
          input,
          async (parsed): Promise<PowerShellSessionResource | undefined> =>
            client.createPowerShellSession(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.nodeName,
              parsed.session,
              parsed.pssession
            )
        ),
    },
    {
      name: "power_shell_cancel_command",
      description: "Cancels a PowerShell command.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/cancel",
      operationId: "PowerShell_CancelCommand",
      inputSchema: psSessionKeySchema,
      handler: (input) =>
        run(
          psSessionKeySchema,
          input,
          async (parsed): Promise<PowerShellCommandResults | undefined> =>
            client.cancelPowerShellCommand(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.nodeName,
              parsed.session,
              parsed.pssession
            )
        ),
    },
    {
      name: "power_shell_invoke_command",
      description: "Creates a PowerShell script and invokes it.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/invokeCommand",
      operationId: "PowerShell_InvokeCommand",
      inputSchema: psInvokeCommandSchema,
      handler: (input) =>
        run(
          psInvokeCommandSchema,
          input,
          async (parsed): Promise<PowerShellCommandResults | undefined> =>
            client.invokePowerShellCommand(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.nodeName,
              parsed.session,
              parsed.pssession,
              parsed.body
            )
        ),
    },
    {
      name: "power_shell_tab_completion",
      description: "Gets tab completion values for a command.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/tab",
      operationId: "PowerShell_TabCompletion",
      inputSchema: psTabCompletionSchema,
      handler: (input) =>
        run(
          psTabCompletionSchema,
          input,
          async (parsed): Promise<PowerShellTabCompletionResults> =>
            client.powerShellTabCompletion(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.nodeName,
              parsed.session,
              parsed.pssession,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServerManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServerManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServerManagementClient());
