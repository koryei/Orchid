import { z } from "zod";
import { ApiError, OrchidClient, type ArtifactType, type ClientOptions, type RuleType } from "./client";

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

/** Semantic MCP server exposing every operation of the Apicurio Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apicurio.local-registry-1.3.2.final-openapi";
const SERVER_VERSION = "0.0.1";

const artifactTypeSchema = z.enum([
  "AVRO",
  "PROTOBUF",
  "PROTOBUF_FD",
  "JSON",
  "OPENAPI",
  "ASYNCAPI",
  "GRAPHQL",
  "KCONNECT",
  "WSDL",
  "XSD",
  "XML",
]);

const artifactStateSchema = z.enum(["ENABLED", "DISABLED", "DEPRECATED", "DELETED"]);
const ruleTypeSchema = z.enum(["VALIDITY", "COMPATIBILITY"]);
const ifExistsSchema = z.enum(["FAIL", "UPDATE", "RETURN", "RETURN_OR_UPDATE"]);

const artifactIdSchema = z.string().min(1).describe("The artifact ID (client-provided or server-generated)");
const versionSchema = z.number().int().describe("The unique version number of the artifact content");
const ruleSchema = z.object({ type: ruleTypeSchema.optional(), config: z.string().min(1) }).strict();
const contentSchema = z
  .union([z.string(), z.record(z.string(), z.unknown())])
  .describe("Raw artifact content, as a JSON object or a raw string");

const emptySchema = z.object({}).strict();

const editableMetaSchema = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    labels: z.array(z.string()).optional(),
    properties: z.record(z.string(), z.string()).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function tool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string; schema: Schema },
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: meta.schema,
    handler: (input) => run(meta.schema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "list_artifacts",
        description: "List all artifact IDs in the registry (GET /artifacts).",
        method: "GET",
        path: "/artifacts",
        operationId: "listArtifacts",
        schema: emptySchema,
      },
      async () => client.listArtifacts()
    ),
    tool(
      {
        name: "create_artifact",
        description:
          "Create an artifact from raw content, optionally setting its ID, type and conflict behaviour (POST /artifacts).",
        method: "POST",
        path: "/artifacts",
        operationId: "createArtifact",
        schema: z
          .object({
            content: contentSchema,
            artifactType: artifactTypeSchema.optional(),
            artifactId: z.string().min(1).optional(),
            ifExists: ifExistsSchema.optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.createArtifact(parsed.content, {
          artifactType: parsed.artifactType,
          artifactId: parsed.artifactId,
          ifExists: parsed.ifExists,
        })
    ),
    tool(
      {
        name: "delete_artifact",
        description: "Delete an artifact and all of its versions (DELETE /artifacts/{artifactId}).",
        method: "DELETE",
        path: "/artifacts/{artifactId}",
        operationId: "deleteArtifact",
        schema: z.object({ artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.deleteArtifact(parsed.artifactId)
    ),
    tool(
      {
        name: "get_latest_artifact",
        description: "Get the latest version content of an artifact (GET /artifacts/{artifactId}).",
        method: "GET",
        path: "/artifacts/{artifactId}",
        operationId: "getLatestArtifact",
        schema: z.object({ artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.getLatestArtifact(parsed.artifactId)
    ),
    tool(
      {
        name: "update_artifact",
        description: "Update an artifact with new content, creating a new version (PUT /artifacts/{artifactId}).",
        method: "PUT",
        path: "/artifacts/{artifactId}",
        operationId: "updateArtifact",
        schema: z
          .object({ artifactId: artifactIdSchema, content: contentSchema, artifactType: artifactTypeSchema.optional() })
          .strict(),
      },
      async (parsed) =>
        client.updateArtifact(parsed.artifactId, parsed.content, { artifactType: parsed.artifactType })
    ),
    tool(
      {
        name: "get_artifact_metadata",
        description: "Get the metadata of an artifact's latest version (GET /artifacts/{artifactId}/meta).",
        method: "GET",
        path: "/artifacts/{artifactId}/meta",
        operationId: "getArtifactMetaData",
        schema: z.object({ artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.getArtifactMetaData(parsed.artifactId)
    ),
    tool(
      {
        name: "get_artifact_metadata_by_content",
        description: "Get metadata for the version matching raw content (POST /artifacts/{artifactId}/meta).",
        method: "POST",
        path: "/artifacts/{artifactId}/meta",
        operationId: "getArtifactMetaDataByContent",
        schema: z.object({ artifactId: artifactIdSchema, content: contentSchema }).strict(),
      },
      async (parsed) => client.getArtifactMetaDataByContent(parsed.artifactId, parsed.content)
    ),
    tool(
      {
        name: "update_artifact_metadata",
        description: "Update the editable metadata of an artifact (PUT /artifacts/{artifactId}/meta).",
        method: "PUT",
        path: "/artifacts/{artifactId}/meta",
        operationId: "updateArtifactMetaData",
        schema: z.object({ artifactId: artifactIdSchema, metadata: editableMetaSchema }).strict(),
      },
      async (parsed) => client.updateArtifactMetaData(parsed.artifactId, parsed.metadata)
    ),
    tool(
      {
        name: "delete_artifact_rules",
        description: "Delete all rules configured for an artifact (DELETE /artifacts/{artifactId}/rules).",
        method: "DELETE",
        path: "/artifacts/{artifactId}/rules",
        operationId: "deleteArtifactRules",
        schema: z.object({ artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.deleteArtifactRules(parsed.artifactId)
    ),
    tool(
      {
        name: "list_artifact_rules",
        description: "List the rules configured for an artifact (GET /artifacts/{artifactId}/rules).",
        method: "GET",
        path: "/artifacts/{artifactId}/rules",
        operationId: "listArtifactRules",
        schema: z.object({ artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.listArtifactRules(parsed.artifactId)
    ),
    tool(
      {
        name: "create_artifact_rule",
        description: "Add a rule to an artifact (POST /artifacts/{artifactId}/rules).",
        method: "POST",
        path: "/artifacts/{artifactId}/rules",
        operationId: "createArtifactRule",
        schema: z.object({ artifactId: artifactIdSchema, rule: ruleSchema }).strict(),
      },
      async (parsed) => client.createArtifactRule(parsed.artifactId, parsed.rule)
    ),
    tool(
      {
        name: "delete_artifact_rule",
        description: "Delete one rule from an artifact (DELETE /artifacts/{artifactId}/rules/{rule}).",
        method: "DELETE",
        path: "/artifacts/{artifactId}/rules/{rule}",
        operationId: "deleteArtifactRule",
        schema: z.object({ artifactId: artifactIdSchema, rule: ruleTypeSchema }).strict(),
      },
      async (parsed) => client.deleteArtifactRule(parsed.artifactId, parsed.rule)
    ),
    tool(
      {
        name: "get_artifact_rule_config",
        description: "Get the configuration of one artifact rule (GET /artifacts/{artifactId}/rules/{rule}).",
        method: "GET",
        path: "/artifacts/{artifactId}/rules/{rule}",
        operationId: "getArtifactRuleConfig",
        schema: z.object({ artifactId: artifactIdSchema, rule: ruleTypeSchema }).strict(),
      },
      async (parsed) => client.getArtifactRuleConfig(parsed.artifactId, parsed.rule)
    ),
    tool(
      {
        name: "update_artifact_rule_config",
        description: "Update the configuration of one artifact rule (PUT /artifacts/{artifactId}/rules/{rule}).",
        method: "PUT",
        path: "/artifacts/{artifactId}/rules/{rule}",
        operationId: "updateArtifactRuleConfig",
        schema: z.object({ artifactId: artifactIdSchema, rule: ruleTypeSchema, config: ruleSchema }).strict(),
      },
      async (parsed) => client.updateArtifactRuleConfig(parsed.artifactId, parsed.rule, parsed.config)
    ),
    tool(
      {
        name: "update_artifact_state",
        description: "Change the state of an artifact's latest version (PUT /artifacts/{artifactId}/state).",
        method: "PUT",
        path: "/artifacts/{artifactId}/state",
        operationId: "updateArtifactState",
        schema: z.object({ artifactId: artifactIdSchema, state: artifactStateSchema }).strict(),
      },
      async (parsed) => client.updateArtifactState(parsed.artifactId, { state: parsed.state })
    ),
    tool(
      {
        name: "test_update_artifact",
        description: "Test whether content would pass the artifact rules (PUT /artifacts/{artifactId}/test).",
        method: "PUT",
        path: "/artifacts/{artifactId}/test",
        operationId: "testUpdateArtifact",
        schema: z
          .object({ artifactId: artifactIdSchema, content: contentSchema, artifactType: artifactTypeSchema.optional() })
          .strict(),
      },
      async (parsed) =>
        client.testUpdateArtifact(parsed.artifactId, parsed.content, { artifactType: parsed.artifactType })
    ),
    tool(
      {
        name: "list_artifact_versions",
        description: "List all version numbers of an artifact (GET /artifacts/{artifactId}/versions).",
        method: "GET",
        path: "/artifacts/{artifactId}/versions",
        operationId: "listArtifactVersions",
        schema: z.object({ artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.listArtifactVersions(parsed.artifactId)
    ),
    tool(
      {
        name: "create_artifact_version",
        description: "Create a new version of an artifact from content (POST /artifacts/{artifactId}/versions).",
        method: "POST",
        path: "/artifacts/{artifactId}/versions",
        operationId: "createArtifactVersion",
        schema: z
          .object({ artifactId: artifactIdSchema, content: contentSchema, artifactType: artifactTypeSchema.optional() })
          .strict(),
      },
      async (parsed) =>
        client.createArtifactVersion(parsed.artifactId, parsed.content, { artifactType: parsed.artifactType })
    ),
    tool(
      {
        name: "get_artifact_version",
        description: "Get the content of one artifact version (GET /artifacts/{artifactId}/versions/{version}).",
        method: "GET",
        path: "/artifacts/{artifactId}/versions/{version}",
        operationId: "getArtifactVersion",
        schema: z.object({ artifactId: artifactIdSchema, version: versionSchema }).strict(),
      },
      async (parsed) => client.getArtifactVersion(parsed.artifactId, parsed.version)
    ),
    tool(
      {
        name: "delete_artifact_version_metadata",
        description:
          "Delete the editable metadata of a version (DELETE /artifacts/{artifactId}/versions/{version}/meta).",
        method: "DELETE",
        path: "/artifacts/{artifactId}/versions/{version}/meta",
        operationId: "deleteArtifactVersionMetaData",
        schema: z.object({ artifactId: artifactIdSchema, version: versionSchema }).strict(),
      },
      async (parsed) => client.deleteArtifactVersionMetaData(parsed.artifactId, parsed.version)
    ),
    tool(
      {
        name: "get_artifact_version_metadata",
        description: "Get the metadata of one artifact version (GET /artifacts/{artifactId}/versions/{version}/meta).",
        method: "GET",
        path: "/artifacts/{artifactId}/versions/{version}/meta",
        operationId: "getArtifactVersionMetaData",
        schema: z.object({ artifactId: artifactIdSchema, version: versionSchema }).strict(),
      },
      async (parsed) => client.getArtifactVersionMetaData(parsed.artifactId, parsed.version)
    ),
    tool(
      {
        name: "update_artifact_version_metadata",
        description: "Update the editable metadata of a version (PUT /artifacts/{artifactId}/versions/{version}/meta).",
        method: "PUT",
        path: "/artifacts/{artifactId}/versions/{version}/meta",
        operationId: "updateArtifactVersionMetaData",
        schema: z.object({ artifactId: artifactIdSchema, version: versionSchema, metadata: editableMetaSchema }).strict(),
      },
      async (parsed) => client.updateArtifactVersionMetaData(parsed.artifactId, parsed.version, parsed.metadata)
    ),
    tool(
      {
        name: "update_artifact_version_state",
        description: "Change the state of one artifact version (PUT /artifacts/{artifactId}/versions/{version}/state).",
        method: "PUT",
        path: "/artifacts/{artifactId}/versions/{version}/state",
        operationId: "updateArtifactVersionState",
        schema: z.object({ artifactId: artifactIdSchema, version: versionSchema, state: artifactStateSchema }).strict(),
      },
      async (parsed) =>
        client.updateArtifactVersionState(parsed.artifactId, parsed.version, { state: parsed.state })
    ),
    tool(
      {
        name: "get_artifact_by_global_id",
        description: "Get artifact version content by its global ID (GET /ids/{globalId}).",
        method: "GET",
        path: "/ids/{globalId}",
        operationId: "getArtifactByGlobalId",
        schema: z.object({ globalId: z.number().int().describe("Global identifier for an artifact version") }).strict(),
      },
      async (parsed) => client.getArtifactByGlobalId(parsed.globalId)
    ),
    tool(
      {
        name: "get_artifact_metadata_by_global_id",
        description: "Get artifact metadata by its global ID (GET /ids/{globalId}/meta).",
        method: "GET",
        path: "/ids/{globalId}/meta",
        operationId: "getArtifactMetaDataByGlobalId",
        schema: z.object({ globalId: z.number().int().describe("Global identifier for an artifact version") }).strict(),
      },
      async (parsed) => client.getArtifactMetaDataByGlobalId(parsed.globalId)
    ),
    tool(
      {
        name: "delete_all_global_rules",
        description: "Delete all globally configured rules (DELETE /rules).",
        method: "DELETE",
        path: "/rules",
        operationId: "deleteAllGlobalRules",
        schema: emptySchema,
      },
      async () => client.deleteAllGlobalRules()
    ),
    tool(
      {
        name: "list_global_rules",
        description: "List all globally configured rules (GET /rules).",
        method: "GET",
        path: "/rules",
        operationId: "listGlobalRules",
        schema: emptySchema,
      },
      async () => client.listGlobalRules()
    ),
    tool(
      {
        name: "create_global_rule",
        description: "Add a rule to the global configuration (POST /rules).",
        method: "POST",
        path: "/rules",
        operationId: "createGlobalRule",
        schema: z.object({ rule: ruleSchema }).strict(),
      },
      async (parsed) => client.createGlobalRule(parsed.rule)
    ),
    tool(
      {
        name: "delete_global_rule",
        description: "Delete a single global rule (DELETE /rules/{rule}).",
        method: "DELETE",
        path: "/rules/{rule}",
        operationId: "deleteGlobalRule",
        schema: z.object({ rule: ruleTypeSchema }).strict(),
      },
      async (parsed) => client.deleteGlobalRule(parsed.rule)
    ),
    tool(
      {
        name: "get_global_rule_config",
        description: "Get the configuration of a global rule (GET /rules/{rule}).",
        method: "GET",
        path: "/rules/{rule}",
        operationId: "getGlobalRuleConfig",
        schema: z.object({ rule: ruleTypeSchema }).strict(),
      },
      async (parsed) => client.getGlobalRuleConfig(parsed.rule)
    ),
    tool(
      {
        name: "update_global_rule_config",
        description: "Update the configuration of a global rule (PUT /rules/{rule}).",
        method: "PUT",
        path: "/rules/{rule}",
        operationId: "updateGlobalRuleConfig",
        schema: z.object({ rule: ruleTypeSchema, config: ruleSchema }).strict(),
      },
      async (parsed) => client.updateGlobalRuleConfig(parsed.rule, parsed.config)
    ),
    tool(
      {
        name: "search_artifacts",
        description: "Search artifacts by text, name, description or labels (GET /search/artifacts).",
        method: "GET",
        path: "/search/artifacts",
        operationId: "searchArtifacts",
        schema: z
          .object({
            offset: z.number().int().min(0),
            limit: z.number().int().min(1),
            search: z.string().optional(),
            over: z.enum(["everything", "name", "description", "labels"]).optional(),
            order: z.enum(["asc", "desc"]).optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.searchArtifacts({
          offset: parsed.offset,
          limit: parsed.limit,
          search: parsed.search,
          over: parsed.over,
          order: parsed.order,
        })
    ),
    tool(
      {
        name: "search_versions",
        description: "Search the versions of a specific artifact (GET /search/artifacts/{artifactId}/versions).",
        method: "GET",
        path: "/search/artifacts/{artifactId}/versions",
        operationId: "searchVersions",
        schema: z
          .object({ artifactId: artifactIdSchema, offset: z.number().int().min(0), limit: z.number().int().min(1) })
          .strict(),
      },
      async (parsed) => client.searchVersions(parsed.artifactId, { offset: parsed.offset, limit: parsed.limit })
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ArtifactType, ClientOptions, RuleType };
