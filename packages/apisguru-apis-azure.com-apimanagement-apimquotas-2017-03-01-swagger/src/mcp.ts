import { z } from "zod";
import { ApiManagementQuotasClient, type ClientOptions } from "./client.js";

const quotaCounterKey = z
  .string()
  .min(1)
  .describe(
    'Quota counter key identifier. This is the result of the expression defined in the counter-key attribute of the quota-by-key policy. For example, if you specify counter-key="boo" in the policy, then it is accessible by the "boo" counter key.'
  );
const quotaPeriodKey = z.string().min(1).describe("Quota period key identifier.");

const quotaCounterValueSchema = z
  .object({
    callsCount: z.number().int().optional().describe("Number of times Counter was called."),
    kbTransferred: z.number().optional().describe("Data Transferred in KiloBytes."),
  })
  .strict();

export const QuotaByCounterKeysListInput = z.object({ quotaCounterKey }).strict();

export const QuotaByCounterKeysUpdateInput = z
  .object({
    quotaCounterKey,
    body: quotaCounterValueSchema.describe("The value of the quota counter to be applied to all quota counter periods."),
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

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const QUOTA_COUNTER_BASE = "/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_BASE = `${QUOTA_COUNTER_BASE}/{quotaPeriodKey}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ApiManagementQuotasClient(options);
  return [
    {
      name: "apim_quota_by_counter_keys_list",
      description:
        "Lists a collection of current quota counter periods associated with the counter-key configured in the policy on the specified service instance.",
      method: "GET",
      path: QUOTA_COUNTER_BASE,
      operationId: "QuotaByCounterKeys_List",
      inputSchema: QuotaByCounterKeysListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotaByCounterKeysListInput.parse(input);
        return client.listByCounterKey(parsed);
      },
    },
    {
      name: "apim_quota_by_counter_keys_update",
      description:
        "Updates all the quota counter values specified with the existing quota counter key to a value in the specified service instance.",
      method: "PATCH",
      path: QUOTA_COUNTER_BASE,
      operationId: "QuotaByCounterKeys_Update",
      inputSchema: QuotaByCounterKeysUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotaByCounterKeysUpdateInput.parse(input);
        await client.updateByCounterKey(parsed);
        return { updated: true };
      },
    },
    {
      name: "apim_quota_by_period_keys_get",
      description:
        "Gets the value of the quota counter associated with the counter-key in the policy for the specific period in the service instance.",
      method: "GET",
      path: QUOTA_PERIOD_BASE,
      operationId: "QuotaByPeriodKeys_Get",
      inputSchema: QuotaByPeriodKeysGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotaByPeriodKeysGetInput.parse(input);
        return client.getByPeriodKey(parsed);
      },
    },
    {
      name: "apim_quota_by_period_keys_update",
      description: "Updates an existing quota counter value in the specified service instance.",
      method: "PATCH",
      path: QUOTA_PERIOD_BASE,
      operationId: "QuotaByPeriodKeys_Update",
      inputSchema: QuotaByPeriodKeysUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotaByPeriodKeysUpdateInput.parse(input);
        await client.updateByPeriodKey(parsed);
        return { updated: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
