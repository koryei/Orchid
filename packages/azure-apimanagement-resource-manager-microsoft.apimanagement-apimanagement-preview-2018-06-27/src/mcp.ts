import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type QuotaCounterContract,
  type QuotaCounterList,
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

/** Tool descriptor returned by {@link McpServer.listTools}. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Quota API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-27";
const SERVER_VERSION = "0.0.1";

const COUNTERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const PERIODS_PATH = `${COUNTERS_PATH}/periods/{quotaPeriodKey}`;

const baseShape = {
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
    .describe("Quota counter key identifier from the counter-key attribute of the quota-by-key policy"),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Version of the API to be used with the client request"),
};

const periodShape = {
  ...baseShape,
  quotaPeriodKey: z.string().min(1).describe("Quota period key identifier, e.g. 0_P3Y6M4DT12H30M5S"),
};

const quotaValueSchema = z
  .object({
    callsCount: z.number().int().optional().describe("Number of times Counter was called"),
    kbTransferred: z.number().optional().describe("Data Transferred in KiloBytes"),
  })
  .strict()
  .describe("Quota counter value details");

const listByCounterKeysSchema = z.object(baseShape).strict();
const updateCounterKeySchema = z.object({ ...baseShape, body: quotaValueSchema }).strict();
const getPeriodKeySchema = z.object(periodShape).strict();
const updatePeriodKeySchema = z.object({ ...periodShape, body: quotaValueSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "quota_counter_keys_list_by_service",
      description:
        "Lists the current quota counter periods associated with a counter-key configured in the policy of an API Management service (GET .../quotas/{quotaCounterKey}).",
      method: "GET",
      path: COUNTERS_PATH,
      operationId: "QuotaByCounterKeys_ListByService",
      inputSchema: listByCounterKeysSchema,
      handler: (input) =>
        run(
          listByCounterKeysSchema,
          input,
          async (parsed): Promise<QuotaCounterList> =>
            client.quotaByCounterKeysListByService({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "quota_counter_keys_update",
      description:
        "Updates all quota counter values of an existing quota counter key to a value, typically to reset them (PATCH .../quotas/{quotaCounterKey}).",
      method: "PATCH",
      path: COUNTERS_PATH,
      operationId: "QuotaByCounterKeys_Update",
      inputSchema: updateCounterKeySchema,
      handler: (input) =>
        run(updateCounterKeySchema, input, async (parsed): Promise<void> => {
          await client.quotaByCounterKeysUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            quotaCounterKey: parsed.quotaCounterKey,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          });
        }),
    },
    {
      name: "quota_period_keys_get",
      description:
        "Gets the quota counter value associated with a counter-key for a specific period in an API Management service (GET .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}).",
      method: "GET",
      path: PERIODS_PATH,
      operationId: "QuotaByPeriodKeys_Get",
      inputSchema: getPeriodKeySchema,
      handler: (input) =>
        run(
          getPeriodKeySchema,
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
      name: "quota_period_keys_update",
      description:
        "Updates an existing quota counter value for a specific period in an API Management service (PATCH .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}).",
      method: "PATCH",
      path: PERIODS_PATH,
      operationId: "QuotaByPeriodKeys_Update",
      inputSchema: updatePeriodKeySchema,
      handler: (input) =>
        run(updatePeriodKeySchema, input, async (parsed): Promise<void> => {
          await client.quotaByPeriodKeysUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            quotaCounterKey: parsed.quotaCounterKey,
            quotaPeriodKey: parsed.quotaPeriodKey,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          });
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
