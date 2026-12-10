import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Chain49 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-chain49.com-2.0-openapi";
const SERVER_VERSION = "0.0.1";

const blockchainField = z.string().min(1).describe("Blockchain name, e.g. bitcoin, ethereum, dogecoin");
const detailsField = z
  .enum(["basic", "tokens", "tokenBalances", "txids", "txslight", "txs"])
  .optional()
  .describe("Level of detail returned by the request");
const pageField = z.number().int().positive().optional().describe("Page of returned transactions, starting at 1");
const pageSizeField = z.number().int().positive().optional().describe("Transactions per page (default and maximum 1000)");
const fromBlockField = z.number().int().min(0).optional().describe("Filter transactions from this block height");
const toBlockField = z.number().int().min(0).optional().describe("Filter transactions to this block height");
const secondaryField = z.string().min(1).optional().describe("Secondary (fiat) currency for token and total balances");
const timestampField = z.string().min(1).optional().describe("Unix timestamp to return tickers or rates for");
const txIdField = z.string().min(1).describe("Transaction id");
const addressOrXpubField = z.string().min(1).describe("Wallet address or xpub");
const blockHashOrHeightField = z
  .union([z.string().min(1), z.number().int().min(0)])
  .describe("Block hash or block height");

const emptySchema = z.object({}).strict();
const blockchainSchema = z.object({ blockchain: blockchainField }).strict();
const addressSchema = z
  .object({
    blockchain: blockchainField,
    address: z.string().min(1).describe("Wallet address"),
    page: pageField,
    pageSize: pageSizeField,
    fromBlock: fromBlockField,
    toBlock: toBlockField,
    details: detailsField,
    contract: z.string().min(1).optional().describe("Restrict to transactions affecting this contract"),
    secondary: secondaryField,
  })
  .strict();
const balanceHistorySchema = z
  .object({
    blockchain: blockchainField,
    addressOrXpub: addressOrXpubField,
    fromDate: z.string().min(1).optional().describe("Start date as a Unix timestamp"),
    toDate: z.string().min(1).optional().describe("End date as a Unix timestamp"),
    fiatcurrency: z.string().min(1).optional().describe("Fiat currency for the historical rates"),
    groupBy: z.number().positive().optional().describe("Interval in seconds used to group results (default 3600)"),
  })
  .strict();
const blockIndexSchema = z
  .object({ blockchain: blockchainField, blockHeight: z.number().int().min(0).describe("Block height/index") })
  .strict();
const blockSchema = z
  .object({
    blockchain: blockchainField,
    blockHashOrHeight: blockHashOrHeightField,
    page: pageField,
    pageSize: pageSizeField,
  })
  .strict();
const estimateFeeSchema = z
  .object({
    blockchain: blockchainField,
    confirmationTarget: z.number().int().positive().describe("Blocks within which the transaction should confirm"),
  })
  .strict();
const mempoolSchema = z
  .object({ blockchain: blockchainField, page: pageField, pageSize: pageSizeField })
  .strict();
const nftSchema = z
  .object({
    blockchain: blockchainField,
    nftContract: z.string().min(1).describe("Address of the NFT contract"),
    nftTokenId: z.union([z.string().min(1), z.number().int().min(0)]).describe("Unique token id of the NFT"),
  })
  .strict();
const rawBlockSchema = z.object({ blockchain: blockchainField, blockHashOrHeight: blockHashOrHeightField }).strict();
const postSendTxSchema = z
  .object({
    blockchain: blockchainField,
    transactionHex: z.string().min(1).describe("Raw signed transaction in hex encoding"),
  })
  .strict();
const getSendTxSchema = z
  .object({ blockchain: blockchainField, hex: z.string().min(1).describe("Raw signed transaction hex") })
  .strict();
const tickersListSchema = z.object({ blockchain: blockchainField, timestamp: timestampField }).strict();
const tickersSchema = z
  .object({
    blockchain: blockchainField,
    timestamp: timestampField,
    currency: z.string().min(1).optional().describe('Currency of the returned rate, e.g. "usd"'),
  })
  .strict();
const txSchema = z.object({ blockchain: blockchainField, txId: txIdField }).strict();
const utxoSchema = z
  .object({
    blockchain: blockchainField,
    addressOrXpub: addressOrXpubField,
    confirmed: z.boolean().optional().describe("When true, unconfirmed transactions are excluded"),
  })
  .strict();
