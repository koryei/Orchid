import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiMeta,
  type ApiMetaList,
  type ClientOptions,
  type Credentials,
  type LoginToken,
  type Registration,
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

/** Semantic MCP server exposing every operation of the OpenAPI space API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openapi.space-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const sortField = z.enum(["NAME", "UPDATED", "CREATED", "OWNER"]);
const sortOrder = z.enum(["ASC", "DESC"]);
const ownerValue = z.string().min(1).describe("API owner identifier");
const apiValue = z.string().min(1).describe("API identifier");
const versionValue = z.string().min(1).describe("version identifier");
const swaggerObject = z.record(z.string(), z.unknown());

const searchApisSchema = z
  .object({
    query: z.string().optional().describe("free text query to match"),
    limit: z.number().int().positive().optional().describe("maximum number of APIs to return"),
    offset: z.number().int().min(0).optional().describe("offset to start from"),
    sort: sortField.optional().describe("sort criteria: NAME, UPDATED, CREATED or OWNER"),
    order: sortOrder.optional().describe("sort order: ASC or DESC"),
  })
  .strict();

const ownerApisSchema = z
  .object({ owner: ownerValue, sort: sortField.optional(), order: sortOrder.optional() })
  .strict();

const ownerApiSchema = z.object({ owner: ownerValue, api: apiValue }).strict();

const saveDefinitionSchema = z
  .object({
    owner: ownerValue,
    api: apiValue,
    definition: swaggerObject.describe("the Swagger definition of this API"),
    private: z.boolean().optional().describe("defines whether the API has to be private"),
    force: z.boolean().optional().describe("force update"),
  })
  .strict();

const versionSchema = z
  .object({ owner: ownerValue, api: apiValue, version: versionValue })
  .strict();

const credentialsSchema = z
  .object({
    username: z.string().min(1).describe("user name"),
    password: z.string().min(1).describe("user password"),
  })
  .strict();

const apinfLoginSchema = z
  .object({ username: z.string().min(1), password: z.string().min(1) })
  .strict();

const apinfTokenSchema = z
  .object({ user_id: z.string().min(1), auth_token: z.string().min(1) })
  .strict();

const noInputSchema = z.object({}).strict();

const registrationSchema = z
  .object({
    username: z.string().min(1),
    password: z.string().min(1),
    email: z.string().min(1).describe("email address of the user"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "search_apis",
      description:
        "Retrieves a list of currently defined APIs in API meta list format from GET /apis.",
      method: "GET",
      path: "/apis",
      operationId: "search_apis",
      inputSchema: searchApisSchema,
      handler: (input) =>
        run(
          searchApisSchema,
          input,
          async (parsed): Promise<ApiMetaList> =>
            client.searchApis({
              query: parsed.query,
              limit: parsed.limit,
              offset: parsed.offset,
              sort: parsed.sort,
              order: parsed.order,
            })
        ),
    },
    {
      name: "get_owner_apis",
      description: "Retrieves an API meta listing of all APIs defined for this owner.",
      method: "GET",
      path: "/apis/{owner}",
      operationId: "get_owner_apis",
      inputSchema: ownerApisSchema,
      handler: (input) =>
        run(
          ownerApisSchema,
          input,
          async (parsed): Promise<ApiMetaList> =>
            client.getOwnerApis(parsed.owner, { sort: parsed.sort, order: parsed.order })
        ),
    },
    {
      name: "delete_api",
      description: "Deletes the specified API from DELETE /apis/{owner}/{api}.",
      method: "DELETE",
      path: "/apis/{owner}/{api}",
      operationId: "delete_api",
      inputSchema: ownerApiSchema,
      handler: (input) =>
        run(
          ownerApiSchema,
          input,
          async (parsed): Promise<ApiMetaList> => client.deleteApi(parsed.owner, parsed.api)
        ),
    },
    {
      name: "get_api_versions",
      description: "Retrieves an API meta listing for all API versions for this owner and API.",
      method: "GET",
      path: "/apis/{owner}/{api}",
      operationId: "get_api_versions",
      inputSchema: ownerApiSchema,
      handler: (input) =>
        run(
          ownerApiSchema,
          input,
          async (parsed): Promise<ApiMetaList> => client.getApiVersions(parsed.owner, parsed.api)
        ),
    },
    {
      name: "save_definition",
      description:
        "Saves the provided Swagger definition; the owner must match the token owner. The version is extracted from the Swagger definition itself.",
      method: "POST",
      path: "/apis/{owner}/{api}",
      operationId: "save_definition",
      inputSchema: saveDefinitionSchema,
      handler: (input) =>
        run(
          saveDefinitionSchema,
          input,
          async (parsed): Promise<ApiMeta> =>
            client.saveDefinition(parsed.owner, parsed.api, parsed.definition, {
              private: parsed.private,
              force: parsed.force,
            })
        ),
    },
    {
      name: "delete_api_version",
      description: "Deletes a particular version of the specified API.",
      method: "DELETE",
      path: "/apis/{owner}/{api}/{version}",
      operationId: "delete_api_version",
      inputSchema: versionSchema,
      handler: (input) =>
        run(
          versionSchema,
          input,
          async (parsed): Promise<ApiMeta> =>
            client.deleteApiVersion(parsed.owner, parsed.api, parsed.version)
        ),
    },
    {
      name: "publish_api_version",
      description: "Publishes a particular version of the specified API.",
      method: "POST",
      path: "/apis/{owner}/{api}/{version}",
      operationId: "publish_api_version",
      inputSchema: versionSchema,
      handler: (input) =>
        run(versionSchema, input, async (parsed): Promise<void> => {
          await client.publishApiVersion(parsed.owner, parsed.api, parsed.version);
        }),
    },
    {
      name: "get_json_definition",
      description:
        "Retrieves the Swagger definition for the specified API and version in JSON format.",
      method: "GET",
      path: "/apis/{owner}/{api}/{version}/swagger.json",
      operationId: "get_json_definition",
      inputSchema: versionSchema,
      handler: (input) =>
        run(
          versionSchema,
          input,
          async (parsed): Promise<Record<string, unknown>> =>
            client.getJsonDefinition(parsed.owner, parsed.api, parsed.version)
        ),
    },
    {
      name: "get_yaml_definition",
      description:
        "Retrieves the Swagger definition for the specified API and version in YAML format.",
      method: "GET",
      path: "/apis/{owner}/{api}/{version}/swagger.yaml",
      operationId: "get_yaml_definition",
      inputSchema: versionSchema,
      handler: (input) =>
        run(
          versionSchema,
          input,
          async (parsed): Promise<string> =>
            client.getYamlDefinition(parsed.owner, parsed.api, parsed.version)
        ),
    },
    {
      name: "login",
      description: "Logs in to OpenAPI space with a username and password.",
      method: "POST",
      path: "/auth/login",
      operationId: "login",
      inputSchema: credentialsSchema,
      handler: (input) =>
        run(credentialsSchema, input, async (parsed): Promise<LoginToken> => {
          const credentials: Credentials = {
            username: parsed.username,
            password: parsed.password,
          };
          return client.login(credentials);
        }),
    },
    {
      name: "login_apinf",
      description: "Logs in to OpenAPI space using an APInf account.",
      method: "POST",
      path: "/auth/login/apinf",
      operationId: "login_apinf",
      inputSchema: apinfLoginSchema,
      handler: (input) =>
        run(
          apinfLoginSchema,
          input,
          async (parsed): Promise<LoginToken> => client.loginApinf(parsed.username, parsed.password)
        ),
    },
    {
      name: "login_apinf_token",
      description: "Logs in to OpenAPI space using an APInf authentication token.",
      method: "POST",
      path: "/auth/login/apinf_token",
      operationId: "login_apinf_token",
      inputSchema: apinfTokenSchema,
      handler: (input) =>
        run(
          apinfTokenSchema,
          input,
          async (parsed): Promise<LoginToken> =>
            client.loginApinfToken(parsed.user_id, parsed.auth_token)
        ),
    },
    {
      name: "logout",
      description: "Logs out from OpenAPI space.",
      method: "POST",
      path: "/auth/logout",
      operationId: "logout",
      inputSchema: noInputSchema,
      handler: (input) =>
        run(noInputSchema, input, async (): Promise<string> => {
          await client.logout();
          return "logged out";
        }),
    },
    {
      name: "ping",
      description: "Checks whether or not you are authenticated.",
      method: "POST",
      path: "/auth/ping",
      operationId: "ping",
      inputSchema: noInputSchema,
      handler: (input) =>
        run(noInputSchema, input, async (): Promise<Registration> => client.ping()),
    },
    {
      name: "register",
      description: "Registers a new user to OpenAPI space.",
      method: "POST",
      path: "/auth/register",
      operationId: "register",
      inputSchema: registrationSchema,
      handler: (input) =>
        run(registrationSchema, input, async (parsed): Promise<LoginToken> => {
          const registration: Registration = {
            username: parsed.username,
            password: parsed.password,
            email: parsed.email,
          };
          return client.register(registration);
        }),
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
