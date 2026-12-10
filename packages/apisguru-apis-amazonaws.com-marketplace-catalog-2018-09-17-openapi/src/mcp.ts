import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CancelChangeSetResponse,
  type Change,
  type DescribeChangeSetResponse,
  type DescribeEntityResponse,
  type Filter,
  type GetResourcePolicyResponse,
  type ListChangeSetsResponse,
  type ListEntitiesResponse,
  type ListTagsForResourceResponse,
  type Sort,
  type StartChangeSetResponse,
  type Tag,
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

/** Semantic MCP server exposing every operation of the Marketplace Catalog API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-marketplace-catalog-2018-09-17-openapi";
const SERVER_VERSION = "0.0.1";

const ARN_PATTERN = /^arn:[\w+=/,.@-]+:aws-marketplace:[\w+=/,.@-]*:[0-9]+:[\w+=,.@-]+(\/[\w+=,.@-]+)*$/;

const catalogField = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z]+$/)
  .describe("Required. The catalog related to the request. Fixed value: AWSMarketplace");

const resourceArnField = z
  .string()
  .min(1)
  .max(255)
  .regex(ARN_PATTERN)
  .describe("The Amazon Resource Name (ARN) of the Entity resource, e.g. arn:aws:marketplace:us-east-1:123456789012:entity/abc");

const changeSetIdField = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[\w-]+$/)
  .describe("The unique identifier of the StartChangeSet request");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The key associated with the tag"),
    Value: z.string().max(256).describe("The value associated with the tag"),
  })
  .strict();

const filterSchema = z
  .object({
    Name: z.string().min(1).max(255).optional().describe("Filter name, e.g. EntityId or ChangeSetName"),
    ValueList: z.array(z.string().min(1).max(255)).min(1).max(10).optional().describe("Values to match"),
  })
  .strict();

const sortSchema = z
  .object({
    SortBy: z.string().min(1).max(255).optional().describe("Attribute to sort by"),
    SortOrder: z.enum(["ASCENDING", "DESCENDING"]).optional().describe("Sorting order"),
  })
  .strict();

const changeSchema = z
  .object({
    ChangeType: z.string().min(1).max(255).describe("Change type, e.g. AddRevisions"),
    Entity: z
      .object({
        Type: z.string().min(1).max(255).describe("The type of entity, e.g. AmiProduct@1.0"),
        Identifier: z.string().min(1).max(255).optional().describe("The identifier for the entity"),
      })
      .strict(),
    Details: z.string().min(2).max(16384).describe("Change-type specific JSON document"),
    EntityTags: z.array(tagSchema).min(1).max(200).optional(),
    ChangeName: z.string().min(1).max(72).optional(),
  })
  .strict();

const cancelChangeSetSchema = z.object({ catalog: catalogField, changeSetId: changeSetIdField }).strict();
const deleteResourcePolicySchema = z.object({ resourceArn: resourceArnField }).strict();
const describeChangeSetSchema = z.object({ catalog: catalogField, changeSetId: changeSetIdField }).strict();
const describeEntitySchema = z
  .object({
    catalog: catalogField,
    entityId: z.string().min(1).max(255).regex(/^[\w-]+$/).describe("The unique ID of the entity to describe"),
  })
  .strict();
const getResourcePolicySchema = z.object({ resourceArn: resourceArnField }).strict();
const listChangeSetsSchema = z
  .object({
    Catalog: catalogField,
    FilterList: z.array(filterSchema).min(1).max(8).optional(),
    Sort: sortSchema.optional(),
    MaxResults: z.number().int().min(1).max(20).optional(),
    NextToken: z.string().min(1).max(2048).optional(),
    MaxResultsQuery: z.string().optional().describe("Pagination limit query parameter"),
    NextTokenQuery: z.string().optional().describe("Pagination token query parameter"),
  })
  .strict();
const listEntitiesSchema = z
  .object({
    Catalog: catalogField,
    EntityType: z.string().min(1).max(255).regex(/^[a-zA-Z]+$/).describe("The type of entities to retrieve"),
    FilterList: z.array(filterSchema).min(1).max(8).optional(),
    Sort: sortSchema.optional(),
    NextToken: z.string().min(1).max(2048).optional(),
    MaxResults: z.number().int().min(1).max(50).optional(),
    OwnershipType: z.enum(["SELF", "SHARED"]).optional(),
    MaxResultsQuery: z.string().optional().describe("Pagination limit query parameter"),
    NextTokenQuery: z.string().optional().describe("Pagination token query parameter"),
  })
  .strict();
const listTagsForResourceSchema = z.object({ ResourceArn: resourceArnField }).strict();
const putResourcePolicySchema = z
  .object({
    ResourceArn: resourceArnField,
    Policy: z
      .string()
      .min(1)
      .max(10240)
      .describe("The policy document to set; formatted in JSON"),
  })
  .strict();
const startChangeSetSchema = z
  .object({
    Catalog: catalogField,
    ChangeSet: z.array(changeSchema).min(1).max(20).describe("Array of change objects"),
    ChangeSetName: z.string().min(1).max(100).optional(),
    ClientRequestToken: z.string().min(1).max(64).optional(),
    ChangeSetTags: z.array(tagSchema).min(1).max(200).optional(),
  })
  .strict();
const tagResourceSchema = z
  .object({
    ResourceArn: resourceArnField,
    Tags: z.array(tagSchema).min(1).max(200).describe("A list of tag key/value objects"),
  })
  .strict();
const untagResourceSchema = z
  .object({
    ResourceArn: resourceArnField,
    TagKeys: z.array(z.string().min(1).max(128)).min(1).max(200).describe("Key names of tags to remove"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

interface ListChangeSetsParsed {
  Catalog: string;
  FilterList?: Filter[];
  Sort?: Sort;
  MaxResults?: number;
  NextToken?: string;
  MaxResultsQuery?: string;
  NextTokenQuery?: string;
}

interface ListEntitiesParsed extends ListChangeSetsParsed {
  EntityType: string;
  OwnershipType?: "SELF" | "SHARED";
}

interface StartChangeSetParsed {
  Catalog: string;
  ChangeSet: Change[];
  ChangeSetName?: string;
  ClientRequestToken?: string;
  ChangeSetTags?: Tag[];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "cancel_change_set",
      description: "Cancel an open change request before it reaches the APPLYING stage (PATCH /CancelChangeSet).",
      method: "PATCH",
      path: "/CancelChangeSet#catalog&changeSetId",
      operationId: "CancelChangeSet",
      inputSchema: cancelChangeSetSchema,
      handler: (input) =>
        run(cancelChangeSetSchema, input, async (parsed): Promise<CancelChangeSetResponse> =>
          client.cancelChangeSet(parsed)
        ),
    },
    {
      name: "delete_resource_policy",
      description: "Delete the resource-based policy attached to an entity identified by ARN (DELETE /DeleteResourcePolicy).",
      method: "DELETE",
      path: "/DeleteResourcePolicy#resourceArn",
      operationId: "DeleteResourcePolicy",
      inputSchema: deleteResourcePolicySchema,
      handler: (input) =>
        run(deleteResourcePolicySchema, input, async (parsed): Promise<Record<string, never>> =>
          client.deleteResourcePolicy(parsed)
        ),
    },
    {
      name: "describe_change_set",
      description: "Describe a change set by catalog and change set id (GET /DescribeChangeSet).",
      method: "GET",
      path: "/DescribeChangeSet#catalog&changeSetId",
      operationId: "DescribeChangeSet",
      inputSchema: describeChangeSetSchema,
      handler: (input) =>
        run(describeChangeSetSchema, input, async (parsed): Promise<DescribeChangeSetResponse> =>
          client.describeChangeSet(parsed)
        ),
    },
    {
      name: "describe_entity",
      description: "Return the metadata and content of an entity (GET /DescribeEntity).",
      method: "GET",
      path: "/DescribeEntity#catalog&entityId",
      operationId: "DescribeEntity",
      inputSchema: describeEntitySchema,
      handler: (input) =>
        run(describeEntitySchema, input, async (parsed): Promise<DescribeEntityResponse> =>
          client.describeEntity(parsed)
        ),
    },
    {
      name: "get_resource_policy",
      description: "Get the resource-based policy of an entity identified by ARN (GET /GetResourcePolicy).",
      method: "GET",
      path: "/GetResourcePolicy#resourceArn",
      operationId: "GetResourcePolicy",
      inputSchema: getResourcePolicySchema,
      handler: (input) =>
        run(getResourcePolicySchema, input, async (parsed): Promise<GetResourcePolicyResponse> =>
          client.getResourcePolicy(parsed)
        ),
    },
    {
      name: "list_change_sets",
      description: "List change sets owned by the account, filterable by entityId, name and status (POST /ListChangeSets).",
      method: "POST",
      path: "/ListChangeSets",
      operationId: "ListChangeSets",
      inputSchema: listChangeSetsSchema,
      handler: (input) =>
        run(listChangeSetsSchema, input, async (parsed): Promise<ListChangeSetsResponse> => {
          const typed = parsed as ListChangeSetsParsed;
          return client.listChangeSets(
            {
              Catalog: typed.Catalog,
              FilterList: typed.FilterList,
              Sort: typed.Sort,
              MaxResults: typed.MaxResults,
              NextToken: typed.NextToken,
            },
            { MaxResults: typed.MaxResultsQuery, NextToken: typed.NextTokenQuery }
          );
        }),
    },
    {
      name: "list_entities",
      description: "List entities of a given type with optional filters, sorting and ownership scope (POST /ListEntities).",
      method: "POST",
      path: "/ListEntities",
      operationId: "ListEntities",
      inputSchema: listEntitiesSchema,
      handler: (input) =>
        run(listEntitiesSchema, input, async (parsed): Promise<ListEntitiesResponse> => {
          const typed = parsed as ListEntitiesParsed;
          return client.listEntities(
            {
              Catalog: typed.Catalog,
              EntityType: typed.EntityType,
              FilterList: typed.FilterList,
              Sort: typed.Sort,
              NextToken: typed.NextToken,
              MaxResults: typed.MaxResults,
              OwnershipType: typed.OwnershipType,
            },
            { MaxResults: typed.MaxResultsQuery, NextToken: typed.NextTokenQuery }
          );
        }),
    },
    {
      name: "list_tags_for_resource",
      description: "List all tags on an entity or change set (POST /ListTagsForResource).",
      method: "POST",
      path: "/ListTagsForResource",
      operationId: "ListTagsForResource",
      inputSchema: listTagsForResourceSchema,
      handler: (input) =>
        run(listTagsForResourceSchema, input, async (parsed): Promise<ListTagsForResourceResponse> =>
          client.listTagsForResource(parsed)
        ),
    },
    {
      name: "put_resource_policy",
      description: "Attach a resource-based policy document to an entity (POST /PutResourcePolicy).",
      method: "POST",
      path: "/PutResourcePolicy",
      operationId: "PutResourcePolicy",
      inputSchema: putResourcePolicySchema,
      handler: (input) =>
        run(putResourcePolicySchema, input, async (parsed): Promise<Record<string, never>> =>
          client.putResourcePolicy(parsed)
        ),
    },
    {
      name: "start_change_set",
      description: "Request changes against entities, locking them until the change set completes (POST /StartChangeSet).",
      method: "POST",
      path: "/StartChangeSet",
      operationId: "StartChangeSet",
      inputSchema: startChangeSetSchema,
      handler: (input) =>
        run(startChangeSetSchema, input, async (parsed): Promise<StartChangeSetResponse> => {
          const typed = parsed as StartChangeSetParsed;
          return client.startChangeSet({
            Catalog: typed.Catalog,
            ChangeSet: typed.ChangeSet,
            ChangeSetName: typed.ChangeSetName,
            ClientRequestToken: typed.ClientRequestToken,
            ChangeSetTags: typed.ChangeSetTags,
          });
        }),
    },
    {
      name: "tag_resource",
      description: "Tag an entity or change set (POST /TagResource).",
      method: "POST",
      path: "/TagResource",
      operationId: "TagResource",
      inputSchema: tagResourceSchema,
      handler: (input) =>
        run(tagResourceSchema, input, async (parsed): Promise<Record<string, never>> =>
          client.tagResource(parsed)
        ),
    },
    {
      name: "untag_resource",
      description: "Remove tags from an entity or change set (POST /UntagResource).",
      method: "POST",
      path: "/UntagResource",
      operationId: "UntagResource",
      inputSchema: untagResourceSchema,
      handler: (input) =>
        run(untagResourceSchema, input, async (parsed): Promise<Record<string, never>> =>
          client.untagResource(parsed)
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
