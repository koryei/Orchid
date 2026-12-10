/**
 * Semantic MCP server for the AWS Clean Rooms Service API (2022-02-17).
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency {@link CleanRoomsClient}. Tool `method`/`path` metadata is
 * derived from {@link SDK_ENDPOINTS}, so SDK and MCP can never drift apart.
 */
import { z } from "zod";
import {
  CleanRoomsClient,
  SDK_ENDPOINTS,
  type JsonObject,
  type OperationId,
  type PathParams,
  type QueryParams,
} from "./client";

/** Context handed to MCP tool handlers. */
export interface McpToolContext {
  readonly client: CleanRoomsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CleanRoomsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CleanRoomsClient) => Promise<unknown>;
}

const ENDPOINTS_BY_ID = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

let sharedClient: CleanRoomsClient | null = null;

/** Lazily created default client used when a handler receives no explicit one. */
export function getSharedClient(): CleanRoomsClient {
  if (sharedClient === null) {
    sharedClient = new CleanRoomsClient();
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
    handler: (input: unknown, client?: CleanRoomsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

interface OperationToolConfig<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: S;
  readonly queryKeys?: readonly string[];
  readonly hasBody?: boolean;
}

function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Picks query parameters from `record`, sorted by key for deterministic URLs. */
function toQuery(record: Record<string, unknown>, keys: readonly string[]): QueryParams {
  const query: QueryParams = {};
  for (const key of [...keys].sort()) {
    const value = record[key];
    if (value === undefined) {
      continue;
    }
    query[key] = Array.isArray(value) ? value.map((item) => String(item)) : String(value);
  }
  return query;
}

function toBody(
  record: Record<string, unknown>,
  reserved: readonly string[]
): JsonObject | undefined {
  const body: JsonObject = {};
  let size = 0;
  for (const [key, value] of Object.entries(record)) {
    if (reserved.includes(key) || value === undefined) {
      continue;
    }
    body[key] = value;
    size += 1;
  }
  return size === 0 ? undefined : body;
}

/**
 * Declares one MCP tool for an operation that already exists in
 * {@link SDK_ENDPOINTS}. Path parameters are taken from the path template and
 * filled from the validated input, query parameters are listed explicitly and
 * every remaining input key becomes the JSON request body.
 */
function operationTool<S extends z.ZodTypeAny>(config: OperationToolConfig<S>): McpTool {
  const endpoint = ENDPOINTS_BY_ID.get(config.name);
  if (endpoint === undefined) {
    throw new Error(`Unknown operation: ${config.name}`);
  }
  const pathParams = pathParamNames(endpoint.path);
  const queryKeys = config.queryKeys ?? [];
  return defineTool({
    name: config.name,
    description: config.description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: config.inputSchema,
    handler: (input, client) => {
      const record = input as Record<string, unknown>;
      const resolvedPathParams: PathParams = {};
      for (const key of pathParams) {
        resolvedPathParams[key] = String(record[key]);
      }
      return client.invoke(config.name, {
        pathParams: resolvedPathParams,
        query: toQuery(record, queryKeys),
        body: config.hasBody === true ? toBody(record, [...pathParams, ...queryKeys]) : undefined,
      });
    },
  });
}

const uuid = z
  .string()
  .length(36)
  .regex(/^.*[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}.*$/)
  .describe("Resource identifier (UUID form).");
const arn = z.string().min(1).max(200).describe("Amazon Resource Name.");
const alias = z
  .string()
  .max(128)
  .regex(/^[a-zA-Z0-9_](([a-zA-Z0-9_ ]+-)*([a-zA-Z0-9_ ]+))?$/)
  .describe("Table or schema alias name.");
const pagination = {
  nextToken: z.string().max(10240).optional().describe("Token for the next page of results."),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum number of results per call."),
};
const analysisRuleType = z
  .enum(["AGGREGATION", "LIST", "CUSTOM"])
  .describe("The analysis rule type.");
const queryLogStatus = z
  .enum(["ENABLED", "DISABLED"])
  .describe("Whether query logging is enabled for the collaboration.");
const tagMap = z
  .record(z.string().min(1), z.string().max(256))
  .refine((value) => Object.keys(value).length <= 200, "at most 200 tags")
  .describe("Tags assigned to the resource.");
const policy = z
  .record(z.string(), z.unknown())
  .describe("Analysis rule policy object, e.g. { v1: { aggregation: { ... } } }.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  operationTool({
    name: "BatchGetCollaborationAnalysisTemplate",
    description:
      "Retrieves multiple analysis templates within a collaboration by their Amazon Resource Names (ARNs).",
    hasBody: true,
    inputSchema: z
      .object({
        collaborationIdentifier: uuid,
        analysisTemplateArns: z.array(arn).min(1).max(10),
      })
      .strict(),
  }),
  operationTool({
    name: "BatchGetSchema",
    description: "Retrieves multiple schemas by their identifiers.",
    hasBody: true,
    inputSchema: z
      .object({
        collaborationIdentifier: uuid,
        names: z.array(alias).min(1).max(25),
      })
      .strict(),
  }),
  operationTool({
    name: "CreateAnalysisTemplate",
    description: "Creates a new analysis template.",
    hasBody: true,
    inputSchema: z
      .object({
        membershipIdentifier: uuid,
        name: alias,
        format: z.enum(["SQL"]).describe("The format of the analysis template."),
        source: z
          .object({ text: z.string().max(15000).optional() })
          .describe("The structure that defines the body of the analysis template."),
        description: z.string().max(255).optional(),
        tags: tagMap.optional(),
        analysisParameters: z
          .array(
            z.object({
              name: z.string().min(1).max(100),
              type: z.enum([
                "SMALLINT",
                "INTEGER",
                "BIGINT",
                "DECIMAL",
                "REAL",
                "DOUBLE_PRECISION",
                "BOOLEAN",
                "CHAR",
                "VARCHAR",
                "DATE",
                "TIMESTAMP",
                "TIMESTAMPTZ",
                "TIME",
                "TIMETZ",
                "VARBYTE",
              ]),
              defaultValue: z.string().max(250).optional(),
            })
          )
          .max(10)
          .optional(),
      })
      .strict(),
  }),
  operationTool({
    name: "ListAnalysisTemplates",
    description: "Lists analysis templates that the caller owns.",
    queryKeys: ["nextToken", "maxResults"],
    inputSchema: z.object({ membershipIdentifier: uuid, ...pagination }).strict(),
  }),
  operationTool({
    name: "CreateCollaboration",
    description: "Creates a new collaboration.",
    hasBody: true,
    inputSchema: z
      .object({
        members: z
          .array(
            z.object({
              accountId: z.string().regex(/^\d{12}$/),
              memberAbilities: z.array(z.enum(["CAN_QUERY", "CAN_RECEIVE_RESULTS"])),
              displayName: z.string().min(1).max(100),
            })
          )
          .max(9),
        name: z.string().min(1).max(100),
        description: z.string().min(1).max(255),
        creatorMemberAbilities: z.array(z.enum(["CAN_QUERY", "CAN_RECEIVE_RESULTS"])),
        creatorDisplayName: z.string().min(1).max(100),
        queryLogStatus,
        dataEncryptionMetadata: z
          .object({
            allowCleartext: z.boolean(),
            allowDuplicates: z.boolean(),
            allowJoinsOnColumnsWithDifferentNames: z.boolean(),
            preserveNulls: z.boolean(),
          })
          .optional(),
        tags: tagMap.optional(),
      })
      .strict(),
  }),
  operationTool({
    name: "ListCollaborations",
    description: "Lists collaborations the caller owns, is active in, or has been invited to.",
    queryKeys: ["nextToken", "maxResults", "memberStatus"],
    inputSchema: z
      .object({
        ...pagination,
        memberStatus: z.enum(["INVITED", "ACTIVE"]).optional(),
      })
      .strict(),
  }),
  operationTool({
    name: "CreateConfiguredTable",
    description: "Creates a new configured table resource.",
    hasBody: true,
    inputSchema: z
      .object({
        name: z.string().min(1).max(100),
        tableReference: z.object({
          glue: z
            .object({ tableName: z.string().max(128), databaseName: z.string().max(128) })
            .optional(),
        }),
        allowedColumns: z.array(z.string().min(1).max(128)).min(1).max(100),
        analysisMethod: z.enum(["DIRECT_QUERY"]),
        description: z.string().max(255).optional(),
        tags: tagMap.optional(),
      })
      .strict(),
  }),
  operationTool({
    name: "ListConfiguredTables",
    description: "Lists configured tables.",
    queryKeys: ["nextToken", "maxResults"],
    inputSchema: z.object(pagination).strict(),
  }),
  operationTool({
    name: "CreateConfiguredTableAnalysisRule",
    description: "Creates a new analysis rule for a configured table.",
    hasBody: true,
    inputSchema: z
      .object({ configuredTableIdentifier: uuid, analysisRuleType, analysisRulePolicy: policy })
      .strict(),
  }),
  operationTool({
    name: "CreateConfiguredTableAssociation",
    description:
      "Creates a configured table association, linking a configured table with a collaboration.",
    hasBody: true,
    inputSchema: z
      .object({
        membershipIdentifier: uuid,
        name: alias,
        configuredTableIdentifier: uuid,
        roleArn: z.string().min(32).max(512),
        description: z.string().max(255).optional(),
        tags: tagMap.optional(),
      })
      .strict(),
  }),
  operationTool({
    name: "ListConfiguredTableAssociations",
    description: "Lists configured table associations for a membership.",
    queryKeys: ["nextToken", "maxResults"],
    inputSchema: z.object({ membershipIdentifier: uuid, ...pagination }).strict(),
  }),
  operationTool({
    name: "CreateMembership",
    description: "Creates a membership for a specific collaboration identifier and joins it.",
    hasBody: true,
    inputSchema: z
      .object({ collaborationIdentifier: uuid, queryLogStatus, tags: tagMap.optional() })
      .strict(),
  }),
  operationTool({
    name: "ListMemberships",
    description: "Lists all membership resources within the caller's account.",
    queryKeys: ["nextToken", "maxResults", "status"],
    inputSchema: z
      .object({
        ...pagination,
        status: z.enum(["ACTIVE", "REMOVED", "COLLABORATION_DELETED"]).optional(),
      })
      .strict(),
  }),
  operationTool({
    name: "DeleteAnalysisTemplate",
    description: "Deletes an analysis template.",
    inputSchema: z
      .object({ membershipIdentifier: uuid, analysisTemplateIdentifier: uuid })
      .strict(),
  }),
  operationTool({
    name: "GetAnalysisTemplate",
    description: "Retrieves an analysis template.",
    inputSchema: z
      .object({ membershipIdentifier: uuid, analysisTemplateIdentifier: uuid })
      .strict(),
  }),
  operationTool({
    name: "UpdateAnalysisTemplate",
    description: "Updates the analysis template metadata.",
    hasBody: true,
    inputSchema: z
      .object({
        membershipIdentifier: uuid,
        analysisTemplateIdentifier: uuid,
        description: z.string().max(255).optional(),
      })
      .strict(),
  }),
  operationTool({
    name: "DeleteCollaboration",
    description: "Deletes a collaboration. It can only be called by the collaboration owner.",
    inputSchema: z.object({ collaborationIdentifier: uuid }).strict(),
  }),
  operationTool({
    name: "GetCollaboration",
    description: "Returns metadata about a collaboration.",
    inputSchema: z.object({ collaborationIdentifier: uuid }).strict(),
  }),
  operationTool({
    name: "UpdateCollaboration",
    description:
      "Updates collaboration metadata. It can only be called by the collaboration owner.",
    hasBody: true,
    inputSchema: z
      .object({
        collaborationIdentifier: uuid,
        name: z.string().min(1).max(100).optional(),
        description: z.string().min(1).max(255).optional(),
      })
      .strict(),
  }),
  operationTool({
    name: "DeleteConfiguredTable",
    description: "Deletes a configured table.",
    inputSchema: z.object({ configuredTableIdentifier: uuid }).strict(),
  }),
  operationTool({
    name: "GetConfiguredTable",
    description: "Retrieves a configured table.",
    inputSchema: z.object({ configuredTableIdentifier: uuid }).strict(),
  }),
  operationTool({
    name: "UpdateConfiguredTable",
    description: "Updates a configured table.",
    hasBody: true,
    inputSchema: z
      .object({
        configuredTableIdentifier: uuid,
        name: z.string().min(1).max(100).optional(),
        description: z.string().max(255).optional(),
      })
      .strict(),
  }),
  operationTool({
    name: "DeleteConfiguredTableAnalysisRule",
    description: "Deletes a configured table analysis rule.",
    inputSchema: z.object({ configuredTableIdentifier: uuid, analysisRuleType }).strict(),
  }),
  operationTool({
    name: "GetConfiguredTableAnalysisRule",
    description: "Retrieves a configured table analysis rule.",
    inputSchema: z.object({ configuredTableIdentifier: uuid, analysisRuleType }).strict(),
  }),
  operationTool({
    name: "UpdateConfiguredTableAnalysisRule",
    description: "Updates a configured table analysis rule.",
    hasBody: true,
    inputSchema: z
      .object({
        configuredTableIdentifier: uuid,
        analysisRuleType,
        analysisRulePolicy: policy,
      })
      .strict(),
  }),
  operationTool({
    name: "DeleteConfiguredTableAssociation",
    description: "Deletes a configured table association.",
    inputSchema: z
      .object({ membershipIdentifier: uuid, configuredTableAssociationIdentifier: uuid })
      .strict(),
  }),
  operationTool({
    name: "GetConfiguredTableAssociation",
    description: "Retrieves a configured table association.",
    inputSchema: z
      .object({ membershipIdentifier: uuid, configuredTableAssociationIdentifier: uuid })
      .strict(),
  }),
  operationTool({
    name: "UpdateConfiguredTableAssociation",
    description: "Updates a configured table association.",
    hasBody: true,
    inputSchema: z
      .object({
        membershipIdentifier: uuid,
        configuredTableAssociationIdentifier: uuid,
        description: z.string().max(255).optional(),
        roleArn: z.string().min(32).max(512).optional(),
      })
      .strict(),
  }),
  operationTool({
    name: "DeleteMember",
    description: "Removes the specified member from a collaboration.",
    inputSchema: z
      .object({ collaborationIdentifier: uuid, accountId: z.string().regex(/^\d{12}$/) })
      .strict(),
  }),
  operationTool({
    name: "DeleteMembership",
    description: "Deletes a specified membership. All resources under it must be deleted.",
    inputSchema: z.object({ membershipIdentifier: uuid }).strict(),
  }),
  operationTool({
    name: "GetMembership",
    description: "Retrieves a specified membership for an identifier.",
    inputSchema: z.object({ membershipIdentifier: uuid }).strict(),
  }),
  operationTool({
    name: "UpdateMembership",
    description: "Updates a membership.",
    hasBody: true,
    inputSchema: z
      .object({ membershipIdentifier: uuid, queryLogStatus: queryLogStatus.optional() })
      .strict(),
  }),
  operationTool({
    name: "GetCollaborationAnalysisTemplate",
    description: "Retrieves an analysis template within a collaboration.",
    inputSchema: z.object({ collaborationIdentifier: uuid, analysisTemplateArn: arn }).strict(),
  }),
  operationTool({
    name: "GetProtectedQuery",
    description: "Returns query processing metadata.",
    inputSchema: z
      .object({ membershipIdentifier: uuid, protectedQueryIdentifier: uuid })
      .strict(),
  }),
  operationTool({
    name: "UpdateProtectedQuery",
    description: "Updates the processing of a currently running query.",
    hasBody: true,
    inputSchema: z
      .object({
        membershipIdentifier: uuid,
        protectedQueryIdentifier: uuid,
        targetStatus: z.enum(["CANCELLED"]),
      })
      .strict(),
  }),
  operationTool({
    name: "GetSchema",
    description: "Retrieves the schema for a relation within a collaboration.",
    inputSchema: z.object({ collaborationIdentifier: uuid, name: alias }).strict(),
  }),
  operationTool({
    name: "GetSchemaAnalysisRule",
    description: "Retrieves a schema analysis rule.",
    inputSchema: z
      .object({ collaborationIdentifier: uuid, name: alias, type: analysisRuleType })
      .strict(),
  }),
  operationTool({
    name: "ListCollaborationAnalysisTemplates",
    description: "Lists analysis templates within a collaboration.",
    queryKeys: ["nextToken", "maxResults"],
    inputSchema: z.object({ collaborationIdentifier: uuid, ...pagination }).strict(),
  }),
  operationTool({
    name: "ListMembers",
    description: "Lists all members within a collaboration.",
    queryKeys: ["nextToken", "maxResults"],
    inputSchema: z.object({ collaborationIdentifier: uuid, ...pagination }).strict(),
  }),
  operationTool({
    name: "ListProtectedQueries",
    description: "Lists protected queries, sorted by the most recent query.",
    queryKeys: ["status", "nextToken", "maxResults"],
    inputSchema: z
      .object({
        membershipIdentifier: uuid,
        status: z
          .enum([
            "SUBMITTED",
            "STARTED",
            "CANCELLED",
            "CANCELLING",
            "FAILED",
            "SUCCESS",
            "TIMED_OUT",
          ])
          .optional(),
        ...pagination,
      })
      .strict(),
  }),
  operationTool({
    name: "StartProtectedQuery",
    description: "Creates a protected query that is started by Clean Rooms.",
    hasBody: true,
    inputSchema: z
      .object({
        membershipIdentifier: uuid,
        type: z.enum(["SQL"]),
        sqlParameters: z.object({
          queryString: z.string().max(15000).optional(),
          analysisTemplateArn: arn.optional(),
          parameters: z.record(z.string(), z.string().max(250)).optional(),
        }),
        resultConfiguration: z.object({
          outputConfiguration: z.object({
            s3: z
              .object({
                resultFormat: z.enum(["CSV", "PARQUET"]),
                bucket: z.string().min(3).max(63),
                keyPrefix: z.string().optional(),
              })
              .optional(),
          }),
        }),
      })
      .strict(),
  }),
  operationTool({
    name: "ListSchemas",
    description: "Lists the schemas for relations within a collaboration.",
    queryKeys: ["schemaType", "nextToken", "maxResults"],
    inputSchema: z
      .object({
        collaborationIdentifier: uuid,
        schemaType: z.enum(["TABLE"]).optional(),
        ...pagination,
      })
      .strict(),
  }),
  operationTool({
    name: "ListTagsForResource",
    description: "Lists all of the tags that have been added to a resource.",
    inputSchema: z.object({ resourceArn: arn }).strict(),
  }),
  operationTool({
    name: "TagResource",
    description: "Tags a resource.",
    hasBody: true,
    inputSchema: z.object({ resourceArn: arn, tags: tagMap }).strict(),
  }),
  operationTool({
    name: "UntagResource",
    description: "Removes a tag or list of tags from a resource.",
    queryKeys: ["tagKeys"],
    inputSchema: z
      .object({ resourceArn: arn, tagKeys: z.array(z.string().min(1).max(128)).min(1) })
      .strict(),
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
  client?: CleanRoomsClient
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
