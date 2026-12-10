import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Chaingateway.io API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-chaingateway.io-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const apiKeyField = {
  apiKey: z
    .string()
    .min(1)
    .max(512)
    .regex(/^[\x20-\x7e]+$/, "API key must be printable ASCII")
    .optional()
    .describe("Per-call API key overriding the client key (Authorization header)"),
};

const emptySchema = z.object({ ...apiKeyField }).strict();

const clearAddressSchema = z
  .object({
    ethereumaddress: z.string().min(1).describe("Address that holds the funds to clear"),
    newaddress: z.string().min(1).describe("Receiver address for the remaining funds"),
    password: z.string().min(1).describe("Password of the source address key store"),
    ...apiKeyField,
  })
  .strict();

const deleteAddressSchema = z
  .object({
    ethereumaddress: z.string().min(1).describe("Address to delete"),
    password: z.string().min(1).describe("Password of the address key store"),
    ...apiKeyField,
  })
  .strict();

const exportAddressSchema = z
  .object({
    ethaddress: z.string().min(1).describe("Address whose key store is exported"),
    password: z.string().min(1).describe("Password of the address key store"),
    ...apiKeyField,
  })
  .strict();

const getBlockSchema = z
  .object({
    block: z.union([z.string().min(1), z.number().int().nonnegative()]).describe("Block number or hash"),
    ...apiKeyField,
  })
  .strict();

const getEthereumBalanceSchema = z
  .object({
    ethereumaddress: z.string().min(1).describe("Address whose ethereum balance is read"),
    ...apiKeyField,
  })
  .strict();

const getExchangeRateSchema = z
  .object({
    currency: z.string().min(1).describe("Target currency, for example eur or usd"),
    ...apiKeyField,
  })
  .strict();

const getTokenSchema = z
  .object({
    contractaddress: z.string().min(1).describe("ERC20 contract address"),
    ...apiKeyField,
  })
  .strict();

const getTokenBalanceSchema = z
  .object({
    contractaddress: z.string().min(1).describe("ERC20 contract address"),
    ethereumaddress: z.string().min(1).describe("Address whose token balance is read"),
    ...apiKeyField,
  })
  .strict();

const getTransactionsSchema = z
  .object({
    txid: z.string().min(1).describe("Transaction id to look up"),
    ...apiKeyField,
  })
  .strict();

const cipherparamsSchema = z.object({ iv: z.string() }).strict();
const kdfparamsSchema = z
  .object({
    dklen: z.number().int(),
    n: z.number().int(),
    p: z.number().int(),
    r: z.number().int(),
    salt: z.string(),
  })
  .strict();
const cryptoSchema = z
  .object({
    cipher: z.string(),
    cipherparams: cipherparamsSchema,
    ciphertext: z.string(),
    kdf: z.string(),
    kdfparams: kdfparamsSchema,
    mac: z.string(),
  })
  .strict();
const contentSchema = z
  .object({
    address: z.string(),
    crypto: cryptoSchema,
    id: z.string(),
    version: z.number().int(),
  })
  .strict();

const importAddressSchema = z
  .object({
    content: contentSchema.describe("Key store content to import"),
    filename: z.string().min(1).describe("Key store file name"),
    password: z.string().min(1).describe("Password protecting the key store"),
    ...apiKeyField,
  })
  .strict();

const newAddressSchema = z
  .object({
    password: z.string().min(1).describe("Password that encrypts the new key store"),
    ...apiKeyField,
  })
  .strict();

const resendFailedIPNSchema = z
  .object({
    id: z.number().int().describe("Identifier of the failed IPN"),
    ...apiKeyField,
  })
  .strict();

const sendEthereumSchema = z
  .object({
    amount: z.number().nonnegative().describe("Amount of ethereum to send"),
    from: z.string().min(1).describe("Sending address controlled by the account"),
    password: z.string().min(1).describe("Password of the sending address"),
    to: z.string().min(1).describe("Receiver address"),
    ...apiKeyField,
  })
  .strict();

const sendTokenSchema = z
  .object({
    amount: z.number().nonnegative().describe("Amount of tokens to send"),
    contractaddress: z.string().min(1).describe("ERC20 contract address"),
    from: z.string().min(1).describe("Sending address controlled by the account"),
    identifier: z.string().min(1).describe("Unique idempotency string for the transfer"),
    password: z.string().min(1).describe("Password of the sending address"),
    to: z.string().min(1).describe("Receiver address"),
    ...apiKeyField,
  })
  .strict();

