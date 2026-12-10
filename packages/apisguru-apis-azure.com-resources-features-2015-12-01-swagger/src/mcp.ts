import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FeatureOperationsListResult,
  type FeatureResult,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Azure FeatureClient API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-features-2015-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation, e.g. 2015-12-01");

const subscriptionField = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const namespaceField = z
  .string()
  .min(1)
  .describe("The namespace of the resource provider");

const featureNameField = z.string().min(1).describe("The name of the feature");

const listOperationsSchema = z
  .object({
    apiVersion: apiVersionField,
  })
  .strict();

const listAllSchema = z
  .object({
    subscriptionId: subscriptionField,
    apiVersion: apiVersionField,
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionField,
    resourceProviderNamespace: namespaceField,
    apiVersion: apiVersionField,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionField,
    resourceProviderNamespace: namespaceField,
    featureName: featureNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const registerSchema = z
  .object({
    subscriptionId: subscriptionField,
    resourceProviderNamespace: namespaceField,
    featureName: featureNameField,
    apiVersion: apiVersionField,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
      name: "list_operations",
      description:
        "List all of the available Microsoft.Features REST API operations from GET /providers/Microsoft.Features/operations.",
      method: "GET",
      path: "/providers/Microsoft.Features/operations",
      operationId: "ListOperations",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "features_list_all",
      description:
        "Get all the preview features available through AFEC for the subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Features/features.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Features/features",
      operationId: "Features_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<FeatureOperationsListResult> =>
          client.featuresListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "features_list",
      description:
        "Get all the preview features in a provider namespace available through AFEC for the subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features",
      operationId: "Features_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<FeatureOperationsListResult> =>
          client.featuresList({
            subscriptionId: parsed.subscriptionId,
            resourceProviderNamespace: parsed.resourceProviderNamespace,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "features_get",
      description:
        "Get the preview feature with the specified name from GET /subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features/{featureName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features/{featureName}",
      operationId: "Features_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<FeatureResult> =>
          client.featuresGet({
            subscriptionId: parsed.subscriptionId,
            resourceProviderNamespace: parsed.resourceProviderNamespace,
            featureName: parsed.featureName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "features_register",
      description:
        "Register the preview feature for the subscription via POST /subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features/{featureName}/register.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features/{featureName}/register",
      operationId: "Features_Register",
      inputSchema: registerSchema,
      handler: (input) =>
        run(registerSchema, input, async (parsed): Promise<FeatureResult> =>
          client.featuresRegister({
            subscriptionId: parsed.subscriptionId,
            resourceProviderNamespace: parsed.resourceProviderNamespace,
            featureName: parsed.featureName,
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
