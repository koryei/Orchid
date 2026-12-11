import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BroadcastTxRequest,
  type BurnTokenRequest,
  type IssueTokenRequest,
  type Json,
  type RpcRequest,
  type SendTokenRequest,
  type SendTxRequest,
} from "./client";
import { MCP_LIMITS, isSensitiveHeader, jsonProblem, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Neblio REST API Suite. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nebl.io-1.3.0-openapi";
const SERVER_VERSION = "1.3.0";

const addressSchema = z.string().min(1).max(128).describe("Neblio address, mainnet or testnet");
const txidSchema = z.string().min(1).max(128).describe("Transaction id (txid)");
const blockhashSchema = z.string().min(1).max(128).describe("Block hash");
const blockindexSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).describe("Block index (height)");
const tokenidSchema = z.string().min(1).max(128).describe("Unique NTP1 token id");
const tokensymbolSchema = z.string().min(1).max(64).describe("NTP1 token symbol, e.g. NIBBL");
const utxoSchema = z.string().min(1).max(160).describe("Specific UTXO, formatted as txid:vout");
const verbositySchema = z
  .number()
  .int()
  .min(0)
  .max(2)
  .optional()
  .describe("0 (default) fastest, 1 adds token stats, 2 adds holding addresses");
const statusQuerySchema = z
  .string()
  .min(1)
  .max(32)
  .optional()
  .describe("Node function: getInfo, getDifficulty, getBestBlockHash or getLastBlockHash");
const pageNumSchema = z.number().int().min(0).optional().describe("Page number to display");

const rpcRequestSchema = z
  .object({
    id: z.string().min(1).max(128).describe("Identifier of the RPC caller"),
    jsonrpc: z.string().min(1).max(16).describe("JSON-RPC version, usually 1.0"),
    method: z.string().min(1).max(128).describe("Name of the Neblio RPC method to call"),
    params: z.array(z.string().max(1024)).max(64).describe("String parameters passed to the RPC method"),
  })
  .strict();

const sendTxRequestSchema = z
  .object({ rawtx: z.string().min(1).max(100_000).describe("Signed raw transaction hex to broadcast") })
  .strict();

const broadcastTxRequestSchema = z
  .object({ txHex: z.string().min(1).max(100_000).describe("Signed raw transaction hex to broadcast") })
  .strict();

const tokenAmountSchema = z
  .object({
    amount: z.number().optional().describe("Number of tokens"),
    tokenId: z.string().min(1).max(128).optional().describe("Unique NTP1 token id"),
  })
  .strict();

const burnTokenRequestSchema = z
  .object({
    burn: z.array(tokenAmountSchema).min(1).max(256).describe("Tokens to burn"),
    fee: z.number().min(10_000).describe("Fee in satoshi, minimum 10000"),
    from: z.array(z.string().max(128)).max(256).optional().describe("Addresses to send the token from"),
    transfer: z.array(tokenAmountSchema).max(256).optional().describe("Tokens transferred alongside the burn"),
  })
  .strict();

const tokenRecipientSchema = z
  .object({
    address: z.string().min(1).max(128).optional().describe("Address receiving the tokens"),
    amount: z.number().optional().describe("Number of tokens to send"),
    tokenId: z.string().min(1).max(128).optional().describe("NTP1 token id"),
  })
  .strict();

const metadataSchema = z.record(z.string().max(256), z.unknown()).describe("Token metadata object");

const issueTokenRequestSchema = z
  .object({
    issueAddress: z.string().min(1).max(128).describe("Address issuing the token"),
    amount: z.number().positive().describe("Number of tokens to issue"),
    divisibility: z.number().int().min(0).max(7).describe("Decimal places, 0-7"),
    fee: z.number().min(1_000_000_000).describe("Fee in satoshi, minimum 1000000000"),
    reissuable: z.boolean().describe("Whether the token stays reissuable"),
    transfer: z.array(tokenRecipientSchema).min(1).max(256).describe("Initial token distribution"),
    tokenName: z.string().min(1).max(64).optional().describe("Token symbol"),
    metadata: metadataSchema.optional(),
    flags: metadataSchema.optional(),
    urls: z.array(metadataSchema).max(32).optional(),
    userData: metadataSchema.optional(),
  })
  .strict();

