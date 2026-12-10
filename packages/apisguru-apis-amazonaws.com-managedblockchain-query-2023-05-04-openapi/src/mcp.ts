/**
 * Semantic MCP server for the Amazon Managed Blockchain Query API
 * (2023-05-04).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  ManagedBlockchainQueryClient,
  type JsonObject,
  type ListTokenBalancesInput,
  type ListTransactionEventsInput,
  type ListTransactionsInput,
} from "./client";

const networkSchema = z
  .enum(["ETHEREUM_MAINNET", "BITCOIN_MAINNET"])
  .describe("Blockchain network the data belongs to.");

const chainAddressSchema = z
  .string()
  .regex(/^[-A-Za-z0-9]{13,74}$/)
  .describe("Wallet or contract address on the blockchain network.");

const tokenIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9]{1,66}$/)
  .describe("Unique identifier of a token within its contract.");

const transactionHashSchema = z
  .string()
  .regex(/^(0x[A-Fa-f0-9]{64}|[A-Fa-f0-9]{64})$/)
  .describe("Transaction hash: 64 hex characters, optionally 0x prefixed.");

const timestampSchema = z
  .string()
  .datetime({ offset: true })
  .describe("ISO-8601 date-time, recorded up to the second.");

const nextTokenSchema = z
  .string()
  .min(0)
  .max(131070)
  .describe("Pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(250)
  .describe("Maximum number of results to return (1-250).");

const blockchainInstantSchema = z
  .object({
    time: timestampSchema.optional(),
  })
  .describe("Container for a blockchain timestamp; defaults to now when omitted.");

const tokenIdentifierSchema = z
  .object({
    network: networkSchema,
    contractAddress: chainAddressSchema.optional(),
    tokenId: tokenIdSchema.optional(),
  })
  .describe("Identifier for a token, including its blockchain network.");

const ownerIdentifierSchema = z
  .object({ address: chainAddressSchema })
  .describe("Identifier of the token owner.");

const getTokenBalanceInputSchema = z
  .object({
    tokenIdentifier: tokenIdentifierSchema,
    ownerIdentifier: ownerIdentifierSchema,
    atBlockchainInstant: blockchainInstantSchema.optional(),
  })
  .describe("One token balance lookup.");

const sortSchema = z
  .object({
    sortBy: z
      .enum(["TRANSACTION_TIMESTAMP"])
      .optional()
      .describe("Field to sort by; defaults to TRANSACTION_TIMESTAMP."),
    sortOrder: z
      .enum(["ASCENDING", "DESCENDING"])
      .optional()
      .describe("Sort direction; defaults to ASCENDING."),
  })
  .describe("How the transaction list is sorted.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ManagedBlockchainQueryClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: ManagedBlockchainQueryClient
  ) => Promise<unknown>;
}

let sharedClient: ManagedBlockchainQueryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ManagedBlockchainQueryClient {
  if (sharedClient === null) {
    sharedClient = new ManagedBlockchainQueryClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ManagedBlockchainQueryClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchGetTokenBalance",
    description: "Gets the token balance for up to ten tokens in a single request.",
    method: "POST",
    path: "/batch-get-token-balance",
    inputSchema: z.object({
      getTokenBalanceInputs: z
        .array(getTokenBalanceInputSchema)
        .min(1)
        .max(10)
        .describe("Token balance lookups to resolve; between 1 and 10 items."),
    }),
    handler: (input, client) => client.batchGetTokenBalance(input),
  }),
  defineTool({
    name: "GetTokenBalance",
    description: "Gets the balance of one token, including native tokens, for an address.",
    method: "POST",
    path: "/get-token-balance",
    inputSchema: getTokenBalanceInputSchema,
    handler: (input, client) => client.getTokenBalance(input),
  }),
  defineTool({
    name: "GetTransaction",
    description: "Gets the details of a single blockchain transaction by hash and network.",
    method: "POST",
    path: "/get-transaction",
    inputSchema: z.object({
      transactionHash: transactionHashSchema,
      network: networkSchema,
    }),
    handler: (input, client) => client.getTransaction(input),
  }),
  defineTool({
    name: "ListTokenBalances",
    description:
      "Lists token balances owned by an address, minted by a contract, or belonging to one token.",
    method: "POST",
    path: "/list-token-balances",
    inputSchema: z.object({
      ownerFilter: z
        .object({ address: chainAddressSchema })
        .optional()
        .describe("Restrict results to tokens owned by this address."),
      tokenFilter: z
        .object({
          network: networkSchema,
          contractAddress: chainAddressSchema.optional(),
          tokenId: tokenIdSchema.optional(),
        })
        .describe("Token selector; the network property is always required."),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listTokenBalances(input as ListTokenBalancesInput),
  }),
  defineTool({
    name: "ListTransactionEvents",
    description: "Lists the events emitted by a transaction.",
    method: "POST",
    path: "/list-transaction-events",
    inputSchema: z.object({
      transactionHash: transactionHashSchema,
      network: networkSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.listTransactionEvents(input as ListTransactionEventsInput),
  }),
  defineTool({
    name: "ListTransactions",
    description: "Lists the transactions of a wallet address or sent to a specific contract.",
    method: "POST",
    path: "/list-transactions",
    inputSchema: z.object({
      address: chainAddressSchema,
      network: networkSchema,
      fromBlockchainInstant: blockchainInstantSchema.optional(),
      toBlockchainInstant: blockchainInstantSchema.optional(),
      sort: sortSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listTransactions(input as ListTransactionsInput),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ManagedBlockchainQueryClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
