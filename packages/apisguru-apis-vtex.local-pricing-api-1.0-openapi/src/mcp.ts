import { z } from "zod";
import {
  PricingClient,
  type ClientOptions,
  type ComputedPrice,
  type FixedPrice,
  type PriceTable,
  type PricingConfiguration,
  type PricingV2Status,
  type StoredPrice,
} from "./client.js";

const itemIdSchema = z
  .union([z.number().int(), z.string().min(1)])
  .describe("SKU unique identifier number.");

const priceTableIdSchema = z
  .string()
  .min(1)
  .describe("Price table name or trade policy ID, for example b2c or gold.");

const dateRangeSchema = z
  .object({
    from: z.string().describe("Start date of the price in RFC3339 format."),
    to: z.string().describe("End date of the price in RFC3339 format."),
  })
  .strict();

const ruleContextSchema = z
  .object({
    brands: z.record(z.string(), z.record(z.string(), z.string())).optional(),
    categories: z.record(z.string(), z.record(z.string(), z.string())).optional(),
    dateRange: dateRangeSchema.nullable().optional(),
    internalCategories: z.record(z.string(), z.unknown()).nullable().optional(),
    markupRange: z
      .object({ from: z.number().int(), to: z.number().int() })
      .strict()
      .nullable()
      .optional(),
    stockStatuses: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .strict();

const ruleSchema = z
  .object({
    id: z.number().describe("Rule ID."),
    context: ruleContextSchema,
    percentualModifier: z.number().describe("Percentual modifier applied by the rule."),
  })
  .strict();

const fixedPriceEntrySchema = z
  .object({
    value: z.number().describe("Fixed price value."),
    minQuantity: z.number().int().describe("Minimum SKU quantity for the fixed price to apply."),
    listPrice: z.number().optional(),
    tradePolicyId: z.string().optional(),
    dateRange: dateRangeSchema.optional(),
  })
  .strict();

const upsertPriceSchema = z
  .object({
    markup: z.number().int().describe("Profit percentage obtained from the SKU sale."),
    basePrice: z.number().describe("SKU selling base price."),
    listPrice: z.number().describe("SKU suggested selling price."),
    costPrice: z.number().optional(),
    fixedPrices: z.array(fixedPriceEntrySchema).optional(),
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

function clientFor(options: ClientOptions): PricingClient {
  return new PricingClient(options);
}

export function createGetPricingConfigTool(options: ClientOptions = {}): McpTool<Record<string, never>, PricingConfiguration> {
  const schema = z.object({}).strict();
  return {
    name: "get_pricing_config",
    description: "Retrieve the Pricing module configuration of the VTEX account, including markup and price table strategy.",
    method: "GET",
    path: "/pricing/config",
    operationId: "GetPricingConfig",
    inputSchema: schema,
    handler: async (input: Record<string, never>): Promise<PricingConfiguration> => {
      schema.parse(input);
      return clientFor(options).getPricingConfig();
    },
  };
}

export function createGetPricingV2StatusTool(options: ClientOptions = {}): McpTool<Record<string, never>, PricingV2Status> {
  const schema = z.object({}).strict();
  return {
    name: "get_pricing_v2_status",
    description: "Retrieve the Pricing v2 status of the account, reporting whether the module is active and migrated.",
    method: "GET",
    path: "/pricing/migration",
    operationId: "GetPricingv2Status",
    inputSchema: schema,
    handler: async (input: Record<string, never>): Promise<PricingV2Status> => {
      schema.parse(input);
      return clientFor(options).getPricingV2Status();
    },
  };
}

export function createGetAllPriceTablesAndRulesTool(options: ClientOptions = {}): McpTool<Record<string, never>, PriceTable[]> {
  const schema = z.object({}).strict();
  return {
    name: "get_all_price_tables_and_rules",
    description: "Retrieve every price table of the account together with all of its rules.",
    method: "GET",
    path: "/pricing/pipeline/catalog",
    operationId: "getallpricetablesandrules",
    inputSchema: schema,
    handler: async (input: Record<string, never>): Promise<PriceTable[]> => {
      schema.parse(input);
      return clientFor(options).getAllPriceTablesAndRules();
    },
  };
}

export function createGetRulesForPriceTableTool(options: ClientOptions = {}): McpTool<{ priceTableId: string }, PriceTable> {
  const schema = z.object({ priceTableId: priceTableIdSchema }).strict();
  return {
    name: "get_rules_for_price_table",
    description: "Retrieve the rules configured in one specific price table.",
    method: "GET",
    path: "/pricing/pipeline/catalog/{priceTableId}",
    operationId: "Getrulesforapricetable",
    inputSchema: schema,
    handler: async (input: { priceTableId: string }): Promise<PriceTable> => {
      const parsed = schema.parse(input);
      return clientFor(options).getRulesForPriceTable(parsed.priceTableId);
    },
  };
}

export type UpdateRulesInput = { priceTableId: string; rules: z.infer<typeof ruleSchema>[] };

export function createUpdateRulesForPriceTableTool(options: ClientOptions = {}): McpTool<UpdateRulesInput, void> {
  const schema = z
    .object({
      priceTableId: priceTableIdSchema,
      rules: z.array(ruleSchema).describe("Full replacement rule set for the price table."),
    })
    .strict();
  return {
    name: "update_rules_for_price_table",
    description: "Replace every rule of a price table with the submitted rule set.",
    method: "PUT",
    path: "/pricing/pipeline/catalog/{priceTableId}",
    operationId: "Updaterulesforapricetable",
    inputSchema: schema,
    handler: async (input: UpdateRulesInput): Promise<void> => {
      const parsed = schema.parse(input);
      await clientFor(options).updateRulesForPriceTable(parsed.priceTableId, { rules: parsed.rules });
    },
  };
}

export function createDeletePriceTool(options: ClientOptions = {}): McpTool<{ itemId: number | string }, void> {
  const schema = z.object({ itemId: itemIdSchema }).strict();
  return {
    name: "delete_price",
    description: "Delete the base price and every fixed price of an SKU across all trade policies.",
    method: "DELETE",
    path: "/pricing/prices/{itemId}",
    operationId: "DeletePrice",
    inputSchema: schema,
    handler: async (input: { itemId: number | string }): Promise<void> => {
      const parsed = schema.parse(input);
      await clientFor(options).deletePrice(parsed.itemId);
    },
  };
}

export function createGetPriceTool(options: ClientOptions = {}): McpTool<{ itemId: number | string }, StoredPrice> {
  const schema = z.object({ itemId: itemIdSchema }).strict();
  return {
    name: "get_price",
    description: "Retrieve base price, cost price, markup and fixed prices of a single SKU.",
    method: "GET",
    path: "/pricing/prices/{itemId}",
    operationId: "GetPrice",
    inputSchema: schema,
    handler: async (input: { itemId: number | string }): Promise<StoredPrice> => {
      const parsed = schema.parse(input);
      return clientFor(options).getPrice(parsed.itemId);
    },
  };
}

export type UpsertPriceInput = { itemId: number | string; price: z.infer<typeof upsertPriceSchema> };

export function createUpsertPriceTool(options: ClientOptions = {}): McpTool<UpsertPriceInput, void> {
  const schema = z.object({ itemId: itemIdSchema, price: upsertPriceSchema }).strict();
  return {
    name: "create_or_update_price",
    description: "Create or update the base price and fixed prices of an SKU.",
    method: "PUT",
    path: "/pricing/prices/{itemId}",
    operationId: "CreateUpdatePriceOrFixedPrice",
    inputSchema: schema,
    handler: async (input: UpsertPriceInput): Promise<void> => {
      const parsed = schema.parse(input);
      await clientFor(options).createOrUpdatePrice(parsed.itemId, parsed.price);
    },
  };
}

export type ComputedPriceInput = {
  itemId: number | string;
  priceTableId: string;
  categoryIds: number;
  brandId: number;
  quantity: number;
};

export function createGetComputedPriceTool(options: ClientOptions = {}): McpTool<ComputedPriceInput, ComputedPrice> {
  const schema = z
    .object({
      itemId: itemIdSchema,
      priceTableId: priceTableIdSchema,
      categoryIds: z.number().int().describe("Category ID."),
      brandId: z.number().int().describe("Brand ID."),
      quantity: z.number().int().describe("SKU quantity."),
    })
    .strict();
  return {
    name: "get_computed_price",
    description: "Compute the final price of an SKU for a price table after the whole pricing pipeline.",
    method: "GET",
    path: "/pricing/prices/{itemId}/computed/{priceTableId}",
    operationId: "GetComputedPricebypricetable",
    inputSchema: schema,
    handler: async (input: ComputedPriceInput): Promise<ComputedPrice> => {
      const parsed = schema.parse(input);
      return clientFor(options).getComputedPrice(parsed.itemId, parsed.priceTableId, {
        categoryIds: parsed.categoryIds,
        brandId: parsed.brandId,
        quantity: parsed.quantity,
      });
    },
  };
}

export function createGetFixedPricesTool(options: ClientOptions = {}): McpTool<{ itemId: number | string }, FixedPrice[]> {
  const schema = z.object({ itemId: itemIdSchema }).strict();
  return {
    name: "get_fixed_prices",
    description: "Retrieve every fixed price of an SKU with its trade policy and minimum quantity.",
    method: "GET",
    path: "/pricing/prices/{itemId}/fixed",
    operationId: "GetFixedPrices",
    inputSchema: schema,
    handler: async (input: { itemId: number | string }): Promise<FixedPrice[]> => {
      const parsed = schema.parse(input);
      return clientFor(options).getFixedPrices(parsed.itemId);
    },
  };
}

export type PriceTableScopedInput = { itemId: number | string; priceTableId: string };

export function createDeleteFixedPricesTool(options: ClientOptions = {}): McpTool<PriceTableScopedInput, void> {
  const schema = z.object({ itemId: itemIdSchema, priceTableId: priceTableIdSchema }).strict();
  return {
    name: "delete_fixed_prices",
    description: "Delete all fixed prices of an SKU in a specific price table or trade policy.",
    method: "DELETE",
    path: "/pricing/prices/{itemId}/fixed/{priceTableId}",
    operationId: "Deletefixedpricesonapricetableortradepolicy",
    inputSchema: schema,
    handler: async (input: PriceTableScopedInput): Promise<void> => {
      const parsed = schema.parse(input);
      await clientFor(options).deleteFixedPrices(parsed.itemId, parsed.priceTableId);
    },
  };
}

export function createGetFixedPricesOnPriceTableTool(
  options: ClientOptions = {}
): McpTool<PriceTableScopedInput, FixedPrice[]> {
  const schema = z.object({ itemId: itemIdSchema, priceTableId: priceTableIdSchema }).strict();
  return {
    name: "get_fixed_prices_on_price_table",
    description: "Retrieve the fixed prices of an SKU restricted to one price table or trade policy.",
    method: "GET",
    path: "/pricing/prices/{itemId}/fixed/{priceTableId}",
    operationId: "GetFixedPricesonapricetable",
    inputSchema: schema,
    handler: async (input: PriceTableScopedInput): Promise<FixedPrice[]> => {
      const parsed = schema.parse(input);
      return clientFor(options).getFixedPricesOnPriceTable(parsed.itemId, parsed.priceTableId);
    },
  };
}

export type UpsertFixedPricesInput = {
  itemId: number | string;
  priceTableId: string;
  fixedPrices: z.infer<typeof fixedPriceEntrySchema>[];
};

export function createUpsertFixedPricesTool(options: ClientOptions = {}): McpTool<UpsertFixedPricesInput, void> {
  const schema = z
    .object({
      itemId: itemIdSchema,
      priceTableId: priceTableIdSchema,
      fixedPrices: z.array(fixedPriceEntrySchema).min(1).describe("Fixed prices to create or update."),
    })
    .strict();
  return {
    name: "create_or_update_fixed_prices",
    description: "Create or update one or more fixed prices of an SKU in a price table or trade policy.",
    method: "POST",
    path: "/pricing/prices/{itemId}/fixed/{priceTableId}",
    operationId: "createorupdatefixedpricesonpricetableortradepolicy",
    inputSchema: schema,
    handler: async (input: UpsertFixedPricesInput): Promise<void> => {
      const parsed = schema.parse(input);
      await clientFor(options).createOrUpdateFixedPrices(parsed.itemId, parsed.priceTableId, parsed.fixedPrices);
    },
  };
}

export function createListPriceTablesTool(options: ClientOptions = {}): McpTool<Record<string, never>, string[]> {
  const schema = z.object({}).strict();
  return {
    name: "list_price_tables",
    description: "List the names of every price table configured in the account.",
    method: "GET",
    path: "/pricing/tables",
    operationId: "Listpricetables",
    inputSchema: schema,
    handler: async (input: Record<string, never>): Promise<string[]> => {
      schema.parse(input);
      return clientFor(options).listPriceTables();
    },
  };
}

export type McpToolEntry =
  | McpTool<Record<string, never>, PricingConfiguration>
  | McpTool<Record<string, never>, PricingV2Status>
  | McpTool<Record<string, never>, PriceTable[]>
  | McpTool<{ priceTableId: string }, PriceTable>
  | McpTool<UpdateRulesInput, void>
  | McpTool<{ itemId: number | string }, void>
  | McpTool<{ itemId: number | string }, StoredPrice>
  | McpTool<UpsertPriceInput, void>
  | McpTool<ComputedPriceInput, ComputedPrice>
  | McpTool<{ itemId: number | string }, FixedPrice[]>
  | McpTool<PriceTableScopedInput, void>
  | McpTool<PriceTableScopedInput, FixedPrice[]>
  | McpTool<UpsertFixedPricesInput, void>
  | McpTool<Record<string, never>, string[]>;

export function createMcpTools(options: ClientOptions = {}): McpToolEntry[] {
  return [
    createGetPricingConfigTool(options),
    createGetPricingV2StatusTool(options),
    createGetAllPriceTablesAndRulesTool(options),
    createGetRulesForPriceTableTool(options),
    createUpdateRulesForPriceTableTool(options),
    createDeletePriceTool(options),
    createGetPriceTool(options),
    createUpsertPriceTool(options),
    createGetComputedPriceTool(options),
    createGetFixedPricesTool(options),
    createDeleteFixedPricesTool(options),
    createGetFixedPricesOnPriceTableTool(options),
    createUpsertFixedPricesTool(options),
    createListPriceTablesTool(options),
  ];
}

export const MCP_TOOLS: McpToolEntry[] = createMcpTools();

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