const xpubSchema = z
  .object({
    blockchain: blockchainField,
    xpub: z.string().min(1).describe("xpub or output descriptor, Bitcoin-type coins only"),
    page: pageField,
    pageSize: pageSizeField,
    fromBlock: fromBlockField,
    toBlock: toBlockField,
    details: detailsField,
    tokens: z.enum(["nonzero", "used", "derived"]).optional().describe("Which xpub addresses to return"),
    secondary: secondaryField,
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
      name: "get_available_blockchains",
      description: "List the blockchains served by this Chain49 instance (GET /).",
      method: "GET",
      path: "/",
      operationId: "getAvailableBlockchains",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getAvailableBlockchains()),
    },
    {
      name: "get_blockchain",
      description: "Get the backend and Blockbook status summary for one blockchain (GET /{blockchain}).",
      method: "GET",
      path: "/{blockchain}",
      operationId: "getBlockchain",
      inputSchema: blockchainSchema,
      handler: (input) => run(blockchainSchema, input, async (parsed) => client.getBlockchain(parsed.blockchain)),
    },
    {
      name: "get_address_v2",
      description:
        "Returns balances and transactions of an address, newest blocks first (GET /{blockchain}/v2/address/{address}).",
      method: "GET",
      path: "/{blockchain}/v2/address/{address}",
      operationId: "getAddressV2",
      inputSchema: addressSchema,
      handler: (input) =>
        run(addressSchema, input, async (parsed) =>
          client.getAddressV2(parsed.blockchain, parsed.address, {
            page: parsed.page,
            pageSize: parsed.pageSize,
            fromBlock: parsed.fromBlock,
            toBlock: parsed.toBlock,
            details: parsed.details,
            contract: parsed.contract,
            secondary: parsed.secondary,
          })
        ),
    },
    {
      name: "get_balance_history_v2",
      description: "Returns a balance history for the specified xpub or address (GET /{blockchain}/v2/balancehistory/{addressOrXpub}).",
      method: "GET",
      path: "/{blockchain}/v2/balancehistory/{addressOrXpub}",
      operationId: "getBalanceHistoryV2",
      inputSchema: balanceHistorySchema,
      handler: (input) =>
        run(balanceHistorySchema, input, async (parsed) =>
          client.getBalanceHistoryV2(parsed.blockchain, parsed.addressOrXpub, {
            fromDate: parsed.fromDate,
            toDate: parsed.toDate,
            fiatcurrency: parsed.fiatcurrency,
            groupBy: parsed.groupBy,
          })
        ),
    },
    {
      name: "get_block_hash_v2",
      description: "Get block hash by its height on the main chain (GET /{blockchain}/v2/block-index/{blockHeight}).",
      method: "GET",
      path: "/{blockchain}/v2/block-index/{blockHeight}",
      operationId: "getBlockHashV2",
      inputSchema: blockIndexSchema,
      handler: (input) =>
        run(blockIndexSchema, input, async (parsed) => client.getBlockHashV2(parsed.blockchain, parsed.blockHeight)),
    },
    {
      name: "get_block_v2",
      description: "Returns information about a block with transactions, subject to paging (GET /{blockchain}/v2/block/{blockHashOrHeight}).",
      method: "GET",
      path: "/{blockchain}/v2/block/{blockHashOrHeight}",
      operationId: "getBlockV2",
      inputSchema: blockSchema,
      handler: (input) =>
        run(blockSchema, input, async (parsed) =>
          client.getBlockV2(parsed.blockchain, parsed.blockHashOrHeight, {
            page: parsed.page,
            pageSize: parsed.pageSize,
          })
        ),
    },
    {
      name: "get_estimate_fee_v2",
      description: "Estimated transaction fee for a confirmation target (GET /{blockchain}/v2/estimatefee/{confirmationTarget}).",
      method: "GET",
      path: "/{blockchain}/v2/estimatefee/{confirmationTarget}",
      operationId: "getEstimateFeeV2",
      inputSchema: estimateFeeSchema,
      handler: (input) =>
        run(estimateFeeSchema, input, async (parsed) =>
          client.getEstimateFeeV2(parsed.blockchain, parsed.confirmationTarget)
        ),
    },
    {
      name: "get_mempool_v2",
      description: "List transaction ids currently in the node mempool (GET /{blockchain}/v2/mempool/).",
      method: "GET",
      path: "/{blockchain}/v2/mempool/",
      operationId: "getMempoolV2",
      inputSchema: mempoolSchema,
      handler: (input) =>
        run(mempoolSchema, input, async (parsed) =>
          client.getMempoolV2(parsed.blockchain, { page: parsed.page, pageSize: parsed.pageSize })
        ),
    },
    {
      name: "get_nft_meta_v2",
      description: "NFT metadata (name, description, URI) for a contract and token id (GET /{blockchain}/v2/nft/{nftContract}/{nftTokenId}).",
      method: "GET",
      path: "/{blockchain}/v2/nft/{nftContract}/{nftTokenId}",
      operationId: "getNFTMetaV2",
      inputSchema: nftSchema,
      handler: (input) =>
        run(nftSchema, input, async (parsed) =>
          client.getNFTMetaV2(parsed.blockchain, parsed.nftContract, parsed.nftTokenId)
        ),
    },
    {
      name: "get_raw_block_v2",
      description: "Raw hex-encoded block data for a block hash or height (GET /{blockchain}/v2/rawblock/{blockHashOrHeight}).",
      method: "GET",
      path: "/{blockchain}/v2/rawblock/{blockHashOrHeight}",
      operationId: "getRawBlockV2",
      inputSchema: rawBlockSchema,
      handler: (input) =>
        run(rawBlockSchema, input, async (parsed) => client.getRawBlockV2(parsed.blockchain, parsed.blockHashOrHeight)),
    },
    {
      name: "post_send_tx_v2",
      description: "Broadcast a raw transaction supplied as a plain-text hex body (POST /{blockchain}/v2/sendtx/).",
      method: "POST",
      path: "/{blockchain}/v2/sendtx/",
      operationId: "postSendTxV2",
      inputSchema: postSendTxSchema,
      handler: (input) =>
        run(postSendTxSchema, input, async (parsed) => client.postSendTxV2(parsed.blockchain, parsed.transactionHex)),
    },
    {
      name: "get_send_tx_v2",
      description: "Broadcast a raw transaction encoded in the URL path (GET /{blockchain}/v2/sendtx/{hex}).",
      method: "GET",
      path: "/{blockchain}/v2/sendtx/{hex}",
      operationId: "getSendTxV2",
      inputSchema: getSendTxSchema,
      handler: (input) => run(getSendTxSchema, input, async (parsed) => client.getSendTxV2(parsed.blockchain, parsed.hex)),
    },
    {
      name: "get_tickers_list_v2",
      description: "Available currency rate tickers for a date (GET /{blockchain}/v2/tickers-list/).",
      method: "GET",
      path: "/{blockchain}/v2/tickers-list/",
      operationId: "getTickersListV2",
      inputSchema: tickersListSchema,
      handler: (input) =>
        run(tickersListSchema, input, async (parsed) => client.getTickersListV2(parsed.blockchain, parsed.timestamp)),
    },
    {
      name: "get_tickers_v2",
      description: "Currency rate for a currency and date (GET /{blockchain}/v2/tickers/).",
      method: "GET",
      path: "/{blockchain}/v2/tickers/",
      operationId: "getTickersV2",
      inputSchema: tickersSchema,
      handler: (input) =>
        run(tickersSchema, input, async (parsed) =>
          client.getTickersV2(parsed.blockchain, { timestamp: parsed.timestamp, currency: parsed.currency })
        ),
    },
    {
      name: "get_tx_specific_v2",
      description: "Transaction data in the exact backend format with coin specific fields (GET /{blockchain}/v2/tx-specific/{txId}).",
      method: "GET",
      path: "/{blockchain}/v2/tx-specific/{txId}",
      operationId: "getTxSpecificV2",
      inputSchema: txSchema,
      handler: (input) => run(txSchema, input, async (parsed) => client.getTxSpecificV2(parsed.blockchain, parsed.txId)),
    },
    {
      name: "get_transaction_v2",
      description: "Normalized transaction details (GET /{blockchain}/v2/tx/{txId}).",
      method: "GET",
      path: "/{blockchain}/v2/tx/{txId}",
      operationId: "getTransactionV2",
      inputSchema: txSchema,
      handler: (input) => run(txSchema, input, async (parsed) => client.getTransactionV2(parsed.blockchain, parsed.txId)),
    },
    {
      name: "get_utxo_v2",
      description: "Unspent transaction outputs of an address or xpub (GET /{blockchain}/v2/utxo/{addressOrXpub}).",
      method: "GET",
      path: "/{blockchain}/v2/utxo/{addressOrXpub}",
      operationId: "getUTXOV2",
      inputSchema: utxoSchema,
      handler: (input) =>
        run(utxoSchema, input, async (parsed) =>
          client.getUTXOV2(parsed.blockchain, parsed.addressOrXpub, { confirmed: parsed.confirmed })
        ),
    },
    {
      name: "get_xpub_v2",
      description: "Balances and transactions of an xpub or output descriptor (GET /{blockchain}/v2/xpub/{xpub}).",
      method: "GET",
      path: "/{blockchain}/v2/xpub/{xpub}",
      operationId: "getXpubV2",
      inputSchema: xpubSchema,
      handler: (input) =>
        run(xpubSchema, input, async (parsed) =>
          client.getXpubV2(parsed.blockchain, parsed.xpub, {
            page: parsed.page,
            pageSize: parsed.pageSize,
            fromBlock: parsed.fromBlock,
            toBlock: parsed.toBlock,
            details: parsed.details,
            tokens: parsed.tokens,
            secondary: parsed.secondary,
          })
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

export type { ClientOptions };
