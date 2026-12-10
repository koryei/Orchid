import { z } from "zod";
import {
  BreadcrumbsClient,
  type ClientOptions,
  type NodeRequest,
  type NodeResponse,
  type PathfinderRequest,
  type PathfinderResponse,
  type RiskAddressParams,
  type RiskExposureResponse,
  type RiskTransactionParams,
  type SanctionedRequest,
  type SanctionedResponse,
  type TransactionRiskResponse,
} from "./client.js";

const ChainSchema = z.enum(["ETH", "BTC", "MATIC", "RON", "SOL", "TRX"]);

const AddressSchema = z
  .string()
  .min(1)
  .describe("Blockchain address, for example 0x030e37ddd7df1b43db172b23916d523f1599c6cb.");

const HashSchema = z.string().min(1).describe("Blockchain transaction hash.");

export const NodeInput = z
  .object({
    address: AddressSchema,
    chain: ChainSchema.describe("Blockchain eg: ETH, BTC, MATIC, RON, SOL, TRX."),
    token_address: z
      .string()
      .min(1)
      .optional()
      .describe("If set, will only show transactions from this token."),
  })
  .strict();

export const PathfinderInput = z
  .object({
    chain: z.enum(["ETH", "BTC", "SOL"]).describe("Blockchain eg: ETH, BTC, SOL."),
    direction_type: z.enum(["Incoming", "Outgoing"]).describe("Direction the search should follow."),
    search_type: z
      .enum(["ShortestPath", "MultiplePath", "ClosestEntity", "ClosestIllicit"])
      .describe("Search strategy: Shortest Path, Multiple Path, Closest Entity or Closest Illicit."),
    source_address: z.string().min(1).describe("Address where the search starts."),
    destination_addresses: z
      .array(z.string().min(1))
      .optional()
      .describe("Required when search_type is ShortestPath or MultiplePath."),
    entity_tags: z
      .array(z.enum(["Exchange", "DEX", "Mining", "ICO", "Mixer"]))
      .optional()
      .describe("Required when search_type is ClosestEntity."),
  })
  .strict();

export const RiskAddressInput = z
  .object({
    chain: ChainSchema.describe("Blockchain eg: ETH, BTC, MATIC, RON, SOL, TRX."),
    address: AddressSchema,
    include_exposure: z
      .boolean()
      .optional()
      .describe("If true, searches the nearest illicit address (incoming and outgoing) from the address."),
  })
  .strict();

export const RiskTransactionInput = z
  .object({
    chain: ChainSchema.describe("Blockchain eg: ETH, BTC, MATIC, RON, SOL, TRX."),
    hash: HashSchema,
  })
  .strict();

export const SanctionedAddressInput = z
  .object({
    addresses: z
      .array(
        z
          .object({
            address: AddressSchema,
            chain: ChainSchema.describe("Blockchain eg: ETH, BTC, MATIC, RON, SOL, TRX."),
          })
          .strict()
      )
      .min(1)
      .describe("Addresses to screen against the sanctioned lists."),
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

export function createNodeTool(options: ClientOptions = {}): McpTool<NodeRequest, NodeResponse> {
  return {
    name: "node_transactions",
    description: "Shows the incoming and outgoing transactions from a blockchain address.",
    method: "POST",
    path: "/node",
    operationId: "postNode",
    inputSchema: NodeInput,
    handler: async (input: NodeRequest): Promise<NodeResponse> => {
      const parsed = NodeInput.parse(input);
      return new BreadcrumbsClient(options).node(parsed);
    },
  };
}

export function createPathfinderTool(
  options: ClientOptions = {}
): McpTool<PathfinderRequest, PathfinderResponse> {
  return {
    name: "pathfinder",
    description: "Automatically finds a path between crypto addresses.",
    method: "POST",
    path: "/pathfinder",
    operationId: "postPathfinder",
    inputSchema: PathfinderInput,
    handler: async (input: PathfinderRequest): Promise<PathfinderResponse> => {
      const parsed = PathfinderInput.parse(input);
      return new BreadcrumbsClient(options).pathfinder(parsed);
    },
  };
}

export function createRiskAddressTool(
  options: ClientOptions = {}
): McpTool<RiskAddressParams, RiskExposureResponse> {
  return {
    name: "risk_address",
    description: "Checks the risk score and exposure for a single blockchain address.",
    method: "GET",
    path: "/risk/address",
    operationId: "getRiskAddress",
    inputSchema: RiskAddressInput,
    handler: async (input: RiskAddressParams): Promise<RiskExposureResponse> => {
      const parsed = RiskAddressInput.parse(input);
      return new BreadcrumbsClient(options).riskAddress(parsed);
    },
  };
}

export function createRiskTransactionTool(
  options: ClientOptions = {}
): McpTool<RiskTransactionParams, TransactionRiskResponse> {
  return {
    name: "risk_transaction",
    description: "Checks the risk score for every address in a blockchain transaction.",
    method: "GET",
    path: "/risk/transaction",
    operationId: "getRiskTransaction",
    inputSchema: RiskTransactionInput,
    handler: async (input: RiskTransactionParams): Promise<TransactionRiskResponse> => {
      const parsed = RiskTransactionInput.parse(input);
      return new BreadcrumbsClient(options).riskTransaction(parsed);
    },
  };
}

export function createSanctionedAddressTool(
  options: ClientOptions = {}
): McpTool<{ addresses: SanctionedRequest[] }, SanctionedResponse> {
  return {
    name: "sanctioned_address",
    description: "Verifies if the addresses provided are in the sanctioned lists.",
    method: "POST",
    path: "/sanctioned_address",
    operationId: "postSanctionedAddress",
    inputSchema: SanctionedAddressInput,
    handler: async (input: { addresses: SanctionedRequest[] }): Promise<SanctionedResponse> => {
      const parsed = SanctionedAddressInput.parse(input);
      return new BreadcrumbsClient(options).sanctionedAddress(parsed.addresses);
    },
  };
}

export type AnyMcpTool = McpTool<never, unknown>;

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createNodeTool() as McpTool<unknown, unknown>,
  createPathfinderTool() as McpTool<unknown, unknown>,
  createRiskAddressTool() as McpTool<unknown, unknown>,
  createRiskTransactionTool() as McpTool<unknown, unknown>,
  createSanctionedAddressTool() as McpTool<unknown, unknown>,
];

export function createMcpTools(options: ClientOptions = {}): readonly McpTool<unknown, unknown>[] {
  return [
    createNodeTool(options) as McpTool<unknown, unknown>,
    createPathfinderTool(options) as McpTool<unknown, unknown>,
    createRiskAddressTool(options) as McpTool<unknown, unknown>,
    createRiskTransactionTool(options) as McpTool<unknown, unknown>,
    createSanctionedAddressTool(options) as McpTool<unknown, unknown>,
  ];
}

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
