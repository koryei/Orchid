import { z } from "zod";
import { ApiError, OrchidClient, type ArtifactType, type RuleType } from "./client";
import { MAX_BODY_BYTES, MAX_OBJECT_KEYS, MAX_QUERY_VALUE_LENGTH, boundedJsonIssue, redactAuthTokens } from "./security";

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

const SERVER_NAME = "apisguru-apis-apicurio.local-registry-2.4.x-openapi";
const SERVER_VERSION = "0.0.1";
const MAX_TEXT_CHARS = 256 * 1024;

const artifactStateSchema = z.enum(["ENABLED", "DISABLED", "DEPRECATED"]);
const ruleTypeSchema = z.enum(["VALIDITY", "COMPATIBILITY"]);
const roleTypeSchema = z.enum(["READ_ONLY", "DEVELOPER", "ADMIN"]);
const ifExistsSchema = z.enum(["FAIL", "UPDATE", "RETURN", "RETURN_OR_UPDATE"]);
const sortOrderSchema = z.enum(["asc", "desc"]);
const sortBySchema = z.enum(["name", "createdOn"]);
const logLevelSchema = z.enum([
  "DEBUG",
  "TRACE",
  "WARN",
  "ERROR",
  "SEVERE",
  "WARNING",
  "INFO",
  "CONFIG",
  "FINE",
  "FINER",
  "FINEST",
]);
const artifactTypeSchema = z.string().min(1).max(256).describe("The artifact type, for example AVRO or OPENAPI");

const idSchema = z
  .string()
  .min(1)
  .max(512)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Control characters are not allowed")
  .refine((value) => !/\.\.|%2e|%2f|%5c|\\/i.test(value), "Path traversal sequences are not allowed");

const groupIdSchema = idSchema.describe("The artifact group ID");
const artifactIdSchema = idSchema.describe("The artifact ID (client-provided or server-generated)");
const versionSchema = idSchema.describe("The unique version of the artifact content");
const contentSchema = z
  .union([
    z.string().max(MAX_BODY_BYTES),
    z.record(z.string().max(256), z.unknown()).refine((value) => boundedJsonIssue(value) === null, {
      message: "Content must be bounded JSON without prototype-pollution keys",
    }),
  ])
  .describe("Raw artifact content, as a JSON object or a raw string");

const ruleSchema = z.object({ type: ruleTypeSchema.optional(), config: z.string().min(1).max(4096) }).strict();

const editableMetaSchema = z
  .object({
    name: z.string().max(512).optional(),
    description: z.string().max(4096).optional(),
    labels: z.array(z.string().max(256)).max(64).optional(),
    properties: z.record(z.string().max(256), z.string().max(4096)).optional(),
  })
  .strict();

const artifactHeadersSchema = {
  artifactType: artifactTypeSchema.optional(),
  version: z.string().max(512).optional(),
  name: z.string().max(512).optional(),
  nameEncoded: z.string().max(512).optional(),
  description: z.string().max(4096).optional(),
  descriptionEncoded: z.string().max(4096).optional(),
};

const emptySchema = z.object({}).strict();

