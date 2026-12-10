import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type QuotaCounterCollection,
  type QuotaCounterContract,
  type QuotaCounterValueContractProperties,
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

/** Semantic MCP server exposing every operation of the quota API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-27";
const SERVER_VERSION = "0.0.1";

const QUOTAS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTAS_PATH}/periods/{quotaPeriodKey}`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription id");

const counterScopeShape = {
  subscriptionId,
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
  quotaCounterKey: z.string().min(1).describe("Quota counter key configured in the policy"),
};

const counterScopeSchema = z.object(counterScopeShape).strict();

const periodScopeSchema = z
  .object({
    ...counterScopeShape,
    quotaPeriodKey: z.string().min(1).describe("Quota period key, e.g. the period identifier"),
  })
  .strict();

const counterValueSchema = z
  .object({
    callsCount: z.number().min(0).optional().describe("Number of calls made in the period"),
    kbTransferred: z.number().min(0).optional().describe("Kilobytes transferred in the period"),
  })
  .strict();

const counterUpdateSchema = z
  .object({
    ...counterScopeShape,
    value: counterValueSchema.describe("Quota counter value applied to all quota counter periods"),
  })
  .strict();

const periodUpdateSchema = z
  .object({
    ...counterScopeShape,
    quotaPeriodKey: z.string().min(1).describe("Quota period key, e.g. the period identifier"),
    value: counterValueSchema.describe("Quota counter value applied to the specified period"),
  })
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
      name: "quota_by_counter_keys_list",
      description:
        "Lists the quota counter periods for a counter key configured in the API Management policy (GET on the quotas path).",
      method: "GET",
      path: QUOTAS_PATH,
      operationId: "QuotaByCounterKeys_ListByService",
      inputSchema: counterScopeSchema,
      handler: (input) =>
        run(counterScopeSchema, input, async (parsed): Promise<QuotaCounterCollection> =>
          client.quotaByCounterKeysList(parsed)
        ),
    },
    {
      name: "quota_by_counter_keys_update",
      description:
        "Resets every quota counter period of a counter key to the supplied value (PATCH on the quotas path).",
      method: "PATCH",
      path: QUOTAS_PATH,
      operationId: "QuotaByCounterKeys_Update",
      inputSchema: counterUpdateSchema,
      handler: (input) =>
        run(counterUpdateSchema, input, async (parsed): Promise<null> => {
          const body: QuotaCounterValueContractProperties = {
            callsCount: parsed.value.callsCount,
            kbTransferred: parsed.value.kbTransferred,
          };
          await client.quotaByCounterKeysUpdate(parsed, body);
          return null;
        }),
    },
    {
      name: "quota_by_period_keys_get",
      description: "Gets the quota counter value of one period for a counter key (GET on the periods path).",
      method: "GET",
      path: QUOTA_PERIOD_PATH,
      operationId: "QuotaByPeriodKeys_Get",
      inputSchema: periodScopeSchema,
      handler: (input) =>
        run(periodScopeSchema, input, async (parsed): Promise<QuotaCounterContract> =>
          client.quotaByPeriodKeysGet(parsed)
        ),
    },
    {
      name: "quota_by_period_keys_update",
      description: "Updates the quota counter value of one period for a counter key (PATCH on the periods path).",
      method: "PATCH",
      path: QUOTA_PERIOD_PATH,
      operationId: "QuotaByPeriodKeys_Update",
      inputSchema: periodUpdateSchema,
      handler: (input) =>
        run(periodUpdateSchema, input, async (parsed): Promise<null> => {
          const body: QuotaCounterValueContractProperties = {
            callsCount: parsed.value.callsCount,
            kbTransferred: parsed.value.kbTransferred,
          };
          await client.quotaByPeriodKeysUpdate(parsed, body);
          return null;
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
