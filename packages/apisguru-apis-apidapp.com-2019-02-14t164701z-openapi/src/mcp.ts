import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonBody,
  type RequestOptions,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the ApiDapp gateway. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<Record<string, unknown>> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apidapp.com-2019-02-14t164701z-openapi";
const SERVER_VERSION = "0.0.1";

/** Values resolved from a validated tool input and handed to an invoker. */
interface CallContext {
  readonly client: OrchidClient;
  readonly path: Record<string, string>;
  readonly query: Record<string, string>;
  readonly body: JsonBody | undefined;
}

/** Binds one tool spec to a concrete SDK client call. */
type Invoker = (ctx: CallContext) => Promise<unknown>;

/** Declarative description of one MCP tool. */
interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams?: readonly string[];
  readonly queryParams?: readonly string[];
  readonly hasBody?: boolean;
  readonly call: Invoker;
}

function param(params: Record<string, string>, name: string): string {
  const value = params[name];
  if (value === undefined) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  return value;
}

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

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "options_root",
    description: "CORS preflight for the API root (OPTIONS /).",
    method: "OPTIONS",
    path: "/",
    operationId: "options_Root",
    call: ({ client }) => client.optionsRoot(),
  },
  {
    name: "options_account",
    description: "CORS preflight for the account collection (OPTIONS /account).",
    method: "OPTIONS",
    path: "/account",
    operationId: "options_Account",
    call: ({ client }) => client.optionsAccount(),
  },
  {
    name: "create_account",
    description: "Create a new account (POST /account).",
    method: "POST",
    path: "/account",
    operationId: "post_Account",
    hasBody: true,
    call: ({ client, body }) => client.createAccount({ body }),
  },
  {
    name: "get_account",
    description: "Get the balance of an account (GET /account/{id}).",
    method: "GET",
    path: "/account/{id}",
    operationId: "get_Account",
    pathParams: ["id"],
    call: ({ client, path }) => client.getAccount(param(path, "id")),
  },
  {
    name: "options_account_by_id",
    description: "CORS preflight for a single account (OPTIONS /account/{id}).",
    method: "OPTIONS",
    path: "/account/{id}",
    operationId: "options_AccountById",
    pathParams: ["id"],
    call: ({ client, path }) => client.optionsAccountById(param(path, "id")),
  },
  {
    name: "list_blocks",
    description: "Access detailed block information (GET /block).",
    method: "GET",
    path: "/block",
    operationId: "get_Block",
    call: ({ client }) => client.getBlocks(),
  },
  {
    name: "options_block",
    description: "CORS preflight for the block collection (OPTIONS /block).",
    method: "OPTIONS",
    path: "/block",
    operationId: "options_Block",
    call: ({ client }) => client.optionsBlock(),
  },
  {
    name: "get_block",
    description: "Get information about a particular block (GET /block/{id}).",
    method: "GET",
    path: "/block/{id}",
    operationId: "get_BlockById",
    pathParams: ["id"],
    call: ({ client, path }) => client.getBlock(param(path, "id")),
  },
  {
    name: "options_block_by_id",
    description: "CORS preflight for a single block (OPTIONS /block/{id}).",
    method: "OPTIONS",
    path: "/block/{id}",
    operationId: "options_BlockById",
    pathParams: ["id"],
    call: ({ client, path }) => client.optionsBlockById(param(path, "id")),
  },
  {
    name: "get_block_transaction_count",
    description: "Get the transaction count within a block (GET /block/{id}/transaction).",
    method: "GET",
    path: "/block/{id}/transaction",
    operationId: "get_BlockTransactionCount",
    pathParams: ["id"],
    call: ({ client, path }) => client.getBlockTransactionCount(param(path, "id")),
  },
  {
    name: "options_block_transaction_count",
    description: "CORS preflight for block transactions (OPTIONS /block/{id}/transaction).",
    method: "OPTIONS",
    path: "/block/{id}/transaction",
    operationId: "options_BlockTransactionCount",
    pathParams: ["id"],
    call: ({ client, path }) => client.optionsBlockTransactionCount(param(path, "id")),
  },
  {
    name: "get_block_transaction",
    description: "Get a particular transaction within a block (GET /block/{id}/transaction/{index}).",
    method: "GET",
    path: "/block/{id}/transaction/{index}",
    operationId: "get_BlockTransaction",
    pathParams: ["id", "index"],
    call: ({ client, path }) =>
      client.getBlockTransaction(param(path, "id"), param(path, "index")),
  },
  {
    name: "options_block_transaction",
    description: "CORS preflight for a block transaction (OPTIONS /block/{id}/transaction/{index}).",
    method: "OPTIONS",
    path: "/block/{id}/transaction/{index}",
    operationId: "options_BlockTransaction",
    pathParams: ["id", "index"],
    call: ({ client, path }) =>
      client.optionsBlockTransaction(param(path, "id"), param(path, "index")),
  },
  {
    name: "list_blockchains",
    description: "Get a list of supported blockchains (GET /blockchain).",
    method: "GET",
    path: "/blockchain",
    operationId: "get_Blockchain",
    call: ({ client }) => client.getBlockchains(),
  },
  {
    name: "options_blockchain",
    description: "CORS preflight for the blockchain collection (OPTIONS /blockchain).",
    method: "OPTIONS",
    path: "/blockchain",
    operationId: "options_Blockchain",
    call: ({ client }) => client.optionsBlockchain(),
  },
  {
    name: "get_blockchain",
    description: "Get information about the blockchain with the given id (GET /blockchain/{id}).",
    method: "GET",
    path: "/blockchain/{id}",
    operationId: "get_BlockchainById",
    pathParams: ["id"],
    call: ({ client, path }) => client.getBlockchain(param(path, "id")),
  },
  {
    name: "options_blockchain_by_id",
    description: "CORS preflight for a single blockchain (OPTIONS /blockchain/{id}).",
    method: "OPTIONS",
    path: "/blockchain/{id}",
    operationId: "options_BlockchainById",
    pathParams: ["id"],
    call: ({ client, path }) => client.optionsBlockchainById(param(path, "id")),
  },
  {
    name: "options_contract",
    description: "CORS preflight for the contract collection (OPTIONS /contract).",
    method: "OPTIONS",
    path: "/contract",
    operationId: "options_Contract",
    call: ({ client }) => client.optionsContract(),
  },
  {
    name: "create_contract",
    description: "Create a new smart contract (POST /contract).",
    method: "POST",
    path: "/contract",
    operationId: "post_Contract",
    hasBody: true,
    call: ({ client, body }) => client.createContract({ body }),
  },
  {
    name: "get_contract",
    description: "Get the balance held by a contract (GET /contract/{id}).",
    method: "GET",
    path: "/contract/{id}",
    operationId: "get_ContractById",
    pathParams: ["id"],
    call: ({ client, path }) => client.getContract(param(path, "id")),
  },
  {
    name: "options_contract_by_id",
    description: "CORS preflight for a single contract (OPTIONS /contract/{id}).",
    method: "OPTIONS",
    path: "/contract/{id}",
    operationId: "options_ContractById",
    pathParams: ["id"],
    call: ({ client, path }) => client.optionsContractById(param(path, "id")),
  },
  {
    name: "call_contract",
    description: "Call a deployed smart contract (POST /contract/{id}).",
    method: "POST",
    path: "/contract/{id}",
    operationId: "post_ContractById",
    pathParams: ["id"],
    hasBody: true,
    call: ({ client, path, body }) => client.callContract(param(path, "id"), { body }),
  },
  {
    name: "options_echo",
    description: "CORS preflight for the echo endpoint (OPTIONS /echo).",
    method: "OPTIONS",
    path: "/echo",
    operationId: "options_Echo",
    call: ({ client }) => client.optionsEcho(),
  },
  {
    name: "get_erc20",
    description: "Get token information such as name and total supply (GET /erc20).",
    method: "GET",
    path: "/erc20",
    operationId: "get_Erc20",
    call: ({ client }) => client.getErc20(),
  },
  {
    name: "options_erc20",
    description: "CORS preflight for the ERC-20 collection (OPTIONS /erc20).",
    method: "OPTIONS",
    path: "/erc20",
    operationId: "options_Erc20",
    call: ({ client }) => client.optionsErc20(),
  },
  {
    name: "create_erc20",
    description: "Deploy a new ERC-20 token (POST /erc20).",
    method: "POST",
    path: "/erc20",
    operationId: "post_Erc20",
    hasBody: true,
    call: ({ client, body }) => client.createErc20({ body }),
  },
  {
    name: "get_erc20_balance",
    description: "Get the token balance of an account (GET /erc20/{address}).",
    method: "GET",
    path: "/erc20/{address}",
    operationId: "get_Erc20ByAddress",
    pathParams: ["address"],
    call: ({ client, path }) => client.getErc20Balance(param(path, "address")),
  },
  {
    name: "options_erc20_by_address",
    description: "CORS preflight for a token balance (OPTIONS /erc20/{address}).",
    method: "OPTIONS",
    path: "/erc20/{address}",
    operationId: "options_Erc20ByAddress",
    pathParams: ["address"],
    call: ({ client, path }) => client.optionsErc20ByAddress(param(path, "address")),
  },
  {
    name: "transfer_erc20",
    description: "Transfer tokens to another account (POST /erc20/{address}).",
    method: "POST",
    path: "/erc20/{address}",
    operationId: "post_Erc20ByAddress",
    pathParams: ["address"],
    hasBody: true,
    call: ({ client, path, body }) => client.transferErc20(param(path, "address"), { body }),
  },
  {
    name: "get_key",
    description: "Get API key information, optionally filtered by token (GET /key).",
    method: "GET",
    path: "/key",
    operationId: "get_Key",
    queryParams: ["token"],
    call: ({ client, query }) => client.getKey({ query: { token: query.token } }),
  },
  {
    name: "options_key",
    description: "CORS preflight for the key collection (OPTIONS /key).",
    method: "OPTIONS",
    path: "/key",
    operationId: "options_Key",
    call: ({ client }) => client.optionsKey(),
  },
  {
    name: "create_key",
    description: "Mint a new API key (POST /key).",
    method: "POST",
    path: "/key",
    operationId: "post_Key",
    hasBody: true,
    call: ({ client, body }) => client.createKey({ body }),
  },
  {
    name: "delete_key",
    description: "Revoke an API key (DELETE /key/{key}).",
    method: "DELETE",
    path: "/key/{key}",
    operationId: "delete_KeyByKey",
    pathParams: ["key"],
    call: ({ client, path }) => client.deleteKey(param(path, "key")),
  },
  {
    name: "options_key_by_key",
    description: "CORS preflight for a single key (OPTIONS /key/{key}).",
    method: "OPTIONS",
    path: "/key/{key}",
    operationId: "options_KeyByKey",
    pathParams: ["key"],
    call: ({ client, path }) => client.optionsKeyByKey(param(path, "key")),
  },
  {
    name: "options_transaction",
    description: "CORS preflight for the transaction collection (OPTIONS /transaction).",
    method: "OPTIONS",
    path: "/transaction",
    operationId: "options_Transaction",
    call: ({ client }) => client.optionsTransaction(),
  },
  {
    name: "create_transaction",
    description: "Create a new transaction transferring Ether between accounts (POST /transaction).",
    method: "POST",
    path: "/transaction",
    operationId: "post_Transaction",
    hasBody: true,
    call: ({ client, body }) => client.createTransaction({ body }),
  },
  {
    name: "get_transaction",
    description: "Get transaction information by hash (GET /transaction/{hash}).",
    method: "GET",
    path: "/transaction/{hash}",
    operationId: "get_TransactionByHash",
    pathParams: ["hash"],
    call: ({ client, path }) => client.getTransaction(param(path, "hash")),
  },
  {
    name: "options_transaction_by_hash",
    description: "CORS preflight for a single transaction (OPTIONS /transaction/{hash}).",
    method: "OPTIONS",
    path: "/transaction/{hash}",
    operationId: "options_TransactionByHash",
    pathParams: ["hash"],
    call: ({ client, path }) => client.optionsTransactionByHash(param(path, "hash")),
  },
  {
    name: "get_transaction_receipt",
    description: "Get receipt detail information (GET /transaction/{hash}/receipt).",
    method: "GET",
    path: "/transaction/{hash}/receipt",
    operationId: "get_TransactionReceipt",
    pathParams: ["hash"],
    call: ({ client, path }) => client.getTransactionReceipt(param(path, "hash")),
  },
  {
    name: "options_transaction_receipt",
    description: "CORS preflight for a transaction receipt (OPTIONS /transaction/{hash}/receipt).",
    method: "OPTIONS",
    path: "/transaction/{hash}/receipt",
    operationId: "options_TransactionReceipt",
    pathParams: ["hash"],
    call: ({ client, path }) => client.optionsTransactionReceipt(param(path, "hash")),
  },
  {
    name: "get_version",
    description: "Get API version information (GET /version).",
    method: "GET",
    path: "/version",
    operationId: "get_Version",
    call: ({ client }) => client.getVersion(),
  },
  {
    name: "options_version",
    description: "CORS preflight for the version endpoint (OPTIONS /version).",
    method: "OPTIONS",
    path: "/version",
    operationId: "options_Version",
    call: ({ client }) => client.optionsVersion(),
  },
  {
    name: "get_wallet",
    description: "Get the current account balance (GET /wallet).",
    method: "GET",
    path: "/wallet",
    operationId: "get_Wallet",
    call: ({ client }) => client.getWallet(),
  },
  {
    name: "options_wallet",
    description: "CORS preflight for the wallet (OPTIONS /wallet).",
    method: "OPTIONS",
    path: "/wallet",
    operationId: "options_Wallet",
    call: ({ client }) => client.optionsWallet(),
  },
  {
    name: "create_wallet",
    description: "Create a personal wallet (POST /wallet).",
    method: "POST",
    path: "/wallet",
    operationId: "post_Wallet",
    hasBody: true,
    call: ({ client, body }) => client.createWallet({ body }),
  },
  {
    name: "list_wallet_accounts",
    description: "List the accounts held by the wallet (GET /wallet/account).",
    method: "GET",
    path: "/wallet/account",
    operationId: "get_WalletAccount",
    call: ({ client }) => client.getWalletAccounts(),
  },
  {
    name: "options_wallet_account",
    description: "CORS preflight for wallet accounts (OPTIONS /wallet/account).",
    method: "OPTIONS",
    path: "/wallet/account",
    operationId: "options_WalletAccount",
    call: ({ client }) => client.optionsWalletAccount(),
  },
  {
    name: "create_wallet_account",
    description: "Create an account inside the wallet (POST /wallet/account).",
    method: "POST",
    path: "/wallet/account",
    operationId: "post_WalletAccount",
    hasBody: true,
    call: ({ client, body }) => client.createWalletAccount({ body }),
  },
  {
    name: "get_wallet_account",
    description: "Get the balance of a wallet account (GET /wallet/account/{id}).",
    method: "GET",
    path: "/wallet/account/{id}",
    operationId: "get_WalletAccountById",
    pathParams: ["id"],
    call: ({ client, path }) => client.getWalletAccount(param(path, "id")),
  },
  {
    name: "options_wallet_account_by_id",
    description: "CORS preflight for a wallet account (OPTIONS /wallet/account/{id}).",
    method: "OPTIONS",
    path: "/wallet/account/{id}",
    operationId: "options_WalletAccountById",
    pathParams: ["id"],
    call: ({ client, path }) => client.optionsWalletAccountById(param(path, "id")),
  },
  {
    name: "deploy_wallet_contract",
    description: "Deploy a contract from a wallet account (POST /wallet/account/{id}/contract).",
    method: "POST",
    path: "/wallet/account/{id}/contract",
    operationId: "post_WalletAccountContract",
    pathParams: ["id"],
    hasBody: true,
    call: ({ client, path, body }) =>
      client.deployWalletContract(param(path, "id"), { body }),
  },
  {
    name: "deploy_wallet_erc20",
    description: "Deploy an ERC-20 token from a wallet account (POST /wallet/account/{id}/erc20).",
    method: "POST",
    path: "/wallet/account/{id}/erc20",
    operationId: "post_WalletAccountErc20",
    pathParams: ["id"],
    hasBody: true,
    call: ({ client, path, body }) => client.deployWalletErc20(param(path, "id"), { body }),
  },
  {
    name: "options_wallet_pay",
    description: "CORS preflight for wallet payments (OPTIONS /wallet/account/{id}/pay).",
    method: "OPTIONS",
    path: "/wallet/account/{id}/pay",
    operationId: "options_WalletAccountPay",
    pathParams: ["id"],
    call: ({ client, path }) => client.optionsWalletPay(param(path, "id")),
  },
  {
    name: "pay",
    description: "Send a payment from the account held within the wallet (POST /wallet/account/{id}/pay).",
    method: "POST",
    path: "/wallet/account/{id}/pay",
    operationId: "post_WalletAccountPay",
    pathParams: ["id"],
    hasBody: true,
    call: ({ client, path, body }) => client.pay(param(path, "id"), { body }),
  },
];

