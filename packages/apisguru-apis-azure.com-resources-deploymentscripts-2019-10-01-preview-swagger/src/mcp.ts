import { z } from "zod";
import {
  createClient,
  type DeploymentScript,
  type DeploymentScriptListResult,
  type DeploymentScriptUpdateParameter,
  type ScriptLog,
  type ScriptLogsList,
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

/** Semantic MCP server exposing every operation of the Deployment Scripts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-deploymentscripts-2019-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .string()
  .min(1)
  .describe("Azure subscription id (defaults to the client subscription).")
  .optional();

const resourceGroupSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");

const scriptNameSchema = z.string().min(1).max(90).describe("Name of the deployment script.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const identitySchema = z
  .object({
    type: z.literal("UserAssigned").optional(),
    userAssignedIdentities: z
      .record(z.object({ clientId: z.string().optional(), principalId: z.string().optional() }))
      .optional(),
  })
  .describe("Managed identity attached to the deployment script.");

const scriptPropertiesSchema = z
  .object({
    arguments: z.string().optional(),
    azCliVersion: z.string().optional(),
    azPowerShellVersion: z.string().optional(),
    cleanupPreference: z.enum(["Always", "OnSuccess", "OnExpiration"]).optional(),
    environmentVariables: z
      .array(
        z.object({
          name: z.string().min(1),
          secureValue: z.string().optional(),
          value: z.string().optional(),
        })
      )
      .optional(),
    forceUpdateTag: z.string().optional(),
    primaryScriptUri: z.string().optional(),
    retentionInterval: z.string().min(1),
    scriptContent: z.string().max(32000).optional(),
    supportingScriptUris: z.array(z.string()).optional(),
    timeout: z.string().optional(),
  })
  .describe("Script configuration properties.");

const deploymentScriptSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    identity: identitySchema,
    kind: z.enum(["AzurePowerShell", "AzureCLI"]).describe("Type of the script."),
    location: z
      .string()
      .min(1)
      .describe("The location of the ACI and the storage account for the deployment script."),
    tags: tagsSchema.optional(),
    properties: scriptPropertiesSchema,
  })
  .describe("Deployment script supplied to the operation.");

const updateParameterSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: tagsSchema.optional(),
  })
  .describe("Deployment script resource with the tags to be updated.");

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionSchema }).strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionSchema, resourceGroupName: resourceGroupSchema })
  .strict();

const scriptParamsSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    scriptName: scriptNameSchema,
  })
  .strict();

const updateSchema = scriptParamsSchema.extend({ body: updateParameterSchema }).strict();

const createSchema = scriptParamsSchema.extend({ body: deploymentScriptSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status =
    typeof error === "object" && error !== null && "status" in error && typeof error.status === "number"
      ? error.status
      : 0;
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
    const value: Out = await execute(parsed.data);
    return textResult(value);
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ReturnType<typeof createClient>): readonly McpTool[] {
  return [
    {
      name: "deployment_scripts_list_by_subscription",
      description: "Lists all deployment scripts for a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deploymentScripts",
      operationId: "DeploymentScripts_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<DeploymentScriptListResult> =>
            client.listBySubscription({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "deployment_scripts_list_by_resource_group",
      description: "Lists deployment scripts in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts",
      operationId: "DeploymentScripts_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<DeploymentScriptListResult> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
            })
        ),
    },
    {
      name: "deployment_scripts_delete",
      description: "Deletes a deployment script. When the operation completes, status code 200 is returned without content.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}",
      operationId: "DeploymentScripts_Delete",
      inputSchema: scriptParamsSchema,
      handler: (input) =>
        run(scriptParamsSchema, input, async (parsed): Promise<null> => {
          await client.deleteScript(parsed);
          return null;
        }),
    },
    {
      name: "deployment_scripts_get",
      description: "Gets a deployment script with a given name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}",
      operationId: "DeploymentScripts_Get",
      inputSchema: scriptParamsSchema,
      handler: (input) =>
        run(scriptParamsSchema, input, async (parsed): Promise<DeploymentScript> => client.get(parsed)),
    },
    {
      name: "deployment_scripts_update",
      description: "Updates deployment script tags with specified values.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}",
      operationId: "DeploymentScripts_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<DeploymentScript> => {
          const body: DeploymentScriptUpdateParameter = parsed.body;
          return client.updateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              scriptName: parsed.scriptName,
            },
            body
          );
        }),
    },
    {
      name: "deployment_scripts_create",
      description: "Creates a deployment script.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}",
      operationId: "DeploymentScripts_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DeploymentScript> => {
          const body: DeploymentScript = parsed.body;
          return client.create(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              scriptName: parsed.scriptName,
            },
            body
          );
        }),
    },
    {
      name: "deployment_scripts_get_logs",
      description: "Gets deployment script logs for a given deployment script name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}/logs",
      operationId: "DeploymentScripts_GetLogs",
      inputSchema: scriptParamsSchema,
      handler: (input) =>
        run(scriptParamsSchema, input, async (parsed): Promise<ScriptLogsList> => client.getLogs(parsed)),
    },
    {
      name: "deployment_scripts_get_logs_default",
      description: "Gets the default deployment script logs for a given deployment script name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deploymentScripts/{scriptName}/logs/default",
      operationId: "DeploymentScripts_GetLogsDefault",
      inputSchema: scriptParamsSchema,
      handler: (input) =>
        run(scriptParamsSchema, input, async (parsed): Promise<ScriptLog> => client.getLogsDefault(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ReturnType<typeof createClient>): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(createClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(createClient());
