/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Search API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link CloudSearchClient}. Untrusted tool arguments are bounded before they
 * reach a handler and validation failures are reported without echoing input.
 */
import { z } from "zod";
import { CloudSearchClient } from "./client";

/** A single MCP tool exposing one Cloud Search operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: CloudSearchClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: CloudSearchClient) => Promise<unknown>;
}

// ---- hostile input guards ------------------------------------------------

const UNSAFE_INPUT_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_INPUT_DEPTH = 16;
const MAX_INPUT_NODES = 5000;
const SAFE_PATH_PART = /^[A-Za-z0-9_.-]{1,64}$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

interface NodeBudget {
  nodes: number;
}

/**
 * Walks an untrusted payload and reports the first prototype-polluting key,
 * excessive nesting level or oversized node count. Returns `null` when safe.
 * Runs on the raw arguments, before Zod can fold `__proto__` into a prototype.
 */
function findUnsafePayload(value: unknown, depth = 0, budget: NodeBudget = { nodes: 0 }): string | null {
  if (depth > MAX_INPUT_DEPTH) {
    return "payload is nested too deeply";
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_INPUT_NODES) {
    return "payload is too large";
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const problem = findUnsafePayload(item, depth + 1, budget);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (UNSAFE_INPUT_KEYS.has(key)) {
        return `forbidden key: ${key}`;
      }
      const problem = findUnsafePayload((value as Record<string, unknown>)[key], depth + 1, budget);
      if (problem !== null) {
        return problem;
      }
    }
  }
  return null;
}

/** A free-form Cloud Search JSON payload object, bounded and pollution-safe. */
const jsonBody = z
  .record(z.string(), z.unknown())
  .superRefine((value, ctx) => {
    const problem = findUnsafePayload(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  })
  .describe("Cloud Search JSON request payload.");

/**
 * Rewrites validation and handler failures so no attacker-supplied value (and
 * no credential) is ever echoed back in an error message.
 */
function sanitizeToolError(err: unknown): Error {
  if (err instanceof z.ZodError) {
    const issues = err.issues.slice(0, 6).map((issue) => {
      const where = issue.path.filter((part) => SAFE_PATH_PART.test(String(part))).join(".") || "input";
      return `${where}: ${issue.message}`;
    });
    return new Error(`Invalid MCP tool input (${issues.join("; ")})`);
  }
  return err instanceof Error ? err : new Error("MCP tool failed");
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
    handler: async (args: unknown, client: CloudSearchClient): Promise<unknown> => {
      try {
        const problem = findUnsafePayload(args);
        if (problem !== null) {
          throw new Error(`Invalid MCP tool input (${problem})`);
        }
        const parsed = config.inputSchema.parse(args);
        return await config.handler(parsed, client);
      } catch (err) {
        throw sanitizeToolError(err);
      }
    },
  };
}

// ---- shared schemas ------------------------------------------------------

/** Cloud Search resource name, e.g. `datasources/1/items/2`. */
const resourceName = z
  .string()
  .min(1)
  .max(1536)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "control characters are not allowed" })
  .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."), {
    message: "path traversal segments are not allowed",
  })
  .describe("Cloud Search resource name, e.g. datasources/{source_id}/items/{item_id}");

const debugFlag = z
  .boolean()
  .optional()
  .describe("If you are asked by Google to help with debugging, set this field. Otherwise, ignore it.");

const pageSize = z.number().int().positive().optional().describe("Maximum number of items to fetch in a request.");
const pageToken = z.string().optional().describe("The next_page_token value returned from a previous List request.");

const updateMask = z
  .string()
  .optional()
  .describe("Update mask controlling which fields get updated. Empty or absent updates every field.");

const dateRange = {
  fromDay: z.number().int().min(1).max(31).optional().describe("Day of month of the range start."),
  fromMonth: z.number().int().min(1).max(12).optional().describe("Month of the range start."),
  fromYear: z.number().int().min(1).max(9999).optional().describe("Year of the range start."),
  toDay: z.number().int().min(1).max(31).optional().describe("Day of month of the range end."),
  toMonth: z.number().int().min(1).max(12).optional().describe("Month of the range end."),
  toYear: z.number().int().min(1).max(9999).optional().describe("Year of the range end."),
};

