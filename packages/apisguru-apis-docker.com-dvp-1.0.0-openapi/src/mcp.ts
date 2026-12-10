import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NamespaceData,
  type NamespaceMetadata,
  type ResponseData,
  type TimespanData,
  type TimespanModel,
  type YearData,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Docker DVP Data API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-docker.com-dvp-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const timespanTypeSchema = z.enum(["months", "weeks"]).describe("Granularity of the exported data");
const dataviewTypeSchema = z
  .enum(["raw", "summary", "repo-summary"])
  .describe("Shape of the exported data");
const namespaceSchema = z
  .string()
  .min(1)
  .describe("Docker Hub namespace (verified publisher) to fetch data for");
const yearSchema = z.number().int().describe("Four digit year to fetch data for");
const timespanSchema = z.number().int().describe("Timespan index (week or month number) to fetch data for");

const namespacesInput = z.object({}).strict();
const namespaceInput = z.object({ namespace: namespaceSchema }).strict();
const yearsInput = z.object({ namespace: namespaceSchema }).strict();
const timespansInput = z
  .object({ namespace: namespaceSchema, year: yearSchema, timespantype: timespanTypeSchema })
  .strict();
const timespanMetadataInput = z
  .object({
    namespace: namespaceSchema,
    year: yearSchema,
    timespantype: timespanTypeSchema,
    timespan: timespanSchema,
  })
  .strict();
const timespanDataInput = z
  .object({
    namespace: namespaceSchema,
    year: yearSchema,
    timespantype: timespanTypeSchema,
    timespan: timespanSchema,
    dataview: dataviewTypeSchema,
  })
  .strict();
const usersLoginInput = z
  .object({
    username: z.string().min(1).describe("Docker Hub username"),
    password: z.string().min(1).describe("Docker Hub password or personal access token"),
  })
  .strict();
const users2FALoginInput = z
  .object({
    login_2fa_token: z.string().min(1).describe("Intermediate 2FA token returned by /v2/users/login"),
    code: z.string().min(1).describe("Time-based one-time password of the Docker Hub account"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_namespaces",
      description: "List namespaces and repos that have pull analytics data available from GET /.",
      method: "GET",
      path: "/",
      operationId: "getNamespaces",
      inputSchema: namespacesInput,
      handler: (input) =>
        run(namespacesInput, input, async (): Promise<NamespaceData> => client.getNamespaces()),
    },
    {
      name: "get_namespace",
      description:
        "Get metadata for a namespace, including extra repos and available datasets, from GET /namespaces/{namespace}.",
      method: "GET",
      path: "/namespaces/{namespace}",
      operationId: "getNamespace",
      inputSchema: namespaceInput,
      handler: (input) =>
        run(
          namespaceInput,
          input,
          async (parsed): Promise<NamespaceMetadata> => client.getNamespace(parsed.namespace)
        ),
    },
    {
      name: "get_namespace_years",
      description:
        "List the years that have pull data for a namespace from GET /namespaces/{namespace}/pulls/exports/years.",
      method: "GET",
      path: "/namespaces/{namespace}/pulls/exports/years",
      operationId: "getNamespaceYears",
      inputSchema: yearsInput,
      handler: (input) =>
        run(yearsInput, input, async (parsed): Promise<YearData> =>
          client.getNamespaceYears(parsed.namespace)
        ),
    },
    {
      name: "get_namespace_timespans",
      description:
        "List the weeks or months that have pull data for a namespace and year from GET /namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}.",
      method: "GET",
      path: "/namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}",
      operationId: "getNamespaceTimespans",
      inputSchema: timespansInput,
      handler: (input) =>
        run(
          timespansInput,
          input,
          async (parsed): Promise<TimespanData> =>
            client.getNamespaceTimespans(parsed.namespace, parsed.year, parsed.timespantype)
        ),
    },
    {
      name: "get_namespace_timespan_metadata",
      description:
        "Get metadata for one namespace timespan from GET /namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}.",
      method: "GET",
      path: "/namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}",
      operationId: "getNamespaceTimespanMetadata",
      inputSchema: timespanMetadataInput,
      handler: (input) =>
        run(
          timespanMetadataInput,
          input,
          async (parsed): Promise<TimespanModel> =>
            client.getNamespaceTimespanMetadata(
              parsed.namespace,
              parsed.year,
              parsed.timespantype,
              parsed.timespan
            )
        ),
    },
    {
      name: "get_namespace_data_by_timespan",
      description:
        "Get downloadable pull-data URLs for a namespace timespan and dataview from GET /namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}/{dataview}.",
      method: "GET",
      path: "/namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}/{dataview}",
      operationId: "getNamespaceDataByTimespan",
      inputSchema: timespanDataInput,
      handler: (input) =>
        run(
          timespanDataInput,
          input,
          async (parsed): Promise<ResponseData> =>
            client.getNamespaceDataByTimespan(
              parsed.namespace,
              parsed.year,
              parsed.timespantype,
              parsed.timespan,
              parsed.dataview
            )
        ),
    },
    {
      name: "post_users_login",
      description:
        "Create a bearer authentication token from username and password/PAT via POST /v2/users/login. Returns a 2FA token when second factor is required.",
      method: "POST",
      path: "/v2/users/login",
      operationId: "PostUsersLogin",
      inputSchema: usersLoginInput,
      handler: (input) =>
        run(usersLoginInput, input, async (parsed) =>
          client.postUsersLogin({ username: parsed.username, password: parsed.password })
        ),
    },
    {
      name: "post_users_2fa_login",
      description:
        "Complete second factor authentication with the intermediate 2FA token and a TOTP code via POST /v2/users/2fa-login.",
      method: "POST",
      path: "/v2/users/2fa-login",
      operationId: "PostUsers2FALogin",
      inputSchema: users2FALoginInput,
      handler: (input) =>
        run(users2FALoginInput, input, async (parsed) =>
          client.postUsers2FALogin({ login_2fa_token: parsed.login_2fa_token, code: parsed.code })
        ),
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
