import { z } from "zod";
import {
  ApiError,
  MAX_HEADER_LENGTH,
  MAX_JSON_DEPTH,
  OrchidClient,
  type ClientOptions,
  type GatewayProfile,
  type GatewayResource,
  type GatewayResources,
  type NodeResource,
  type NodeResources,
  type PowerShellCommandResults,
  type PowerShellCommandStatus,
  type PowerShellSessionResource,
  type PowerShellSessionResources,
  type PowerShellTabCompletionResults,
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

/** Semantic MCP server exposing every operation of the Server Management service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servermanagement-2015-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_GATEWAYS = "/subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/gateways";
const SUBSCRIPTION_NODES = "/subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/nodes";
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways";
const GATEWAY = `${GATEWAYS}/{gatewayName}`;
const NODES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes";
const NODE = `${NODES}/{nodeName}`;
const SESSION = `${NODE}/sessions/{session}`;
const PSSESSION = `${SESSION}/features/powerShellConsole/pssessions/{pssession}`;

/** Maximum accepted length of a free-form script/command string. */
export const MAX_COMMAND_LENGTH = 65_536;

function isDangerousKey(key: string): boolean {
  const lowered = key.toLowerCase();
  return lowered === "__proto__" || lowered === "constructor" || lowered === "prototype";
}

/** Reject prototype-pollution keys inside an untrusted record. */
function assertSafeKeys(value: Record<string, unknown>, path: string, depth: number): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  for (const key of Object.keys(value)) {
    if (isDangerousKey(key)) {
      throw new Error(`Prototype pollution key rejected at ${path}`);
    }
    const child = value[key];
    if (Array.isArray(child)) {
      for (const entry of child) {
        if (entry !== null && typeof entry === "object") {
          assertSafeKeys(entry as Record<string, unknown>, `${path}.${key}`, depth + 1);
        }
      }
    } else if (child !== null && typeof child === "object") {
      assertSafeKeys(child as Record<string, unknown>, `${path}.${key}`, depth + 1);
    }
  }
}

/** Guard against oversized and deeply nested payloads before Zod runs. */
export function assertBoundedInput(input: unknown): void {
  let text: string;
  try {
    text = JSON.stringify(input) ?? "";
  } catch {
    throw new Error("Input is not serialisable");
  }
  if (text.length > 4_000_000) {
    throw new Error("Input payload too large");
  }
  let depth = 0;
  let maxDepth = 0;
  for (const char of text) {
    if (char === "{" || char === "[") {
      depth += 1;
      maxDepth = depth > maxDepth ? depth : maxDepth;
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  if (maxDepth > MAX_JSON_DEPTH * 2) {
    throw new Error("Input nesting too deep");
  }
  if (input !== null && typeof input === "object" && !Array.isArray(input)) {
    assertSafeKeys(input as Record<string, unknown>, "input", 0);
  }
}

/** Remove credentials from any text that may be surfaced to a caller. */
export function redactSecrets(message: string): string {
  return message
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/((?:access|refresh|id|bearer|auth)[_-]?token["'\s:=]+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .slice(0, MAX_HEADER_LENGTH);
}

const safePathSegment = /^[A-Za-z0-9._:-]+$/;
const noTraversal = (value: string): boolean => !value.includes("..");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/)
  .optional()
  .describe("Client API version query parameter, e.g. 2015-07-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9 _-]+$/)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[A-Za-z0-9._()-]+$/)
  .refine(noTraversal, "Resource group name must not contain a traversal sequence")
  .describe("The resource group name uniquely identifies the resource group within the subscription");

const gatewayNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/)
  .describe("The gateway name (256 characters maximum)");

const nodeNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/)
  .describe("The node name (256 characters maximum)");

const sessionSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(safePathSegment)
  .refine(noTraversal, "Session id must not contain a traversal sequence")
  .describe("The sessionId from the user");

const pssessionSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(safePathSegment)
  .refine(noTraversal, "PowerShell session id must not contain a traversal sequence")
  .describe("The PowerShell sessionId from the user");

const tagsSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).every((key) => !isDangerousKey(key)), "Unsafe tag key")
  .optional()
  .describe("Resource tags");

const commandStringSchema = z.string().max(MAX_COMMAND_LENGTH).describe("Script to execute");