const subscribeAddressSchema = z
  .object({
    contractaddress: z.string().min(1).describe("ERC20 contract address to watch"),
    ethereumaddress: z.string().min(1).describe("Address to watch for deposits"),
    url: z.string().url().describe("Callback URL receiving the IPN"),
    ...apiKeyField,
  })
  .strict();

const unsubscribeAddressSchema = z
  .object({
    contractaddress: z.string().min(1).describe("ERC20 contract address of the subscription"),
    ethereumaddress: z.string().min(1).describe("Subscribed address"),
    url: z.string().url().describe("Callback URL of the subscription"),
    ...apiKeyField,
  })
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

/** Narrow an arbitrary value to a JSON value, rejecting non-serializable data. */
function toJsonValue(value: unknown): JsonValue {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new ApiError("Non-finite number in request body", 0, value);
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry: unknown) => toJsonValue(entry));
  }
  if (typeof value === "object") {
    return toJsonObject(value as Record<string, unknown>);
  }
  throw new ApiError(`Unsupported JSON value of type ${typeof value}`, 0, value);
}

/** Convert an object of validated values into a JSON object body. */
function toJsonObject(value: Record<string, unknown>): JsonObject {
  const out: Record<string, JsonValue> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry === undefined) {
      continue;
    }
    out[key] = toJsonValue(entry);
  }
  return out;
}