const principalSchema = z
  .object({
    groupResourceName: z.string().optional(),
    userResourceName: z.string().optional(),
    gsuitePrincipal: z
      .object({
        gsuiteDomain: z.boolean().optional(),
        gsuiteGroupEmail: z.string().optional(),
        gsuiteUserEmail: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const itemAclSchema = z
  .object({
    aclInheritanceType: z.enum(["NOT_APPLICABLE", "CHILD_OVERRIDE", "PARENT_OVERRIDE", "BOTH_PERMIT"]).optional(),
    deniedReaders: z.array(principalSchema).optional(),
    inheritAclFrom: z.string().optional(),
    owners: z.array(principalSchema).optional(),
    readers: z.array(principalSchema).optional(),
  })
  .strict();

const itemSchema = z
  .object({
    name: resourceName.optional(),
    acl: itemAclSchema.optional(),
    content: z
      .object({
        contentDataRef: z.object({ name: z.string().optional() }).strict().optional(),
        contentFormat: z.enum(["UNSPECIFIED", "HTML", "TEXT", "RAW"]).optional(),
        hash: z.string().optional(),
        inlineContent: z.string().optional(),
      })
      .strict()
      .optional(),
    itemType: z.enum(["UNSPECIFIED", "CONTENT_ITEM", "CONTAINER_ITEM", "VIRTUAL_CONTAINER_ITEM"]).optional(),
    metadata: z
      .object({
        containerName: z.string().optional(),
        contentLanguage: z.string().optional(),
        createTime: z.string().optional(),
        hash: z.string().optional(),
        mimeType: z.string().optional(),
        objectType: z.string().optional(),
        sourceRepositoryUrl: z.string().optional(),
        title: z.string().optional(),
        updateTime: z.string().optional(),
      })
      .strict()
      .optional(),
    payload: z.string().optional(),
    queue: z.string().optional(),
    structuredData: z
      .object({
        hash: z.string().optional(),
        object: z.record(z.string(), z.unknown()).optional(),
      })
      .strict()
      .optional(),
    version: z.string().optional(),
  })
  .strict();

const dataSourceSchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    shortName: z.string().optional(),
    disableModifications: z.boolean().optional(),
    disableServing: z.boolean().optional(),
    indexingServiceAccounts: z.array(z.string()).optional(),
    itemsVisibility: z.array(principalSchema).optional(),
    returnThumbnailUrls: z.boolean().optional(),
  })
  .strict();

const searchApplicationSchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    dataSourceRestrictions: z.array(z.record(z.string(), z.unknown())).optional(),
    defaultFacetOptions: z.array(z.record(z.string(), z.unknown())).optional(),
    defaultSortOptions: z.record(z.string(), z.unknown()).optional(),
    enableAuditLog: z.boolean().optional(),
    queryInterpretationConfig: z.record(z.string(), z.unknown()).optional(),
    returnResultThumbnailUrls: z.boolean().optional(),
    scoringConfig: z.record(z.string(), z.unknown()).optional(),
    sourceConfig: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .strict();

const customerSettingsSchema = z
  .object({
    auditLoggingSettings: z
      .object({
        logAdminReadActions: z.boolean().optional(),
        logDataReadActions: z.boolean().optional(),
        logDataWriteActions: z.boolean().optional(),
        project: z.string().optional(),
      })
      .strict()
      .optional(),
    vpcSettings: z.object({ project: z.string().optional() }).strict().optional(),
  })
  .strict();

const searchRequestSchema = z
  .object({
    query: z.string().optional().describe("The raw query string, supporting Cloud Search operators."),
    pageSize: z.number().int().min(1).max(100).optional(),
    start: z.number().int().nonnegative().optional(),
    contextAttributes: z.array(z.record(z.string(), z.unknown())).optional(),
    dataSourceRestrictions: z.array(z.record(z.string(), z.unknown())).optional(),
    facetOptions: z.array(z.record(z.string(), z.unknown())).optional(),
    queryInterpretationOptions: z.record(z.string(), z.unknown()).optional(),
    requestOptions: z
      .object({
        debugOptions: z.object({ enableDebugging: z.boolean().optional() }).strict().optional(),
        languageCode: z.string().optional(),
        searchApplicationId: z.string().optional(),
        timeZone: z.string().optional(),
      })
      .strict()
      .optional(),
    sortOptions: z
      .object({
        operatorName: z.string().optional(),
        sortOrder: z.enum(["ASCENDING", "DESCENDING"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const suggestRequestSchema = z
  .object({
    query: z.string().optional().describe("Partial query for which autocomplete suggestions are returned."),
    dataSourceRestrictions: z.array(z.record(z.string(), z.unknown())).optional(),
    requestOptions: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server: one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "debug_search_items_by_view_url",
    description: "Fetches the item whose viewUrl exactly matches the supplied URL. Requires an admin account.",
    method: "POST",
    path: "/v1/debug/{name}/items:searchByViewUrl",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Source name, format: datasources/{source_id}"),
        body: z
          .object({
            viewUrl: z.string().optional(),
            pageToken: z.string().optional(),
            debugOptions: z.object({ enableDebugging: z.boolean().optional() }).strict().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.debugSearchItemsByViewUrl(input.name, input.body),
  }),
  defineTool({
    name: "debug_check_access",
    description: "Checks whether an item is accessible by a specified user principal. Requires an admin account.",
    method: "POST",
    path: "/v1/debug/{name}:checkAccess",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Item name, format: datasources/{source_id}/items/{item_id}"),
        enableDebugging: debugFlag,
        body: principalSchema,
      })
      .strict(),
    handler: (input, client) => client.debugCheckAccess(input.name, input.body, input.enableDebugging),
  }),
  defineTool({
    name: "debug_list_items_for_unmapped_identity",
    description: "Lists names of items associated with an unmapped identity. Requires an admin account.",
    method: "GET",
    path: "/v1/debug/{parent}/items:forunmappedidentity",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Identity source name, format: identitysources/{source_id}"),
        enableDebugging: debugFlag,
        groupResourceName: z.string().optional(),
        userResourceName: z.string().optional(),
        pageSize,
        pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.debugListItemsForUnmappedIdentity(input.parent, {
        enableDebugging: input.enableDebugging,
        groupResourceName: input.groupResourceName,
        userResourceName: input.userResourceName,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "debug_list_unmapped_identities",
    description: "Lists unmapped user identities for an identity source. Requires an admin account.",
    method: "GET",
    path: "/v1/debug/{parent}/unmappedids",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Identity source name, format: identitysources/{source_id}"),
        enableDebugging: debugFlag,
        pageSize,
        pageToken,
        resolutionStatusCode: z
          .enum([
            "CODE_UNSPECIFIED",
            "NOT_FOUND",
            "IDENTITY_SOURCE_NOT_FOUND",
            "IDENTITY_SOURCE_MISCONFIGURED",
            "TOO_MANY_MAPPINGS_FOUND",
            "INTERNAL_ERROR",
          ])
          .optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.debugListUnmappedIdentities(input.parent, {
        enableDebugging: input.enableDebugging,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        resolutionStatusCode: input.resolutionStatusCode,
      }),
  }),
  defineTool({
    name: "delete_item",
    description: "Deletes an Item resource by name. Requires an admin or service account.",
    method: "DELETE",
    path: "/v1/indexing/{name}",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Item name, format: datasources/{source_id}/items/{item_id}"),
        connectorName: z.string().optional(),
        enableDebugging: debugFlag,
        mode: z.enum(["UNSPECIFIED", "SYNCHRONOUS", "ASYNCHRONOUS"]).optional(),
        version: z.string().optional().describe("The incremented version of the item to delete."),
      })
      .strict(),
    handler: (input, client) =>
      client.deleteItem(input.name, {
        connectorName: input.connectorName,
        enableDebugging: input.enableDebugging,
        mode: input.mode,
        version: input.version,
      }),
  }),
  defineTool({
    name: "get_item",
    description: "Gets an Item resource by item name. Requires an admin or service account.",
    method: "GET",
    path: "/v1/indexing/{name}",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Item name, format: datasources/{source_id}/items/{item_id}"),
        connectorName: z.string().optional(),
        enableDebugging: debugFlag,
      })
      .strict(),
    handler: (input, client) =>
      client.getItem(input.name, { connectorName: input.connectorName, enableDebugging: input.enableDebugging }),
  }),
  defineTool({
    name: "list_items",
    description: "Lists all or a subset of Item resources of a data source.",
    method: "GET",
    path: "/v1/indexing/{name}/items",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Data source name, format: datasources/{source_id}"),
        brief: z.boolean().optional(),
        connectorName: z.string().optional(),
        enableDebugging: debugFlag,
        pageSize,
        pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.listItems(input.name, {
        brief: input.brief,
        connectorName: input.connectorName,
        enableDebugging: input.enableDebugging,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "delete_queue_items",
    description: "Deletes all items in a queue, which is useful for clearing stale items.",
    method: "POST",
    path: "/v1/indexing/{name}/items:deleteQueueItems",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Data source name, format: datasources/{source_id}"),
        body: z
          .object({
            connectorName: z.string().optional(),
            queue: z.string().optional(),
            debugOptions: z.object({ enableDebugging: z.boolean().optional() }).strict().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.deleteQueueItems(input.name, input.body),
  }),
  defineTool({
    name: "poll_items",
    description: "Polls unreserved items from the indexing queue and reserves them for processing.",
    method: "POST",
    path: "/v1/indexing/{name}/items:poll",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Data source name, format: datasources/{source_id}"),
        body: z
          .object({
            connectorName: z.string().optional(),
            limit: z.number().int().min(1).max(100).optional(),
            queue: z.string().optional(),
            statusCodes: z
              .array(z.enum(["CODE_UNSPECIFIED", "ERROR", "MODIFIED", "NEW_ITEM", "ACCEPTED"]))
              .optional(),
            debugOptions: z.object({ enableDebugging: z.boolean().optional() }).strict().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.pollItems(input.name, input.body),
  }),
  defineTool({
    name: "unreserve_items",
    description: "Unreserves all items from a queue so they become eligible to be polled again.",
    method: "POST",
    path: "/v1/indexing/{name}/items:unreserve",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Data source name, format: datasources/{source_id}"),
        body: z
          .object({
            connectorName: z.string().optional(),
            queue: z.string().optional(),
            debugOptions: z.object({ enableDebugging: z.boolean().optional() }).strict().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.unreserveItems(input.name, input.body),
  }),
  defineTool({
    name: "delete_schema",
    description: "Deletes the schema of a data source.",
    method: "DELETE",
    path: "/v1/indexing/{name}/schema",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Data source name, format: datasources/{source_id}"),
        enableDebugging: debugFlag,
      })
      .strict(),
    handler: (input, client) => client.deleteSchema(input.name, { enableDebugging: input.enableDebugging }),
  }),
  defineTool({
    name: "get_schema",
    description: "Gets the schema registered for a data source.",
    method: "GET",
    path: "/v1/indexing/{name}/schema",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Data source name, format: datasources/{source_id}"),
        enableDebugging: debugFlag,
      })
      .strict(),
    handler: (input, client) => client.getSchema(input.name, { enableDebugging: input.enableDebugging }),
  }),
  defineTool({
    name: "update_schema",
    description: "Overwrites the entire schema of a data source.",
    method: "PUT",
    path: "/v1/indexing/{name}/schema",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Data source name, format: datasources/{source_id}"),
        body: z
          .object({
            schema: z
              .object({
                objectDefinitions: z.array(z.record(z.string(), z.unknown())).optional(),
                operationIds: z.array(z.string()).optional(),
              })
              .strict()
              .optional(),
            debugOptions: z.object({ enableDebugging: z.boolean().optional() }).strict().optional(),
            validateOnly: z.boolean().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.updateSchema(input.name, input.body),
  }),
  defineTool({
    name: "index_item",
    description: "Updates Item ACL, metadata and content, inserting the item when it does not exist.",
    method: "POST",
    path: "/v1/indexing/{name}:index",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Item name, format: datasources/{source_id}/items/{item_id}"),
        body: z
          .object({
            item: itemSchema.optional(),
            connectorName: z.string().optional(),
            mode: z.enum(["UNSPECIFIED", "SYNCHRONOUS", "ASYNCHRONOUS"]).optional(),
            indexItemOptions: z.object({ allowUnknownGsuitePrincipals: z.boolean().optional() }).strict().optional(),
            debugOptions: z.object({ enableDebugging: z.boolean().optional() }).strict().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.indexItem(input.name, input.body),
  }),
  defineTool({
    name: "push_item",
    description: "Pushes an item onto a queue for later polling and updating.",
    method: "POST",
    path: "/v1/indexing/{name}:push",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Item name, format: datasources/{source_id}/items/{item_id}"),
        body: z
          .object({
            item: z
              .object({
                type: z.enum(["UNSPECIFIED", "MODIFIED", "NOT_MODIFIED", "REPOSITORY_ERROR", "REQUEUE"]).optional(),
                contentHash: z.string().optional(),
                metadataHash: z.string().optional(),
                structuredDataHash: z.string().optional(),
                payload: z.string().optional(),
                queue: z.string().optional(),
                repositoryError: z.record(z.string(), z.unknown()).optional(),
              })
              .strict()
              .optional(),
            connectorName: z.string().optional(),
            debugOptions: z.object({ enableDebugging: z.boolean().optional() }).strict().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.pushItem(input.name, input.body),
  }),
  defineTool({
    name: "start_upload_item",
    description: "Creates an upload session for uploading item content.",
    method: "POST",
    path: "/v1/indexing/{name}:upload",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Item name, format: datasources/{source_id}/items/{item_id}"),
        body: z
          .object({
            connectorName: z.string().optional(),
            debugOptions: z.object({ enableDebugging: z.boolean().optional() }).strict().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.startUploadItem(input.name, input.body),
  }),
  defineTool({
    name: "upload_media",
    description: "Uploads media content for indexing, as a streaming request.",
    method: "POST",
    path: "/v1/media/{resourceName}",
    inputSchema: z
      .object({
        resourceName: z.string().min(1).describe("Name of the media resource being uploaded."),
        content: z.string().describe("Media content to upload (text or base64 encoded bytes)."),
        encoding: z.enum(["utf8", "base64"]).optional().describe("How to interpret `content`."),
      })
      .strict(),
    handler: (input, client) => {
      const bytes =
        input.encoding === "base64"
          ? Uint8Array.from(atob(input.content), (char) => char.charCodeAt(0))
          : new TextEncoder().encode(input.content);
      return client.uploadMedia(input.resourceName, new Blob([bytes], { type: "application/octet-stream" }));
    },
  }),
  defineTool({
    name: "search",
    description: "Returns the most relevant results for a user query across Workspace and indexed third-party data.",
    method: "POST",
    path: "/v1/query/search",
    inputSchema: z.object({ body: searchRequestSchema }).strict(),
    handler: (input, client) => client.search(input.body),
  }),
  defineTool({
    name: "list_query_sources",
    description: "Returns the list of sources a user can use for the Search and Suggest APIs.",
    method: "GET",
    path: "/v1/query/sources",
    inputSchema: z
      .object({
        pageToken,
        enableDebugging: debugFlag,
        languageCode: z.string().optional(),
        searchApplicationId: z.string().optional(),
        timeZone: z.string().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listQuerySources({
        pageToken: input.pageToken,
        enableDebugging: input.enableDebugging,
        languageCode: input.languageCode,
        searchApplicationId: input.searchApplicationId,
        timeZone: input.timeZone,
      }),
  }),
  defineTool({
    name: "suggest",
    description: "Provides autocomplete suggestions for a partial query.",
    method: "POST",
    path: "/v1/query/suggest",
    inputSchema: z.object({ body: suggestRequestSchema }).strict(),
    handler: (input, client) => client.suggest(input.body),
  }),
  defineTool({
    name: "remove_activity",
    description: "Removes logged activity for a user.",
    method: "POST",
    path: "/v1/query:removeActivity",
    inputSchema: z
      .object({
        body: z
          .object({
            requestOptions: z.record(z.string(), z.unknown()).optional(),
            userActivity: z
              .object({ queryActivity: z.object({ query: z.string().optional() }).strict().optional() })
              .strict()
              .optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.removeActivity(input.body),
  }),
  defineTool({
    name: "get_customer_settings",
    description: "Gets the customer-level Cloud Search settings.",
    method: "GET",
    path: "/v1/settings/customer",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getCustomerSettings(),
  }),
  defineTool({
    name: "update_customer_settings",
    description: "Updates customer settings such as VPC-SC and audit logging configuration.",
    method: "PATCH",
    path: "/v1/settings/customer",
    inputSchema: z.object({ updateMask, body: customerSettingsSchema }).strict(),
    handler: (input, client) => client.updateCustomerSettings(input.body, input.updateMask),
  }),
  defineTool({
    name: "list_data_sources",
    description: "Lists the data sources registered for the customer.",
    method: "GET",
    path: "/v1/settings/datasources",
    inputSchema: z.object({ enableDebugging: debugFlag, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listDataSources({
        enableDebugging: input.enableDebugging,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_data_source",
    description: "Creates a data source.",
    method: "POST",
    path: "/v1/settings/datasources",
    inputSchema: z.object({ body: dataSourceSchema }).strict(),
    handler: (input, client) => client.createDataSource(input.body),
  }),
  defineTool({
    name: "list_search_applications",
    description: "Lists all search applications.",
    method: "GET",
    path: "/v1/settings/searchapplications",
    inputSchema: z.object({ enableDebugging: debugFlag, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listSearchApplications({
        enableDebugging: input.enableDebugging,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_search_application",
    description: "Creates a search application.",
    method: "POST",
    path: "/v1/settings/searchapplications",
    inputSchema: z.object({ body: searchApplicationSchema }).strict(),
    handler: (input, client) => client.createSearchApplication(input.body),
  }),
  defineTool({
    name: "delete_search_application",
    description: "Deletes a search application.",
    method: "DELETE",
    path: "/v1/settings/{name}",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Search application name, format: searchapplications/{application_id}"),
        enableDebugging: debugFlag,
      })
      .strict(),
    handler: (input, client) => client.deleteSearchApplication(input.name, { enableDebugging: input.enableDebugging }),
  }),
  defineTool({
    name: "get_search_application",
    description: "Gets the specified search application.",
    method: "GET",
    path: "/v1/settings/{name}",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Search application name, format: searchapplications/{application_id}"),
        enableDebugging: debugFlag,
      })
      .strict(),
    handler: (input, client) => client.getSearchApplication(input.name, { enableDebugging: input.enableDebugging }),
  }),
  defineTool({
    name: "patch_search_application",
    description: "Updates a search application, patching only the masked fields.",
    method: "PATCH",
    path: "/v1/settings/{name}",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Search application name, format: searchapplications/{application_id}"),
        updateMask,
        body: searchApplicationSchema,
      })
      .strict(),
    handler: (input, client) => client.patchSearchApplication(input.name, input.body, input.updateMask),
  }),
  defineTool({
    name: "update_search_application",
    description: "Updates a search application by replacing it.",
    method: "PUT",
    path: "/v1/settings/{name}",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Search application name, format: searchapplications/{application_id}"),
        updateMask,
        body: searchApplicationSchema,
      })
      .strict(),
    handler: (input, client) => client.updateSearchApplication(input.name, input.body, input.updateMask),
  }),
  defineTool({
    name: "reset_search_application",
    description: "Resets a search application to its default settings.",
    method: "POST",
    path: "/v1/settings/{name}:reset",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Search application name, format: searchapplications/{application_id}"),
        body: z
          .object({
            debugOptions: z.object({ enableDebugging: z.boolean().optional() }).strict().optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
    handler: (input, client) => client.resetSearchApplication(input.name, input.body),
  }),
  defineTool({
    name: "get_index_stats",
    description: "Gets indexed item statistics aggregated across all data sources.",
    method: "GET",
    path: "/v1/stats/index",
    inputSchema: z.object(dateRange).strict(),
    handler: (input, client) => client.getIndexStats(input),
  }),
  defineTool({
    name: "get_data_source_index_stats",
    description: "Gets indexed item statistics for a single data source.",
    method: "GET",
    path: "/v1/stats/index/{name}",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Data source id, format: datasources/{source_id}"),
        ...dateRange,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...range } = input;
      return client.getDataSourceIndexStats(name, range);
    },
  }),
  defineTool({
    name: "get_query_stats",
    description: "Gets the query statistics for the customer.",
    method: "GET",
    path: "/v1/stats/query",
    inputSchema: z.object(dateRange).strict(),
    handler: (input, client) => client.getQueryStats(input),
  }),
  defineTool({
    name: "get_search_application_query_stats",
    description: "Gets the query statistics for a search application.",
    method: "GET",
    path: "/v1/stats/query/{name}",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Search application id, format: searchapplications/{application_id}"),
        ...dateRange,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...range } = input;
      return client.getSearchApplicationQueryStats(name, range);
    },
  }),
  defineTool({
    name: "get_search_application_stats",
    description: "Gets search application statistics for the customer.",
    method: "GET",
    path: "/v1/stats/searchapplication",
    inputSchema: z.object(dateRange).strict(),
    handler: (input, client) => client.getSearchApplicationStats(input),
  }),
  defineTool({
    name: "get_session_stats",
    description: "Gets search session statistics for the customer.",
    method: "GET",
    path: "/v1/stats/session",
    inputSchema: z.object(dateRange).strict(),
    handler: (input, client) => client.getSessionStats(input),
  }),
  defineTool({
    name: "get_search_application_session_stats",
    description: "Gets search session statistics for a search application.",
    method: "GET",
    path: "/v1/stats/session/{name}",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Search application id, format: searchapplications/{application_id}"),
        ...dateRange,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...range } = input;
      return client.getSearchApplicationSessionStats(name, range);
    },
  }),
  defineTool({
    name: "get_user_stats",
    description: "Gets user statistics for the customer.",
    method: "GET",
    path: "/v1/stats/user",
    inputSchema: z.object(dateRange).strict(),
    handler: (input, client) => client.getUserStats(input),
  }),
  defineTool({
    name: "get_search_application_user_stats",
    description: "Gets user statistics for a search application.",
    method: "GET",
    path: "/v1/stats/user/{name}",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Search application id, format: searchapplications/{application_id}"),
        ...dateRange,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...range } = input;
      return client.getSearchApplicationUserStats(name, range);
    },
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running operation.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: z.string().min(1).describe("The name of the operation resource.") }).strict(),
    handler: (input, client) => client.getOperation(input.name),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists operations that match the specified filter.",
    method: "GET",
    path: "/v1/{name}/lro",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("The name of the operation's parent resource."),
        filter: z.string().optional(),
        pageSize,
        pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.listOperations(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "initialize_customer",
    description: "Enables third-party support in Google Cloud Search for the customer.",
    method: "POST",
    path: "/v1:initializeCustomer",
    inputSchema: z.object({ body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.initializeCustomer(input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: CloudSearchClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error("Unknown MCP tool");
  }
  return tool.handler(args, client);
}
