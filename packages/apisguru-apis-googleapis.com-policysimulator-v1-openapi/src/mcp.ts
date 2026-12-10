import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-policysimulator-v1-openapi";
const SERVER_VERSION = "0.0.1";

const jsonObjectSchema = z.record(z.string(), z.unknown());

const globalFields = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)"),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented responses"),
  quotaUser: z.string().max(40).optional().describe("Quota identity, at most 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)"),
};

const resourceName = (label: string) =>
  z
    .string()
    .min(1)
    .regex(/^[A-Za-z0-9_./{}-]+$/, "Resource name may only contain letters, digits, _ . / and -")
    .describe(label);

const listOperationsSchema = z
  .object({
    name: resourceName("The operation's parent resource, e.g. projects/1/locations/global"),
    filter: z.string().optional().describe("The standard list filter"),
    pageSize: z.number().int().min(1).max(1000).optional().describe("The standard list page size"),
    pageToken: z.string().min(1).optional().describe("The standard list page token"),
    ...globalFields,
  })
  .strict();

const listOrgPolicyViolationsSchema = z
  .object({
    parent: resourceName(
      "The OrgPolicyViolationsPreview, e.g. organizations/123/locations/global/orgPolicyViolationsPreviews/abc"
    ),
    pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum items to return"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous call"),
    ...globalFields,
  })
  .strict();

const listOrgPolicyViolationsPreviewsSchema = z
  .object({
    parent: resourceName("The parent scope, e.g. organizations/123/locations/global"),
    pageSize: z.number().int().min(1).max(10).optional().describe("Maximum items to return"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous call"),
    ...globalFields,
  })
  .strict();

const createOrgPolicyViolationsPreviewSchema = z
  .object({
    parent: resourceName("The organization, e.g. organizations/123/locations/global"),
    orgPolicyViolationsPreviewId: z
      .string()
      .min(1)
      .optional()
      .describe("Optional user-specified ID for the preview"),
    body: jsonObjectSchema.describe("The OrgPolicyViolationsPreview resource to create"),
    ...globalFields,
  })
  .strict();

const createReplaySchema = z
  .object({
    parent: resourceName("The project, folder or organization with a location, e.g. projects/1/locations/global"),
    body: jsonObjectSchema.describe("The Replay resource, including its config, to create and start"),
    ...globalFields,
  })
  .strict();

const listReplayResultsSchema = z
  .object({
    parent: resourceName(
      "The Replay whose results are listed, e.g. projects/1/locations/global/replays/abc"
    ),
    pageSize: z.number().int().min(1).max(5000).optional().describe("Maximum ReplayResult objects to return"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous call"),
    ...globalFields,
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

function bodyOf(value: JsonObject): JsonObject {
  return value;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_operations",
      description:
        "Lists operations that match the specified filter in the request from GET /v1/{name}. If the server doesn't support this method, it returns UNIMPLEMENTED.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "policysimulator.projects.locations.replays.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) => client.listOperations(parsed)),
    },
    {
      name: "list_org_policy_violations",
      description:
        "Lists the OrgPolicyViolations present in an OrgPolicyViolationsPreview from GET /v1/{parent}/orgPolicyViolations.",
      method: "GET",
      path: "/v1/{parent}/orgPolicyViolations",
      operationId:
        "policysimulator.organizations.locations.orgPolicyViolationsPreviews.orgPolicyViolations.list",
      inputSchema: listOrgPolicyViolationsSchema,
      handler: (input) =>
        run(listOrgPolicyViolationsSchema, input, async (parsed) => client.listOrgPolicyViolations(parsed)),
    },
    {
      name: "list_org_policy_violations_previews",
      description:
        "Lists each OrgPolicyViolationsPreview in an organization from GET /v1/{parent}/orgPolicyViolationsPreviews. Each preview is available for at least 7 days.",
      method: "GET",
      path: "/v1/{parent}/orgPolicyViolationsPreviews",
      operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.list",
      inputSchema: listOrgPolicyViolationsPreviewsSchema,
      handler: (input) =>
        run(listOrgPolicyViolationsPreviewsSchema, input, async (parsed) =>
          client.listOrgPolicyViolationsPreviews(parsed)
        ),
    },
    {
      name: "create_org_policy_violations_preview",
      description:
        "Creates an OrgPolicyViolationsPreview for the proposed changes in the provided OrgPolicyOverlay from POST /v1/{parent}/orgPolicyViolationsPreviews. The resources to scan are inferred from the specified changes.",
      method: "POST",
      path: "/v1/{parent}/orgPolicyViolationsPreviews",
      operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.create",
      inputSchema: createOrgPolicyViolationsPreviewSchema,
      handler: (input) =>
        run(createOrgPolicyViolationsPreviewSchema, input, async (parsed) =>
          client.createOrgPolicyViolationsPreview({
            parent: parsed.parent,
            orgPolicyViolationsPreviewId: parsed.orgPolicyViolationsPreviewId,
            body: bodyOf(parsed.body),
            dollarXgafv: parsed.dollarXgafv,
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
          })
        ),
    },
    {
      name: "create_replay",
      description:
        "Creates and starts a Replay using the given ReplayConfig from POST /v1/{parent}/replays.",
      method: "POST",
      path: "/v1/{parent}/replays",
      operationId: "policysimulator.projects.locations.replays.create",
      inputSchema: createReplaySchema,
      handler: (input) =>
        run(createReplaySchema, input, async (parsed) =>
          client.createReplay({
            parent: parsed.parent,
            body: bodyOf(parsed.body),
            dollarXgafv: parsed.dollarXgafv,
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
          })
        ),
    },
    {
      name: "list_replay_results",
      description: "Lists the results of running a Replay from GET /v1/{parent}/results.",
      method: "GET",
      path: "/v1/{parent}/results",
      operationId: "policysimulator.projects.locations.replays.results.list",
      inputSchema: listReplayResultsSchema,
      handler: (input) =>
        run(listReplayResultsSchema, input, async (parsed) => client.listReplayResults(parsed)),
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

export type { ClientOptions };
