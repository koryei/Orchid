/**
 * Semantic MCP server for AWS Resource Explorer (2022-07-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ResourceExplorerClient,
  type AssociateDefaultViewInput,
  type BatchGetViewInput,
  type CreateIndexInput,
  type CreateViewInput,
  type DeleteIndexInput,
  type DeleteViewInput,
  type GetViewInput,
  type JsonObject,
  type ListIndexesInput,
  type ListSupportedResourceTypesInput,
  type ListViewsInput,
  type SearchInput,
  type TagResourceInput,
  type UpdateIndexTypeInput,
  type UpdateViewInput,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:[A-Za-z0-9][-.A-Za-z0-9]{0,62}:[A-Za-z0-9-]*:[A-Za-z0-9-]*:\d{0,12}:/)
  .describe("Amazon Resource Name (ARN) of a view or index.");

const viewArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("ARN of a Resource Explorer view, for example arn:aws:resource-explorer-2:us-east-1:123456789012:view/example/1-abcdef.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Pagination token returned by a previous truncated response.");

const tagMapSchema = z
  .record(z.string().max(128), z.string().max(256))
  .describe("Tag key and value pairs attached to a view or index.");

const includedPropertiesSchema = z
  .array(z.object({ Name: z.string().min(1).max(1011) }))
  .describe("Optional fields to include in search results; Tags is currently supported.");

const searchFilterSchema = z
  .object({ FilterString: z.string().min(0).max(2048) })
  .describe("Search filter limiting which resources can appear in query results.");

const indexTypeSchema = z
  .enum(["LOCAL", "AGGREGATOR"])
  .describe("Index type: LOCAL for one Region, AGGREGATOR for the whole account.");

const indexStateSchema = z
  .enum(["CREATING", "ACTIVE", "DELETING", "DELETED", "UPDATING"])
  .describe("Lifecycle state of an index.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ResourceExplorerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (
    input: unknown,
    client?: ResourceExplorerClient
  ) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: ResourceExplorerClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: ResourceExplorerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ResourceExplorerClient {
  if (sharedClient === null) {
    sharedClient = new ResourceExplorerClient();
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
    handler: (input: unknown, client?: ResourceExplorerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateDefaultView",
    description:
      "Sets the specified view as the default view for the Amazon Web Services Region and account.",
    method: "POST",
    path: "/AssociateDefaultView",
    inputSchema: z.object({ ViewArn: viewArnSchema }),
    handler: (input, client) =>
      client.associateDefaultView(input as AssociateDefaultViewInput),
  }),
  defineTool({
    name: "BatchGetView",
    description: "Retrieves details about a list of views, up to 20 ARNs per call.",
    method: "POST",
    path: "/BatchGetView",
    inputSchema: z.object({
      ViewArns: z
        .array(viewArnSchema)
        .min(1)
        .max(20)
        .optional()
        .describe("ARNs identifying the views you want details for."),
    }),
    handler: (input, client) => client.batchGetView(input as BatchGetViewInput),
  }),
  defineTool({
    name: "CreateIndex",
    description:
      "Turns on Resource Explorer in the Region by creating a local index for discovered resources.",
    method: "POST",
    path: "/CreateIndex",
    inputSchema: z.object({
      ClientToken: z
        .string()
        .max(2048)
        .optional()
        .describe("Idempotency token preventing accidental duplicate creation."),
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createIndex(input as CreateIndexInput),
  }),
  defineTool({
    name: "CreateView",
    description:
      "Creates a view with filters and included properties that users can query with Search.",
    method: "POST",
    path: "/CreateView",
    inputSchema: z.object({
      ClientToken: z
        .string()
        .min(1)
        .max(2048)
        .optional()
        .describe("Idempotency token preventing accidental duplicate creation."),
      Filters: searchFilterSchema.optional(),
      IncludedProperties: includedPropertiesSchema.optional(),
      Tags: tagMapSchema.optional(),
      ViewName: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[a-zA-Z0-9-]+$/)
        .describe("Name of the new view, unique within its Region."),
    }),
    handler: (input, client) => client.createView(input as CreateViewInput),
  }),
  defineTool({
    name: "DeleteIndex",
    description:
      "Deletes the specified index and turns off Resource Explorer in the Region; the index must be empty of views first.",
    method: "POST",
    path: "/DeleteIndex",
    inputSchema: z.object({ Arn: arnSchema }),
    handler: (input, client) => client.deleteIndex(input as DeleteIndexInput),
  }),
  defineTool({
    name: "DeleteView",
    description: "Deletes the specified view.",
    method: "POST",
    path: "/DeleteView",
    inputSchema: z.object({ ViewArn: viewArnSchema }),
    handler: (input, client) => client.deleteView(input as DeleteViewInput),
  }),
  defineTool({
    name: "DisassociateDefaultView",
    description:
      "Removes the default view from the Region so every Search must name a view explicitly.",
    method: "POST",
    path: "/DisassociateDefaultView",
    inputSchema: z.object({}),
    handler: (_input, client) => client.disassociateDefaultView(),
  }),
  defineTool({
    name: "GetDefaultView",
    description: "Retrieves the ARN of the view that is the default for the Region.",
    method: "POST",
    path: "/GetDefaultView",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getDefaultView(),
  }),
  defineTool({
    name: "GetIndex",
    description:
      "Retrieves details about the Resource Explorer index in the Region, including its type and state.",
    method: "POST",
    path: "/GetIndex",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getIndex(),
  }),
  defineTool({
    name: "GetView",
    description: "Retrieves details of the specified view, including its filters and tags.",
    method: "POST",
    path: "/GetView",
    inputSchema: z.object({ ViewArn: viewArnSchema }),
    handler: (input, client) => client.getView(input as GetViewInput),
  }),
  defineTool({
    name: "ListIndexes",
    description:
      "Retrieves a list of all indexes in Regions that are collecting resource information.",
    method: "POST",
    path: "/ListIndexes",
    inputSchema: z.object({
      MaxResults: z.number().int().min(1).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
      Regions: z
        .array(z.string().min(1).max(64))
        .min(0)
        .max(20)
        .optional()
        .describe("Limits the response to indexes in these Regions."),
      Type: indexTypeSchema.optional(),
    }),
    handler: (input, client) => client.listIndexes(input as ListIndexesInput),
  }),
  defineTool({
    name: "ListSupportedResourceTypes",
    description: "Retrieves a list of all resource types currently supported by Resource Explorer.",
    method: "POST",
    path: "/ListSupportedResourceTypes",
    inputSchema: z.object({
      MaxResults: z.number().int().min(1).max(1000).optional(),
      NextToken: z.string().max(2048).optional(),
    }),
    handler: (input, client) =>
      client.listSupportedResourceTypes(input as ListSupportedResourceTypesInput),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags attached to the specified view or index.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds one or more tag key and value pairs to a view or index.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema,
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, input as TagResourceInput),
  }),
  defineTool({
    name: "ListViews",
    description: "Lists the ARNs of the views available in the Region.",
    method: "POST",
    path: "/ListViews",
    inputSchema: z.object({
      MaxResults: z.number().int().min(1).max(20).optional(),
      NextToken: z.string().max(2048).optional(),
    }),
    handler: (input, client) => client.listViews(input as ListViewsInput),
  }),
  defineTool({
    name: "Search",
    description:
      "Searches for resources and returns details for everything matching the query string and view.",
    method: "POST",
    path: "/Search",
    inputSchema: z.object({
      MaxResults: z.number().int().min(1).max(1000).optional(),
      NextToken: nextTokenSchema.optional(),
      QueryString: z
        .string()
        .min(0)
        .max(1011)
        .describe("Keywords and filters selecting the resources to return."),
      ViewArn: z
        .string()
        .min(0)
        .max(1000)
        .optional()
        .describe("ARN of the view to query; defaults to the Region's default view."),
    }),
    handler: (input, client) => client.search(input as SearchInput),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tag key and value pairs from a view or index.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z
        .array(z.string().min(1).max(256))
        .min(1)
        .describe("Keys of the tags to remove."),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
  }),
  defineTool({
    name: "UpdateIndexType",
    description:
      "Changes the index type between LOCAL and AGGREGATOR so cross-Region search can be enabled.",
    method: "POST",
    path: "/UpdateIndexType",
    inputSchema: z.object({ Arn: arnSchema, Type: indexTypeSchema }),
    handler: (input, client) => client.updateIndexType(input as UpdateIndexTypeInput),
  }),
  defineTool({
    name: "UpdateView",
    description:
      "Modifies the filter string and included properties of an existing view; the name cannot change.",
    method: "POST",
    path: "/UpdateView",
    inputSchema: z.object({
      Filters: searchFilterSchema.optional(),
      IncludedProperties: includedPropertiesSchema.optional(),
      ViewArn: viewArnSchema,
    }),
    handler: (input, client) => client.updateView(input as UpdateViewInput),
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
  client?: ResourceExplorerClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Re-exported for consumers that describe index state in tool output. */
export { indexStateSchema };
