/**
 * Semantic MCP (Model Context Protocol) server surface for the
 * Blockchain Node Engine API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link BlockchainNodeEngineClient}.
 */
import { z } from "zod";
import { BlockchainNodeEngineClient } from "./client";

/** A single MCP tool exposing one blockchain-node-engine operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: BlockchainNodeEngineClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: BlockchainNodeEngineClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: BlockchainNodeEngineClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .describe("Fully qualified resource name, e.g. `projects/p/locations/l/operations/o`");

const globalParams = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the calling project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Arbitrary string used for quota purposes on the server side."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media uploads."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media uploads."),
};

const gethDetailsSchema = z
  .object({
    garbageCollectionMode: z.enum(["GARBAGE_COLLECTION_MODE_UNSPECIFIED", "FULL", "ARCHIVE"]).optional(),
  })
  .strict()
  .describe("Options for the Geth execution client.");

const validatorConfigSchema = z
  .object({
    beaconFeeRecipient: z.string().optional(),
    managedValidatorClient: z.boolean().optional(),
    mevRelayUrls: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Configuration for validator-related parameters.");

const ethereumDetailsSchema = z
  .object({
    apiEnableAdmin: z.boolean().optional(),
    apiEnableDebug: z.boolean().optional(),
    consensusClient: z
      .enum(["CONSENSUS_CLIENT_UNSPECIFIED", "LIGHTHOUSE", "ERIGON_EMBEDDED_CONSENSUS_LAYER"])
      .optional(),
    executionClient: z.enum(["EXECUTION_CLIENT_UNSPECIFIED", "GETH", "ERIGON"]).optional(),
    gethDetails: gethDetailsSchema.optional(),
    network: z
      .enum(["NETWORK_UNSPECIFIED", "MAINNET", "TESTNET_GOERLI_PRATER", "TESTNET_SEPOLIA", "TESTNET_HOLESKY"])
      .optional(),
    nodeType: z.enum(["NODE_TYPE_UNSPECIFIED", "LIGHT", "FULL", "ARCHIVE"]).optional(),
    validatorConfig: validatorConfigSchema.optional(),
  })
  .strict()
  .describe("Ethereum-specific blockchain node details.");

const blockchainNodeSchema = z
  .object({
    blockchainType: z.enum(["BLOCKCHAIN_TYPE_UNSPECIFIED", "ETHEREUM"]).optional(),
    ethereumDetails: ethereumDetailsSchema.optional(),
    labels: z.record(z.string(), z.string()).optional(),
    privateServiceConnectEnabled: z.boolean().optional(),
  })
  .strict()
  .describe("A representation of a blockchain node; output-only fields are omitted from writes.");

const cancelOperationBodySchema = z.object({}).strict().describe("The request message for Operations.CancelOperation.");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_operation",
    description: "Deletes a long-running operation without cancelling its underlying work.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName.describe("The name of the operation resource to be deleted."),
        requestId: z.string().optional().describe("Optional request ID used for idempotent retries."),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...params } = input;
      return client.deleteOperation(name, params);
    },
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running operation so clients can poll its result.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName.describe("The name of the operation resource."),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...params } = input;
      return client.getOperation(name, params);
    },
  }),
  defineTool({
    name: "update_blockchain_node",
    description: "Updates the parameters of a single blockchain node.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName.describe("The fully qualified name of the blockchain node."),
        requestId: z.string().optional().describe("Optional request ID used for idempotent retries."),
        updateMask: z
          .string()
          .optional()
          .describe("Field mask selecting the fields of the node resource to overwrite."),
        body: blockchainNodeSchema,
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.updateBlockchainNode(name, body, params);
    },
  }),
  defineTool({
    name: "list_locations",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z
      .object({
        name: resourceName.describe("The resource that owns the locations collection, if applicable."),
        filter: z.string().optional().describe("A filter narrowing results to a preferred subset."),
        pageSize: z.number().int().nonnegative().optional().describe("Maximum number of results to return."),
        pageToken: z.string().optional().describe("Page token received from `next_page_token`."),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...params } = input;
      return client.listLocations(name, params);
    },
  }),
  defineTool({
    name: "list_operations",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z
      .object({
        name: resourceName.describe("The name of the operation's parent resource."),
        filter: z.string().optional().describe("The standard list filter."),
        pageSize: z.number().int().nonnegative().optional().describe("The standard list page size."),
        pageToken: z.string().optional().describe("The standard list page token."),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...params } = input;
      return client.listOperations(name, params);
    },
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation on a long-running operation, best effort.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z
      .object({
        name: resourceName.describe("The name of the operation resource to be cancelled."),
        body: cancelOperationBodySchema.optional(),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.cancelOperation(name, body ?? {}, params);
    },
  }),
  defineTool({
    name: "list_blockchain_nodes",
    description: "Lists blockchain nodes in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/blockchainNodes",
    inputSchema: z
      .object({
        parent: resourceName.describe("Parent value for `ListNodesRequest`, e.g. `projects/p/locations/l`."),
        filter: z.string().optional().describe("Filtering results."),
        orderBy: z.string().optional().describe("Hint for how to order the results."),
        pageSize: z.number().int().nonnegative().optional().describe("Requested page size."),
        pageToken: z.string().optional().describe("A token identifying a page of results."),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, ...params } = input;
      return client.listBlockchainNodes(parent, params);
    },
  }),
  defineTool({
    name: "create_blockchain_node",
    description: "Creates a new blockchain node in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/blockchainNodes",
    inputSchema: z
      .object({
        parent: resourceName.describe("Value for parent, e.g. `projects/p/locations/l`."),
        blockchainNodeId: z.string().optional().describe("ID of the requesting object."),
        requestId: z.string().optional().describe("Optional request ID used for idempotent retries."),
        body: blockchainNodeSchema,
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...params } = input;
      return client.createBlockchainNode(parent, body, params);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: BlockchainNodeEngineClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
