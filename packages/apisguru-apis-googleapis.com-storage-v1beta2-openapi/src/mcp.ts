/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Storage JSON API v1beta2.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link StorageClient}.
 *
 * Handlers destructure path parameters and request bodies out of the validated
 * input and forward the remainder as query options, so nothing leaks into the
 * query string.
 */
import { z } from "zod";
import { StorageClient } from "./client";

/** A single MCP tool exposing one storage operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: StorageClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: StorageClient) => Promise<unknown>;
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
    handler: (args: unknown, client: StorageClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const bucketName = z.string().min(1).max(1024).describe("Name of a bucket");
const objectName = z.string().min(1).max(2048).describe("Name of an object");
const entity = z
  .string()
  .min(1)
  .max(1024)
  .describe(
    "Entity holding the permission: user-userId, user-email, group-groupId, group-email, domain-domain, allUsers or allAuthenticatedUsers"
  );

const project = z.string().min(1).describe("A valid API project identifier");
const projection = z.enum(["full", "noAcl"]).describe("Set of properties to return");
const maxResults = z.number().int().min(0).describe("Maximum number of items to return");
const pageToken = z.string().describe("A previously-returned page token");
const generation = z.string().describe("If present, selects a specific revision of this object");
const ifMetagenerationMatch = z.string().describe("Conditional on the metageneration matching this value");
const ifMetagenerationNotMatch = z.string().describe("Conditional on the metageneration not matching this value");
const ifGenerationMatch = z.string().describe("Conditional on the object generation matching this value");
const ifGenerationNotMatch = z.string().describe("Conditional on the object generation not matching this value");
const sourceGeneration = z.string().describe("Specific revision of the source object to copy");
const ifSourceGenerationMatch = z.string().describe("Conditional on the source generation matching this value");
const ifSourceGenerationNotMatch = z
  .string()
  .describe("Conditional on the source generation not matching this value");
const ifSourceMetagenerationMatch = z
  .string()
  .describe("Conditional on the source metageneration matching this value");
const ifSourceMetagenerationNotMatch = z
  .string()
  .describe("Conditional on the source metageneration not matching this value");

const standardQuery = {
  alt: z.literal("json").optional().describe("Data format for the response"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key identifying your project"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Opaque string representing a user for quota purposes"),
  userIp: z.string().optional().describe("Deprecated, use quotaUser instead"),
};

const listQuery = {
  ...standardQuery,
  maxResults: maxResults.optional(),
  pageToken: pageToken.optional(),
  projection: projection.optional(),
};

const objectListQuery = {
  ...listQuery,
  delimiter: z.string().optional().describe("Directory-like listing delimiter"),
  prefix: z.string().optional().describe("Filter results to objects whose names begin with this prefix"),
  versions: z.boolean().optional().describe("If true, lists all versions of a file as distinct results"),
};

const bucketConditions = {
  ...standardQuery,
  ifMetagenerationMatch: ifMetagenerationMatch.optional(),
  ifMetagenerationNotMatch: ifMetagenerationNotMatch.optional(),
};

const objectConditions = {
  ...standardQuery,
  generation: generation.optional(),
  ifGenerationMatch: ifGenerationMatch.optional(),
  ifGenerationNotMatch: ifGenerationNotMatch.optional(),
  ifMetagenerationMatch: ifMetagenerationMatch.optional(),
  ifMetagenerationNotMatch: ifMetagenerationNotMatch.optional(),
  projection: projection.optional(),
};

const bucketAclBody = z
  .object({
    bucket: z.string().optional(),
    domain: z.string().optional(),
    email: z.string().optional(),
    entity: z.string().optional(),
    entityId: z.string().optional(),
    etag: z.string().optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    role: z.string().optional(),
    selfLink: z.string().optional(),
  })
  .partial()
  .strict();

const objectAclBody = z
  .object({
    bucket: z.string().optional(),
    domain: z.string().optional(),
    email: z.string().optional(),
    entity: z.string().optional(),
    entityId: z.string().optional(),
    etag: z.string().optional(),
    generation: z.string().optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    object: z.string().optional(),
    role: z.string().optional(),
    selfLink: z.string().optional(),
  })
  .partial()
  .strict();

const ownerBody = z.object({ entity: z.string().optional(), entityId: z.string().optional() }).strict();

const bucketBody = z
  .object({
    acl: z.array(bucketAclBody).optional().describe("Access controls on the bucket"),
    cors: z
      .array(
        z
          .object({
            maxAgeSeconds: z.number().int().optional(),
            method: z.array(z.string()).optional(),
            origin: z.array(z.string()).optional(),
            responseHeader: z.array(z.string()).optional(),
          })
          .strict()
      )
      .optional(),
    defaultObjectAcl: z.array(objectAclBody).optional(),
    etag: z.string().optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    lifecycle: z
      .object({
        rule: z
          .array(
            z
              .object({
                action: z.object({ type: z.string().optional() }).strict().optional(),
                condition: z
                  .object({
                    age: z.number().int().optional(),
                    createdBefore: z.string().optional(),
                    isLive: z.boolean().optional(),
                    numNewerVersions: z.number().int().optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
    location: z.string().optional(),
    logging: z.object({ logBucket: z.string().optional(), logObjectPrefix: z.string().optional() }).strict().optional(),
    metageneration: z.string().optional(),
    name: z.string().optional(),
    owner: ownerBody.optional(),
    selfLink: z.string().optional(),
    storageClass: z.string().optional(),
    timeCreated: z.string().optional(),
    versioning: z.object({ enabled: z.boolean().optional() }).strict().optional(),
    website: z
      .object({ mainPageSuffix: z.string().optional(), notFoundPage: z.string().optional() })
      .strict()
      .optional(),
  })
  .partial()
  .strict();

const objectBody = z
  .object({
    acl: z.array(objectAclBody).optional(),
    bucket: z.string().optional(),
    cacheControl: z.string().optional(),
    componentCount: z.number().int().optional(),
    contentDisposition: z.string().optional(),
    contentEncoding: z.string().optional(),
    contentLanguage: z.string().optional(),
    contentType: z.string().optional(),
    crc32c: z.string().optional(),
    etag: z.string().optional(),
    generation: z.string().optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    md5Hash: z.string().optional(),
    mediaLink: z.string().optional(),
    metadata: z.record(z.string(), z.string()).optional().describe("User-provided metadata key/value pairs"),
    metageneration: z.string().optional(),
    name: z.string().optional(),
    owner: ownerBody.optional(),
    selfLink: z.string().optional(),
    size: z.string().optional(),
    storageClass: z.string().optional(),
    timeDeleted: z.string().optional(),
    updated: z.string().optional(),
  })
  .partial()
  .strict();

const channelBody = z
  .object({
    address: z.string().optional(),
    expiration: z.string().optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    params: z.record(z.string(), z.string()).optional(),
    payload: z.boolean().optional(),
    resourceId: z.string().optional(),
    resourceUri: z.string().optional(),
    token: z.string().optional(),
    type: z.string().optional(),
  })
  .partial()
  .strict();

const composeBody = z
  .object({
    destination: objectBody.optional(),
    kind: z.string().optional(),
    sourceObjects: z
      .array(
        z
          .object({
            generation: z.string().optional(),
            name: z.string().optional(),
            objectPreconditions: z.object({ ifGenerationMatch: z.string().optional() }).strict().optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_buckets",
    description: "Retrieves a list of buckets for a given project.",
    method: "GET",
    path: "/b",
    inputSchema: z.object({ project, ...listQuery }).strict(),
    handler: ({ project: projectId, ...query }, client) => client.listBuckets(projectId, query),
  }),
  defineTool({
    name: "insert_bucket",
    description: "Creates a new bucket in a project.",
    method: "POST",
    path: "/b",
    inputSchema: z.object({ project, body: bucketBody, ...standardQuery, projection: projection.optional() }).strict(),
    handler: ({ project: projectId, body, ...query }, client) => client.insertBucket(projectId, body, query),
  }),
  defineTool({
    name: "delete_bucket",
    description: "Permanently deletes an empty bucket.",
    method: "DELETE",
    path: "/b/{bucket}",
    inputSchema: z.object({ bucket: bucketName, ...bucketConditions }).strict(),
    handler: ({ bucket, ...query }, client) => client.deleteBucket(bucket, query),
  }),
  defineTool({
    name: "get_bucket",
    description: "Returns metadata for the specified bucket.",
    method: "GET",
    path: "/b/{bucket}",
    inputSchema: z.object({ bucket: bucketName, ...bucketConditions, projection: projection.optional() }).strict(),
    handler: ({ bucket, ...query }, client) => client.getBucket(bucket, query),
  }),
  defineTool({
    name: "patch_bucket",
    description: "Updates a bucket using patch semantics.",
    method: "PATCH",
    path: "/b/{bucket}",
    inputSchema: z
      .object({ bucket: bucketName, body: bucketBody, ...bucketConditions, projection: projection.optional() })
      .strict(),
    handler: ({ bucket, body, ...query }, client) => client.patchBucket(bucket, body, query),
  }),
  defineTool({
    name: "update_bucket",
    description: "Updates a bucket.",
    method: "PUT",
    path: "/b/{bucket}",
    inputSchema: z
      .object({ bucket: bucketName, body: bucketBody, ...bucketConditions, projection: projection.optional() })
      .strict(),
    handler: ({ bucket, body, ...query }, client) => client.updateBucket(bucket, body, query),
  }),
  defineTool({
    name: "list_bucket_acl",
    description: "Retrieves ACL entries on the specified bucket.",
    method: "GET",
    path: "/b/{bucket}/acl",
    inputSchema: z.object({ bucket: bucketName, ...standardQuery }).strict(),
    handler: ({ bucket, ...query }, client) => client.listBucketAcls(bucket, query),
  }),
  defineTool({
    name: "insert_bucket_acl",
    description: "Creates a new ACL entry on the specified bucket.",
    method: "POST",
    path: "/b/{bucket}/acl",
    inputSchema: z.object({ bucket: bucketName, body: bucketAclBody, ...standardQuery }).strict(),
    handler: ({ bucket, body, ...query }, client) => client.insertBucketAcl(bucket, body, query),
  }),
  defineTool({
    name: "delete_bucket_acl",
    description: "Permanently deletes the ACL entry for the specified entity on the specified bucket.",
    method: "DELETE",
    path: "/b/{bucket}/acl/{entity}",
    inputSchema: z.object({ bucket: bucketName, entity, ...standardQuery }).strict(),
    handler: ({ bucket, entity: entityName, ...query }, client) => client.deleteBucketAcl(bucket, entityName, query),
  }),
  defineTool({
    name: "get_bucket_acl",
    description: "Returns the ACL entry for the specified entity on the specified bucket.",
    method: "GET",
    path: "/b/{bucket}/acl/{entity}",
    inputSchema: z.object({ bucket: bucketName, entity, ...standardQuery }).strict(),
    handler: ({ bucket, entity: entityName, ...query }, client) => client.getBucketAcl(bucket, entityName, query),
  }),
  defineTool({
    name: "patch_bucket_acl",
    description: "Updates an ACL entry on the specified bucket using patch semantics.",
    method: "PATCH",
    path: "/b/{bucket}/acl/{entity}",
    inputSchema: z.object({ bucket: bucketName, entity, body: bucketAclBody, ...standardQuery }).strict(),
    handler: ({ bucket, entity: entityName, body, ...query }, client) =>
      client.patchBucketAcl(bucket, entityName, body, query),
  }),
  defineTool({
    name: "update_bucket_acl",
    description: "Updates an ACL entry on the specified bucket.",
    method: "PUT",
    path: "/b/{bucket}/acl/{entity}",
    inputSchema: z.object({ bucket: bucketName, entity, body: bucketAclBody, ...standardQuery }).strict(),
    handler: ({ bucket, entity: entityName, body, ...query }, client) =>
      client.updateBucketAcl(bucket, entityName, body, query),
  }),
  defineTool({
    name: "list_default_object_acl",
    description: "Retrieves default object ACL entries on the specified bucket.",
    method: "GET",
    path: "/b/{bucket}/defaultObjectAcl",
    inputSchema: z.object({ bucket: bucketName, ...bucketConditions }).strict(),
    handler: ({ bucket, ...query }, client) => client.listDefaultObjectAcls(bucket, query),
  }),
  defineTool({
    name: "insert_default_object_acl",
    description: "Creates a new default object ACL entry on the specified bucket.",
    method: "POST",
    path: "/b/{bucket}/defaultObjectAcl",
    inputSchema: z.object({ bucket: bucketName, body: objectAclBody, ...standardQuery }).strict(),
    handler: ({ bucket, body, ...query }, client) => client.insertDefaultObjectAcl(bucket, body, query),
  }),
  defineTool({
    name: "delete_default_object_acl",
    description: "Permanently deletes the default object ACL entry for the specified entity.",
    method: "DELETE",
    path: "/b/{bucket}/defaultObjectAcl/{entity}",
    inputSchema: z.object({ bucket: bucketName, entity, ...standardQuery }).strict(),
    handler: ({ bucket, entity: entityName, ...query }, client) =>
      client.deleteDefaultObjectAcl(bucket, entityName, query),
  }),
  defineTool({
    name: "get_default_object_acl",
    description: "Returns the default object ACL entry for the specified entity.",
    method: "GET",
    path: "/b/{bucket}/defaultObjectAcl/{entity}",
    inputSchema: z.object({ bucket: bucketName, entity, ...standardQuery }).strict(),
    handler: ({ bucket, entity: entityName, ...query }, client) => client.getDefaultObjectAcl(bucket, entityName, query),
  }),
  defineTool({
    name: "patch_default_object_acl",
    description: "Updates a default object ACL entry using patch semantics.",
    method: "PATCH",
    path: "/b/{bucket}/defaultObjectAcl/{entity}",
    inputSchema: z.object({ bucket: bucketName, entity, body: objectAclBody, ...standardQuery }).strict(),
    handler: ({ bucket, entity: entityName, body, ...query }, client) =>
      client.patchDefaultObjectAcl(bucket, entityName, body, query),
  }),
  defineTool({
    name: "update_default_object_acl",
    description: "Updates a default object ACL entry.",
    method: "PUT",
    path: "/b/{bucket}/defaultObjectAcl/{entity}",
    inputSchema: z.object({ bucket: bucketName, entity, body: objectAclBody, ...standardQuery }).strict(),
    handler: ({ bucket, entity: entityName, body, ...query }, client) =>
      client.updateDefaultObjectAcl(bucket, entityName, body, query),
  }),
  defineTool({
    name: "list_objects",
    description: "Retrieves a list of objects matching the criteria.",
    method: "GET",
    path: "/b/{bucket}/o",
    inputSchema: z.object({ bucket: bucketName, ...objectListQuery }).strict(),
    handler: ({ bucket, ...query }, client) => client.listObjects(bucket, query),
  }),
  defineTool({
    name: "insert_object",
    description: "Stores new data blobs and associated metadata.",
    method: "POST",
    path: "/b/{bucket}/o",
    inputSchema: z
      .object({
        bucket: bucketName,
        body: objectBody,
        ...standardQuery,
        ifGenerationMatch: ifGenerationMatch.optional(),
        ifGenerationNotMatch: ifGenerationNotMatch.optional(),
        ifMetagenerationMatch: ifMetagenerationMatch.optional(),
        ifMetagenerationNotMatch: ifMetagenerationNotMatch.optional(),
        name: z.string().optional().describe("Name of the object"),
        projection: projection.optional(),
      })
      .strict(),
    handler: ({ bucket, body, ...query }, client) => client.insertObject(bucket, body, query),
  }),
  defineTool({
    name: "watch_all_objects",
    description: "Watch for changes on all objects in a bucket.",
    method: "POST",
    path: "/b/{bucket}/o/watch",
    inputSchema: z.object({ bucket: bucketName, body: channelBody, ...objectListQuery }).strict(),
    handler: ({ bucket, body, ...query }, client) => client.watchAllObjects(bucket, body, query),
  }),
  defineTool({
    name: "delete_object",
    description: "Deletes data blobs and associated metadata.",
    method: "DELETE",
    path: "/b/{bucket}/o/{object}",
    inputSchema: z.object({ bucket: bucketName, object: objectName, ...objectConditions }).strict(),
    handler: ({ bucket, object, ...query }, client) => client.deleteObject(bucket, object, query),
  }),
  defineTool({
    name: "get_object",
    description: "Retrieves objects or their associated metadata.",
    method: "GET",
    path: "/b/{bucket}/o/{object}",
    inputSchema: z.object({ bucket: bucketName, object: objectName, ...objectConditions }).strict(),
    handler: ({ bucket, object, ...query }, client) => client.getObject(bucket, object, query),
  }),
  defineTool({
    name: "patch_object",
    description: "Updates a data blob's associated metadata using patch semantics.",
    method: "PATCH",
    path: "/b/{bucket}/o/{object}",
    inputSchema: z.object({ bucket: bucketName, object: objectName, body: objectBody, ...objectConditions }).strict(),
    handler: ({ bucket, object, body, ...query }, client) => client.patchObject(bucket, object, body, query),
  }),
  defineTool({
    name: "update_object",
    description: "Updates a data blob's associated metadata.",
    method: "PUT",
    path: "/b/{bucket}/o/{object}",
    inputSchema: z.object({ bucket: bucketName, object: objectName, body: objectBody, ...objectConditions }).strict(),
    handler: ({ bucket, object, body, ...query }, client) => client.updateObject(bucket, object, body, query),
  }),
  defineTool({
    name: "list_object_acl",
    description: "Retrieves ACL entries on the specified object.",
    method: "GET",
    path: "/b/{bucket}/o/{object}/acl",
    inputSchema: z
      .object({ bucket: bucketName, object: objectName, ...standardQuery, generation: generation.optional() })
      .strict(),
    handler: ({ bucket, object, ...query }, client) => client.listObjectAcls(bucket, object, query),
  }),
  defineTool({
    name: "insert_object_acl",
    description: "Creates a new ACL entry on the specified object.",
    method: "POST",
    path: "/b/{bucket}/o/{object}/acl",
    inputSchema: z
      .object({
        bucket: bucketName,
        object: objectName,
        body: objectAclBody,
        ...standardQuery,
        generation: generation.optional(),
      })
      .strict(),
    handler: ({ bucket, object, body, ...query }, client) => client.insertObjectAcl(bucket, object, body, query),
  }),
  defineTool({
    name: "delete_object_acl",
    description: "Permanently deletes the ACL entry for the specified entity on the specified object.",
    method: "DELETE",
    path: "/b/{bucket}/o/{object}/acl/{entity}",
    inputSchema: z
      .object({
        bucket: bucketName,
        object: objectName,
        entity,
        ...standardQuery,
        generation: generation.optional(),
      })
      .strict(),
    handler: ({ bucket, object, entity: entityName, ...query }, client) =>
      client.deleteObjectAcl(bucket, object, entityName, query),
  }),
  defineTool({
    name: "get_object_acl",
    description: "Returns the ACL entry for the specified entity on the specified object.",
    method: "GET",
    path: "/b/{bucket}/o/{object}/acl/{entity}",
    inputSchema: z
      .object({
        bucket: bucketName,
        object: objectName,
        entity,
        ...standardQuery,
        generation: generation.optional(),
      })
      .strict(),
    handler: ({ bucket, object, entity: entityName, ...query }, client) =>
      client.getObjectAcl(bucket, object, entityName, query),
  }),
  defineTool({
    name: "patch_object_acl",
    description: "Updates an ACL entry on the specified object using patch semantics.",
    method: "PATCH",
    path: "/b/{bucket}/o/{object}/acl/{entity}",
    inputSchema: z
      .object({
        bucket: bucketName,
        object: objectName,
        entity,
        body: objectAclBody,
        ...standardQuery,
        generation: generation.optional(),
      })
      .strict(),
    handler: ({ bucket, object, entity: entityName, body, ...query }, client) =>
      client.patchObjectAcl(bucket, object, entityName, body, query),
  }),
  defineTool({
    name: "update_object_acl",
    description: "Updates an ACL entry on the specified object.",
    method: "PUT",
    path: "/b/{bucket}/o/{object}/acl/{entity}",
    inputSchema: z
      .object({
        bucket: bucketName,
        object: objectName,
        entity,
        body: objectAclBody,
        ...standardQuery,
        generation: generation.optional(),
      })
      .strict(),
    handler: ({ bucket, object, entity: entityName, body, ...query }, client) =>
      client.updateObjectAcl(bucket, object, entityName, body, query),
  }),
  defineTool({
    name: "compose_object",
    description: "Concatenates a list of existing objects into a new object in the same bucket.",
    method: "POST",
    path: "/b/{destinationBucket}/o/{destinationObject}/compose",
    inputSchema: z
      .object({
        destinationBucket: bucketName,
        destinationObject: objectName,
        body: composeBody,
        ...standardQuery,
        ifGenerationMatch: ifGenerationMatch.optional(),
        ifMetagenerationMatch: ifMetagenerationMatch.optional(),
      })
      .strict(),
    handler: ({ destinationBucket, destinationObject, body, ...query }, client) =>
      client.composeObject(destinationBucket, destinationObject, body, query),
  }),
  defineTool({
    name: "copy_object",
    description: "Copies an object to a destination in the same location, optionally overriding metadata.",
    method: "POST",
    path: "/b/{sourceBucket}/o/{sourceObject}/copyTo/b/{destinationBucket}/o/{destinationObject}",
    inputSchema: z
      .object({
        sourceBucket: bucketName,
        sourceObject: objectName,
        destinationBucket: bucketName,
        destinationObject: objectName,
        body: objectBody,
        ...standardQuery,
        ifGenerationMatch: ifGenerationMatch.optional(),
        ifGenerationNotMatch: ifGenerationNotMatch.optional(),
        ifMetagenerationMatch: ifMetagenerationMatch.optional(),
        ifMetagenerationNotMatch: ifMetagenerationNotMatch.optional(),
        ifSourceGenerationMatch: ifSourceGenerationMatch.optional(),
        ifSourceGenerationNotMatch: ifSourceGenerationNotMatch.optional(),
        ifSourceMetagenerationMatch: ifSourceMetagenerationMatch.optional(),
        ifSourceMetagenerationNotMatch: ifSourceMetagenerationNotMatch.optional(),
        projection: projection.optional(),
        sourceGeneration: sourceGeneration.optional(),
      })
      .strict(),
    handler: ({ sourceBucket, sourceObject, destinationBucket, destinationObject, body, ...query }, client) =>
      client.copyObject(sourceBucket, sourceObject, destinationBucket, destinationObject, body, query),
  }),
  defineTool({
    name: "stop_channel",
    description: "Stop watching resources through this channel.",
    method: "POST",
    path: "/channels/stop",
    inputSchema: z.object({ body: channelBody, ...standardQuery }).strict(),
    handler: ({ body, ...query }, client) => client.stopChannel(body, query),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: StorageClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
