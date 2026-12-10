import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationChargeEnvelope,
  type InlineScriptTagEnvelope,
  type InlineScriptTagsEnvelope,
  type ScriptTagEnvelope,
  type ScriptTagsEnvelope,
  type ShopScriptTagEnvelope,
  type ShopScriptTagsEnvelope,
  type UninstallationResult,
  type UsageChargeEnvelope,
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

/** Semantic MCP server exposing every operation of the app store API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-shop-pro.jp-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const scriptTagIdSchema = z.number().int().positive().describe("スクリプトタグID / script tag id");
const inlineScriptTagIdSchema = z
  .number()
  .int()
  .positive()
  .describe("インラインスクリプトタグID / inline script tag id");

const shopDisplayScopeSchema = z
  .enum(["shop", "thanks_page"])
  .describe("スクリプトを出力するページ: shop (ショップページ) または thanks_page (注文完了ページ)");

const scriptDisplayScopeSchema = z
  .enum(["all", "shop", "thanks_page", "cart"])
  .describe("スクリプトを出力するページ: all, shop, thanks_page, cart");

const inlineDisplayScopeSchema = z
  .enum(["all", "thanks_page", "cart"])
  .describe("インラインスクリプトを出力するページ: all, thanks_page, cart");

const triggerEventSchema = z
  .enum(["object_builded"])
  .describe("インラインスクリプトを実行するタイミング (object_builded)");

const srcSchema = z.string().min(1).describe("スクリプトURL (https のみ) / script URL");
const integritySchema = z
  .string()
  .min(1)
  .describe("スクリプトのハッシュ値をBase64エンコードした値 (integrity 属性)");

const shopScriptTagInputSchema = z
  .object({
    display_scope: shopDisplayScopeSchema.optional(),
    integrity: integritySchema.optional(),
    src: srcSchema.optional(),
  })
  .strict();

const scriptTagInputSchema = z
  .object({
    display_scope: scriptDisplayScopeSchema.optional(),
    src: srcSchema.optional(),
  })
  .strict();

const inlineScriptTagInputSchema = z
  .object({
    display_scope: inlineDisplayScopeSchema.optional(),
    script: z.string().min(1).describe("インラインスクリプト / inline script source").optional(),
    trigger_event: triggerEventSchema.optional(),
  })
  .strict();

const emptyInputSchema = z.object({}).strict();

const scriptTagByIdInputSchema = z.object({ scriptTagId: scriptTagIdSchema }).strict();

const inlineScriptTagByIdInputSchema = z
  .object({ inlineScriptTagId: inlineScriptTagIdSchema })
  .strict();

const createShopScriptTagInputSchema = z.object({ script_tag: shopScriptTagInputSchema }).strict();

const updateShopScriptTagInputSchema = z
  .object({ scriptTagId: scriptTagIdSchema, script_tag: shopScriptTagInputSchema })
  .strict();

const createScriptTagInputSchema = z.object({ script_tag: scriptTagInputSchema }).strict();

const updateScriptTagInputSchema = z
  .object({ scriptTagId: scriptTagIdSchema, script_tag: scriptTagInputSchema })
  .strict();

const createInlineScriptTagInputSchema = z
  .object({ inline_script_tag: inlineScriptTagInputSchema })
  .strict();

const updateInlineScriptTagInputSchema = z
  .object({ inlineScriptTagId: inlineScriptTagIdSchema, inline_script_tag: inlineScriptTagInputSchema })
  .strict();

const postApplicationChargeInputSchema = z
  .object({
    application_charge: z
      .object({
        application_charge_source_id: z.string().min(1).describe("アプリ内課金ID"),
      })
      .strict(),
  })
  .strict();

const createUsageChargeInputSchema = z
  .object({
    recurringApplicationChargeId: z.string().min(1).describe("課金契約ID / recurring charge id"),
    usage_charge: z
      .object({
        point: z.number().int().min(100).max(1_000_000).describe("ポイント数（税抜）。100 円以上 100 万円以下"),
        description: z
          .string()
          .min(1)
          .max(50)
          .describe("従量課金の発生理由 (ASCII, JIS X 0208, JIS X 0201, JIS X 0212)"),
      })
      .strict(),
    usageChargeToken: z
      .string()
      .min(1)
      .describe(
        "X-Appstore-Usage-Charge-Token ヘッダ値。アンインストール後のみ必須 (インストールフックの usage_charge.api_token)"
      )
      .optional(),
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
      name: "post_application_charge",
      description:
        "アプリ内課金データを作成します。買い切りの追加機能を利用者へ請求するときに使います (POST /appstore/v1/application_charges.json)。",
      method: "POST",
      path: "/appstore/v1/application_charges.json",
      operationId: "postApplicationCharge",
      inputSchema: postApplicationChargeInputSchema,
      handler: (input) =>
        run(
          postApplicationChargeInputSchema,
          input,
          async (parsed): Promise<ApplicationChargeEnvelope> =>
            client.postApplicationCharge(parsed.application_charge)
        ),
    },
    {
      name: "delete_installation",
      description:
        "アクセストークンに紐付くアプリをショップからアンインストールします。アンインストールフックは実行されず、通知内容がレスポンスに含まれます (DELETE /appstore/v1/installation.json)。",
      method: "DELETE",
      path: "/appstore/v1/installation.json",
      operationId: "deleteInstallation",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<UninstallationResult> => client.deleteInstallation()),
    },
    {
      name: "create_usage_charge",
      description:
        "従量課金データを作成します。毎月変動する請求額を利用者へ請求するときに使います (POST /appstore/v1/recurring_application_charges/{recurringApplicationChargeId}/usage_charges.json)。",
      method: "POST",
      path: "/appstore/v1/recurring_application_charges/{recurringApplicationChargeId}/usage_charges.json",
      operationId: "createUsageCharge",
      inputSchema: createUsageChargeInputSchema,
      handler: (input) =>
        run(
          createUsageChargeInputSchema,
          input,
          async (parsed): Promise<UsageChargeEnvelope> =>
            client.createUsageCharge(parsed.recurringApplicationChargeId, parsed.usage_charge, {
              usageChargeToken: parsed.usageChargeToken,
            })
        ),
    },
    {
      name: "get_shop_script_tags",
      description: "ショップページのスクリプトタグ一覧を取得します (GET /appstore/v1/script_tags.json)。",
      method: "GET",
      path: "/appstore/v1/script_tags.json",
      operationId: "getShopScriptTags",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<ShopScriptTagsEnvelope> => client.getShopScriptTags()),
    },
    {
      name: "create_shop_script_tag",
      description: "ショップページへスクリプトタグを追加します (POST /appstore/v1/script_tags.json)。",
      method: "POST",
      path: "/appstore/v1/script_tags.json",
      operationId: "createShopScriptTag",
      inputSchema: createShopScriptTagInputSchema,
      handler: (input) =>
        run(
          createShopScriptTagInputSchema,
          input,
          async (parsed): Promise<ShopScriptTagEnvelope> => client.createShopScriptTag(parsed.script_tag)
        ),
    },
    {
      name: "get_shop_script_tag",
      description: "ショップページのスクリプトタグを1件取得します (GET /appstore/v1/script_tags/{scriptTagId}.json)。",
      method: "GET",
      path: "/appstore/v1/script_tags/{scriptTagId}.json",
      operationId: "getShopScriptTag",
      inputSchema: scriptTagByIdInputSchema,
      handler: (input) =>
        run(
          scriptTagByIdInputSchema,
          input,
          async (parsed): Promise<ShopScriptTagEnvelope> => client.getShopScriptTag(parsed.scriptTagId)
        ),
    },
    {
      name: "update_shop_script_tag",
      description: "ショップページのスクリプトタグを更新します (PUT /appstore/v1/script_tags/{scriptTagId}.json)。",
      method: "PUT",
      path: "/appstore/v1/script_tags/{scriptTagId}.json",
      operationId: "updateShopScriptTag",
      inputSchema: updateShopScriptTagInputSchema,
      handler: (input) =>
        run(
          updateShopScriptTagInputSchema,
          input,
          async (parsed): Promise<ShopScriptTagEnvelope> =>
            client.updateShopScriptTag(parsed.scriptTagId, parsed.script_tag)
        ),
    },
    {
      name: "delete_shop_script_tag",
      description: "ショップページのスクリプトタグを削除します (DELETE /appstore/v1/script_tags/{scriptTagId}.json)。",
      method: "DELETE",
      path: "/appstore/v1/script_tags/{scriptTagId}.json",
      operationId: "deleteScriptTag",
      inputSchema: scriptTagByIdInputSchema,
      handler: (input) =>
        run(scriptTagByIdInputSchema, input, async (parsed): Promise<void> => client.deleteShopScriptTag(parsed.scriptTagId)),
    },
    {
      name: "get_inline_script_tags",
      description: "インラインスクリプトタグ一覧を取得します (GET /v1/inline_script_tags.json)。",
      method: "GET",
      path: "/v1/inline_script_tags.json",
      operationId: "getInlineScriptTags",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<InlineScriptTagsEnvelope> => client.getInlineScriptTags()),
    },
    {
      name: "create_inline_script_tag",
      description: "インラインスクリプトタグを登録します (POST /v1/inline_script_tags.json)。",
      method: "POST",
      path: "/v1/inline_script_tags.json",
      operationId: "createInlineScriptTag",
      inputSchema: createInlineScriptTagInputSchema,
      handler: (input) =>
        run(
          createInlineScriptTagInputSchema,
          input,
          async (parsed): Promise<InlineScriptTagEnvelope> => client.createInlineScriptTag(parsed.inline_script_tag)
        ),
    },
    {
      name: "get_inline_script_tag",
      description: "インラインスクリプトタグを1件取得します (GET /v1/inline_script_tags/{inlineScriptTagId}.json)。",
      method: "GET",
      path: "/v1/inline_script_tags/{inlineScriptTagId}.json",
      operationId: "getInlineScriptTag",
      inputSchema: inlineScriptTagByIdInputSchema,
      handler: (input) =>
        run(
          inlineScriptTagByIdInputSchema,
          input,
          async (parsed): Promise<InlineScriptTagEnvelope> => client.getInlineScriptTag(parsed.inlineScriptTagId)
        ),
    },
    {
      name: "update_inline_script_tag",
      description: "インラインスクリプトタグを更新します (PUT /v1/inline_script_tags/{inlineScriptTagId}.json)。",
      method: "PUT",
      path: "/v1/inline_script_tags/{inlineScriptTagId}.json",
      operationId: "updateInlineScriptTag",
      inputSchema: updateInlineScriptTagInputSchema,
      handler: (input) =>
        run(
          updateInlineScriptTagInputSchema,
          input,
          async (parsed): Promise<InlineScriptTagEnvelope> =>
            client.updateInlineScriptTag(parsed.inlineScriptTagId, parsed.inline_script_tag)
        ),
    },
    {
      name: "delete_inline_script_tag",
      description: "インラインスクリプトタグを削除します (DELETE /v1/inline_script_tags/{inlineScriptTagId}.json)。",
      method: "DELETE",
      path: "/v1/inline_script_tags/{inlineScriptTagId}.json",
      operationId: "deleteInlineScriptTag",
      inputSchema: inlineScriptTagByIdInputSchema,
      handler: (input) =>
        run(
          inlineScriptTagByIdInputSchema,
          input,
          async (parsed): Promise<void> => client.deleteInlineScriptTag(parsed.inlineScriptTagId)
        ),
    },
    {
      name: "get_script_tags",
      description: "スクリプトタグ一覧を取得します (deprecated, GET /v1/script_tags.json)。",
      method: "GET",
      path: "/v1/script_tags.json",
      operationId: "getScriptTags",
      inputSchema: emptyInputSchema,
      handler: (input) => run(emptyInputSchema, input, async (): Promise<ScriptTagsEnvelope> => client.getScriptTags()),
    },
    {
      name: "create_script_tag",
      description: "スクリプトタグを作成します (deprecated, POST /v1/script_tags.json)。",
      method: "POST",
      path: "/v1/script_tags.json",
      operationId: "createScriptTag",
      inputSchema: createScriptTagInputSchema,
      handler: (input) =>
        run(
          createScriptTagInputSchema,
          input,
          async (parsed): Promise<ScriptTagEnvelope> => client.createScriptTag(parsed.script_tag)
        ),
    },
    {
      name: "get_script_tag",
      description: "スクリプトタグを1件取得します (deprecated, GET /v1/script_tags/{scriptTagId}.json)。",
      method: "GET",
      path: "/v1/script_tags/{scriptTagId}.json",
      operationId: "getScriptTag",
      inputSchema: scriptTagByIdInputSchema,
      handler: (input) =>
        run(
          scriptTagByIdInputSchema,
          input,
          async (parsed): Promise<ScriptTagEnvelope> => client.getScriptTag(parsed.scriptTagId)
        ),
    },
    {
      name: "update_script_tag",
      description: "スクリプトタグを更新します (deprecated, PUT /v1/script_tags/{scriptTagId}.json)。",
      method: "PUT",
      path: "/v1/script_tags/{scriptTagId}.json",
      operationId: "updateScriptTag",
      inputSchema: updateScriptTagInputSchema,
      handler: (input) =>
        run(
          updateScriptTagInputSchema,
          input,
          async (parsed): Promise<ScriptTagEnvelope> => client.updateScriptTag(parsed.scriptTagId, parsed.script_tag)
        ),
    },
    {
      name: "delete_script_tag",
      description: "スクリプトタグを削除します (deprecated, DELETE /v1/script_tags/{scriptTagId}.json)。",
      method: "DELETE",
      path: "/v1/script_tags/{scriptTagId}.json",
      operationId: "deleteScriptTagDeprecated",
      inputSchema: scriptTagByIdInputSchema,
      handler: (input) =>
        run(
          scriptTagByIdInputSchema,
          input,
          async (parsed): Promise<void> => client.deleteDeprecatedScriptTag(parsed.scriptTagId)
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
