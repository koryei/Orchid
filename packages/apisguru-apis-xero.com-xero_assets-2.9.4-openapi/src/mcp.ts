import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Asset,
  type AssetType,
  type Assets,
  type ClientOptions,
  type Setting,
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

/** Semantic MCP server exposing every operation of the Xero Assets API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-xero.com-xero_assets-2.9.4-openapi";
const SERVER_VERSION = "2.9.4";

const bookDepreciationSettingSchema = z
  .object({
    averagingMethod: z.enum(["FullMonth", "ActualDays"]).optional(),
    bookEffectiveDateOfChangeId: z.string().optional(),
    depreciableObjectId: z.string().optional(),
    depreciableObjectType: z.string().optional(),
    depreciationCalculationMethod: z.enum(["Rate", "Life", "None"]).optional(),
    depreciationMethod: z
      .enum([
        "NoDepreciation",
        "StraightLine",
        "DiminishingValue100",
        "DiminishingValue150",
        "DiminishingValue200",
        "FullDepreciation",
      ])
      .optional(),
    depreciationRate: z.number().optional(),
    effectiveLifeYears: z.number().int().optional(),
  })
  .strict();

const bookDepreciationDetailSchema = z
  .object({
    costLimit: z.number().optional(),
    currentAccumDepreciationAmount: z.number().optional(),
    currentCapitalGain: z.number().optional(),
    currentGainLoss: z.number().optional(),
    depreciationStartDate: z.string().optional(),
    priorAccumDepreciationAmount: z.number().optional(),
    residualValue: z.number().optional(),
  })
  .strict();

const assetSchema = z
  .object({
    accountingBookValue: z.number().optional(),
    assetId: z.string().optional(),
    assetName: z.string().min(1),
    assetNumber: z.string().optional(),
    assetStatus: z.enum(["Draft", "Registered", "Disposed"]).optional(),
    assetTypeId: z.string().optional(),
    bookDepreciationDetail: bookDepreciationDetailSchema.optional(),
    bookDepreciationSetting: bookDepreciationSettingSchema.optional(),
    canRollback: z.boolean().optional(),
    disposalDate: z.string().optional(),
    disposalPrice: z.number().optional(),
    isDeleteEnabledForDate: z.boolean().optional(),
    purchaseDate: z.string().optional(),
    purchasePrice: z.number().optional(),
    serialNumber: z.string().optional(),
    warrantyExpiryDate: z.string().optional(),
  })
  .strict();

const assetTypeSchema = z
  .object({
    accumulatedDepreciationAccountId: z.string().optional(),
    assetTypeId: z.string().optional(),
    assetTypeName: z.string().min(1),
    bookDepreciationSetting: bookDepreciationSettingSchema,
    depreciationExpenseAccountId: z.string().optional(),
    fixedAssetAccountId: z.string().optional(),
    locks: z.number().int().optional(),
  })
  .strict();

const emptySchema = z.object({}).strict();

const createAssetTypeSchema = z.object({ assetType: assetTypeSchema }).strict();

const getAssetsSchema = z
  .object({
    status: z.enum(["DRAFT", "REGISTERED", "DISPOSED"]),
    page: z.number().int().min(1).optional(),
    pageSize: z.number().int().min(1).optional(),
    orderBy: z
      .enum([
        "AssetType",
        "AssetName",
        "AssetNumber",
        "PurchaseDate",
        "PurchasePrice",
        "DisposalDate",
        "DisposalPrice",
      ])
      .optional(),
    sortDirection: z.enum(["asc", "desc"]).optional(),
    filterBy: z.string().optional(),
  })
  .strict();

const createAssetSchema = z.object({ asset: assetSchema }).strict();

const getAssetByIdSchema = z.object({ id: z.string().min(1) }).strict();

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
      name: "get_asset_types",
      description:
        "Search the fixed asset types configured for the organisation (GET /AssetTypes).",
      method: "GET",
      path: "/AssetTypes",
      operationId: "getAssetTypes",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<AssetType[]> => client.getAssetTypes()),
    },
    {
      name: "create_asset_type",
      description:
        "Add a fixed asset type with its accounts and book depreciation setting (POST /AssetTypes).",
      method: "POST",
      path: "/AssetTypes",
      operationId: "createAssetType",
      inputSchema: createAssetTypeSchema,
      handler: (input) =>
        run(createAssetTypeSchema, input, async (parsed): Promise<AssetType> =>
          client.createAssetType(parsed.assetType)
        ),
    },
    {
      name: "get_assets",
      description:
        "Search fixed assets by status with paging, ordering and free-text filtering (GET /Assets).",
      method: "GET",
      path: "/Assets",
      operationId: "getAssets",
      inputSchema: getAssetsSchema,
      handler: (input) =>
        run(getAssetsSchema, input, async (parsed): Promise<Assets> => client.getAssets(parsed)),
    },
    {
      name: "create_asset",
      description: "Register a new fixed asset in the asset register (POST /Assets).",
      method: "POST",
      path: "/Assets",
      operationId: "createAsset",
      inputSchema: createAssetSchema,
      handler: (input) =>
        run(createAssetSchema, input, async (parsed): Promise<Asset> =>
          client.createAsset(parsed.asset)
        ),
    },
    {
      name: "get_asset_by_id",
      description: "Retrieve a single fixed asset by its Xero asset id (GET /Assets/{id}).",
      method: "GET",
      path: "/Assets/{id}",
      operationId: "getAssetById",
      inputSchema: getAssetByIdSchema,
      handler: (input) =>
        run(getAssetByIdSchema, input, async (parsed): Promise<Asset> =>
          client.getAssetById(parsed.id)
        ),
    },
    {
      name: "get_asset_settings",
      description:
        "Read organisation-wide fixed asset settings such as numbering and tax opt-in (GET /Settings).",
      method: "GET",
      path: "/Settings",
      operationId: "getAssetSettings",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<Setting> => client.getAssetSettings()),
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
