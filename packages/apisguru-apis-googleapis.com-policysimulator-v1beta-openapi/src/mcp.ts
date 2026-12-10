import { z } from "zod";
import { ApiError, PolicySimulatorClient, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Policy Simulator API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-policysimulator-v1beta-openapi";
const SERVER_VERSION = "v1beta";

const xgafvSchema = z.enum(["1", "2"]).optional().describe("V1 error format");

const commonShape = {
  xgafv: xgafvSchema,
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent the response"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket for server-side apps"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const jsonBodySchema = z
  .record(z.string(), z.unknown())
  .optional()
  .describe("JSON request body matching the OpenAPI request schema");

const listOperationsSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("The name of the operation's parent resource"),
    filter: z.string().optional().describe("The standard list filter"),
    pageSize: z.number().int().min(0).optional().describe("The standard list page size"),
    pageToken: z.string().min(1).optional().describe("The standard list page token"),
  })
  .strict();

const listViolationsSchema = z
  .object({
    ...commonShape,
    parent: z
      .string()
      .min(1)
      .describe("The OrgPolicyViolationsPreview, e.g. organizations/123/locations/global/orgPolicyViolationsPreviews/abc"),
    pageSize: z.number().int().min(0).max(1000).optional().describe("Maximum number of items to return"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous call"),
  })
  .strict();

const listPreviewsSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("The parent the violations are scoped to, e.g. organizations/123/locations/global"),
    pageSize: z.number().int().min(0).max(10).optional().describe("Maximum number of items to return"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous call"),
  })
  .strict();

const createPreviewSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("The organization under which the preview will be created"),
    orgPolicyViolationsPreviewId: z.string().min(1).optional().describe("Optional user-specified preview ID"),
    body: jsonBodySchema,
  })
  .strict();

const generatePreviewSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("The organization under which the preview will be created"),
    body: jsonBodySchema,
  })
  .strict();

const listReplaysSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("The project, folder or organization that owns the Replays"),
    pageSize: z.number().int().min(0).max(1000).optional().describe("Maximum number of Replay objects to return"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous call"),
  })
  .strict();

const createReplaySchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("The parent resource where this Replay will be created"),
    body: jsonBodySchema,
  })
  .strict();

const listResultsSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("The Replay whose results are listed"),
    pageSize: z.number().int().min(0).max(5000).optional().describe("Maximum number of ReplayResult objects to return"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous call"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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

function commonOf(parsed: {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}): {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
} {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PolicySimulatorClient): readonly McpTool[] {
  return [
    {
      name: "list_operations",
      description:
        "Lists long-running operations that match an optional filter for a parent resource (GET /v1beta/{name}).",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "policysimulator.projects.locations.replays.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, (parsed): Promise<JsonObject> =>
          client.listOperations({
            ...commonOf(parsed),
            name: parsed.name,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "list_org_policy_violations",
      description:
        "Lists the OrgPolicyViolations present in an OrgPolicyViolationsPreview (GET /v1beta/{parent}/orgPolicyViolations).",
      method: "GET",
      path: "/v1beta/{parent}/orgPolicyViolations",
      operationId:
        "policysimulator.organizations.locations.orgPolicyViolationsPreviews.orgPolicyViolations.list",
      inputSchema: listViolationsSchema,
      handler: (input) =>
        run(listViolationsSchema, input, (parsed): Promise<JsonObject> =>
          client.listOrgPolicyViolations({
            ...commonOf(parsed),
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "list_org_policy_violations_previews",
      description:
        "Lists each OrgPolicyViolationsPreview in an organization (GET /v1beta/{parent}/orgPolicyViolationsPreviews).",
      method: "GET",
      path: "/v1beta/{parent}/orgPolicyViolationsPreviews",
      operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.list",
      inputSchema: listPreviewsSchema,
      handler: (input) =>
        run(listPreviewsSchema, input, (parsed): Promise<JsonObject> =>
          client.listOrgPolicyViolationsPreviews({
            ...commonOf(parsed),
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_org_policy_violations_preview",
      description:
        "Creates an OrgPolicyViolationsPreview for proposed OrgPolicy changes (POST /v1beta/{parent}/orgPolicyViolationsPreviews).",
      method: "POST",
      path: "/v1beta/{parent}/orgPolicyViolationsPreviews",
      operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.create",
      inputSchema: createPreviewSchema,
      handler: (input) =>
        run(createPreviewSchema, input, (parsed): Promise<JsonObject> =>
          client.createOrgPolicyViolationsPreview({
            ...commonOf(parsed),
            parent: parsed.parent,
            orgPolicyViolationsPreviewId: parsed.orgPolicyViolationsPreviewId,
            body: parsed.body,
          })
        ),
    },
    {
      name: "generate_org_policy_violations_preview",
      description:
        "Generates an OrgPolicyViolationsPreview for proposed OrgPolicy changes (POST /v1beta/{parent}/orgPolicyViolationsPreviews:generate).",
      method: "POST",
      path: "/v1beta/{parent}/orgPolicyViolationsPreviews:generate",
      operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.generate",
      inputSchema: generatePreviewSchema,
      handler: (input) =>
        run(generatePreviewSchema, input, (parsed): Promise<JsonObject> =>
          client.generateOrgPolicyViolationsPreview({
            ...commonOf(parsed),
            parent: parsed.parent,
            body: parsed.body,
          })
        ),
    },
    {
      name: "list_replays",
      description: "Lists each Replay in a project, folder or organization (GET /v1beta/{parent}/replays).",
      method: "GET",
      path: "/v1beta/{parent}/replays",
      operationId: "policysimulator.projects.locations.replays.list",
      inputSchema: listReplaysSchema,
      handler: (input) =>
        run(listReplaysSchema, input, (parsed): Promise<JsonObject> =>
          client.listReplays({
            ...commonOf(parsed),
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_replay",
      description: "Creates and starts a Replay using the given ReplayConfig (POST /v1beta/{parent}/replays).",
      method: "POST",
      path: "/v1beta/{parent}/replays",
      operationId: "policysimulator.projects.locations.replays.create",
      inputSchema: createReplaySchema,
      handler: (input) =>
        run(createReplaySchema, input, (parsed): Promise<JsonObject> =>
          client.createReplay({
            ...commonOf(parsed),
            parent: parsed.parent,
            body: parsed.body,
          })
        ),
    },
    {
      name: "list_replay_results",
      description: "Lists the results of running a Replay (GET /v1beta/{parent}/results).",
      method: "GET",
      path: "/v1beta/{parent}/results",
      operationId: "policysimulator.projects.locations.replays.results.list",
      inputSchema: listResultsSchema,
      handler: (input) =>
        run(listResultsSchema, input, (parsed): Promise<JsonObject> =>
          client.listReplayResults({
            ...commonOf(parsed),
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PolicySimulatorClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicySimulatorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicySimulatorClient());
