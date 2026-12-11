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

/** Semantic MCP server exposing every operation of the Azure API Management quotas API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-40";
const SERVER_VERSION = "0.0.1";

const QUOTA_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTA_PATH}/periods/{quotaPeriodKey}`;

const pathSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Target Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group hosting the API Management service"),
    serviceName: z.string().min(1).describe("API Management service instance name"),
    quotaCounterKey: z.string().min(1).describe("Quota counter key configured in the policy"),
  })
  .strict();

const periodPathSchema = pathSchema
  .extend({
    quotaPeriodKey: z.string().min(1).describe("Quota counter period key, e.g. a date range identifier"),
  })
  .strict();

const valuePropertiesSchema = z
  .object({
    callsCount: z.number().describe("Number of calls recorded in the period"),
    kbTransferred: z.number().describe("Kilobytes transferred in the period"),
  })
  .partial()
  .strict();

const updateBodySchema = z
  .object({
    properties: valuePropertiesSchema.optional().describe("Quota counter values applied to the period"),
  })
  .strict();

const updateSchema = z
  .object({
    ...pathSchema.shape,
    body: updateBodySchema.describe("Quota counter values to apply"),
  })
  .strict();

const periodUpdateSchema = z
  .object({
    ...periodPathSchema.shape,
    body: updateBodySchema.describe("Quota counter values to apply to the period"),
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
  const tools: McpTool[] = [
    {
      name: "quota_by_counter_keys_list_by_service",
      description:
        "List the quota counter periods for a counter key on an API Management service (GET quotas/{quotaCounterKey}).",
      method: "GET",
      path: QUOTA_PATH,
      operationId: "QuotaByCounterKeys_ListByService",
      inputSchema: pathSchema,
      handler: (input) =>
        run(pathSchema, input, async (parsed): Promise<QuotaCounterCollection> =>
          client.quotaByCounterKeysListByService(parsed)
        ),
    },
    {
      name: "quota_by_counter_keys_update",
      description:
        "Update every quota counter value of a counter key, typically to reset the counters (PATCH quotas/{quotaCounterKey}).",
      method: "PATCH",
      path: QUOTA_PATH,
      operationId: "QuotaByCounterKeys_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<QuotaCounterCollection> =>
          client.quotaByCounterKeysUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
            },
            parsed.body as QuotaCounterValueUpdateContract
          )
        ),
    },
    {
      name: "quota_by_period_keys_get",
      description:
        "Get one quota counter period value for a counter key (GET quotas/{quotaCounterKey}/periods/{quotaPeriodKey}).",
      method: "GET",
      path: QUOTA_PERIOD_PATH,
      operationId: "QuotaByPeriodKeys_Get",
      inputSchema: periodPathSchema,
      handler: (input) =>
        run(periodPathSchema, input, async (parsed): Promise<QuotaCounterContract> =>
          client.quotaByPeriodKeysGet(parsed)
        ),
    },
    {
      name: "quota_by_period_keys_update",
      description:
        "Update an existing quota counter period value (PATCH quotas/{quotaCounterKey}/periods/{quotaPeriodKey}).",
      method: "PATCH",
      path: QUOTA_PERIOD_PATH,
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
            parsed.body as QuotaCounterValueUpdateContract
          )
        ),
    },
  ];
  return tools;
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
