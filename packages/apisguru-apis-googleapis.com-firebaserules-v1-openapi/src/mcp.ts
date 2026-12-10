/**
 * Semantic MCP (Model Context Protocol) server surface for the Firebase Rules API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link FirebaseRulesClient}.
 */
import { z } from "zod";
import { FirebaseRulesClient } from "./client";

/** A single MCP tool exposing one Firebase Rules operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: FirebaseRulesClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: FirebaseRulesClient) => Promise<unknown>;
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
    handler: (args: unknown, client: FirebaseRulesClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe("Google resource name, e.g. projects/my-project/rulesets/abc123");

const projectName = z.string().min(1).max(256).describe("Project resource name, e.g. projects/my-project");

/**
 * Google common query parameters supported by every operation of the API.
 * `$.xgafv` is not a valid identifier, so it is exposed as `xgafv`.
 */
const commonParamsSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    access_token: z.string().optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().optional().describe("JSONP callback."),
    fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
    key: z.string().optional().describe("API key."),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
    quotaUser: z.string().max(40).optional().describe("Arbitrary quota string, max 40 characters."),
    upload_protocol: z.string().optional().describe("Upload protocol for media."),
    uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  })
  .strict();

const fileSchema = z
  .object({
    content: z.string().describe("Textual content of the file."),
    fingerprint: z.string().optional().describe("Fingerprint associated with the file."),
    name: z.string().min(1).describe("File name."),
  })
  .strict();

const sourceSchema = z
  .object({
    files: z.array(fileSchema).min(1).describe("File set constituting the source bundle."),
  })
  .strict();

const metadataSchema = z
  .object({
    services: z.array(z.string()).optional().describe("Services this ruleset declares, e.g. cloud.firestore."),
  })
  .strict();

const rulesetSchema = z
  .object({
    attachmentPoint: z.string().optional().describe("Intended resource to which this ruleset should be released."),
    createTime: z.string().optional().describe("Output only. Creation time."),
    metadata: metadataSchema.optional(),
    name: z.string().optional().describe("Output only. Ruleset name assigned by the service."),
    source: sourceSchema.optional().describe("Source for the ruleset."),
  })
  .strict();

const releaseSchema = z
  .object({
    createTime: z.string().optional().describe("Output only. Creation time."),
    name: z.string().optional().describe("Format: projects/{project_id}/releases/{release_id}"),
    rulesetName: z.string().optional().describe("Name of the `Ruleset` referred to by this release."),
    updateTime: z.string().optional().describe("Output only. Update time."),
  })
  .strict();

const updateReleaseRequestSchema = z
  .object({
    release: releaseSchema.optional(),
    updateMask: z.string().optional().describe("Specifies which fields to update."),
  })
  .strict();

const argSchema = z
  .object({
    anyValue: z.object({}).strict().optional().describe("Argument matches any value provided."),
    exactValue: z.unknown().optional().describe("Argument exactly matches value provided."),
  })
  .strict();

