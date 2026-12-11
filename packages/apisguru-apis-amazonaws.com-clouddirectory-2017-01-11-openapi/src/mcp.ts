/**
 * Semantic MCP server for Amazon Cloud Directory (2017-01-11).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 *
 * Hostile input is neutralised before a handler runs: tool input is size and
 * depth bounded, prototype-polluting keys are stripped, unknown fields are
 * dropped by the object schemas, and a schema failure is reported without
 * echoing the offending value.
 */
import { z } from "zod";
import { CloudDirectoryClient } from "./client";
import { boundedJsonSchema, safeTokenSchema } from "./guards";
import { API_PREFIX } from "./routes";
import { assertInputLimits, stripUnsafeKeys } from "./safety";
import type {
  ConsistencyLevel,
  DirectoryConsistencyRequestOptions,
  JsonObject,
} from "./types";

const arnSchema = safeTokenSchema(
  2048,
  "Amazon Resource Name, e.g. arn:aws:clouddirectory:us-east-1:123456789012:directory/Ab1Cd."
);

const nameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("Facet or schema name.");

const selectorSchema = safeTokenSchema(
  2048,
  "Object selector: an object identifier wrapped in double quotes, a /path, or a #batch reference."
);

const objectReferenceSchema = z
  .object({ Selector: selectorSchema.optional() })
  .describe("The reference that identifies an object.");

const schemaFacetSchema = z
  .object({ SchemaArn: arnSchema.optional(), FacetName: nameSchema.optional() })
  .describe("A facet identified by schema ARN and facet name.");

const typedAttributeValueSchema = z
  .object({
    StringValue: z.string().optional(),
    BinaryValue: z.string().optional(),
    BooleanValue: z.boolean().optional(),
    NumberValue: z.string().optional(),
    DatetimeValue: z.string().optional(),
  })
  .describe("A typed attribute value; exactly one member is populated.");

const attributeKeySchema = z
  .object({ SchemaArn: arnSchema, FacetName: nameSchema, Name: z.string().min(1) })
  .describe("Fully qualified attribute key.");

const attributeKeyAndValueSchema = z
  .object({ Key: attributeKeySchema, Value: typedAttributeValueSchema })
  .describe("An attribute key paired with its value.");

const attributeNameSchema = z.string().min(1).max(64).describe("Attribute name.");

const attributeNameAndValueSchema = z
  .object({ AttributeName: attributeNameSchema, Value: typedAttributeValueSchema })
  .describe("A typed link attribute name paired with its value.");

const typedLinkFacetNameSchema = z
  .object({ SchemaArn: arnSchema, TypedLinkName: nameSchema })
  .describe("Identifies a typed link facet.");

const identityAttributeValuesSchema = z.array(attributeNameAndValueSchema).max(64);

const typedLinkSpecifierSchema = z
  .object({
    TypedLinkFacet: typedLinkFacetNameSchema,
    SourceObjectReference: objectReferenceSchema,
    TargetObjectReference: objectReferenceSchema,
    IdentityAttributeValues: identityAttributeValuesSchema,
  })
  .describe("Uniquely identifies a typed link.");

const nextTokenSchema = z
  .string()
  .max(1024)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .describe("Maximum number of items to return in one page.");

const consistencyLevelSchema = z
  .enum(["SERIALIZABLE", "EVENTUAL"])
  .describe("Consistency level for the read.");

const directoryArnSchema = arnSchema.describe(
  "ARN of the directory the operation targets; sent as the x-amz-data-partition header."
);

const tagSchema = z
  .object({ Key: z.string().min(1).max(128), Value: z.string().max(256) })
  .describe("A key-value tag.");

const attributeUpdateSchema = z
  .object({
    AttributeKey: attributeKeySchema,
    AttributeAction: z.enum(["CREATE_OR_UPDATE", "DELETE"]),
  })
  .describe("One attribute update: the key and the action to apply.");

const rangeSchema = z
  .object({
    StartMode: z.enum(["INCLUSIVE", "EXCLUSIVE"]).optional(),
    StartValue: typedAttributeValueSchema.optional(),
    EndMode: z.enum(["INCLUSIVE", "EXCLUSIVE"]).optional(),
    EndValue: typedAttributeValueSchema.optional(),
  })
  .describe("Range of attribute values to match.");