function buildSchema(spec: ToolSpec): z.ZodType<Record<string, unknown>> {
  const shape: z.ZodRawShape = {};
  for (const name of spec.pathParams ?? []) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}"`);
  }
  for (const name of spec.queryParams ?? []) {
    shape[name] = z.string().min(1).optional().describe(`Query parameter "${name}"`);
  }
  if (spec.hasBody) {
    shape.body = z.record(z.unknown()).optional().describe("Optional JSON request body");
  }
  return z.object(shape).strict();
}

function buildTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec): McpTool => {
    const inputSchema = buildSchema(spec);
    return {
      name: spec.name,
      description: spec.description,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values: Record<string, unknown> = parsed.data;
        const path: Record<string, string> = {};
        for (const name of spec.pathParams ?? []) {
          path[name] = String(values[name]);
        }
        const query: Record<string, string> = {};
        for (const name of spec.queryParams ?? []) {
          const raw = values[name];
          if (typeof raw === "string") {
            query[name] = raw;
          }
        }
        const rawBody = values.body;
        const body: JsonBody | undefined =
          rawBody !== undefined && rawBody !== null && typeof rawBody === "object"
            ? (rawBody as JsonBody)
            : undefined;
        try {
          return textResult(await spec.call({ client, path, query, body }));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return buildTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = buildTools(client);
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
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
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

export type { ClientOptions, RequestOptions };
