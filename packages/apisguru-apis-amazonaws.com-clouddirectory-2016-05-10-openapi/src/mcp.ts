/**
 * Semantic MCP server for Amazon Cloud Directory (2016-05-10).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { CloudDirectoryClient, type JsonObject } from "./client";

const arn = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name (ARN), for example arn:aws:clouddirectory:us-east-1:123456789012:directory/Abc123");

const directoryArn = arn.describe("ARN of the directory, sent as the x-amz-data-partition header.");

const facetName = z.string().min(1).max(64).describe("Name of a facet within a schema.");

const objectReference = z
  .object({
    Selector: z
      .string()
      .min(1)
      .optional()
      .describe("Object identifier, /some/path, or #batchReference selector."),
  })
  .describe("Reference that identifies an object.");

const schemaFacet = z
  .object({
    SchemaArn: arn.optional(),
    FacetName: facetName.optional(),
  })
  .describe("A facet identified by schema ARN and facet name.");

const typedAttributeValue = z
  .object({
    StringValue: z.string().optional(),
    BinaryValue: z.string().optional().describe("Base64 encoded binary value."),
    BooleanValue: z.boolean().optional(),
    NumberValue: z.string().optional(),
    DatetimeValue: z.string().optional(),
  })
  .describe("Value of an attribute, exactly one member is normally set.");

const attributeKey = z
  .object({
    SchemaArn: arn,
    FacetName: facetName,
    Name: z.string().min(1).describe("Attribute name."),
  })
  .describe("Unique identifier of an attribute.");

const attributeKeyAndValue = z
  .object({
    Key: attributeKey,
    Value: typedAttributeValue,
  })
  .describe("An attribute key together with its value.");

const attributeNameAndValue = z
  .object({
    AttributeName: z.string().min(1),
    Value: typedAttributeValue,
  })
  .describe("Attribute name and value of a typed link.");

const typedLinkFacetName = z
  .object({
    SchemaArn: arn.optional(),
    TypedLinkName: z.string().min(1).optional(),
  })
  .describe("Schema ARN and typed link facet name.");

const typedLinkSpecifier = z
  .object({
    TypedLinkFacet: typedLinkFacetName.optional(),
    SourceObjectReference: objectReference.optional(),
    TargetObjectReference: objectReference.optional(),
    IdentityAttributeValues: z.array(attributeNameAndValue).optional(),
  })
  .describe("Everything needed to uniquely identify one typed link.");

const consistencyLevel = z
  .enum(["SERIALIZABLE", "EVENTUAL"])
  .describe("Read consistency level of the request.");

const nextToken = z.string().describe("Opaque pagination token returned by a previous call.");

const maxResults = z.number().int().min(1).describe("Maximum number of items in one page.");

const paging = {
  NextToken: nextToken.optional(),
  MaxResults: maxResults.optional(),
};

const objectAttributeUpdate = z
  .object({
    ObjectAttributeKey: attributeKey.optional(),
    ObjectAttributeAction: z
      .object({
        ObjectAttributeActionType: z.enum(["CREATE_OR_UPDATE", "DELETE"]).optional(),
        ObjectAttributeUpdateValue: typedAttributeValue.optional(),
      })
      .optional(),
  })
  .describe("One attribute update applied to an object.");

const linkAttributeUpdate = z
  .object({
    AttributeKey: attributeKey.optional(),
    AttributeAction: z
      .object({
        AttributeActionType: z.enum(["CREATE_OR_UPDATE", "DELETE"]).optional(),
        AttributeUpdateValue: typedAttributeValue.optional(),
      })
      .optional(),
  })
  .describe("One attribute update applied to a typed link.");

const tag = z
  .object({
    Key: z.string().min(1).optional(),
    Value: z.string().optional(),
  })
  .describe("A key/value tag.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CloudDirectoryClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudDirectoryClient) => Promise<unknown>;
}

interface RequestParts {
  readonly directoryArn: string | null;
  readonly payload: JsonObject;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly build: (input: JsonObject) => RequestParts;
}

let sharedClient: CloudDirectoryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudDirectoryClient {
  if (sharedClient === null) {
    sharedClient = new CloudDirectoryClient();
  }
  return sharedClient;
}

function withoutKeys(input: JsonObject, keys: readonly string[]): JsonObject {
  const out: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (keys.includes(key) || value === undefined) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: CloudDirectoryClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      const parts = spec.build(parsed);
      const active = client ?? getSharedClient();
      return active.send(spec.name, parts.directoryArn, parts.payload);
    },
  };
}

function partitionTool(
  name: string,
  method: string,
  path: string,
  description: string,
  fields: z.ZodRawShape
): McpTool {
  return defineTool({
    name,
    description,
    method,
    path,
    inputSchema: z.object({ DirectoryArn: directoryArn, ...fields }),
    build: (input) => {
      const raw = input.DirectoryArn;
      return {
        directoryArn: typeof raw === "string" ? raw : null,
        payload: withoutKeys(input, ["DirectoryArn"]),
      };
    },
  });
}

function plainTool(
  name: string,
  method: string,
  path: string,
  description: string,
  fields: z.ZodRawShape
): McpTool {
  return defineTool({
    name,
    description,
    method,
    path,
    inputSchema: z.object(fields),
    build: (input) => ({ directoryArn: null, payload: withoutKeys(input, []) }),
  });
}

const ROOT = "/amazonclouddirectory/2017-01-11";
const DP = "#x-amz-data-partition";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  partitionTool("AddFacetToObject", "PUT", `${ROOT}/object/facets${DP}`, "Adds a facet to an object.", {
    SchemaFacet: schemaFacet,
    ObjectAttributeList: z.array(attributeKeyAndValue).optional(),
    ObjectReference: objectReference,
  }),
  partitionTool("ApplySchema", "PUT", `${ROOT}/schema/apply${DP}`, "Copies a published schema into a directory.", {
    PublishedSchemaArn: arn,
  }),
  partitionTool("AttachObject", "PUT", `${ROOT}/object/attach${DP}`, "Attaches an existing object to another object.", {
    ParentReference: objectReference,
    ChildReference: objectReference,
    LinkName: z.string().min(1).max(64),
  }),
  partitionTool("AttachPolicy", "PUT", `${ROOT}/policy/attach${DP}`, "Attaches a policy object to a regular object.", {
    PolicyReference: objectReference,
    ObjectReference: objectReference,
  }),
  partitionTool("AttachToIndex", "PUT", `${ROOT}/index/attach${DP}`, "Attaches an object to an index.", {
    IndexReference: objectReference,
    TargetReference: objectReference,
  }),
  partitionTool("AttachTypedLink", "PUT", `${ROOT}/typedlink/attach${DP}`, "Attaches a typed link between two objects.", {
    SourceObjectReference: objectReference,
    TargetObjectReference: objectReference,
    TypedLinkFacet: typedLinkFacetName,
    Attributes: z.array(attributeNameAndValue),
  }),
  partitionTool("BatchRead", "POST", `${ROOT}/batchread${DP}`, "Performs all read operations in a batch.", {
    Operations: z.array(z.record(z.string(), z.unknown())).min(1),
  }),
  partitionTool("BatchWrite", "PUT", `${ROOT}/batchwrite${DP}`, "Performs all write operations in a batch atomically.", {
    Operations: z.array(z.record(z.string(), z.unknown())).min(1),
  }),
  partitionTool("CreateDirectory", "PUT", `${ROOT}/directory/create${DP}`, "Creates a directory from a published schema.", {
    Name: z.string().min(1).max(64),
  }),
  partitionTool("CreateFacet", "PUT", `${ROOT}/facet/create${DP}`, "Creates a facet in a schema.", {
    Name: facetName,
    Attributes: z.array(z.record(z.string(), z.unknown())).optional(),
    ObjectType: z.enum(["NODE", "LEAF_NODE", "POLICY", "INDEX"]),
  }),
  partitionTool("CreateIndex", "PUT", `${ROOT}/index${DP}`, "Creates an index object.", {
    OrderedIndexedAttributeList: z.array(attributeKey).min(1),
    IsUnique: z.boolean(),
    ParentReference: objectReference.optional(),
    LinkName: z.string().min(1).max(64).optional(),
  }),
  partitionTool("CreateObject", "PUT", `${ROOT}/object${DP}`, "Creates an object in a directory.", {
    SchemaFacets: z.array(schemaFacet).min(1),
    ObjectAttributeList: z.array(attributeKeyAndValue).optional(),
    ParentReference: objectReference.optional(),
    LinkName: z.string().min(1).max(64).optional(),
  }),
  plainTool("CreateSchema", "PUT", `${ROOT}/schema/create`, "Creates a schema in the development state.", {
    Name: z.string().min(1).max(32),
  }),
  partitionTool("CreateTypedLinkFacet", "PUT", `${ROOT}/typedlink/facet/create${DP}`, "Creates a typed link facet.", {
    Facet: z.record(z.string(), z.unknown()),
  }),
  partitionTool("DeleteDirectory", "PUT", `${ROOT}/directory${DP}`, "Deletes a disabled directory.", {}),
  partitionTool("DeleteFacet", "PUT", `${ROOT}/facet/delete${DP}`, "Deletes a facet from a schema.", {
    Name: facetName,
  }),
  partitionTool("DeleteObject", "PUT", `${ROOT}/object/delete${DP}`, "Deletes an object with no children or parents.", {
    ObjectReference: objectReference,
  }),
  partitionTool("DeleteSchema", "PUT", `${ROOT}/schema${DP}`, "Deletes a development or published schema.", {}),
  partitionTool("DeleteTypedLinkFacet", "PUT", `${ROOT}/typedlink/facet/delete${DP}`, "Deletes a typed link facet.", {
    Name: z.string().min(1),
  }),
  partitionTool("DetachFromIndex", "PUT", `${ROOT}/index/detach${DP}`, "Detaches an object from an index.", {
    IndexReference: objectReference,
    TargetReference: objectReference,
  }),
  partitionTool("DetachObject", "PUT", `${ROOT}/object/detach${DP}`, "Detaches a child object from its parent.", {
    ParentReference: objectReference,
    LinkName: z.string().min(1).max(64),
  }),
  partitionTool("DetachPolicy", "PUT", `${ROOT}/policy/detach${DP}`, "Detaches a policy from an object.", {
    PolicyReference: objectReference,
    ObjectReference: objectReference,
  }),
  partitionTool("DetachTypedLink", "PUT", `${ROOT}/typedlink/detach${DP}`, "Detaches a typed link.", {
    TypedLinkSpecifier: typedLinkSpecifier,
  }),
  partitionTool("DisableDirectory", "PUT", `${ROOT}/directory/disable${DP}`, "Disables a directory.", {}),
  partitionTool("EnableDirectory", "PUT", `${ROOT}/directory/enable${DP}`, "Enables a disabled directory.", {}),
  plainTool("GetAppliedSchemaVersion", "POST", `${ROOT}/schema/getappliedschema`, "Returns the applied schema version ARN.", {
    SchemaArn: arn,
  }),
  partitionTool("GetDirectory", "POST", `${ROOT}/directory/get${DP}`, "Retrieves metadata about a directory.", {}),
  partitionTool("GetFacet", "POST", `${ROOT}/facet${DP}`, "Gets details of a facet.", {
    Name: facetName,
  }),
  partitionTool("UpdateFacet", "PUT", `${ROOT}/facet${DP}`, "Adds, updates or deletes facet attributes, rules or object types.", {
    Name: facetName,
    AttributeUpdates: z.array(z.record(z.string(), z.unknown())).optional(),
    ObjectType: z.enum(["NODE", "LEAF_NODE", "POLICY", "INDEX"]).optional(),
  }),
  partitionTool("GetLinkAttributes", "POST", `${ROOT}/typedlink/attributes/get${DP}`, "Retrieves typed link attributes.", {
    TypedLinkSpecifier: typedLinkSpecifier,
    AttributeNames: z.array(z.string()).min(1),
    ConsistencyLevel: consistencyLevel.optional(),
  }),
  partitionTool("GetObjectAttributes", "POST", `${ROOT}/object/attributes/get${DP}`, "Retrieves facet attributes of an object.", {
    ObjectReference: objectReference,
    SchemaFacet: schemaFacet,
    AttributeNames: z.array(z.string()).min(1),
  }),
  partitionTool("GetObjectInformation", "POST", `${ROOT}/object/information${DP}`, "Retrieves metadata about an object.", {
    ObjectReference: objectReference,
  }),
  partitionTool("GetSchemaAsJson", "POST", `${ROOT}/schema/json${DP}`, "Retrieves the JSON representation of a schema.", {}),
  partitionTool("PutSchemaFromJson", "PUT", `${ROOT}/schema/json${DP}`, "Replaces a development schema from JSON.", {
    Document: z.string().min(1),
  }),
  partitionTool(
    "GetTypedLinkFacetInformation",
    "POST",
    `${ROOT}/typedlink/facet/get${DP}`,
    "Returns the identity attribute order of a typed link facet.",
    { Name: z.string().min(1) }
  ),
  plainTool("ListAppliedSchemaArns", "POST", `${ROOT}/schema/applied`, "Lists schema major versions applied to a directory.", {
    DirectoryArn: arn,
    SchemaArn: arn.optional(),
    ...paging,
  }),
  partitionTool("ListAttachedIndices", "POST", `${ROOT}/object/indices${DP}`, "Lists indices attached to an object.", {
    TargetReference: objectReference,
    ...paging,
  }),
  plainTool("ListDevelopmentSchemaArns", "POST", `${ROOT}/schema/development`, "Lists ARNs of development schemas.", {
    ...paging,
  }),
  plainTool("ListDirectories", "POST", `${ROOT}/directory/list`, "Lists directories created within an account.", {
    ...paging,
    state: z.enum(["ENABLED", "DISABLED", "DELETED"]).optional(),
  }),
  partitionTool("ListFacetAttributes", "POST", `${ROOT}/facet/attributes${DP}`, "Lists attributes of a facet.", {
    Name: facetName,
    ...paging,
  }),
  partitionTool("ListFacetNames", "POST", `${ROOT}/facet/list${DP}`, "Lists facet names in a schema.", {
    ...paging,
  }),
  partitionTool("ListIncomingTypedLinks", "POST", `${ROOT}/typedlink/incoming${DP}`, "Lists incoming typed links of an object.", {
    ObjectReference: objectReference,
    FilterAttributeRanges: z.array(z.record(z.string(), z.unknown())).optional(),
    FilterTypedLink: typedLinkFacetName.optional(),
    ConsistencyLevel: consistencyLevel.optional(),
    ...paging,
  }),
  partitionTool("ListIndex", "POST", `${ROOT}/index/targets${DP}`, "Lists objects attached to an index.", {
    IndexReference: objectReference,
    RangesOnIndexedValues: z.array(z.record(z.string(), z.unknown())).optional(),
    ...paging,
  }),
  partitionTool("ListObjectAttributes", "POST", `${ROOT}/object/attributes${DP}`, "Lists attributes of an object.", {
    ObjectReference: objectReference,
    FacetFilter: schemaFacet.optional(),
    ...paging,
  }),
  partitionTool("ListObjectChildren", "POST", `${ROOT}/object/children${DP}`, "Lists child objects of an object.", {
    ObjectReference: objectReference,
    ...paging,
  }),
  partitionTool("ListObjectParentPaths", "POST", `${ROOT}/object/parentpaths${DP}`, "Lists all parent paths of an object.", {
    ObjectReference: objectReference,
    ...paging,
  }),
  partitionTool("ListObjectParents", "POST", `${ROOT}/object/parent${DP}`, "Lists parent objects of an object.", {
    ObjectReference: objectReference,
    IncludeAllLinksToEachParent: z.boolean().optional(),
    ...paging,
  }),
  partitionTool("ListObjectPolicies", "POST", `${ROOT}/object/policy${DP}`, "Lists policies attached to an object.", {
    ObjectReference: objectReference,
    ...paging,
  }),
  partitionTool("ListOutgoingTypedLinks", "POST", `${ROOT}/typedlink/outgoing${DP}`, "Lists outgoing typed links of an object.", {
    ObjectReference: objectReference,
    FilterAttributeRanges: z.array(z.record(z.string(), z.unknown())).optional(),
    FilterTypedLink: typedLinkFacetName.optional(),
    ConsistencyLevel: consistencyLevel.optional(),
    ...paging,
  }),
  partitionTool("ListPolicyAttachments", "POST", `${ROOT}/policy/attachment${DP}`, "Lists objects a policy is attached to.", {
    PolicyReference: objectReference,
    ...paging,
  }),
  plainTool("ListPublishedSchemaArns", "POST", `${ROOT}/schema/published`, "Lists ARNs of published schemas.", {
    SchemaArn: arn.optional(),
    ...paging,
  }),
  plainTool("ListTagsForResource", "POST", `${ROOT}/tags`, "Lists tags of a resource.", {
    ResourceArn: arn,
    ...paging,
  }),
  partitionTool("ListTypedLinkFacetAttributes", "POST", `${ROOT}/typedlink/facet/attributes${DP}`, "Lists attributes of a typed link facet.", {
    Name: z.string().min(1),
    ...paging,
  }),
  partitionTool("ListTypedLinkFacetNames", "POST", `${ROOT}/typedlink/facet/list${DP}`, "Lists typed link facet names.", {
    ...paging,
  }),
  partitionTool("LookupPolicy", "POST", `${ROOT}/policy/lookup${DP}`, "Lists policies from the directory root to an object.", {
    ObjectReference: objectReference,
    ...paging,
  }),
  partitionTool("PublishSchema", "PUT", `${ROOT}/schema/publish${DP}`, "Publishes a development schema.", {
    Version: z.string().min(1).max(10),
    MinorVersion: z.string().min(1).max(10).optional(),
    Name: z.string().min(1).max(32).optional(),
  }),
  partitionTool("RemoveFacetFromObject", "PUT", `${ROOT}/object/facets/delete${DP}`, "Removes a facet from an object.", {
    SchemaFacet: schemaFacet,
    ObjectReference: objectReference,
  }),
  plainTool("TagResource", "PUT", `${ROOT}/tags/add`, "Adds tags to a resource.", {
    ResourceArn: arn,
    Tags: z.array(tag).min(1),
  }),
  plainTool("UntagResource", "PUT", `${ROOT}/tags/remove`, "Removes tags from a resource.", {
    ResourceArn: arn,
    TagKeys: z.array(z.string().min(1)).min(1),
  }),
  partitionTool("UpdateLinkAttributes", "POST", `${ROOT}/typedlink/attributes/update${DP}`, "Updates typed link attributes.", {
    TypedLinkSpecifier: typedLinkSpecifier,
    AttributeUpdates: z.array(linkAttributeUpdate).min(1),
  }),
  partitionTool("UpdateObjectAttributes", "PUT", `${ROOT}/object/update${DP}`, "Updates object attributes.", {
    ObjectReference: objectReference,
    AttributeUpdates: z.array(objectAttributeUpdate).min(1),
  }),
  partitionTool("UpdateSchema", "PUT", `${ROOT}/schema/update${DP}`, "Renames a development schema.", {
    Name: z.string().min(1).max(32),
  }),
  partitionTool("UpdateTypedLinkFacet", "PUT", `${ROOT}/typedlink/facet${DP}`, "Updates a typed link facet.", {
    Name: z.string().min(1),
    AttributeUpdates: z.array(z.record(z.string(), z.unknown())).min(1),
    IdentityAttributeOrder: z.array(z.string()).min(1),
  }),
  plainTool("UpgradeAppliedSchema", "PUT", `${ROOT}/schema/upgradeapplied`, "Upgrades a directory in place to a minor schema version.", {
    PublishedSchemaArn: arn,
    DirectoryArn: arn,
    DryRun: z.boolean().optional(),
  }),
  plainTool("UpgradePublishedSchema", "PUT", `${ROOT}/schema/upgradepublished`, "Upgrades a published schema to a new minor version.", {
    DevelopmentSchemaArn: arn,
    PublishedSchemaArn: arn,
    MinorVersion: z.string().min(1).max(10),
    DryRun: z.boolean().optional(),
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
  client?: CloudDirectoryClient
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
