import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClusterConfiguration,
  type ClusterConfigurations,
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

/** Semantic MCP server exposing every operation of the HDInsight configurations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-configurations-2015-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/configurations";
const CONFIGURATION_PATH = `${CLUSTER_PATH}/{configurationName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("HDInsight client API version query parameter, e.g. 2015-03-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const clusterNameSchema = z.string().min(1).describe("The name of the cluster");

const configurationNameSchema = z.string().min(1).describe("The name of the cluster configuration");

const clusterConfigurationSchema: z.ZodType<ClusterConfiguration> = z
  .record(z.string(), z.string())
  .describe("Configuration keys mapped to their string values");

const configurationsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const configurationsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    configurationName: configurationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const configurationsUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    configurationName: configurationNameSchema,
    body: clusterConfigurationSchema,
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
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "configurations_list",
      description:
        "Gets all configuration information for an HDInsight cluster from POST " +
        `${CLUSTER_PATH}.`,
      method: "POST",
      path: CLUSTER_PATH,
      operationId: "Configurations_List",
      inputSchema: configurationsListSchema,
      handler: (input) =>
        run(
          configurationsListSchema,
          input,
          async (parsed): Promise<ClusterConfigurations> =>
            client.configurationsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "configurations_get",
      description:
        "Gets the configuration object for the specified cluster configuration from GET " +
        `${CONFIGURATION_PATH}.`,
      method: "GET",
      path: CONFIGURATION_PATH,
      operationId: "Configurations_Get",
      inputSchema: configurationsGetSchema,
      handler: (input) =>
        run(
          configurationsGetSchema,
          input,
          async (parsed): Promise<ClusterConfiguration> =>
            client.configurationsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              configurationName: parsed.configurationName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "configurations_update",
      description:
        "Configures the HTTP settings on the specified cluster from POST " +
        `${CONFIGURATION_PATH}.`,
      method: "POST",
      path: CONFIGURATION_PATH,
      operationId: "Configurations_Update",
      inputSchema: configurationsUpdateSchema,
      handler: (input) =>
        run(
          configurationsUpdateSchema,
          input,
          async (parsed): Promise<void> =>
            client.configurationsUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              configurationName: parsed.configurationName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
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