function boundedText(text: string): string {
  if (text.length <= MAX_TEXT_CHARS) {
    return text;
  }
  return `${text.slice(0, MAX_TEXT_CHARS)}[truncated]`;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: boundedText(redactAuthTokens(text)) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = boundedText(redactAuthTokens(raw));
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
        name: "list_artifact_types",
        description: "List all configured artifact types (GET /admin/artifactTypes).",
        method: "GET",
        path: "/admin/artifactTypes",
        operationId: "listArtifactTypes",
        schema: emptySchema,
      },
      async () => client.listArtifactTypes()
    ),
    tool(
      {
        name: "list_config_properties",
        description: "List all configuration properties that have been set (GET /admin/config/properties).",
        method: "GET",
        path: "/admin/config/properties",
        operationId: "listConfigProperties",
        schema: emptySchema,
      },
      async () => client.listConfigProperties()
    ),
    tool(
      {
        name: "reset_config_property",
        description: "Reset a configuration property to its default value (DELETE /admin/config/properties/{propertyName}).",
        method: "DELETE",
        path: "/admin/config/properties/{propertyName}",
        operationId: "resetConfigProperty",
        schema: z.object({ propertyName: idSchema }).strict(),
      },
      async (parsed) => client.resetConfigProperty(parsed.propertyName)
    ),
    tool(
      {
        name: "get_config_property",
        description: "Get the value of a single configuration property (GET /admin/config/properties/{propertyName}).",
        method: "GET",
        path: "/admin/config/properties/{propertyName}",
        operationId: "getConfigProperty",
        schema: z.object({ propertyName: idSchema }).strict(),
      },
      async (parsed) => client.getConfigProperty(parsed.propertyName)
    ),
    tool(
      {
        name: "update_config_property",
        description: "Update the value of a configuration property (PUT /admin/config/properties/{propertyName}).",
        method: "PUT",
        path: "/admin/config/properties/{propertyName}",
        operationId: "updateConfigProperty",
        schema: z.object({ propertyName: idSchema, value: z.string().max(4096) }).strict(),
      },
      async (parsed) => client.updateConfigProperty(parsed.propertyName, { value: parsed.value })
    ),
    tool(
      {
        name: "export_data",
        description: "Export registry data as a ZIP archive (GET /admin/export).",
        method: "GET",
        path: "/admin/export",
        operationId: "exportData",
        schema: z.object({ forBrowser: z.boolean().optional() }).strict(),
      },
      async (parsed) => client.exportData({ forBrowser: parsed.forBrowser })
    ),
    tool(
      {
        name: "import_data",
        description: "Import previously exported registry data (POST /admin/import).",
        method: "POST",
        path: "/admin/import",
        operationId: "importData",
        schema: z
          .object({
            data: contentSchema,
            preserveGlobalId: z.boolean().optional(),
            preserveContentId: z.boolean().optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.importData(parsed.data, {
          preserveGlobalId: parsed.preserveGlobalId,
          preserveContentId: parsed.preserveContentId,
        })
    ),
    tool(
      {
        name: "list_log_configurations",
        description: "List all configured logging levels (GET /admin/loggers).",
        method: "GET",
        path: "/admin/loggers",
        operationId: "listLogConfigurations",
        schema: emptySchema,
      },
      async () => client.listLogConfigurations()
    ),
    tool(
      {
        name: "remove_log_configuration",
        description: "Remove the logger configuration for a named logger (DELETE /admin/loggers/{logger}).",
        method: "DELETE",
        path: "/admin/loggers/{logger}",
        operationId: "removeLogConfiguration",
        schema: z.object({ logger: idSchema }).strict(),
      },
      async (parsed) => client.removeLogConfiguration(parsed.logger)
    ),
    tool(
      {
        name: "get_log_configuration",
        description: "Get the configuration of a named logger (GET /admin/loggers/{logger}).",
        method: "GET",
        path: "/admin/loggers/{logger}",
        operationId: "getLogConfiguration",
        schema: z.object({ logger: idSchema }).strict(),
      },
      async (parsed) => client.getLogConfiguration(parsed.logger)
    ),
    tool(
      {
        name: "set_log_configuration",
        description: "Set the configuration of a named logger (PUT /admin/loggers/{logger}).",
        method: "PUT",
        path: "/admin/loggers/{logger}",
        operationId: "setLogConfiguration",
        schema: z.object({ logger: idSchema, level: logLevelSchema }).strict(),
      },
      async (parsed) => client.setLogConfiguration(parsed.logger, { level: parsed.level })
    ),
    tool(
      {
        name: "list_role_mappings",
        description: "List all configured role mappings (GET /admin/roleMappings).",
        method: "GET",
        path: "/admin/roleMappings",
        operationId: "listRoleMappings",
        schema: emptySchema,
      },
      async () => client.listRoleMappings()
    ),
    tool(
      {
        name: "create_role_mapping",
        description: "Create a mapping between a principal and a role (POST /admin/roleMappings).",
        method: "POST",
        path: "/admin/roleMappings",
        operationId: "createRoleMapping",
        schema: z
          .object({
            principalId: idSchema,
            role: roleTypeSchema,
            principalName: z.string().max(512).optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.createRoleMapping({
          principalId: parsed.principalId,
          role: parsed.role,
          principalName: parsed.principalName,
        })
    ),
    tool(
      {
        name: "delete_role_mapping",
        description: "Delete the role mapping of a principal (DELETE /admin/roleMappings/{principalId}).",
        method: "DELETE",
        path: "/admin/roleMappings/{principalId}",
        operationId: "deleteRoleMapping",
        schema: z.object({ principalId: idSchema }).strict(),
      },
      async (parsed) => client.deleteRoleMapping(parsed.principalId)
    ),
    tool(
      {
        name: "get_role_mapping",
        description: "Get the role mapping of a principal (GET /admin/roleMappings/{principalId}).",
        method: "GET",
        path: "/admin/roleMappings/{principalId}",
        operationId: "getRoleMapping",
        schema: z.object({ principalId: idSchema }).strict(),
      },
      async (parsed) => client.getRoleMapping(parsed.principalId)
    ),
    tool(
      {
        name: "update_role_mapping",
        description: "Update the role of a principal (PUT /admin/roleMappings/{principalId}).",
        method: "PUT",
        path: "/admin/roleMappings/{principalId}",
        operationId: "updateRoleMapping",
        schema: z.object({ principalId: idSchema, role: roleTypeSchema }).strict(),
      },
      async (parsed) => client.updateRoleMapping(parsed.principalId, { role: parsed.role })
    ),
    tool(
      {
        name: "delete_all_global_rules",
        description: "Delete all globally configured rules (DELETE /admin/rules).",
        method: "DELETE",
        path: "/admin/rules",
        operationId: "deleteAllGlobalRules",
        schema: emptySchema,
      },
      async () => client.deleteAllGlobalRules()
    ),
    tool(
      {
        name: "list_global_rules",
        description: "List all globally configured rules (GET /admin/rules).",
        method: "GET",
        path: "/admin/rules",
        operationId: "listGlobalRules",
        schema: emptySchema,
      },
      async () => client.listGlobalRules()
    ),
    tool(
      {
        name: "create_global_rule",
        description: "Add a rule to the global configuration (POST /admin/rules).",
        method: "POST",
        path: "/admin/rules",
        operationId: "createGlobalRule",
        schema: z.object({ rule: ruleSchema }).strict(),
      },
      async (parsed) => client.createGlobalRule(parsed.rule)
    ),
    tool(
      {
        name: "delete_global_rule",
        description: "Delete a single global rule (DELETE /admin/rules/{rule}).",
        method: "DELETE",
        path: "/admin/rules/{rule}",
        operationId: "deleteGlobalRule",
        schema: z.object({ rule: ruleTypeSchema }).strict(),
      },
      async (parsed) => client.deleteGlobalRule(parsed.rule)
    ),
    tool(
      {
        name: "get_global_rule_config",
        description: "Get the configuration of a global rule (GET /admin/rules/{rule}).",
        method: "GET",
        path: "/admin/rules/{rule}",
        operationId: "getGlobalRuleConfig",
        schema: z.object({ rule: ruleTypeSchema }).strict(),
      },
      async (parsed) => client.getGlobalRuleConfig(parsed.rule)
    ),
    tool(
      {
        name: "update_global_rule_config",
        description: "Update the configuration of a global rule (PUT /admin/rules/{rule}).",
        method: "PUT",
        path: "/admin/rules/{rule}",
        operationId: "updateGlobalRuleConfig",
        schema: z.object({ rule: ruleTypeSchema, config: ruleSchema }).strict(),
      },
      async (parsed) => client.updateGlobalRuleConfig(parsed.rule, parsed.config)
    ),
    tool(
      {
        name: "list_groups",
        description: "List groups in the registry, paged (GET /groups).",
        method: "GET",
        path: "/groups",
        operationId: "listGroups",
        schema: z
          .object({
            limit: z.number().int().min(1).optional(),
            offset: z.number().int().min(0).optional(),
            order: sortOrderSchema.optional(),
            orderby: sortBySchema.optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.listGroups({ limit: parsed.limit, offset: parsed.offset, order: parsed.order, orderby: parsed.orderby })
    ),
    tool(
      {
        name: "create_group",
        description: "Create a new group (POST /groups).",
        method: "POST",
        path: "/groups",
        operationId: "createGroup",
        schema: z
          .object({
            id: idSchema,
            description: z.string().max(4096).optional(),
            properties: z.record(z.string().max(256), z.string().max(4096)).optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.createGroup({ id: parsed.id, description: parsed.description, properties: parsed.properties })
    ),
    tool(
      {
        name: "delete_group_by_id",
        description: "Delete a group by its ID (DELETE /groups/{groupId}).",
        method: "DELETE",
        path: "/groups/{groupId}",
        operationId: "deleteGroupById",
        schema: z.object({ groupId: groupIdSchema }).strict(),
      },
      async (parsed) => client.deleteGroupById(parsed.groupId)
    ),
    tool(
      {
        name: "get_group_by_id",
        description: "Get a group by its ID (GET /groups/{groupId}).",
        method: "GET",
        path: "/groups/{groupId}",
        operationId: "getGroupById",
        schema: z.object({ groupId: groupIdSchema }).strict(),
      },
      async (parsed) => client.getGroupById(parsed.groupId)
    ),
    tool(
      {
        name: "delete_artifacts_in_group",
        description: "Delete every artifact in a group (DELETE /groups/{groupId}/artifacts).",
        method: "DELETE",
        path: "/groups/{groupId}/artifacts",
        operationId: "deleteArtifactsInGroup",
        schema: z.object({ groupId: groupIdSchema }).strict(),
      },
      async (parsed) => client.deleteArtifactsInGroup(parsed.groupId)
    ),
    tool(
      {
        name: "list_artifacts_in_group",
        description: "List artifacts in a group, paged (GET /groups/{groupId}/artifacts).",
        method: "GET",
        path: "/groups/{groupId}/artifacts",
        operationId: "listArtifactsInGroup",
        schema: z
          .object({
            groupId: groupIdSchema,
            limit: z.number().int().min(1).optional(),
            offset: z.number().int().min(0).optional(),
            order: sortOrderSchema.optional(),
            orderby: sortBySchema.optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.listArtifactsInGroup(parsed.groupId, {
          limit: parsed.limit,
          offset: parsed.offset,
          order: parsed.order,
          orderby: parsed.orderby,
        })
    ),
    tool(
      {
        name: "create_artifact",
        description: "Create a new artifact in a group from raw content (POST /groups/{groupId}/artifacts).",
        method: "POST",
        path: "/groups/{groupId}/artifacts",
        operationId: "createArtifact",
        schema: z
          .object({
            groupId: groupIdSchema,
            content: contentSchema,
            artifactId: idSchema.optional(),
            ifExists: ifExistsSchema.optional(),
            canonical: z.boolean().optional(),
            ...artifactHeadersSchema,
          })
          .strict(),
      },
      async (parsed) =>
        client.createArtifact(parsed.groupId, parsed.content, {
          artifactId: parsed.artifactId,
          ifExists: parsed.ifExists,
          canonical: parsed.canonical,
          artifactType: parsed.artifactType,
          version: parsed.version,
          name: parsed.name,
          nameEncoded: parsed.nameEncoded,
          description: parsed.description,
          descriptionEncoded: parsed.descriptionEncoded,
        })
    ),
    tool(
      {
        name: "delete_artifact",
        description: "Delete an artifact and all its versions (DELETE /groups/{groupId}/artifacts/{artifactId}).",
        method: "DELETE",
        path: "/groups/{groupId}/artifacts/{artifactId}",
        operationId: "deleteArtifact",
        schema: z.object({ groupId: groupIdSchema, artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.deleteArtifact(parsed.groupId, parsed.artifactId)
    ),
    tool(
      {
        name: "get_latest_artifact",
        description: "Get the latest version content of an artifact (GET /groups/{groupId}/artifacts/{artifactId}).",
        method: "GET",
        path: "/groups/{groupId}/artifacts/{artifactId}",
        operationId: "getLatestArtifact",
        schema: z
          .object({ groupId: groupIdSchema, artifactId: artifactIdSchema, dereference: z.boolean().optional() })
          .strict(),
      },
      async (parsed) =>
        client.getLatestArtifact(parsed.groupId, parsed.artifactId, { dereference: parsed.dereference })
    ),
    tool(
      {
        name: "update_artifact",
        description: "Update an artifact with new content (PUT /groups/{groupId}/artifacts/{artifactId}).",
        method: "PUT",
        path: "/groups/{groupId}/artifacts/{artifactId}",
        operationId: "updateArtifact",
        schema: z
          .object({
            groupId: groupIdSchema,
            artifactId: artifactIdSchema,
            content: contentSchema,
            ...artifactHeadersSchema,
          })
          .strict(),
      },
      async (parsed) =>
        client.updateArtifact(parsed.groupId, parsed.artifactId, parsed.content, {
          artifactType: parsed.artifactType,
          version: parsed.version,
          name: parsed.name,
          nameEncoded: parsed.nameEncoded,
          description: parsed.description,
          descriptionEncoded: parsed.descriptionEncoded,
        })
    ),
    tool(
      {
        name: "get_artifact_metadata",
        description: "Get the metadata of an artifact (GET /groups/{groupId}/artifacts/{artifactId}/meta).",
        method: "GET",
        path: "/groups/{groupId}/artifacts/{artifactId}/meta",
        operationId: "getArtifactMetaData",
        schema: z.object({ groupId: groupIdSchema, artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.getArtifactMetaData(parsed.groupId, parsed.artifactId)
    ),
    tool(
      {
        name: "get_artifact_version_metadata_by_content",
        description:
          "Get version metadata matching raw content (POST /groups/{groupId}/artifacts/{artifactId}/meta).",
        method: "POST",
        path: "/groups/{groupId}/artifacts/{artifactId}/meta",
        operationId: "getArtifactVersionMetaDataByContent",
        schema: z
          .object({
            groupId: groupIdSchema,
            artifactId: artifactIdSchema,
            content: contentSchema,
            canonical: z.boolean().optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.getArtifactVersionMetaDataByContent(parsed.groupId, parsed.artifactId, parsed.content, {
          canonical: parsed.canonical,
        })
    ),
    tool(
      {
        name: "update_artifact_metadata",
        description: "Update editable artifact metadata (PUT /groups/{groupId}/artifacts/{artifactId}/meta).",
        method: "PUT",
        path: "/groups/{groupId}/artifacts/{artifactId}/meta",
        operationId: "updateArtifactMetaData",
        schema: z
          .object({ groupId: groupIdSchema, artifactId: artifactIdSchema, metadata: editableMetaSchema })
          .strict(),
      },
      async (parsed) => client.updateArtifactMetaData(parsed.groupId, parsed.artifactId, parsed.metadata)
    ),
    tool(
      {
        name: "get_artifact_owner",
        description: "Get the owner of an artifact (GET /groups/{groupId}/artifacts/{artifactId}/owner).",
        method: "GET",
        path: "/groups/{groupId}/artifacts/{artifactId}/owner",
        operationId: "getArtifactOwner",
        schema: z.object({ groupId: groupIdSchema, artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.getArtifactOwner(parsed.groupId, parsed.artifactId)
    ),
    tool(
      {
        name: "update_artifact_owner",
        description: "Change the owner of an artifact (PUT /groups/{groupId}/artifacts/{artifactId}/owner).",
        method: "PUT",
        path: "/groups/{groupId}/artifacts/{artifactId}/owner",
        operationId: "updateArtifactOwner",
        schema: z
          .object({ groupId: groupIdSchema, artifactId: artifactIdSchema, owner: z.string().min(1).max(512) })
          .strict(),
      },
      async (parsed) => client.updateArtifactOwner(parsed.groupId, parsed.artifactId, { owner: parsed.owner })
    ),
    tool(
      {
        name: "delete_artifact_rules",
        description: "Delete all rules of an artifact (DELETE /groups/{groupId}/artifacts/{artifactId}/rules).",
        method: "DELETE",
        path: "/groups/{groupId}/artifacts/{artifactId}/rules",
        operationId: "deleteArtifactRules",
        schema: z.object({ groupId: groupIdSchema, artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.deleteArtifactRules(parsed.groupId, parsed.artifactId)
    ),
    tool(
      {
        name: "list_artifact_rules",
        description: "List the rules configured for an artifact (GET /groups/{groupId}/artifacts/{artifactId}/rules).",
        method: "GET",
        path: "/groups/{groupId}/artifacts/{artifactId}/rules",
        operationId: "listArtifactRules",
        schema: z.object({ groupId: groupIdSchema, artifactId: artifactIdSchema }).strict(),
      },
      async (parsed) => client.listArtifactRules(parsed.groupId, parsed.artifactId)
    ),
    tool(
      {
        name: "create_artifact_rule",
        description: "Add a rule to an artifact (POST /groups/{groupId}/artifacts/{artifactId}/rules).",
        method: "POST",
        path: "/groups/{groupId}/artifacts/{artifactId}/rules",
        operationId: "createArtifactRule",
        schema: z.object({ groupId: groupIdSchema, artifactId: artifactIdSchema, rule: ruleSchema }).strict(),
      },
      async (parsed) => client.createArtifactRule(parsed.groupId, parsed.artifactId, parsed.rule)
    ),
    tool(
      {
        name: "delete_artifact_rule",
        description: "Delete one rule of an artifact (DELETE /groups/{groupId}/artifacts/{artifactId}/rules/{rule}).",
        method: "DELETE",
        path: "/groups/{groupId}/artifacts/{artifactId}/rules/{rule}",
        operationId: "deleteArtifactRule",
        schema: z.object({ groupId: groupIdSchema, artifactId: artifactIdSchema, rule: ruleTypeSchema }).strict(),
      },
      async (parsed) => client.deleteArtifactRule(parsed.groupId, parsed.artifactId, parsed.rule)
    ),
    tool(
      {
        name: "get_artifact_rule_config",
        description: "Get the configuration of one artifact rule (GET /groups/{groupId}/artifacts/{artifactId}/rules/{rule}).",
        method: "GET",
        path: "/groups/{groupId}/artifacts/{artifactId}/rules/{rule}",
        operationId: "getArtifactRuleConfig",
        schema: z.object({ groupId: groupIdSchema, artifactId: artifactIdSchema, rule: ruleTypeSchema }).strict(),
      },
      async (parsed) => client.getArtifactRuleConfig(parsed.groupId, parsed.artifactId, parsed.rule)
    ),
    tool(
      {
        name: "update_artifact_rule_config",
        description:
          "Update the configuration of one artifact rule (PUT /groups/{groupId}/artifacts/{artifactId}/rules/{rule}).",
        method: "PUT",
        path: "/groups/{groupId}/artifacts/{artifactId}/rules/{rule}",
        operationId: "updateArtifactRuleConfig",
        schema: z
          .object({
            groupId: groupIdSchema,
            artifactId: artifactIdSchema,
            rule: ruleTypeSchema,
            config: ruleSchema,
          })
          .strict(),
      },
      async (parsed) => client.updateArtifactRuleConfig(parsed.groupId, parsed.artifactId, parsed.rule, parsed.config)
    ),
    tool(
      {
        name: "update_artifact_state",
        description: "Update the state of an artifact (PUT /groups/{groupId}/artifacts/{artifactId}/state).",
        method: "PUT",
        path: "/groups/{groupId}/artifacts/{artifactId}/state",
        operationId: "updateArtifactState",
        schema: z
          .object({ groupId: groupIdSchema, artifactId: artifactIdSchema, state: artifactStateSchema })
          .strict(),
      },
      async (parsed) => client.updateArtifactState(parsed.groupId, parsed.artifactId, { state: parsed.state })
    ),
    tool(
      {
        name: "test_update_artifact",
        description: "Test content against the artifact rules (PUT /groups/{groupId}/artifacts/{artifactId}/test).",
        method: "PUT",
        path: "/groups/{groupId}/artifacts/{artifactId}/test",
        operationId: "testUpdateArtifact",
        schema: z
          .object({ groupId: groupIdSchema, artifactId: artifactIdSchema, content: contentSchema })
          .strict(),
      },
      async (parsed) => client.testUpdateArtifact(parsed.groupId, parsed.artifactId, parsed.content)
    ),
    tool(
      {
        name: "list_artifact_versions",
        description: "List the versions of an artifact (GET /groups/{groupId}/artifacts/{artifactId}/versions).",
        method: "GET",
        path: "/groups/{groupId}/artifacts/{artifactId}/versions",
        operationId: "listArtifactVersions",
        schema: z
          .object({
            groupId: groupIdSchema,
            artifactId: artifactIdSchema,
            offset: z.number().int().min(0).optional(),
            limit: z.number().int().min(1).optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.listArtifactVersions(parsed.groupId, parsed.artifactId, {
          offset: parsed.offset,
          limit: parsed.limit,
        })
    ),
    tool(
      {
        name: "create_artifact_version",
        description: "Create a new artifact version (POST /groups/{groupId}/artifacts/{artifactId}/versions).",
        method: "POST",
        path: "/groups/{groupId}/artifacts/{artifactId}/versions",
        operationId: "createArtifactVersion",
        schema: z
          .object({
            groupId: groupIdSchema,
            artifactId: artifactIdSchema,
            content: contentSchema,
            ...artifactHeadersSchema,
          })
          .strict(),
      },
      async (parsed) =>
        client.createArtifactVersion(parsed.groupId, parsed.artifactId, parsed.content, {
          artifactType: parsed.artifactType,
          version: parsed.version,
          name: parsed.name,
          nameEncoded: parsed.nameEncoded,
          description: parsed.description,
          descriptionEncoded: parsed.descriptionEncoded,
        })
    ),
    tool(
      {
        name: "delete_artifact_version",
        description:
          "Delete one version of an artifact (DELETE /groups/{groupId}/artifacts/{artifactId}/versions/{version}).",
        method: "DELETE",
        path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}",
        operationId: "deleteArtifactVersion",
        schema: z
          .object({ groupId: groupIdSchema, artifactId: artifactIdSchema, version: versionSchema })
          .strict(),
      },
      async (parsed) => client.deleteArtifactVersion(parsed.groupId, parsed.artifactId, parsed.version)
    ),
    tool(
      {
        name: "get_artifact_version",
        description: "Get the content of one version (GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}).",
        method: "GET",
        path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}",
        operationId: "getArtifactVersion",
        schema: z
          .object({
            groupId: groupIdSchema,
            artifactId: artifactIdSchema,
            version: versionSchema,
            dereference: z.boolean().optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.getArtifactVersion(parsed.groupId, parsed.artifactId, parsed.version, {
          dereference: parsed.dereference,
        })
    ),
    tool(
      {
        name: "delete_artifact_version_metadata",
        description:
          "Delete the editable metadata of a version (DELETE /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta).",
        method: "DELETE",
        path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta",
        operationId: "deleteArtifactVersionMetaData",
        schema: z
          .object({ groupId: groupIdSchema, artifactId: artifactIdSchema, version: versionSchema })
          .strict(),
      },
      async (parsed) => client.deleteArtifactVersionMetaData(parsed.groupId, parsed.artifactId, parsed.version)
    ),
    tool(
      {
        name: "get_artifact_version_metadata",
        description:
          "Get the metadata of one version (GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta).",
        method: "GET",
        path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta",
        operationId: "getArtifactVersionMetaData",
        schema: z
          .object({ groupId: groupIdSchema, artifactId: artifactIdSchema, version: versionSchema })
          .strict(),
      },
      async (parsed) => client.getArtifactVersionMetaData(parsed.groupId, parsed.artifactId, parsed.version)
    ),
    tool(
      {
        name: "update_artifact_version_metadata",
        description:
          "Update the editable metadata of a version (PUT /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta).",
        method: "PUT",
        path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta",
        operationId: "updateArtifactVersionMetaData",
        schema: z
          .object({
            groupId: groupIdSchema,
            artifactId: artifactIdSchema,
            version: versionSchema,
            metadata: editableMetaSchema,
          })
          .strict(),
      },
      async (parsed) =>
        client.updateArtifactVersionMetaData(parsed.groupId, parsed.artifactId, parsed.version, parsed.metadata)
    ),
    tool(
      {
        name: "get_artifact_version_references",
        description:
          "Get the references of one version (GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}/references).",
        method: "GET",
        path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/references",
        operationId: "getArtifactVersionReferences",
        schema: z
          .object({ groupId: groupIdSchema, artifactId: artifactIdSchema, version: versionSchema })
          .strict(),
      },
      async (parsed) => client.getArtifactVersionReferences(parsed.groupId, parsed.artifactId, parsed.version)
    ),
    tool(
      {
        name: "update_artifact_version_state",
        description:
          "Update the state of one version (PUT /groups/{groupId}/artifacts/{artifactId}/versions/{version}/state).",
        method: "PUT",
        path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/state",
        operationId: "updateArtifactVersionState",
        schema: z
          .object({
            groupId: groupIdSchema,
            artifactId: artifactIdSchema,
            version: versionSchema,
            state: artifactStateSchema,
          })
          .strict(),
      },
      async (parsed) =>
        client.updateArtifactVersionState(parsed.groupId, parsed.artifactId, parsed.version, { state: parsed.state })
    ),
    tool(
      {
        name: "get_content_by_hash",
        description: "Get artifact content by its SHA-256 hash (GET /ids/contentHashes/{contentHash}/).",
        method: "GET",
        path: "/ids/contentHashes/{contentHash}/",
        operationId: "getContentByHash",
        schema: z.object({ contentHash: idSchema }).strict(),
      },
      async (parsed) => client.getContentByHash(parsed.contentHash)
    ),
    tool(
      {
        name: "references_by_content_hash",
        description: "List artifact references by content hash (GET /ids/contentHashes/{contentHash}/references).",
        method: "GET",
        path: "/ids/contentHashes/{contentHash}/references",
        operationId: "referencesByContentHash",
        schema: z.object({ contentHash: idSchema }).strict(),
      },
      async (parsed) => client.referencesByContentHash(parsed.contentHash)
    ),
    tool(
      {
        name: "get_content_by_id",
        description: "Get artifact content by its content ID (GET /ids/contentIds/{contentId}/).",
        method: "GET",
        path: "/ids/contentIds/{contentId}/",
        operationId: "getContentById",
        schema: z.object({ contentId: z.number().int() }).strict(),
      },
      async (parsed) => client.getContentById(parsed.contentId)
    ),
    tool(
      {
        name: "references_by_content_id",
        description: "List artifact references by content ID (GET /ids/contentIds/{contentId}/references).",
        method: "GET",
        path: "/ids/contentIds/{contentId}/references",
        operationId: "referencesByContentId",
        schema: z.object({ contentId: z.number().int() }).strict(),
      },
      async (parsed) => client.referencesByContentId(parsed.contentId)
    ),
    tool(
      {
        name: "get_content_by_global_id",
        description: "Get artifact content by its global ID (GET /ids/globalIds/{globalId}).",
        method: "GET",
        path: "/ids/globalIds/{globalId}",
        operationId: "getContentByGlobalId",
        schema: z.object({ globalId: z.number().int(), dereference: z.boolean().optional() }).strict(),
      },
      async (parsed) => client.getContentByGlobalId(parsed.globalId, { dereference: parsed.dereference })
    ),
    tool(
      {
        name: "references_by_global_id",
        description: "List artifact references by global ID (GET /ids/globalIds/{globalId}/references).",
        method: "GET",
        path: "/ids/globalIds/{globalId}/references",
        operationId: "referencesByGlobalId",
        schema: z.object({ globalId: z.number().int() }).strict(),
      },
      async (parsed) => client.referencesByGlobalId(parsed.globalId)
    ),
    tool(
      {
        name: "search_artifacts",
        description: "Search artifacts by name, description, labels or properties (GET /search/artifacts).",
        method: "GET",
        path: "/search/artifacts",
        operationId: "searchArtifacts",
        schema: z
          .object({
            name: z.string().max(MAX_QUERY_VALUE_LENGTH).optional(),
            offset: z.number().int().min(0).optional(),
            limit: z.number().int().min(1).optional(),
            order: sortOrderSchema.optional(),
            orderby: sortBySchema.optional(),
            labels: z.array(z.string().max(MAX_QUERY_VALUE_LENGTH)).max(MAX_OBJECT_KEYS).optional(),
            properties: z.array(z.string().max(MAX_QUERY_VALUE_LENGTH)).max(MAX_OBJECT_KEYS).optional(),
            description: z.string().max(MAX_QUERY_VALUE_LENGTH).optional(),
            group: z.string().max(MAX_QUERY_VALUE_LENGTH).optional(),
            globalId: z.number().int().optional(),
            contentId: z.number().int().optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.searchArtifacts({
          name: parsed.name,
          offset: parsed.offset,
          limit: parsed.limit,
          order: parsed.order,
          orderby: parsed.orderby,
          labels: parsed.labels,
          properties: parsed.properties,
          description: parsed.description,
          group: parsed.group,
          globalId: parsed.globalId,
          contentId: parsed.contentId,
        })
    ),
    tool(
      {
        name: "search_artifacts_by_content",
        description: "Search artifacts having a version matching posted content (POST /search/artifacts).",
        method: "POST",
        path: "/search/artifacts",
        operationId: "searchArtifactsByContent",
        schema: z
          .object({
            content: contentSchema,
            canonical: z.boolean().optional(),
            artifactType: artifactTypeSchema.optional(),
            offset: z.number().int().min(0).optional(),
            limit: z.number().int().min(1).optional(),
            order: sortOrderSchema.optional(),
            orderby: sortBySchema.optional(),
          })
          .strict(),
      },
      async (parsed) =>
        client.searchArtifactsByContent(parsed.content, {
          canonical: parsed.canonical,
          artifactType: parsed.artifactType,
          offset: parsed.offset,
          limit: parsed.limit,
          order: parsed.order,
          orderby: parsed.orderby,
        })
    ),
    tool(
      {
        name: "get_system_info",
        description: "Get information about the running registry system (GET /system/info).",
        method: "GET",
        path: "/system/info",
        operationId: "getSystemInfo",
        schema: emptySchema,
      },
      async () => client.getSystemInfo()
    ),
    tool(
      {
        name: "get_resource_limits",
        description: "Get the resource limits applied by the registry (GET /system/limits).",
        method: "GET",
        path: "/system/limits",
        operationId: "getResourceLimits",
        schema: emptySchema,
      },
      async () => client.getResourceLimits()
    ),
    tool(
      {
        name: "get_current_user_info",
        description: "Get information about the currently authenticated user (GET /users/me).",
        method: "GET",
        path: "/users/me",
        operationId: "getCurrentUserInfo",
        schema: emptySchema,
      },
      async () => client.getCurrentUserInfo()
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

export type { ArtifactType, RuleType };