const gatewayParametersSchema = z
  .object({
    location: z.string().max(256).optional().describe("Location of the resource"),
    properties: z
      .object({
        autoUpgrade: z.enum(["On", "Off"]).optional().describe("Auto upgrade setting of the gateway"),
      })
      .strict()
      .optional()
      .describe("Gateway properties"),
    tags: tagsSchema,
  })
  .strict()
  .describe("Parameters supplied to the gateway operation");

const nodeParametersSchema = z
  .object({
    location: z.string().max(256).optional().describe("Location of the resource"),
    properties: z
      .object({
        connectionName: z.string().max(256).optional().describe("myhost.domain.com"),
        gatewayId: z.string().max(512).optional().describe("Gateway ID which will manage this node"),
        password: z.string().max(256).optional().describe("Password associated with user name"),
        userName: z.string().max(256).optional().describe("User name to be used to connect to node"),
      })
      .strict()
      .optional()
      .describe("Node properties"),
    tags: tagsSchema,
  })
  .strict()
  .describe("Parameters supplied to the node operation");

const sessionParametersSchema = z
  .object({
    properties: z
      .object({
        password: z.string().max(256).optional().describe("Password associated with user name"),
        userName: z.string().max(256).optional().describe("User name to be used to connect to node"),
      })
      .strict()
      .optional()
      .describe("Session properties"),
  })
  .strict()
  .describe("Parameters supplied to the session create operation");

const commandParametersSchema = z
  .object({
    properties: z
      .object({ command: commandStringSchema.optional() })
      .strict()
      .optional()
      .describe("Command properties"),
  })
  .strict()
  .describe("Parameters supplied to the Invoke PowerShell Command operation");