const functionMockSchema = z
  .object({
    args: z.array(argSchema).optional(),
    function: z.string().optional(),
    result: z
      .object({
        undefined: z.object({}).strict().optional(),
        value: z.unknown().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const testCaseSchema = z
  .object({
    expectation: z.enum(["EXPECTATION_UNSPECIFIED", "ALLOW", "DENY"]).optional(),
    expressionReportLevel: z.enum(["LEVEL_UNSPECIFIED", "NONE", "FULL", "VISITED"]).optional(),
    functionMocks: z.array(functionMockSchema).optional(),
    pathEncoding: z.enum(["ENCODING_UNSPECIFIED", "URL_ENCODED", "PLAIN"]).optional(),
    request: z.unknown().optional().describe("Request context, service dependent."),
    resource: z.unknown().optional().describe("Optional resource value as stored before the request."),
  })
  .strict();

const testSuiteSchema = z
  .object({
    testCases: z.array(testCaseSchema).optional(),
  })
  .strict();

const testRulesetRequestSchema = z
  .object({
    source: sourceSchema.optional(),
    testSuite: testSuiteSchema.optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_ruleset",
    description: "Delete a `Ruleset` by resource name. Fails when the ruleset is still referenced by a `Release`.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, params: commonParamsSchema.optional() }).strict(),
    handler: (input, client) => client.deleteRuleset(input.name, input.params ?? {}),
  }),
  defineTool({
    name: "get_ruleset",
    description: "Get a `Ruleset` by name, including the full `Source` contents.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, params: commonParamsSchema.optional() }).strict(),
    handler: (input, client) => client.getRuleset(input.name, input.params ?? {}),
  }),
  defineTool({
    name: "patch_release",
    description: "Update a `Release` via PATCH; only `ruleset_name` updates are honored.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({ name: resourceName, body: updateReleaseRequestSchema, params: commonParamsSchema.optional() })
      .strict(),
    handler: (input, client) => client.patchRelease(input.name, input.body, input.params ?? {}),
  }),
  defineTool({
    name: "list_releases",
    description: "List the `Release` values for a project, optionally filtered by release or ruleset name.",
    method: "GET",
    path: "/v1/{name}/releases",
    inputSchema: z
      .object({
        name: projectName,
        filter: z.string().optional().describe("Release filter, e.g. name=prod* ruleset_name=uuid1234"),
        pageSize: z.number().int().min(1).max(100).optional().describe("Page size, maximum 100."),
        pageToken: z.string().optional().describe("Next page token."),
        params: commonParamsSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listReleases(
        input.name,
        { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken },
        input.params ?? {}
      ),
  }),
  defineTool({
    name: "create_release",
    description: "Create a `Release` referring to an existing `Ruleset` for a project.",
    method: "POST",
    path: "/v1/{name}/releases",
    inputSchema: z.object({ name: projectName, body: releaseSchema, params: commonParamsSchema.optional() }).strict(),
    handler: (input, client) => client.createRelease(input.name, input.body, input.params ?? {}),
  }),
  defineTool({
    name: "list_rulesets",
    description: "List `Ruleset` metadata for a project, optionally filtered by ruleset name or create time.",
    method: "GET",
    path: "/v1/{name}/rulesets",
    inputSchema: z
      .object({
        name: projectName,
        filter: z.string().optional().describe('Ruleset filter, e.g. create_time > date("2017-01-01T00:00:00Z")'),
        pageSize: z.number().int().min(1).max(100).optional().describe("Page size, maximum 100."),
        pageToken: z.string().optional().describe("Next page token."),
        params: commonParamsSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listRulesets(
        input.name,
        { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken },
        input.params ?? {}
      ),
  }),
  defineTool({
    name: "create_ruleset",
    description: "Create a `Ruleset` from `Source`; the service assigns the unique ruleset name.",
    method: "POST",
    path: "/v1/{name}/rulesets",
    inputSchema: z.object({ name: projectName, body: rulesetSchema, params: commonParamsSchema.optional() }).strict(),
    handler: (input, client) => client.createRuleset(input.name, input.body, input.params ?? {}),
  }),
  defineTool({
    name: "get_release_executable",
    description: "Get the `Release` executable used when enforcing rules.",
    method: "GET",
    path: "/v1/{name}:getExecutable",
    inputSchema: z
      .object({
        name: resourceName,
        executableVersion: z
          .enum([
            "RELEASE_EXECUTABLE_VERSION_UNSPECIFIED",
            "FIREBASE_RULES_EXECUTABLE_V1",
            "FIREBASE_RULES_EXECUTABLE_V2",
          ])
          .optional()
          .describe("Requested runtime executable version."),
        params: commonParamsSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getReleaseExecutable(input.name, { executableVersion: input.executableVersion }, input.params ?? {}),
  }),
  defineTool({
    name: "test_ruleset",
    description: "Test `Source` (or an existing `Ruleset`) for syntactic and semantic correctness.",
    method: "POST",
    path: "/v1/{name}:test",
    inputSchema: z
      .object({ name: resourceName, body: testRulesetRequestSchema, params: commonParamsSchema.optional() })
      .strict(),
    handler: (input, client) => client.testRuleset(input.name, input.body, input.params ?? {}),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: FirebaseRulesClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
