import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationInsightsComponentProactiveDetectionConfiguration,
  type ApplicationInsightsComponentProactiveDetectionConfigurationListResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the ProactiveDetection API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-componentproactivedetection_api-2015-05-01-swa";
const SERVER_VERSION = "2015-05-01";

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs";
const ITEM_PATH = `${LIST_PATH}/{ConfigurationId}`;

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .optional()
  .describe("Resource group name (defaults to the client one)");
const resourceName = z
  .string()
  .min(1)
  .optional()
  .describe("Application Insights component resource name (defaults to the client one)");
const configurationId = z
  .string()
  .min(1)
  .describe("ProactiveDetection configuration id, unique within the Application Insights component");

const ruleDefinitions = z
  .object({
    Description: z.string().optional(),
    DisplayName: z.string().optional(),
    HelpUrl: z.string().optional(),
    IsEnabledByDefault: z.boolean().optional(),
    IsHidden: z.boolean().optional(),
    IsInPreview: z.boolean().optional(),
    Name: z.string().optional(),
    SupportsEmailNotifications: z.boolean().optional(),
  })
  .strict();

const configuration = z
  .object({
    CustomEmails: z.array(z.string()).optional(),
    Enabled: z.boolean().optional(),
    LastUpdatedTime: z.string().optional(),
    Name: z.string().optional(),
    RuleDefinitions: ruleDefinitions.optional(),
    SendEmailsToSubscriptionOwners: z.boolean().optional(),
  })
  .strict();

const listSchema = z.object({ subscriptionId, resourceGroupName, resourceName }).strict();
const getSchema = z.object({ subscriptionId, resourceGroupName, resourceName, ConfigurationId: configurationId }).strict();
const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    resourceName,
    ConfigurationId: configurationId,
    body: configuration,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "proactive_detection_configurations_list",
      description:
        "List the ProactiveDetection configurations of an Application Insights component (GET " + LIST_PATH + ").",
      method: "GET",
      path: LIST_PATH,
      operationId: "ProactiveDetectionConfigurations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentProactiveDetectionConfigurationListResult> =>
            client.listConfigurations({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
            })
        ),
    },
    {
      name: "proactive_detection_configurations_get",
      description: "Get the ProactiveDetection configuration for a configuration id (GET " + ITEM_PATH + ").",
      method: "GET",
      path: ITEM_PATH,
      operationId: "ProactiveDetectionConfigurations_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentProactiveDetectionConfiguration> =>
            client.getConfiguration({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              configurationId: parsed.ConfigurationId,
            })
        ),
    },
    {
      name: "proactive_detection_configurations_update",
      description: "Update the ProactiveDetection configuration for a configuration id (PUT " + ITEM_PATH + ").",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "ProactiveDetectionConfigurations_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentProactiveDetectionConfiguration> =>
            client.updateConfiguration({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              configurationId: parsed.ConfigurationId,
              body: parsed.body,
            })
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

export type { ClientOptions };