const tabCompletionParametersSchema = z
  .object({ command: z.string().max(MAX_COMMAND_LENGTH).optional().describe("Command to get tab completion for") })
  .strict()
  .describe("Parameters supplied to the tab completion call");

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    gatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    gatewayName: gatewayNameSchema,
    expand: z.enum(["status"]).optional().describe("Expands gateway status information"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    gatewayName: gatewayNameSchema,
    body: gatewayParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nodeScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nodeBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
    body: nodeParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const sessionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
    session: sessionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const sessionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
    session: sessionSchema,
    body: sessionParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const powerShellScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
    session: sessionSchema,
    pssession: pssessionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const powerShellStatusSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
    session: sessionSchema,
    pssession: pssessionSchema,
    expand: z.enum(["output"]).optional().describe("Gets current output from an ongoing call"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const powerShellCommandSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
    session: sessionSchema,
    pssession: pssessionSchema,
    body: commandParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const powerShellTabSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    nodeName: nodeNameSchema,
    session: sessionSchema,
    pssession: pssessionSchema,
    body: tabCompletionParametersSchema,
    apiVersion: apiVersionSchema,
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
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
    assertBoundedInput(input);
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

/** Gateway, node and subscription-level tools. */
function coreTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "gateway_list",
      description: `Lists gateways in a subscription from GET ${SUBSCRIPTION_GATEWAYS}.`,
      method: "GET",
      path: SUBSCRIPTION_GATEWAYS,
      operationId: "Gateway_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<GatewayResources> =>
          client.gatewayList(parsed)
        ),
    },
    {
      name: "node_list",
      description: `Lists nodes in a subscription from GET ${SUBSCRIPTION_NODES}.`,
      method: "GET",
      path: SUBSCRIPTION_NODES,
      operationId: "Node_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<NodeResources> => client.nodeList(parsed)),
    },
    {
      name: "gateway_list_for_resource_group",
      description: `Returns gateways in a resource group from GET ${GATEWAYS}.`,
      method: "GET",
      path: GATEWAYS,
      operationId: "Gateway_ListForResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<GatewayResources> =>
          client.gatewayListForResourceGroup(parsed)
        ),
    },
    {
      name: "gateway_delete",
      description: `Deletes a gateway from a resource group via DELETE ${GATEWAY}.`,
      method: "DELETE",
      path: GATEWAY,
      operationId: "Gateway_Delete",
      inputSchema: gatewayScopeSchema,
      handler: (input) => run(gatewayScopeSchema, input, async (parsed): Promise<void> => client.gatewayDelete(parsed)),
    },
    {
      name: "gateway_get",
      description: `Gets a gateway from GET ${GATEWAY}, optionally expanded with status.`,
      method: "GET",
      path: GATEWAY,
      operationId: "Gateway_Get",
      inputSchema: gatewayGetSchema,
      handler: (input) =>
        run(gatewayGetSchema, input, async (parsed): Promise<GatewayResource> => client.gatewayGet(parsed)),
    },
    {
      name: "gateway_update",
      description: `Updates a gateway belonging to a resource group via PATCH ${GATEWAY}.`,
      method: "PATCH",
      path: GATEWAY,
      operationId: "Gateway_Update",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(gatewayBodySchema, input, async (parsed): Promise<GatewayResource> =>
          client.gatewayUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            gatewayName: parsed.gatewayName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "gateway_create",
      description: `Creates or updates a ManagementService gateway via PUT ${GATEWAY}.`,
      method: "PUT",
      path: GATEWAY,
      operationId: "Gateway_Create",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(gatewayBodySchema, input, async (parsed): Promise<GatewayResource> =>
          client.gatewayCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            gatewayName: parsed.gatewayName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "gateway_get_profile",
      description: `Gets a gateway profile via POST ${GATEWAY}/profile.`,
      method: "POST",
      path: `${GATEWAY}/profile`,
      operationId: "Gateway_GetProfile",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, async (parsed): Promise<GatewayProfile> => client.gatewayGetProfile(parsed)),
    },
    {
      name: "gateway_regenerate_profile",
      description: `Regenerates a gateway's profile via POST ${GATEWAY}/regenerateprofile.`,
      method: "POST",
      path: `${GATEWAY}/regenerateprofile`,
      operationId: "Gateway_RegenerateProfile",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, async (parsed): Promise<void> => client.gatewayRegenerateProfile(parsed)),
    },
    {
      name: "gateway_upgrade",
      description: `Upgrades a gateway via POST ${GATEWAY}/upgradetolatest.`,
      method: "POST",
      path: `${GATEWAY}/upgradetolatest`,
      operationId: "Gateway_Upgrade",
      inputSchema: gatewayScopeSchema,
      handler: (input) => run(gatewayScopeSchema, input, async (parsed): Promise<void> => client.gatewayUpgrade(parsed)),
    },
    {
      name: "node_list_for_resource_group",
      description: `Lists nodes in a resource group from GET ${NODES}.`,
      method: "GET",
      path: NODES,
      operationId: "Node_ListForResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<NodeResources> =>
          client.nodeListForResourceGroup(parsed)
        ),
    },
    {
      name: "node_delete",
      description: `Deletes a management node via DELETE ${NODE}.`,
      method: "DELETE",
      path: NODE,
      operationId: "Node_Delete",
      inputSchema: nodeScopeSchema,
      handler: (input) => run(nodeScopeSchema, input, async (parsed): Promise<void> => client.nodeDelete(parsed)),
    },
    {
      name: "node_get",
      description: `Gets a management node from GET ${NODE}.`,
      method: "GET",
      path: NODE,
      operationId: "Node_Get",
      inputSchema: nodeScopeSchema,
      handler: (input) =>
        run(nodeScopeSchema, input, async (parsed): Promise<NodeResource> => client.nodeGet(parsed)),
    },
    {
      name: "node_update",
      description: `Updates a management node via PATCH ${NODE}.`,
      method: "PATCH",
      path: NODE,
      operationId: "Node_Update",
      inputSchema: nodeBodySchema,
      handler: (input) =>
        run(nodeBodySchema, input, async (parsed): Promise<NodeResource> =>
          client.nodeUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            nodeName: parsed.nodeName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "node_create",
      description: `Creates or updates a management node via PUT ${NODE}.`,
      method: "PUT",
      path: NODE,
      operationId: "Node_Create",
      inputSchema: nodeBodySchema,
      handler: (input) =>
        run(nodeBodySchema, input, async (parsed): Promise<NodeResource> =>
          client.nodeCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            nodeName: parsed.nodeName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
}

/** Session and PowerShell tools. */
function powerShellTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "session_delete",
      description: `Deletes a session for a node via DELETE ${SESSION}.`,
      method: "DELETE",
      path: SESSION,
      operationId: "Session_Delete",
      inputSchema: sessionScopeSchema,
      handler: (input) => run(sessionScopeSchema, input, async (parsed): Promise<void> => client.sessionDelete(parsed)),
    },
    {
      name: "session_get",
      description: `Gets a session for a node from GET ${SESSION}.`,
      method: "GET",
      path: SESSION,
      operationId: "Session_Get",
      inputSchema: sessionScopeSchema,
      handler: (input) =>
        run(sessionScopeSchema, input, async (parsed): Promise<SessionResource> => client.sessionGet(parsed)),
    },
    {
      name: "session_create",
      description: `Creates a session for a node via PUT ${SESSION}.`,
      method: "PUT",
      path: SESSION,
      operationId: "Session_Create",
      inputSchema: sessionBodySchema,
      handler: (input) =>
        run(sessionBodySchema, input, async (parsed): Promise<SessionResource> =>
          client.sessionCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            nodeName: parsed.nodeName,
            session: parsed.session,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "power_shell_list_session",
      description: `Gets a list of the active sessions from GET ${SESSION}/features/powerShellConsole/pssessions.`,
      method: "GET",
      path: `${SESSION}/features/powerShellConsole/pssessions`,
      operationId: "PowerShell_ListSession",
      inputSchema: sessionScopeSchema,
      handler: (input) =>
        run(sessionScopeSchema, input, async (parsed): Promise<PowerShellSessionResources> =>
          client.powerShellListSession(parsed)
        ),
    },
    {
      name: "power_shell_get_command_status",
      description: `Gets the status of a command from GET ${PSSESSION}, optionally with output.`,
      method: "GET",
      path: PSSESSION,
      operationId: "PowerShell_GetCommandStatus",
      inputSchema: powerShellStatusSchema,
      handler: (input) =>
        run(powerShellStatusSchema, input, async (parsed): Promise<PowerShellCommandStatus> =>
          client.powerShellGetCommandStatus(parsed)
        ),
    },
    {
      name: "power_shell_update_command",
      description: `Updates a running PowerShell command with more data via PATCH ${PSSESSION}.`,
      method: "PATCH",
      path: PSSESSION,
      operationId: "PowerShell_UpdateCommand",
      inputSchema: powerShellScopeSchema,
      handler: (input) =>
        run(powerShellScopeSchema, input, async (parsed): Promise<PowerShellCommandResults> =>
          client.powerShellUpdateCommand(parsed)
        ),
    },
    {
      name: "power_shell_create_session",
      description: `Creates a PowerShell session via PUT ${PSSESSION}.`,
      method: "PUT",
      path: PSSESSION,
      operationId: "PowerShell_CreateSession",
      inputSchema: powerShellScopeSchema,
      handler: (input) =>
        run(powerShellScopeSchema, input, async (parsed): Promise<PowerShellSessionResource> =>
          client.powerShellCreateSession(parsed)
        ),
    },
    {
      name: "power_shell_cancel_command",
      description: `Cancels a PowerShell command via POST ${PSSESSION}/cancel.`,
      method: "POST",
      path: `${PSSESSION}/cancel`,
      operationId: "PowerShell_CancelCommand",
      inputSchema: powerShellScopeSchema,
      handler: (input) =>
        run(powerShellScopeSchema, input, async (parsed): Promise<PowerShellCommandResults> =>
          client.powerShellCancelCommand(parsed)
        ),
    },
    {
      name: "power_shell_invoke_command",
      description: `Creates a PowerShell script and invokes it via POST ${PSSESSION}/invokeCommand.`,
      method: "POST",
      path: `${PSSESSION}/invokeCommand`,
      operationId: "PowerShell_InvokeCommand",
      inputSchema: powerShellCommandSchema,
      handler: (input) =>
        run(powerShellCommandSchema, input, async (parsed): Promise<PowerShellCommandResults> =>
          client.powerShellInvokeCommand({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            nodeName: parsed.nodeName,
            session: parsed.session,
            pssession: parsed.pssession,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "power_shell_tab_completion",
      description: `Gets tab completion values for a command via POST ${PSSESSION}/tab.`,
      method: "POST",
      path: `${PSSESSION}/tab`,
      operationId: "PowerShell_TabCompletion",
      inputSchema: powerShellTabSchema,
      handler: (input) =>
        run(powerShellTabSchema, input, async (parsed): Promise<PowerShellTabCompletionResults> =>
          client.powerShellTabCompletion({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            nodeName: parsed.nodeName,
            session: parsed.session,
            pssession: parsed.pssession,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [...coreTools(client), ...powerShellTools(client)];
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
      if (tool === undefined) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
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