const typedLinkAttributeRangeSchema = z
  .object({ AttributeName: attributeNameSchema, Range: rangeSchema })
  .describe("A range filter for one typed link attribute.");

const objectAttributeRangeSchema = z
  .object({ AttributeKey: attributeKeySchema, Range: rangeSchema })
  .describe("A range filter for one indexed attribute.");

const typedLinkFacetAttributeUpdateSchema = z
  .object({
    Attribute: z.object({ Name: attributeNameSchema }).describe("The typed link attribute."),
    Action: z.enum(["CREATE_OR_UPDATE", "DELETE"]),
  })
  .describe("One typed link facet attribute update.");

const facetAttributeUpdateSchema = z
  .object({
    Attribute: z
      .object({
        Name: attributeNameSchema,
        AttributeDefinition: z.object({}).optional(),
      })
      .describe("The facet attribute and its optional definition."),
    Action: z.enum(["CREATE_OR_UPDATE", "DELETE"]),
  })
  .describe("One facet attribute update.");

const jsonDocumentSchema = boundedJsonSchema("A bounded JSON document.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudDirectoryClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CloudDirectoryClient) => Promise<unknown>;
}

let sharedClient: CloudDirectoryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudDirectoryClient {
  if (sharedClient === null) {
    sharedClient = new CloudDirectoryClient();
  }
  return sharedClient;
}

/**
 * Validates raw tool input.
 *
 * The input is first bounded and stripped of prototype-polluting keys, then
 * parsed. A failure reports only the issue path and message, never the
 * offending value, so a secret in the input cannot leak through the error.
 */
function validateInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  assertInputLimits(input);
  const clean = stripUnsafeKeys(input);
  const parsed = schema.safeParse(clean);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue === undefined ? "input" : issue.path.join(".") || "input";
    const why = issue === undefined ? "is invalid" : issue.message;
    throw new z.ZodError([
      {
        code: z.ZodIssueCode.custom,
        path: issue === undefined ? [] : issue.path,
        message: `${where} ${why}`,
      },
    ]);
  }
  return parsed.data as z.infer<S>;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: CloudDirectoryClient): Promise<unknown> => {
      const parsed = validateInput(spec.inputSchema, input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function consistencyOptions(
  directoryArn: string,
  consistencyLevel: ConsistencyLevel | undefined
): DirectoryConsistencyRequestOptions {
  const options: DirectoryConsistencyRequestOptions = { directoryArn };
  if (consistencyLevel !== undefined) {
    options.consistencyLevel = consistencyLevel;
  }
  return options;
}

function facetSchema() {
  return z
    .object({
      Name: nameSchema.describe("The typed link facet name."),
      Attributes: z
        .array(z.object({}).describe("One typed link attribute definition."))
        .max(256)
        .describe("Typed link attribute definitions."),
      IdentityAttributeOrder: z
        .array(attributeNameSchema)
        .max(256)
        .describe("Identity attributes in order of significance."),
    })
    .describe("Defines the typed links structure and its attributes.");
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddFacetToObject",
    description: "Adds a new facet to an object in an Amazon Cloud Directory directory.",
    method: "PUT",
    path: `${API_PREFIX}/object/facets#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      SchemaFacet: schemaFacetSchema,
      ObjectAttributeList: z.array(attributeKeyAndValueSchema).max(256).optional(),
      ObjectReference: objectReferenceSchema,
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.addFacetToObject(body, { directoryArn }),
  }),
  defineTool({
    name: "ApplySchema",
    description: "Copies a published schema into a directory with the same name and version.",
    method: "PUT",
    path: `${API_PREFIX}/schema/apply#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      PublishedSchemaArn: arnSchema.describe("Published schema ARN to copy."),
    }),
    handler: ({ directoryArn, ...body }, client) => client.applySchema(body, { directoryArn }),
  }),
  defineTool({
    name: "AttachObject",
    description: "Attaches an existing object to another object.",
    method: "PUT",
    path: `${API_PREFIX}/object/attach#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      ParentReference: objectReferenceSchema,
      ChildReference: objectReferenceSchema,
      LinkName: z.string().min(1).max(64).describe("Link name of the child under the parent."),
    }),
    handler: ({ directoryArn, ...body }, client) => client.attachObject(body, { directoryArn }),
  }),
  defineTool({
    name: "AttachPolicy",
    description: "Attaches a policy object to a regular object.",
    method: "PUT",
    path: `${API_PREFIX}/policy/attach#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      PolicyReference: objectReferenceSchema,
      ObjectReference: objectReferenceSchema,
    }),
    handler: ({ directoryArn, ...body }, client) => client.attachPolicy(body, { directoryArn }),
  }),
  defineTool({
    name: "AttachToIndex",
    description: "Attaches the specified object to the specified index.",
    method: "PUT",
    path: `${API_PREFIX}/index/attach#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      IndexReference: objectReferenceSchema,
      TargetReference: objectReferenceSchema,
    }),
    handler: ({ directoryArn, ...body }, client) => client.attachToIndex(body, { directoryArn }),
  }),
  defineTool({
    name: "AttachTypedLink",
    description: "Attaches a typed link to a specified source and target object.",
    method: "PUT",
    path: `${API_PREFIX}/typedlink/attach#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      SourceObjectReference: objectReferenceSchema,
      TargetObjectReference: objectReferenceSchema,
      TypedLinkFacet: typedLinkFacetNameSchema,
      Attributes: z.array(attributeNameAndValueSchema).max(256),
    }),
    handler: ({ directoryArn, ...body }, client) => client.attachTypedLink(body, { directoryArn }),
  }),
  defineTool({
    name: "BatchRead",
    description: "Performs all the read operations in a batch.",
    method: "POST",
    path: `${API_PREFIX}/batchread#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      consistencyLevel: consistencyLevelSchema.optional(),
      Operations: z
        .array(z.record(z.string(), z.unknown()))
        .max(64)
        .describe("Batch read operations."),
    }),
    handler: ({ directoryArn, consistencyLevel, ...body }, client) =>
      client.batchRead(body, consistencyOptions(directoryArn, consistencyLevel)),
  }),
  defineTool({
    name: "BatchWrite",
    description: "Performs all the write operations in a batch; either all succeed or none.",
    method: "PUT",
    path: `${API_PREFIX}/batchwrite#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      Operations: z
        .array(z.record(z.string(), z.unknown()))
        .max(64)
        .describe("Batch write operations."),
    }),
    handler: ({ directoryArn, ...body }, client) => client.batchWrite(body, { directoryArn }),
  }),
  defineTool({
    name: "CreateDirectory",
    description: "Creates a directory by copying the published schema into it.",
    method: "PUT",
    path: `${API_PREFIX}/directory/create#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("ARN of the published schema to copy."),
      Name: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[a-zA-Z0-9._-]+$/)
        .describe("Directory name, unique per account and region."),
    }),
    handler: ({ directoryArn, ...body }, client) => client.createDirectory(body, { directoryArn }),
  }),
  defineTool({
    name: "CreateFacet",
    description: "Creates a new facet in a schema.",
    method: "PUT",
    path: `${API_PREFIX}/facet/create#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("Schema ARN in which the facet is created."),
      Name: nameSchema,
      Attributes: z.array(z.record(z.string(), z.unknown())).max(256).optional(),
      ObjectType: z.enum(["NODE", "LEAF_NODE", "POLICY", "INDEX"]).optional(),
      FacetStyle: z.enum(["STATIC", "DYNAMIC"]).optional(),
    }),
    handler: ({ directoryArn, ...body }, client) => client.createFacet(body, { directoryArn }),
  }),
  defineTool({
    name: "CreateIndex",
    description: "Creates an index object.",
    method: "PUT",
    path: `${API_PREFIX}/index#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      OrderedIndexedAttributeList: z.array(attributeKeySchema).min(1).max(256),
      IsUnique: z.boolean().describe("Whether indexed values are unique."),
      ParentReference: objectReferenceSchema.optional(),
      LinkName: z.string().min(1).max(64).optional(),
    }),
    handler: ({ directoryArn, ...body }, client) => client.createIndex(body, { directoryArn }),
  }),
  defineTool({
    name: "CreateObject",
    description: "Creates an object in a directory and optionally attaches it to a parent.",
    method: "PUT",
    path: `${API_PREFIX}/object#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      SchemaFacets: z.array(schemaFacetSchema).min(1).max(256),
      ObjectAttributeList: z.array(attributeKeyAndValueSchema).max(256).optional(),
      ParentReference: objectReferenceSchema.optional(),
      LinkName: z.string().min(1).max(64).optional(),
    }),
    handler: ({ directoryArn, ...body }, client) => client.createObject(body, { directoryArn }),
  }),
  defineTool({
    name: "CreateSchema",
    description: "Creates a new schema in a development state.",
    method: "PUT",
    path: `${API_PREFIX}/schema/create`,
    inputSchema: z.object({
      Name: z
        .string()
        .min(1)
        .max(32)
        .regex(/^[a-zA-Z0-9._-]+$/)
        .describe("Schema name, unique per account and region."),
    }),
    handler: (body, client) => client.createSchema(body),
  }),
  defineTool({
    name: "CreateTypedLinkFacet",
    description: "Creates a typed link facet.",
    method: "PUT",
    path: `${API_PREFIX}/typedlink/facet/create#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("Schema ARN that owns the typed link facet."),
      Facet: facetSchema(),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.createTypedLinkFacet(body, { directoryArn }),
  }),
  defineTool({
    name: "DeleteDirectory",
    description: "Deletes a directory. Only disabled directories can be deleted.",
    method: "PUT",
    path: `${API_PREFIX}/directory#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("ARN of the directory to delete."),
    }),
    handler: ({ directoryArn }, client) => client.deleteDirectory({}, { directoryArn }),
  }),
  defineTool({
    name: "DeleteFacet",
    description: "Deletes a given facet from a development schema.",
    method: "PUT",
    path: `${API_PREFIX}/facet/delete#x-amz-data-partition`,
    inputSchema: z.object({ directoryArn: directoryArnSchema, Name: nameSchema }),
    handler: ({ directoryArn, ...body }, client) => client.deleteFacet(body, { directoryArn }),
  }),
  defineTool({
    name: "DeleteObject",
    description: "Deletes an object and its associated attributes.",
    method: "PUT",
    path: `${API_PREFIX}/object/delete#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      ObjectReference: objectReferenceSchema,
    }),
    handler: ({ directoryArn, ...body }, client) => client.deleteObject(body, { directoryArn }),
  }),
  defineTool({
    name: "DeleteSchema",
    description: "Deletes a given development or published schema.",
    method: "PUT",
    path: `${API_PREFIX}/schema#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("ARN of the schema to delete."),
    }),
    handler: ({ directoryArn }, client) => client.deleteSchema({}, { directoryArn }),
  }),
  defineTool({
    name: "DeleteTypedLinkFacet",
    description: "Deletes a typed link facet.",
    method: "PUT",
    path: `${API_PREFIX}/typedlink/facet/delete#x-amz-data-partition`,
    inputSchema: z.object({ directoryArn: directoryArnSchema, Name: nameSchema }),
    handler: ({ directoryArn, ...body }, client) =>
      client.deleteTypedLinkFacet(body, { directoryArn }),
  }),
  defineTool({
    name: "DetachFromIndex",
    description: "Detaches the specified object from the specified index.",
    method: "PUT",
    path: `${API_PREFIX}/index/detach#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      IndexReference: objectReferenceSchema,
      TargetReference: objectReferenceSchema,
    }),
    handler: ({ directoryArn, ...body }, client) => client.detachFromIndex(body, { directoryArn }),
  }),
  defineTool({
    name: "DetachObject",
    description: "Detaches a given object from the parent object.",
    method: "PUT",
    path: `${API_PREFIX}/object/detach#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      ParentReference: objectReferenceSchema,
      LinkName: z.string().min(1).max(64),
    }),
    handler: ({ directoryArn, ...body }, client) => client.detachObject(body, { directoryArn }),
  }),
  defineTool({
    name: "DetachPolicy",
    description: "Detaches a policy from an object.",
    method: "PUT",
    path: `${API_PREFIX}/policy/detach#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      PolicyReference: objectReferenceSchema,
      ObjectReference: objectReferenceSchema,
    }),
    handler: ({ directoryArn, ...body }, client) => client.detachPolicy(body, { directoryArn }),
  }),
  defineTool({
    name: "DetachTypedLink",
    description: "Detaches a typed link from a specified source and target object.",
    method: "PUT",
    path: `${API_PREFIX}/typedlink/detach#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      TypedLinkSpecifier: typedLinkSpecifierSchema,
    }),
    handler: ({ directoryArn, ...body }, client) => client.detachTypedLink(body, { directoryArn }),
  }),
  defineTool({
    name: "DisableDirectory",
    description: "Disables the specified directory.",
    method: "PUT",
    path: `${API_PREFIX}/directory/disable#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("ARN of the directory to disable."),
    }),
    handler: ({ directoryArn }, client) => client.disableDirectory({}, { directoryArn }),
  }),
  defineTool({
    name: "EnableDirectory",
    description: "Enables the specified directory.",
    method: "PUT",
    path: `${API_PREFIX}/directory/enable#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("ARN of the directory to enable."),
    }),
    handler: ({ directoryArn }, client) => client.enableDirectory({}, { directoryArn }),
  }),
  defineTool({
    name: "GetAppliedSchemaVersion",
    description: "Returns the current applied schema version ARN, including minor version.",
    method: "POST",
    path: `${API_PREFIX}/schema/getappliedschema`,
    inputSchema: z.object({ SchemaArn: arnSchema.describe("ARN of the applied schema.") }),
    handler: (body, client) => client.getAppliedSchemaVersion(body),
  }),
  defineTool({
    name: "GetDirectory",
    description: "Retrieves metadata about a directory.",
    method: "POST",
    path: `${API_PREFIX}/directory/get#x-amz-data-partition`,
    inputSchema: z.object({ directoryArn: directoryArnSchema }),
    handler: ({ directoryArn }, client) => client.getDirectory({}, { directoryArn }),
  }),
  defineTool({
    name: "GetFacet",
    description: "Gets details of a facet such as its name, attributes, rules or object type.",
    method: "POST",
    path: `${API_PREFIX}/facet#x-amz-data-partition`,
    inputSchema: z.object({ directoryArn: directoryArnSchema, Name: nameSchema }),
    handler: ({ directoryArn, ...body }, client) => client.getFacet(body, { directoryArn }),
  }),
  defineTool({
    name: "UpdateFacet",
    description: "Adds, updates or deletes attributes, rules or object types of a facet.",
    method: "PUT",
    path: `${API_PREFIX}/facet#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      Name: nameSchema,
      AttributeUpdates: z.array(facetAttributeUpdateSchema).max(256).optional(),
      ObjectType: z.enum(["NODE", "LEAF_NODE", "POLICY", "INDEX"]).optional(),
    }),
    handler: ({ directoryArn, ...body }, client) => client.updateFacet(body, { directoryArn }),
  }),
  defineTool({
    name: "GetLinkAttributes",
    description: "Retrieves attributes that are associated with a typed link.",
    method: "POST",
    path: `${API_PREFIX}/typedlink/attributes/get#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      TypedLinkSpecifier: typedLinkSpecifierSchema,
      AttributeNames: z.array(attributeNameSchema).min(1).max(256),
      ConsistencyLevel: consistencyLevelSchema.optional(),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.getLinkAttributes(body, { directoryArn }),
  }),
  defineTool({
    name: "GetObjectAttributes",
    description: "Retrieves attributes within a facet that are associated with an object.",
    method: "POST",
    path: `${API_PREFIX}/object/attributes/get#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      consistencyLevel: consistencyLevelSchema.optional(),
      ObjectReference: objectReferenceSchema,
      SchemaFacet: schemaFacetSchema,
      AttributeNames: z.array(attributeNameSchema).min(1).max(256),
    }),
    handler: ({ directoryArn, consistencyLevel, ...body }, client) =>
      client.getObjectAttributes(body, consistencyOptions(directoryArn, consistencyLevel)),
  }),
  defineTool({
    name: "GetObjectInformation",
    description: "Retrieves metadata about an object.",
    method: "POST",
    path: `${API_PREFIX}/object/information#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      consistencyLevel: consistencyLevelSchema.optional(),
      ObjectReference: objectReferenceSchema,
    }),
    handler: ({ directoryArn, consistencyLevel, ...body }, client) =>
      client.getObjectInformation(body, consistencyOptions(directoryArn, consistencyLevel)),
  }),
  defineTool({
    name: "GetSchemaAsJson",
    description: "Retrieves a JSON representation of the schema.",
    method: "POST",
    path: `${API_PREFIX}/schema/json#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("ARN of the schema to retrieve."),
    }),
    handler: ({ directoryArn }, client) => client.getSchemaAsJson({}, { directoryArn }),
  }),
  defineTool({
    name: "PutSchemaFromJson",
    description: "Updates a development schema using a JSON upload.",
    method: "PUT",
    path: `${API_PREFIX}/schema/json#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("ARN of the schema to update."),
      Document: jsonDocumentSchema.describe("The replacement JSON schema."),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.putSchemaFromJson(body, { directoryArn }),
  }),
  defineTool({
    name: "GetTypedLinkFacetInformation",
    description: "Returns the identity attribute order for a typed link facet.",
    method: "POST",
    path: `${API_PREFIX}/typedlink/facet/get#x-amz-data-partition`,
    inputSchema: z.object({ directoryArn: directoryArnSchema, Name: nameSchema }),
    handler: ({ directoryArn, ...body }, client) =>
      client.getTypedLinkFacetInformation(body, { directoryArn }),
  }),
  defineTool({
    name: "ListAppliedSchemaArns",
    description: "Lists schema major versions applied to a directory.",
    method: "POST",
    path: `${API_PREFIX}/schema/applied`,
    inputSchema: z.object({
      DirectoryArn: arnSchema.describe("ARN of the directory being listed."),
      SchemaArn: arnSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (body, client) => client.listAppliedSchemaArns(body),
  }),
  defineTool({
    name: "ListAttachedIndices",
    description: "Lists indices attached to the specified object.",
    method: "POST",
    path: `${API_PREFIX}/object/indices#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      consistencyLevel: consistencyLevelSchema.optional(),
      TargetReference: objectReferenceSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: ({ directoryArn, consistencyLevel, ...body }, client) =>
      client.listAttachedIndices(body, consistencyOptions(directoryArn, consistencyLevel)),
  }),
  defineTool({
    name: "ListDevelopmentSchemaArns",
    description: "Retrieves each ARN of schemas in the development state.",
    method: "POST",
    path: `${API_PREFIX}/schema/development`,
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (body, client) => client.listDevelopmentSchemaArns(body),
  }),
  defineTool({
    name: "ListDirectories",
    description: "Lists directories created within an account.",
    method: "POST",
    path: `${API_PREFIX}/directory/list`,
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      state: z.enum(["ENABLED", "DISABLED", "DELETED"]).optional(),
    }),
    handler: (body, client) => client.listDirectories(body),
  }),
  defineTool({
    name: "ListFacetAttributes",
    description: "Retrieves attributes attached to the facet.",
    method: "POST",
    path: `${API_PREFIX}/facet/attributes#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      Name: nameSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.listFacetAttributes(body, { directoryArn }),
  }),
  defineTool({
    name: "ListFacetNames",
    description: "Retrieves the names of facets that exist in a schema.",
    method: "POST",
    path: `${API_PREFIX}/facet/list#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: ({ directoryArn, ...body }, client) => client.listFacetNames(body, { directoryArn }),
  }),
  defineTool({
    name: "ListIncomingTypedLinks",
    description: "Returns incoming typed link specifiers for an object, with optional filters.",
    method: "POST",
    path: `${API_PREFIX}/typedlink/incoming#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      ObjectReference: objectReferenceSchema,
      FilterAttributeRanges: z.array(typedLinkAttributeRangeSchema).max(64).optional(),
      FilterTypedLink: typedLinkFacetNameSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      ConsistencyLevel: consistencyLevelSchema.optional(),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.listIncomingTypedLinks(body, { directoryArn }),
  }),
  defineTool({
    name: "ListIndex",
    description: "Lists objects attached to the specified index.",
    method: "POST",
    path: `${API_PREFIX}/index/targets#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      consistencyLevel: consistencyLevelSchema.optional(),
      RangesOnIndexedValues: z.array(objectAttributeRangeSchema).max(64).optional(),
      IndexReference: objectReferenceSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: ({ directoryArn, consistencyLevel, ...body }, client) =>
      client.listIndex(body, consistencyOptions(directoryArn, consistencyLevel)),
  }),
  defineTool({
    name: "ListManagedSchemaArns",
    description: "Lists the major version families of each managed schema.",
    method: "POST",
    path: `${API_PREFIX}/schema/managed`,
    inputSchema: z.object({
      SchemaArn: arnSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (body, client) => client.listManagedSchemaArns(body),
  }),
  defineTool({
    name: "ListObjectAttributes",
    description: "Lists all attributes that are associated with an object.",
    method: "POST",
    path: `${API_PREFIX}/object/attributes#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      consistencyLevel: consistencyLevelSchema.optional(),
      ObjectReference: objectReferenceSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      FacetFilter: schemaFacetSchema.optional(),
    }),
    handler: ({ directoryArn, consistencyLevel, ...body }, client) =>
      client.listObjectAttributes(body, consistencyOptions(directoryArn, consistencyLevel)),
  }),
  defineTool({
    name: "ListObjectChildren",
    description: "Returns a paginated list of child objects of a given object.",
    method: "POST",
    path: `${API_PREFIX}/object/children#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      consistencyLevel: consistencyLevelSchema.optional(),
      ObjectReference: objectReferenceSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: ({ directoryArn, consistencyLevel, ...body }, client) =>
      client.listObjectChildren(body, consistencyOptions(directoryArn, consistencyLevel)),
  }),
  defineTool({
    name: "ListObjectParentPaths",
    description: "Retrieves all available parent paths for any object type.",
    method: "POST",
    path: `${API_PREFIX}/object/parentpaths#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      ObjectReference: objectReferenceSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.listObjectParentPaths(body, { directoryArn }),
  }),
  defineTool({
    name: "ListObjectParents",
    description: "Lists parent objects that are associated with a given object.",
    method: "POST",
    path: `${API_PREFIX}/object/parent#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      consistencyLevel: consistencyLevelSchema.optional(),
      ObjectReference: objectReferenceSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      IncludeAllLinksToEachParent: z.boolean().optional(),
    }),
    handler: ({ directoryArn, consistencyLevel, ...body }, client) =>
      client.listObjectParents(body, consistencyOptions(directoryArn, consistencyLevel)),
  }),
  defineTool({
    name: "ListObjectPolicies",
    description: "Returns policies attached to an object in pagination fashion.",
    method: "POST",
    path: `${API_PREFIX}/object/policy#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      consistencyLevel: consistencyLevelSchema.optional(),
      ObjectReference: objectReferenceSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: ({ directoryArn, consistencyLevel, ...body }, client) =>
      client.listObjectPolicies(body, consistencyOptions(directoryArn, consistencyLevel)),
  }),
  defineTool({
    name: "ListOutgoingTypedLinks",
    description: "Returns outgoing typed link specifiers for an object, with optional filters.",
    method: "POST",
    path: `${API_PREFIX}/typedlink/outgoing#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      ObjectReference: objectReferenceSchema,
      FilterAttributeRanges: z.array(typedLinkAttributeRangeSchema).max(64).optional(),
      FilterTypedLink: typedLinkFacetNameSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      ConsistencyLevel: consistencyLevelSchema.optional(),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.listOutgoingTypedLinks(body, { directoryArn }),
  }),
  defineTool({
    name: "ListPolicyAttachments",
    description: "Returns all object identifiers to which a given policy is attached.",
    method: "POST",
    path: `${API_PREFIX}/policy/attachment#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      consistencyLevel: consistencyLevelSchema.optional(),
      PolicyReference: objectReferenceSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: ({ directoryArn, consistencyLevel, ...body }, client) =>
      client.listPolicyAttachments(body, consistencyOptions(directoryArn, consistencyLevel)),
  }),
  defineTool({
    name: "ListPublishedSchemaArns",
    description: "Lists the major version families of each published schema.",
    method: "POST",
    path: `${API_PREFIX}/schema/published`,
    inputSchema: z.object({
      SchemaArn: arnSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (body, client) => client.listPublishedSchemaArns(body),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns tags for a resource; tagging is supported for directories.",
    method: "POST",
    path: `${API_PREFIX}/tags`,
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("ARN of the resource to list tags for."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(50).optional(),
    }),
    handler: (body, client) => client.listTagsForResource(body),
  }),
  defineTool({
    name: "ListTypedLinkFacetAttributes",
    description: "Returns attribute definitions for a particular typed link facet.",
    method: "POST",
    path: `${API_PREFIX}/typedlink/facet/attributes#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      Name: nameSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.listTypedLinkFacetAttributes(body, { directoryArn }),
  }),
  defineTool({
    name: "ListTypedLinkFacetNames",
    description: "Returns typed link facet names for a particular schema.",
    method: "POST",
    path: `${API_PREFIX}/typedlink/facet/list#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.listTypedLinkFacetNames(body, { directoryArn }),
  }),
  defineTool({
    name: "LookupPolicy",
    description: "Lists all policies from the directory root to the specified object.",
    method: "POST",
    path: `${API_PREFIX}/policy/lookup#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      ObjectReference: objectReferenceSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: ({ directoryArn, ...body }, client) => client.lookupPolicy(body, { directoryArn }),
  }),
  defineTool({
    name: "PublishSchema",
    description: "Publishes a development schema with a major version and optional minor version.",
    method: "PUT",
    path: `${API_PREFIX}/schema/publish#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("ARN of the development schema."),
      Version: z.string().min(1).max(10).describe("Major version to publish under."),
      MinorVersion: z.string().min(1).max(10).optional(),
      Name: z.string().min(1).max(32).optional(),
    }),
    handler: ({ directoryArn, ...body }, client) => client.publishSchema(body, { directoryArn }),
  }),
  defineTool({
    name: "RemoveFacetFromObject",
    description: "Removes the specified facet from the specified object.",
    method: "PUT",
    path: `${API_PREFIX}/object/facets/delete#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      SchemaFacet: schemaFacetSchema,
      ObjectReference: objectReferenceSchema,
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.removeFacetFromObject(body, { directoryArn }),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a directory resource.",
    method: "PUT",
    path: `${API_PREFIX}/tags/add`,
    inputSchema: z.object({
      ResourceArn: arnSchema,
      Tags: z.array(tagSchema).min(1).max(50),
    }),
    handler: (body, client) => client.tagResource(body),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a directory resource.",
    method: "PUT",
    path: `${API_PREFIX}/tags/remove`,
    inputSchema: z.object({
      ResourceArn: arnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).min(1).max(50),
    }),
    handler: (body, client) => client.untagResource(body),
  }),
  defineTool({
    name: "UpdateLinkAttributes",
    description: "Updates a given typed link's attributes.",
    method: "POST",
    path: `${API_PREFIX}/typedlink/attributes/update#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      TypedLinkSpecifier: typedLinkSpecifierSchema,
      AttributeUpdates: z.array(attributeUpdateSchema).min(1).max(256),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.updateLinkAttributes(body, { directoryArn }),
  }),
  defineTool({
    name: "UpdateObjectAttributes",
    description: "Updates a given object's attributes.",
    method: "PUT",
    path: `${API_PREFIX}/object/update#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      ObjectReference: objectReferenceSchema,
      AttributeUpdates: z.array(attributeUpdateSchema).min(1).max(256),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.updateObjectAttributes(body, { directoryArn }),
  }),
  defineTool({
    name: "UpdateSchema",
    description: "Updates the schema name with a new name.",
    method: "PUT",
    path: `${API_PREFIX}/schema/update#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema.describe("ARN of the development schema."),
      Name: z.string().min(1).max(32).regex(/^[a-zA-Z0-9._-]+$/),
    }),
    handler: ({ directoryArn, ...body }, client) => client.updateSchema(body, { directoryArn }),
  }),
  defineTool({
    name: "UpdateTypedLinkFacet",
    description: "Updates a typed link facet.",
    method: "PUT",
    path: `${API_PREFIX}/typedlink/facet#x-amz-data-partition`,
    inputSchema: z.object({
      directoryArn: directoryArnSchema,
      Name: nameSchema,
      AttributeUpdates: z.array(typedLinkFacetAttributeUpdateSchema).max(256),
      IdentityAttributeOrder: z.array(attributeNameSchema).max(256),
    }),
    handler: ({ directoryArn, ...body }, client) =>
      client.updateTypedLinkFacet(body, { directoryArn }),
  }),
  defineTool({
    name: "UpgradeAppliedSchema",
    description: "Upgrades a single directory in-place to a published schema revision.",
    method: "PUT",
    path: `${API_PREFIX}/schema/upgradeapplied`,
    inputSchema: z.object({
      PublishedSchemaArn: arnSchema.describe("Revision of the published schema."),
      DirectoryArn: arnSchema.describe("ARN of the directory to upgrade."),
      DryRun: z.boolean().optional(),
    }),
    handler: (body, client) => client.upgradeAppliedSchema(body),
  }),
  defineTool({
    name: "UpgradePublishedSchema",
    description: "Upgrades a published schema under a new minor version revision.",
    method: "PUT",
    path: `${API_PREFIX}/schema/upgradepublished`,
    inputSchema: z.object({
      DevelopmentSchemaArn: arnSchema,
      PublishedSchemaArn: arnSchema,
      MinorVersion: z.string().min(1).max(10),
      DryRun: z.boolean().optional(),
    }),
    handler: (body, client) => client.upgradePublishedSchema(body),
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