const sendTokenRequestSchema = z
  .object({
    fee: z.number().min(10_000).describe("Fee in satoshi, minimum 10000"),
    to: z.array(tokenRecipientSchema).min(1).max(256).describe("Recipients of the token transfer"),
    from: z.array(z.string().max(128)).max(256).optional().describe("Addresses to send the token from"),
    sendutxo: z.array(z.string().max(160)).max(256).optional().describe("UTXOs to send the token from"),
    tokenName: z.string().min(1).max(64).optional().describe("Token symbol"),
    metadata: metadataSchema.optional(),
    flags: metadataSchema.optional(),
    urls: z.array(metadataSchema).max(32).optional(),
    userData: metadataSchema.optional(),
  })
  .strict();

const txsShape = {
  address: z.string().min(1).max(128).optional().describe("Address to list transactions for"),
  block: blockhashSchema.optional(),
  pageNum: pageNumSchema,
};

/** Credential-shaped fragments that must never reach a tool result. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b[a-z0-9_]*(?:api[_-]?key|secret|password|token|authorization)\b\s*[:=]\s*["']?[^\s"',}]{4,}/gi,
];

/** Remove credentials from any text leaving a tool handler. */
export function scrubSecrets(text: string, extra: readonly string[] = []): string {
  let out = redactSecrets(text, extra);
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: scrubSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = scrubSecrets(raw);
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
  const problem = jsonProblem(input, MCP_LIMITS);
  if (problem !== null) {
    return errorResult(new Error(problem));
  }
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

interface ToolConfig<Shape extends z.ZodRawShape, Out> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  shape: Shape;
  execute: (parsed: z.infer<z.ZodObject<Shape>>) => Promise<Out>;
}

function tool<Shape extends z.ZodRawShape, Out>(config: ToolConfig<Shape, Out>): McpTool<z.ZodObject<Shape>> {
  const schema = z.object(config.shape).strict();
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: schema,
    handler: (input: unknown) => run(schema, input, config.execute),
  };
}

function addressTool<Out>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  execute: (address: string) => Promise<Out>
): McpTool<z.ZodObject<{ address: z.ZodString }>> {
  return tool({
    name,
    description,
    method,
    path,
    operationId,
    shape: { address: addressSchema },
    execute: (parsed) => execute(parsed.address),
  });
}

