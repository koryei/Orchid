import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type QuotaCounterCollection,
  type QuotaCounterContract,
  type QuotaCounterValueUpdateContract,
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

/** Semantic MCP server exposing every quota operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-38";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const QUOTA_PATH = `${SERVICE_BASE}/quotas/{quotaCounterKey}`;
const PERIOD_PATH = `${QUOTA_PATH}/periods/{quotaPeriodKey}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const quotaCounterKeySchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Quota counter key identifier. This is the expression inside the '{}' in counter key");

const quotaPeriodKeySchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Quota period key identifier");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-03-01-preview)");

const counterFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  quotaCounterKey: quotaCounterKeySchema,
  apiVersion: apiVersionSchema,
};

const counterSchema = z.object(counterFields).strict();

const periodSchema = z
  .object({ ...counterFields, quotaPeriodKey: quotaPeriodKeySchema })
  .strict();

const valueSchema = z
  .object({
    callsCount: z.number().min(0).optional().describe("Number of calls made in the period"),
    kbTransferred: z.number().min(0).optional().describe("Kilobytes transferred in the period"),
  })
  .strict();

const updateSchema = z
  .object({
    properties: valueSchema
      .optional()
      .describe("The value of the quota counter to be applied to all quota counter periods"),
  })
  .strict();

const counterUpdateSchema = z.object({ ...counterFields, body: updateSchema }).strict();

const periodUpdateSchema = z
  .object({ ...counterFields, quotaPeriodKey: quotaPeriodKeySchema, body: updateSchema })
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
      name: "quota_by_counter_keys_list_by_service",
      description:
        "Lists a collection of current quota counter periods associated with the counter-key configured in the policy on the specified service instance from GET .../quotas/{quotaCounterKey}.",
      method: "GET",
      path: QUOTA_PATH,
      operationId: "QuotaByCounterKeys_ListByService",
      inputSchema: counterSchema,
      handler: (input) =>
        run(counterSchema, input, async (parsed): Promise<QuotaCounterCollection> =>
          client.quotaByCounterKeysListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "quota_by_counter_keys_update",
      description:
        "Updates all the quota counter values for the existing quota counter key to a value in the specified service instance from PATCH .../quotas/{quotaCounterKey}; used to reset quota counter values.",
      method: "PATCH",
      path: QUOTA_PATH,
      operationId: "QuotaByCounterKeys_Update",
      inputSchema: counterUpdateSchema,
      handler: (input) =>
        run(counterUpdateSchema, input, async (parsed): Promise<QuotaCounterCollection> =>
          client.quotaByCounterKeysUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
            },
            parsed.body as QuotaCounterValueUpdateContract,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "quota_by_period_keys_get",
      description:
        "Gets the value of the quota counter associated with the counter-key in the policy for the specific period in the service instance from GET .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}.",
      method: "GET",
      path: PERIOD_PATH,
      operationId: "QuotaByPeriodKeys_Get",
      inputSchema: periodSchema,
      handler: (input) =>
        run(periodSchema, input, async (parsed): Promise<QuotaCounterContract> =>
          client.quotaByPeriodKeysGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              quotaPeriodKey: parsed.quotaPeriodKey,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "quota_by_period_keys_update",
      description:
        "Updates an existing quota counter value in the specified service instance from PATCH .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}.",
      method: "PATCH",
      path: PERIOD_PATH,
      operationId: "QuotaByPeriodKeys_Update",
      inputSchema: periodUpdateSchema,
      handler: (input) =>
        run(periodUpdateSchema, input, async (parsed): Promise<QuotaCounterContract> =>
          client.quotaByPeriodKeysUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              quotaPeriodKey: parsed.quotaPeriodKey,
            },
            parsed.body as QuotaCounterValueUpdateContract,
            { apiVersion: parsed.apiVersion }
          )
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
