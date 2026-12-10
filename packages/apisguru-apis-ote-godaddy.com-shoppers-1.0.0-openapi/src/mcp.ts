import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ErrorBody,
  type ErrorLimitBody,
  type PasswordErrorBody,
  type Shopper,
  type ShopperId,
  type ShopperStatus,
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

/** Semantic MCP server exposing every operation of the Shoppers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ote-godaddy.com-shoppers-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const MARKET_IDS = [
  "da-DK",
  "de-AT",
  "de-CH",
  "de-DE",
  "el-GR",
  "en-AE",
  "en-AU",
  "en-CA",
  "en-GB",
  "en-HK",
  "en-IE",
  "en-IL",
  "en-IN",
  "en-MY",
  "en-NZ",
  "en-PH",
  "en-PK",
  "en-SG",
  "en-US",
  "en-ZA",
  "es-AR",
  "es-CL",
  "es-CO",
  "es-ES",
  "es-MX",
  "es-PE",
  "es-US",
  "es-VE",
  "fi-FI",
  "fr-BE",
  "fr-CA",
  "fr-CH",
  "fr-FR",
  "hi-IN",
  "id-ID",
  "it-CH",
  "it-IT",
  "ja-JP",
  "ko-KR",
  "mr-IN",
  "nb-NO",
  "nl-BE",
  "nl-NL",
  "pl-PL",
  "pt-BR",
  "pt-PT",
  "ru-RU",
  "sv-SE",
  "ta-IN",
  "th-TH",
  "tr-TR",
  "uk-UA",
  "vi-VN",
  "zh-HK",
  "zh-SG",
  "zh-TW",
] as const;

const shopperIdSchema = z
  .string()
  .min(1)
  .max(10)
  .describe("Shopper ID: a number of max length 10 digits (not a customerId UUID)");

const auditClientIpSchema = z
  .string()
  .min(1)
  .describe("The client IP of the user who originated the request leading to this call");

const emailSchema = z.string().email().describe("Email address of the shopper");

const marketIdSchema = z.enum(MARKET_IDS).describe("BCP-47 market identifier");

const nameFirstSchema = z.string().min(1).describe("First name of the shopper");

const nameLastSchema = z.string().min(1).describe("Last name of the shopper");

const externalIdSchema = z.number().int().describe("External identifier of the shopper record");

const subaccountInputSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).describe("Password for the new subaccount"),
    nameFirst: nameFirstSchema,
    nameLast: nameLastSchema,
    marketId: marketIdSchema.optional(),
    externalId: externalIdSchema.optional(),
  })
  .strict();

const deleteInputSchema = z
  .object({
    shopperId: shopperIdSchema,
    auditClientIp: auditClientIpSchema,
  })
  .strict();

const getInputSchema = z
  .object({
    shopperId: z.string().min(1).describe("Shopper whose details are to be retrieved"),
    includes: z
      .array(z.enum(["customerId"]))
      .optional()
      .describe("Additional properties to include in the response shopper object"),
  })
  .strict();

const updateInputSchema = z
  .object({
    shopperId: z.string().min(1).describe("The ID of the shopper to update"),
    email: emailSchema.optional(),
    externalId: externalIdSchema.optional(),
    marketId: marketIdSchema.optional(),
    nameFirst: z.string().min(1).optional(),
    nameLast: z.string().min(1).optional(),
  })
  .strict();

const passwordInputSchema = z
  .object({
    shopperId: z.string().min(1).describe("Shopper whose password will be set"),
    secret: z.string().min(1).describe("The value to set the subaccount's password to"),
  })
  .strict();

const statusInputSchema = z
  .object({
    shopperId: shopperIdSchema,
    auditClientIp: auditClientIpSchema,
  })
  .strict();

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
      name: "create_subaccount",
      description:
        "Create a Subaccount owned by the authenticated Reseller (POST /v1/shoppers/subaccount).",
      method: "POST",
      path: "/v1/shoppers/subaccount",
      operationId: "createSubaccount",
      inputSchema: subaccountInputSchema,
      handler: (input) =>
        run(subaccountInputSchema, input, async (parsed): Promise<ShopperId> =>
          client.createSubaccount({
            email: parsed.email,
            password: parsed.password,
            nameFirst: parsed.nameFirst,
            nameLast: parsed.nameLast,
            marketId: parsed.marketId,
            externalId: parsed.externalId,
          })
        ),
    },
    {
      name: "delete_shopper",
      description:
        "Request the deletion of a shopper profile; the audit client IP is mandatory (DELETE /v1/shoppers/{shopperId}).",
      method: "DELETE",
      path: "/v1/shoppers/{shopperId}",
      operationId: "delete",
      inputSchema: deleteInputSchema,
      handler: (input) =>
        run(deleteInputSchema, input, async (parsed): Promise<void> =>
          client.deleteShopper(parsed.shopperId, { auditClientIp: parsed.auditClientIp })
        ),
    },
    {
      name: "get_shopper",
      description:
        "Get details for the specified Shopper, optionally including the customerId (GET /v1/shoppers/{shopperId}).",
      method: "GET",
      path: "/v1/shoppers/{shopperId}",
      operationId: "get",
      inputSchema: getInputSchema,
      handler: (input) =>
        run(getInputSchema, input, async (parsed): Promise<Shopper> =>
          client.getShopper(parsed.shopperId, { includes: parsed.includes })
        ),
    },
    {
      name: "update_shopper",
      description:
        "Update details for the specified Shopper (POST /v1/shoppers/{shopperId}).",
      method: "POST",
      path: "/v1/shoppers/{shopperId}",
      operationId: "update",
      inputSchema: updateInputSchema,
      handler: (input) =>
        run(updateInputSchema, input, async (parsed): Promise<ShopperId> =>
          client.updateShopper(parsed.shopperId, {
            email: parsed.email,
            externalId: parsed.externalId,
            marketId: parsed.marketId,
            nameFirst: parsed.nameFirst,
            nameLast: parsed.nameLast,
          })
        ),
    },
    {
      name: "change_password",
      description:
        "Set a subaccount's password; only API Resellers may set subaccount passwords (PUT /v1/shoppers/{shopperId}/factors/password).",
      method: "PUT",
      path: "/v1/shoppers/{shopperId}/factors/password",
      operationId: "changePassword",
      inputSchema: passwordInputSchema,
      handler: (input) =>
        run(passwordInputSchema, input, async (parsed): Promise<ShopperId> =>
          client.changePassword(parsed.shopperId, { secret: parsed.secret })
        ),
    },
    {
      name: "get_shopper_status",
      description:
        "Get the billing status of the specified Shopper; the audit client IP is mandatory (GET /v1/shoppers/{shopperId}/status).",
      method: "GET",
      path: "/v1/shoppers/{shopperId}/status",
      operationId: "getStatus",
      inputSchema: statusInputSchema,
      handler: (input) =>
        run(statusInputSchema, input, async (parsed): Promise<ShopperStatus> =>
          client.getStatus(parsed.shopperId, { auditClientIp: parsed.auditClientIp })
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

export type { ErrorBody, ErrorLimitBody, PasswordErrorBody };