/** Split the per-call API key off a validated input, keeping the JSON body. */
function splitKey(parsed: Record<string, unknown>): { body: JsonObject; apiKey?: string } {
  const { apiKey, ...body } = parsed;
  const json = toJsonObject(body);
  return typeof apiKey === "string" ? { body: json, apiKey } : { body: json };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const check = schema.safeParse(input);
  if (!check.success) {
    const detail = check.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(detail));
  }
  try {
    return textResult(await execute(check.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "clear_address",
      description: "Send every available ethereum fund of an address to a receiver address (POST /clearAddress).",
      method: "POST",
      path: "/clearAddress",
      operationId: "clearAddress",
      inputSchema: clearAddressSchema,
      handler: (input) =>
        run(clearAddressSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.clearAddress(body, { apiKey });
        }),
    },
    {
      name: "delete_address",
      description: "Delete an existing ethereum address of the account (POST /deleteAddress).",
      method: "POST",
      path: "/deleteAddress",
      operationId: "deleteAddress",
      inputSchema: deleteAddressSchema,
      handler: (input) =>
        run(deleteAddressSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.deleteAddress(body, { apiKey });
        }),
    },
    {
      name: "export_address",
      description: "Export the encrypted key store of an ethereum address (POST /exportAddress).",
      method: "POST",
      path: "/exportAddress",
      operationId: "exportAddress",
      inputSchema: exportAddressSchema,
      handler: (input) =>
        run(exportAddressSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.exportAddress(body, { apiKey });
        }),
    },
    {
      name: "get_block",
      description: "Return information about an ethereum block, optionally with transactions (POST /getBlock).",
      method: "POST",
      path: "/getBlock",
      operationId: "getBlock",
      inputSchema: getBlockSchema,
      handler: (input) =>
        run(getBlockSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.getBlock(body, { apiKey });
        }),
    },
    {
      name: "get_ethereum_balance",
      description: "Return the ethereum balance of an address (POST /getEthereumBalance).",
      method: "POST",
      path: "/getEthereumBalance",
      operationId: "getEthereumBalance",
      inputSchema: getEthereumBalanceSchema,
      handler: (input) =>
        run(getEthereumBalanceSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.getEthereumBalance(body, { apiKey });
        }),
    },
    {
      name: "get_exchange_rate",
      description: "Return the current ethereum price in Euro or US Dollar (POST /getExchangeRate).",
      method: "POST",
      path: "/getExchangeRate",
      operationId: "getExchangeRate",
      inputSchema: getExchangeRateSchema,
      handler: (input) =>
        run(getExchangeRateSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.getExchangeRate(body, { apiKey });
        }),
    },
    {
      name: "get_gas_price",
      description: "Return the current gas price in GWEI (POST /getGasPrice).",
      method: "POST",
      path: "/getGasPrice",
      operationId: "getGasPrice",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.getGasPrice({ apiKey: parsed.apiKey })),
    },
    {
      name: "get_last_block_number",
      description: "Return the block number of the last mined ethereum block (POST /getLastBlockNumber).",
      method: "POST",
      path: "/getLastBlockNumber",
      operationId: "getLastBlockNumber",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.getLastBlockNumber({ apiKey: parsed.apiKey })),
    },
    {
      name: "get_token",
      description: "Return ERC20 token metadata: name, symbol, decimals and supply (POST /getToken).",
      method: "POST",
      path: "/getToken",
      operationId: "getToken",
      inputSchema: getTokenSchema,
      handler: (input) =>
        run(getTokenSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.getToken(body, { apiKey });
        }),
    },
    {
      name: "get_token_balance",
      description: "Return the ERC20 token balance of an address (POST /getTokenBalance).",
      method: "POST",
      path: "/getTokenBalance",
      operationId: "getTokenBalance",
      inputSchema: getTokenBalanceSchema,
      handler: (input) =>
        run(getTokenBalanceSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.getTokenBalance(body, { apiKey });
        }),
    },
    {
      name: "get_transactions",
      description: "Return confirmations, token contract, amount and gas details of a transaction (POST /getTransactions).",
      method: "POST",
      path: "/getTransactions",
      operationId: "getTransactions",
      inputSchema: getTransactionsSchema,
      handler: (input) =>
        run(getTransactionsSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.getTransactions(body, { apiKey });
        }),
    },
    {
      name: "import_address",
      description: "Import an ethereum key store into the account (POST /importAddress).",
      method: "POST",
      path: "/importAddress",
      operationId: "importAddress",
      inputSchema: importAddressSchema,
      handler: (input) =>
        run(importAddressSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.importAddress(body, { apiKey });
        }),
    },
    {
      name: "list_addresses",
      description: "List every ethereum address created with the account (POST /listAddresses).",
      method: "POST",
      path: "/listAddresses",
      operationId: "listAddresses",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.listAddresses({ apiKey: parsed.apiKey })),
    },
    {
      name: "list_failed_ipns",
      description: "List every failed instant payment notification of the account (POST /listFailedIPNs).",
      method: "POST",
      path: "/listFailedIPNs",
      operationId: "listFailedIPNs",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.listFailedIPNs({ apiKey: parsed.apiKey })),
    },
    {
      name: "list_subscribed_addresses",
      description: "List every active subscription/IPN of the account (POST /listSubscribedAddresses).",
      method: "POST",
      path: "/listSubscribedAddresses",
      operationId: "listSubscribedAddresses",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.listSubscribedAddresses({ apiKey: parsed.apiKey })),
    },
    {
      name: "new_address",
      description: "Generate a new ethereum address protected by a password (POST /newAddress).",
      method: "POST",
      path: "/newAddress",
      operationId: "newAddress",
      inputSchema: newAddressSchema,
      handler: (input) =>
        run(newAddressSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.newAddress(body, { apiKey });
        }),
    },
    {
      name: "resend_failed_ipn",
      description: "Resend a failed instant payment notification by id (POST /resendFailedIPN).",
      method: "POST",
      path: "/resendFailedIPN",
      operationId: "resendFailedIPN",
      inputSchema: resendFailedIPNSchema,
      handler: (input) =>
        run(resendFailedIPNSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.resendFailedIPN(body, { apiKey });
        }),
    },
    {
      name: "send_ethereum",
      description: "Send ethereum from an address controlled by the account to a receiver (POST /sendEthereum).",
      method: "POST",
      path: "/sendEthereum",
      operationId: "sendEthereum",
      inputSchema: sendEthereumSchema,
      handler: (input) =>
        run(sendEthereumSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.sendEthereum(body, { apiKey });
        }),
    },
    {
      name: "send_token",
      description: "Send ERC20 tokens from an address controlled by the account (POST /sendToken).",
      method: "POST",
      path: "/sendToken",
      operationId: "sendToken",
      inputSchema: sendTokenSchema,
      handler: (input) =>
        run(sendTokenSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.sendToken(body, { apiKey });
        }),
    },
    {
      name: "subscribe_address",
      description: "Create a subscription/IPN that notifies a URL on deposits (POST /subscribeAddress).",
      method: "POST",
      path: "/subscribeAddress",
      operationId: "subscribeAddress",
      inputSchema: subscribeAddressSchema,
      handler: (input) =>
        run(subscribeAddressSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.subscribeAddress(body, { apiKey });
        }),
    },
    {
      name: "unsubscribe_address",
      description: "Delete a subscription/IPN for an address and contract (POST /unsubscribeAddress).",
      method: "POST",
      path: "/unsubscribeAddress",
      operationId: "unsubscribeAddress",
      inputSchema: unsubscribeAddressSchema,
      handler: (input) =>
        run(unsubscribeAddressSchema, input, async (parsed) => {
          const { body, apiKey } = splitKey(parsed);
          return client.unsubscribeAddress(body, { apiKey });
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions, JsonObject };