/** True when any configured header of a client carries a credential. */
export function clientHasSecretHeaders(client: OrchidClient): boolean {
  const headers = (client as unknown as { headers?: Record<string, string> }).headers ?? {};
  return Object.keys(headers).some((name) => isSensitiveHeader(name));
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool({
      name: "json_rpc",
      description:
        "Send a JSON-RPC call to a localhost neblio-Qt or nebliod node; useful for signing transactions locally (POST /).",
      method: "POST",
      path: "/",
      operationId: "json_rpc",
      shape: rpcRequestSchema.shape,
      execute: (parsed) => client.jsonRpc(parsed as RpcRequest),
    }),
    addressTool("get_address", "Returns the NEBL address object for a specific address (GET /ins/addr/{address}).", "GET", "/ins/addr/{address}", "getAddress", (address) => client.getAddress(address)),
    addressTool("get_address_balance", "Returns the NEBL address balance in satoshis (GET /ins/addr/{address}/balance).", "GET", "/ins/addr/{address}/balance", "getAddressBalance", (address) => client.getAddressBalance(address)),
    addressTool("get_address_total_received", "Returns total NEBL received by an address in satoshis (GET /ins/addr/{address}/totalReceived).", "GET", "/ins/addr/{address}/totalReceived", "getAddressTotalReceived", (address) => client.getAddressTotalReceived(address)),
    addressTool("get_address_total_sent", "Returns total NEBL sent by an address in satoshis (GET /ins/addr/{address}/totalSent).", "GET", "/ins/addr/{address}/totalSent", "getAddressTotalSent", (address) => client.getAddressTotalSent(address)),
    addressTool("get_address_unconfirmed_balance", "Returns the unconfirmed NEBL balance of an address in satoshis (GET /ins/addr/{address}/unconfirmedBalance).", "GET", "/ins/addr/{address}/unconfirmedBalance", "getAddressUnconfirmedBalance", (address) => client.getAddressUnconfirmedBalance(address)),
    addressTool("get_address_utxos", "Returns information on each unspent transaction output at an address (GET /ins/addr/{address}/utxo).", "GET", "/ins/addr/{address}/utxo", "getAddressUtxos", (address) => client.getAddressUtxos(address)),
    tool({
      name: "get_block_index",
      description: "Returns the block hash of the block at a given block index (GET /ins/block-index/{blockindex}).",
      method: "GET",
      path: "/ins/block-index/{blockindex}",
      operationId: "getBlockIndex",
      shape: { blockindex: blockindexSchema },
      execute: (parsed) => client.getBlockIndex(parsed.blockindex),
    }),
    tool({
      name: "get_block",
      description: "Returns blockchain data for a block identified by its hash (GET /ins/block/{blockhash}).",
      method: "GET",
      path: "/ins/block/{blockhash}",
      operationId: "getBlock",
      shape: { blockhash: blockhashSchema },
      execute: (parsed) => client.getBlock(parsed.blockhash),
    }),
    tool({
      name: "get_raw_tx",
      description: "Returns the raw transaction hex representing a NEBL transaction (GET /ins/rawtx/{txid}).",
      method: "GET",
      path: "/ins/rawtx/{txid}",
      operationId: "getRawTx",
      shape: { txid: txidSchema },
      execute: (parsed) => client.getRawTx(parsed.txid),
    }),
    tool({
      name: "get_status",
      description:
        "Utility endpoint for node functions getInfo, getDifficulty, getBestBlockHash and getLastBlockHash (GET /ins/status).",
      method: "GET",
      path: "/ins/status",
      operationId: "getStatus",
      shape: { q: statusQuerySchema },
      execute: (parsed) => client.getStatus({ q: parsed.q }),
    }),
    tool({
      name: "get_sync",
      description: "Returns information on the node's sync progress (GET /ins/sync).",
      method: "GET",
      path: "/ins/sync",
      operationId: "getSync",
      shape: {},
      execute: () => client.getSync(),
    }),
    tool({
      name: "send_tx",
      description: "Broadcasts a signed raw transaction to the network and returns its txid (POST /ins/tx/send).",
      method: "POST",
      path: "/ins/tx/send",
      operationId: "sendTx",
      shape: sendTxRequestSchema.shape,
      execute: (parsed) => client.sendTx(parsed as SendTxRequest),
    }),
    tool({
      name: "get_tx",
      description: "Returns the NEBL transaction object representing a transaction (GET /ins/tx/{txid}).",
      method: "GET",
      path: "/ins/tx/{txid}",
      operationId: "getTx",
      shape: { txid: txidSchema },
      execute: (parsed) => client.getTx(parsed.txid),
    }),
    tool({
      name: "get_txs",
      description: "Returns all transactions for a block hash or address, paginated (GET /ins/txs).",
      method: "GET",
      path: "/ins/txs",
      operationId: "getTxs",
      shape: txsShape,
      execute: (parsed) => client.getTxs(parsed),
    }),
    addressTool("get_address_info", "Returns both NEBL and NTP1 token UTXOs held at an address (GET /ntp1/addressinfo/{address}).", "GET", "/ntp1/addressinfo/{address}", "getAddressInfo", (address) => client.getAddressInfo(address)),
    tool({
      name: "broadcast_tx",
      description: "Broadcasts a signed raw NTP1 transaction to the network (POST /ntp1/broadcast).",
      method: "POST",
      path: "/ntp1/broadcast",
      operationId: "broadcastTx",
      shape: broadcastTxRequestSchema.shape,
      execute: (parsed) => client.broadcastTx(parsed as BroadcastTxRequest),
    }),
    tool({
      name: "burn_token",
      description: "Builds an unsigned raw transaction that burns an NTP1 token (POST /ntp1/burntoken).",
      method: "POST",
      path: "/ntp1/burntoken",
      operationId: "burnToken",
      shape: burnTokenRequestSchema.shape,
      execute: (parsed) => client.burnToken(parsed as BurnTokenRequest),
    }),
    tool({
      name: "issue_token",
      description: "Builds an unsigned raw transaction that issues a new NTP1 token (POST /ntp1/issue).",
      method: "POST",
      path: "/ntp1/issue",
      operationId: "issueToken",
      shape: issueTokenRequestSchema.shape,
      execute: (parsed) => client.issueToken(parsed as IssueTokenRequest),
    }),
    tool({
      name: "send_token",
      description: "Builds an unsigned raw transaction that sends an NTP1 token (POST /ntp1/sendtoken).",
      method: "POST",
      path: "/ntp1/sendtoken",
      operationId: "sendToken",
      shape: sendTokenRequestSchema.shape,
      execute: (parsed) => client.sendToken(parsed as SendTokenRequest),
    }),
    tool({
      name: "get_token_holders",
      description: "Returns the addresses holding a token and how many tokens each holds (GET /ntp1/stakeholders/{tokenid}).",
      method: "GET",
      path: "/ntp1/stakeholders/{tokenid}",
      operationId: "getTokenHolders",
      shape: { tokenid: tokenidSchema },
      execute: (parsed) => client.getTokenHolders(parsed.tokenid),
    }),
    tool({
      name: "get_token_id",
      description: "Translates a token symbol to a token id (GET /ntp1/tokenid/{tokensymbol}).",
      method: "GET",
      path: "/ntp1/tokenid/{tokensymbol}",
      operationId: "getTokenId",
      shape: { tokensymbol: tokensymbolSchema },
      execute: (parsed) => client.getTokenId(parsed.tokensymbol),
    }),
    tool({
      name: "get_token_metadata",
      description: "Returns the metadata associated with a token (GET /ntp1/tokenmetadata/{tokenid}).",
      method: "GET",
      path: "/ntp1/tokenmetadata/{tokenid}",
      operationId: "getTokenMetadata",
      shape: { tokenid: tokenidSchema, verbosity: verbositySchema },
      execute: (parsed) => client.getTokenMetadata(parsed.tokenid, { verbosity: parsed.verbosity }),
    }),
    tool({
      name: "get_token_metadata_of_utxo",
      description: "Returns the metadata of a token for a specific UTXO (GET /ntp1/tokenmetadata/{tokenid}/{utxo}).",
      method: "GET",
      path: "/ntp1/tokenmetadata/{tokenid}/{utxo}",
      operationId: "getTokenMetadataOfUtxo",
      shape: { tokenid: tokenidSchema, utxo: utxoSchema, verbosity: verbositySchema },
      execute: (parsed) =>
        client.getTokenMetadataOfUtxo(parsed.tokenid, parsed.utxo, { verbosity: parsed.verbosity }),
    }),
    tool({
      name: "get_transaction_info",
      description: "Returns detailed information regarding an NTP1 transaction (GET /ntp1/transactioninfo/{txid}).",
      method: "GET",
      path: "/ntp1/transactioninfo/{txid}",
      operationId: "getTransactionInfo",
      shape: { txid: txidSchema },
      execute: (parsed) => client.getTransactionInfo(parsed.txid),
    }),
    tool({
      name: "testnet_get_faucet",
      description: "Withdraws testnet NEBL to the specified address (GET /testnet/faucet).",
      method: "GET",
      path: "/testnet/faucet",
      operationId: "testnet_getFaucet",
      shape: {
        address: addressSchema.describe("Your Neblio testnet address"),
        amount: z.number().int().min(0).optional().describe("Amount of NEBL to withdraw in satoshis"),
      },
      execute: (parsed) => client.testnetGetFaucet({ address: parsed.address, amount: parsed.amount }),
    }),
    addressTool("testnet_get_address", "Returns the NEBL address object for a testnet address (GET /testnet/ins/addr/{address}).", "GET", "/testnet/ins/addr/{address}", "testnet_getAddress", (address) => client.testnetGetAddress(address)),
    addressTool("testnet_get_address_balance", "Returns the testnet address balance in satoshis (GET /testnet/ins/addr/{address}/balance).", "GET", "/testnet/ins/addr/{address}/balance", "testnet_getAddressBalance", (address) => client.testnetGetAddressBalance(address)),
    addressTool("testnet_get_address_total_received", "Returns total NEBL received by a testnet address (GET /testnet/ins/addr/{address}/totalReceived).", "GET", "/testnet/ins/addr/{address}/totalReceived", "testnet_getAddressTotalReceived", (address) => client.testnetGetAddressTotalReceived(address)),
    addressTool("testnet_get_address_total_sent", "Returns total NEBL sent by a testnet address (GET /testnet/ins/addr/{address}/totalSent).", "GET", "/testnet/ins/addr/{address}/totalSent", "testnet_getAddressTotalSent", (address) => client.testnetGetAddressTotalSent(address)),
    addressTool("testnet_get_address_unconfirmed_balance", "Returns the unconfirmed testnet balance in satoshis (GET /testnet/ins/addr/{address}/unconfirmedBalance).", "GET", "/testnet/ins/addr/{address}/unconfirmedBalance", "testnet_getAddressUnconfirmedBalance", (address) => client.testnetGetAddressUnconfirmedBalance(address)),
    addressTool("testnet_get_address_utxos", "Returns all UTXOs at a testnet address (GET /testnet/ins/addr/{address}/utxo).", "GET", "/testnet/ins/addr/{address}/utxo", "testnet_getAddressUtxos", (address) => client.testnetGetAddressUtxos(address)),
    tool({
      name: "testnet_get_block_index",
      description: "Returns the block hash of a testnet block at a given index (GET /testnet/ins/block-index/{blockindex}).",
      method: "GET",
      path: "/testnet/ins/block-index/{blockindex}",
      operationId: "testnet_getBlockIndex",
      shape: { blockindex: blockindexSchema },
      execute: (parsed) => client.testnetGetBlockIndex(parsed.blockindex),
    }),
    tool({
      name: "testnet_get_block",
      description: "Returns information regarding a testnet block by hash (GET /testnet/ins/block/{blockhash}).",
      method: "GET",
      path: "/testnet/ins/block/{blockhash}",
      operationId: "testnet_getBlock",
      shape: { blockhash: blockhashSchema },
      execute: (parsed) => client.testnetGetBlock(parsed.blockhash),
    }),
    tool({
      name: "testnet_get_raw_tx",
      description: "Returns the raw transaction hex of a testnet transaction (GET /testnet/ins/rawtx/{txid}).",
      method: "GET",
      path: "/testnet/ins/rawtx/{txid}",
      operationId: "testnet_getRawTx",
      shape: { txid: txidSchema },
      execute: (parsed) => client.testnetGetRawTx(parsed.txid),
    }),
    tool({
      name: "testnet_get_status",
      description:
        "Utility endpoint for testnet node functions getInfo, getDifficulty, getBestBlockHash and getLastBlockHash (GET /testnet/ins/status).",
      method: "GET",
      path: "/testnet/ins/status",
      operationId: "testnet_getStatus",
      shape: { q: statusQuerySchema },
      execute: (parsed) => client.testnetGetStatus({ q: parsed.q }),
    }),
    tool({
      name: "testnet_get_sync",
      description: "Returns information on the testnet node's sync progress (GET /testnet/ins/sync).",
      method: "GET",
      path: "/testnet/ins/sync",
      operationId: "testnet_getSync",
      shape: {},
      execute: () => client.testnetGetSync(),
    }),
    tool({
      name: "testnet_send_tx",
      description: "Broadcasts a signed raw testnet transaction and returns its txid (POST /testnet/ins/tx/send).",
      method: "POST",
      path: "/testnet/ins/tx/send",
      operationId: "testnet_sendTx",
      shape: sendTxRequestSchema.shape,
      execute: (parsed) => client.testnetSendTx(parsed as SendTxRequest),
    }),
    tool({
      name: "testnet_get_tx",
      description: "Returns the NEBL transaction object for a testnet transaction (GET /testnet/ins/tx/{txid}).",
      method: "GET",
      path: "/testnet/ins/tx/{txid}",
      operationId: "testnet_getTx",
      shape: { txid: txidSchema },
      execute: (parsed) => client.testnetGetTx(parsed.txid),
    }),
    tool({
      name: "testnet_get_txs",
      description: "Returns all testnet transactions by block or address (GET /testnet/ins/txs).",
      method: "GET",
      path: "/testnet/ins/txs",
      operationId: "testnet_getTxs",
      shape: txsShape,
      execute: (parsed) => client.testnetGetTxs(parsed),
    }),
    addressTool("testnet_get_address_info", "Returns NEBL and NTP1 UTXOs held at a testnet address (GET /testnet/ntp1/addressinfo/{address}).", "GET", "/testnet/ntp1/addressinfo/{address}", "testnet_getAddressInfo", (address) => client.testnetGetAddressInfo(address)),
    tool({
      name: "testnet_broadcast_tx",
      description: "Broadcasts a signed raw testnet transaction to the network (POST /testnet/ntp1/broadcast).",
      method: "POST",
      path: "/testnet/ntp1/broadcast",
      operationId: "testnet_broadcastTx",
      shape: broadcastTxRequestSchema.shape,
      execute: (parsed) => client.testnetBroadcastTx(parsed as BroadcastTxRequest),
    }),
    tool({
      name: "testnet_burn_token",
      description: "Builds an unsigned raw transaction that burns an NTP1 token on testnet (POST /testnet/ntp1/burntoken).",
      method: "POST",
      path: "/testnet/ntp1/burntoken",
      operationId: "testnet_burnToken",
      shape: burnTokenRequestSchema.shape,
      execute: (parsed) => client.testnetBurnToken(parsed as BurnTokenRequest),
    }),
    tool({
      name: "testnet_issue_token",
      description: "Builds an unsigned raw transaction that issues a new NTP1 token on testnet (POST /testnet/ntp1/issue).",
      method: "POST",
      path: "/testnet/ntp1/issue",
      operationId: "testnet_issueToken",
      shape: issueTokenRequestSchema.shape,
      execute: (parsed) => client.testnetIssueToken(parsed as IssueTokenRequest),
    }),
    tool({
      name: "testnet_send_token",
      description: "Builds an unsigned raw transaction that sends an NTP1 token on testnet (POST /testnet/ntp1/sendtoken).",
      method: "POST",
      path: "/testnet/ntp1/sendtoken",
      operationId: "testnet_sendToken",
      shape: sendTokenRequestSchema.shape,
      execute: (parsed) => client.testnetSendToken(parsed as SendTokenRequest),
    }),
    tool({
      name: "testnet_get_token_holders",
      description: "Returns the addresses holding a token on testnet (GET /testnet/ntp1/stakeholders/{tokenid}).",
      method: "GET",
      path: "/testnet/ntp1/stakeholders/{tokenid}",
      operationId: "testnet_getTokenHolders",
      shape: { tokenid: tokenidSchema },
      execute: (parsed) => client.testnetGetTokenHolders(parsed.tokenid),
    }),
    tool({
      name: "testnet_get_token_id",
      description: "Translates a token symbol to a testnet token id (GET /testnet/ntp1/tokenid/{tokensymbol}).",
      method: "GET",
      path: "/testnet/ntp1/tokenid/{tokensymbol}",
      operationId: "testnet_getTokenId",
      shape: { tokensymbol: tokensymbolSchema },
      execute: (parsed) => client.testnetGetTokenId(parsed.tokensymbol),
    }),
    tool({
      name: "testnet_get_token_metadata",
      description: "Returns the metadata associated with a testnet token (GET /testnet/ntp1/tokenmetadata/{tokenid}).",
      method: "GET",
      path: "/testnet/ntp1/tokenmetadata/{tokenid}",
      operationId: "testnet_getTokenMetadata",
      shape: { tokenid: tokenidSchema, verbosity: verbositySchema },
      execute: (parsed) => client.testnetGetTokenMetadata(parsed.tokenid, { verbosity: parsed.verbosity }),
    }),
    tool({
      name: "testnet_get_token_metadata_of_utxo",
      description: "Returns testnet token metadata for a specific UTXO (GET /testnet/ntp1/tokenmetadata/{tokenid}/{utxo}).",
      method: "GET",
      path: "/testnet/ntp1/tokenmetadata/{tokenid}/{utxo}",
      operationId: "testnet_getTokenMetadataOfUtxo",
      shape: { tokenid: tokenidSchema, utxo: utxoSchema, verbosity: verbositySchema },
      execute: (parsed) =>
        client.testnetGetTokenMetadataOfUtxo(parsed.tokenid, parsed.utxo, { verbosity: parsed.verbosity }),
    }),
    tool({
      name: "testnet_get_transaction_info",
      description: "Returns detailed information regarding a testnet NTP1 transaction (GET /testnet/ntp1/transactioninfo/{txid}).",
      method: "GET",
      path: "/testnet/ntp1/transactioninfo/{txid}",
      operationId: "testnet_getTransactionInfo",
      shape: { txid: txidSchema },
      execute: (parsed) => client.testnetGetTransactionInfo(parsed.txid),
    }),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${scrubSecrets(name)}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { Json };
