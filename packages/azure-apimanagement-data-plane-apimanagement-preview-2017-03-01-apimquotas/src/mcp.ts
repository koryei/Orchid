import { z } from "zod";
import { ApiManagementQuotasClient, type ClientOptions } from "./client.js";

const QUOTA_COUNTER_PATH = "/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTA_COUNTER_PATH}/{quotaPeriodKey}`;

const quotaCounterKey = z
  .string()
  .min(1)
  .describe(
    'Quota counter key identifier: the result of the expression in the counter-key attribute of the quota-by-key policy. For counter-key="boo" it is "boo"; for counter-key="@("b"+"a")" it is "ba".'
  );

const quotaPeriodKey = z.string().min(1).describe("Quota period key identifier.");

const quotaCounterValueSchema = z
  .object({
    callsCount: z.number().int().optional().describe("Number of times Counter was called."),
    kbTransferred: z.number().optional().describe("Data Transferred in KiloBytes."),
  })
  .strict()
  .describe("Quota counter value details.");

export const QuotaByCounterKeysListInput = z.object({ quotaCounterKey }).strict();

export const QuotaByCounterKeysUpdateInput = z
  .object({
    quotaCounterKey,
    body: quotaCounterValueSchema.describe(
      "The value of the quota counter to be applied to all quota counter periods."
    ),
  })
  .strict();

export const QuotaByPeriodKeysGetInput = z.object({ quotaCounterKey, quotaPeriodKey }).strict();

export const QuotaByPeriodKeysUpdateInput = z
  .object({
    quotaCounterKey,
    quotaPeriodKey,
    body: quotaCounterValueSchema.describe("The value of the quota counter to be applied on the specified period."),
  })
  .strict();

export type QuotaByCounterKeysListArgs = z.infer<typeof QuotaByCounterKeysListInput>;
export type QuotaByCounterKeysUpdateArgs = z.infer<typeof QuotaByCounterKeysUpdateInput>;
export type QuotaByPeriodKeysGetArgs = z.infer<typeof QuotaByPeriodKeysGetInput>;
export type QuotaByPeriodKeysUpdateArgs = z.infer<typeof QuotaByPeriodKeysUpdateInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type AnyTool = McpTool<unknown, unknown>;

function asTool<TInput, TOutput>(tool: McpTool<TInput, TOutput>): AnyTool {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: tool.inputSchema as z.ZodType<unknown>,
    handler: async (input: unknown) => tool.handler(tool.inputSchema.parse(input)) as Promise<unknown>,
  };
}

export function createTools(options: ClientOptions = {}): AnyTool[] {
  const client = new ApiManagementQuotasClient(options);

  const listTool: McpTool<QuotaByCounterKeysListArgs, unknown> = {
    name: "apim_quota_by_counter_keys_list",
    description:
      "Lists a collection of current quota counter periods associated with the counter-key configured in the policy on the specified service instance.",
    method: "GET",
    path: QUOTA_COUNTER_PATH,
    operationId: "QuotaByCounterKeys_List",
    inputSchema: QuotaByCounterKeysListInput,
    handler: (input) => client.listByCounterKey(input),
  };

  const updateCounterTool: McpTool<QuotaByCounterKeysUpdateArgs, unknown> = {
    name: "apim_quota_by_counter_keys_update",
    description:
      "Updates all the quota counter values specified with the existing quota counter key to a value in the specified service instance. Use this to reset quota counter values.",
    method: "PATCH",
    path: QUOTA_COUNTER_PATH,
    operationId: "QuotaByCounterKeys_Update",
    inputSchema: QuotaByCounterKeysUpdateInput,
    handler: async (input) => {
      await client.updateByCounterKey(input);
      return { updated: true };
    },
  };

  const getPeriodTool: McpTool<QuotaByPeriodKeysGetArgs, unknown> = {
    name: "apim_quota_by_period_keys_get",
    description:
      "Gets the value of the quota counter associated with the counter-key in the policy for the specific period in the service instance.",
    method: "GET",
    path: QUOTA_PERIOD_PATH,
    operationId: "QuotaByPeriodKeys_Get",
    inputSchema: QuotaByPeriodKeysGetInput,
    handler: (input) => client.getByPeriodKey(input),
  };

  const updatePeriodTool: McpTool<QuotaByPeriodKeysUpdateArgs, unknown> = {
    name: "apim_quota_by_period_keys_update",
    description: "Updates an existing quota counter value in the specified service instance.",
    method: "PATCH",
    path: QUOTA_PERIOD_PATH,
    operationId: "QuotaByPeriodKeys_Update",
    inputSchema: QuotaByPeriodKeysUpdateInput,
    handler: async (input) => {
      await client.updateByPeriodKey(input);
      return { updated: true };
    },
  };

  return [asTool(listTool), asTool(updateCounterTool), asTool(getPeriodTool), asTool(updatePeriodTool)];
}

export const MCP_TOOLS: readonly AnyTool[] = createTools();

export function findTool(name: string): AnyTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
