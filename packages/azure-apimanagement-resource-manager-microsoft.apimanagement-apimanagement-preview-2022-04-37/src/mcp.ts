import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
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

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-37";
const SERVER_VERSION = "0.0.1";

const subscriptionIdField = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupField = z
  .string()
  .min(1)
  .describe("The name of the resource group. The name is case insensitive.");

const serviceNameField = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");

const quotaCounterKeyField = z
  .string()
  .min(1)
  .describe(
    "Quota counter key identifier: the result of the expression defined in the counter-key attribute of the quota-by-key policy."
  );

const quotaPeriodKeyField = z
  .string()
  .min(1)
  .describe("Quota period key identifier, for example `0_P3Y6M4DT12H30M5S`.");

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request (default 2022-04-01-preview).");

const counterKeyParams = {
  subscriptionId: subscriptionIdField,
  resourceGroupName: resourceGroupField,
  serviceName: serviceNameField,
  quotaCounterKey: quotaCounterKeyField,
  apiVersion: apiVersionField,
};

const periodKeyParams = {
  ...counterKeyParams,
  quotaPeriodKey: quotaPeriodKeyField,
};

const quotaValueSchema = z
  .object({
    callsCount: z.number().int().optional().describe("Number of times Counter was called."),
    kbTransferred: z.number().optional().describe("Data Transferred in KiloBytes."),
  })
  .strict();

const listByCounterKeysSchema = z.object(counterKeyParams).strict();

const updateByCounterKeysSchema = z
  .object({
    ...counterKeyParams,
    value: quotaValueSchema.describe(
      "The value of the quota counter to be applied to all quota counter periods."
    ),
  })
  .strict();

const getByPeriodKeysSchema = z.object(periodKeyParams).strict();

const updateByPeriodKeysSchema = z
  .object({
    ...periodKeyParams,
    value: quotaValueSchema.describe(
      "The value of the Quota counter to be applied on the specified period."
    ),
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "quota_list_by_counter_keys",
      description:
        "Lists a collection of current quota counter periods associated with the counter-key configured in the policy on the specified Azure API Management service instance. The api does not support paging yet.",
      ...endpoint("QuotaByCounterKeys_ListByService"),
      operationId: "QuotaByCounterKeys_ListByService",
      inputSchema: listByCounterKeysSchema,
      handler: (input) =>
        run(listByCounterKeysSchema, input, async (parsed): Promise<QuotaCounterCollection> =>
          client.listQuotaByCounterKeys(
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
      name: "quota_update_by_counter_keys",
      description:
        "Updates all the quota counter values specified with the existing quota counter key to a value in the specified service instance. This should be used for reset of the quota counter values.",
      ...endpoint("QuotaByCounterKeys_Update"),
      operationId: "QuotaByCounterKeys_Update",
      inputSchema: updateByCounterKeysSchema,
      handler: (input) =>
        run(updateByCounterKeysSchema, input, async (parsed): Promise<QuotaCounterCollection> =>
          client.updateQuotaByCounterKeys(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
            },
            { callsCount: parsed.value.callsCount, kbTransferred: parsed.value.kbTransferred },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "quota_get_by_period_keys",
      description:
        "Gets the value of the quota counter associated with the counter-key in the policy for the specific period in service instance.",
      ...endpoint("QuotaByPeriodKeys_Get"),
      operationId: "QuotaByPeriodKeys_Get",
      inputSchema: getByPeriodKeysSchema,
      handler: (input) =>
        run(getByPeriodKeysSchema, input, async (parsed): Promise<QuotaCounterContract> =>
          client.getQuotaByPeriodKey(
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
      name: "quota_update_by_period_keys",
      description: "Updates an existing quota counter value in the specified service instance.",
      ...endpoint("QuotaByPeriodKeys_Update"),
      operationId: "QuotaByPeriodKeys_Update",
      inputSchema: updateByPeriodKeysSchema,
      handler: (input) =>
        run(updateByPeriodKeysSchema, input, async (parsed): Promise<QuotaCounterContract> =>
          client.updateQuotaByPeriodKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              quotaPeriodKey: parsed.quotaPeriodKey,
            },
            { callsCount: parsed.value.callsCount, kbTransferred: parsed.value.kbTransferred },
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
