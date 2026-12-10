import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type QuotaCounterCollection,
  type QuotaCounterContract,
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

/** Semantic MCP server exposing every operation of the Quota API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimquotas-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const QUOTA_BY_COUNTER_KEY_PATH = `${SERVICE_PATH}/quotas/{quotaCounterKey}`;
const QUOTA_BY_PERIOD_KEY_PATH = `${QUOTA_BY_COUNTER_KEY_PATH}/periods/{quotaPeriodKey}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-01-01");

const valueSchema = z
  .object({
    callsCount: z.number().int().optional().describe("Number of times Counter was called"),
    kbTransferred: z.number().optional().describe("Data Transferred in KiloBytes"),
  })
  .describe("Quota counter value details");

const scopeShape = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service, e.g. apimService1"),
  quotaCounterKey: z
    .string()
    .min(1)
    .describe(
      "Quota counter key identifier: the result of the expression in the counter-key attribute of the quota-by-key policy, e.g. ba"
    ),
  apiVersion: apiVersionSchema,
};

const periodShape = {
  ...scopeShape,
  quotaPeriodKey: z
    .string()
    .min(1)
    .describe("Quota period key identifier, e.g. 0_P3Y6M4DT12H30M5S"),
};

const updateBodyShape = {
  value: valueSchema.optional(),
};

const listByCounterKeySchema = z.object({ ...scopeShape }).strict();

const updateCounterKeySchema = z
  .object({ ...scopeShape, ...updateBodyShape })
  .strict();

const getByPeriodKeySchema = z.object({ ...periodShape }).strict();

const updatePeriodKeySchema = z
  .object({ ...periodShape, ...updateBodyShape })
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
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
        "Lists the current quota counter periods associated with the counter-key configured in the policy on the service instance (GET .../quotas/{quotaCounterKey}).",
      method: "GET",
      path: QUOTA_BY_COUNTER_KEY_PATH,
      operationId: "QuotaByCounterKeys_ListByService",
      inputSchema: listByCounterKeySchema,
      handler: (input) =>
        run(
          listByCounterKeySchema,
          input,
          async (parsed): Promise<QuotaCounterCollection> =>
            client.quotaByCounterKeysListByService({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "quota_by_counter_keys_update",
      description:
        "Updates all quota counter values of the existing counter key to a value in the service instance, used to reset counters (PATCH .../quotas/{quotaCounterKey}).",
      method: "PATCH",
      path: QUOTA_BY_COUNTER_KEY_PATH,
      operationId: "QuotaByCounterKeys_Update",
      inputSchema: updateCounterKeySchema,
      handler: (input) =>
        run(updateCounterKeySchema, input, async (parsed): Promise<string> => {
          await client.quotaByCounterKeysUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              apiVersion: parsed.apiVersion,
            },
            { value: parsed.value }
          );
          return "204 No Content: quota counter periods updated";
        }),
    },
    {
      name: "quota_by_period_keys_get",
      description:
        "Gets the value of the quota counter associated with the counter-key for a specific period in the service instance (GET .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}).",
      method: "GET",
      path: QUOTA_BY_PERIOD_KEY_PATH,
      operationId: "QuotaByPeriodKeys_Get",
      inputSchema: getByPeriodKeySchema,
      handler: (input) =>
        run(
          getByPeriodKeySchema,
          input,
          async (parsed): Promise<QuotaCounterContract> =>
            client.quotaByPeriodKeysGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              quotaPeriodKey: parsed.quotaPeriodKey,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "quota_by_period_keys_update",
      description:
        "Updates an existing quota counter value for the specified period in the service instance (PATCH .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}).",
      method: "PATCH",
      path: QUOTA_BY_PERIOD_KEY_PATH,
      operationId: "QuotaByPeriodKeys_Update",
      inputSchema: updatePeriodKeySchema,
      handler: (input) =>
        run(updatePeriodKeySchema, input, async (parsed): Promise<string> => {
          await client.quotaByPeriodKeysUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              quotaPeriodKey: parsed.quotaPeriodKey,
              apiVersion: parsed.apiVersion,
            },
            { value: parsed.value }
          );
          return "204 No Content: quota counter value updated";
        }),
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
