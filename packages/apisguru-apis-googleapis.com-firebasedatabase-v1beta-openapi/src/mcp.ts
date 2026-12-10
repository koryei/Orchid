import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DatabaseInstance,
  type DatabaseInstanceState,
  type DatabaseInstanceType,
  type DisableDatabaseInstanceRequest,
  type GoogleQueryParams,
  type ListDatabaseInstancesResponse,
  type ReenableDatabaseInstanceRequest,
  type UndeleteDatabaseInstanceRequest,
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

/** Semantic MCP server exposing every operation of the Firebase Realtime Database API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-firebasedatabase-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

const systemParamsShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key of the project."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().min(1).optional().describe("Quota purposes identifier."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol for media."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
};

const nameSchema = z
  .string()
  .min(1)
  .describe(
    "Required. The fully qualified resource name of the database instance, " +
      "e.g. projects/{project-number}/locations/{location-id}/instances/{database-id}"
  );

const parentSchema = z
  .string()
  .min(1)
  .describe(
    "Required. The parent project, e.g. projects/{project-number}/locations/{location-id}. " +
      "Use locations/- to span all locations."
  );

const instanceSchema = z
  .object({
    name: z.string().min(1).optional().describe("The fully qualified resource name of the instance."),
    databaseUrl: z.string().min(1).optional().describe("Output only. The globally unique hostname."),
    project: z.string().min(1).optional().describe("Output only. The resource name of the project."),
    state: z
      .enum(["LIFECYCLE_STATE_UNSPECIFIED", "ACTIVE", "DISABLED", "DELETED"])
      .optional()
      .describe("Output only. The database lifecycle state."),
    type: z
      .enum(["DATABASE_INSTANCE_TYPE_UNSPECIFIED", "DEFAULT_DATABASE", "USER_DATABASE"])
      .optional()
      .describe("Immutable. The database instance type."),
  })
  .strict();

const nameOnlySchema = z
  .object({
    name: nameSchema,
    ...systemParamsShape,
  })
  .strict();

const listSchema = z
  .object({
    parent: parentSchema,
    pageSize: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Maximum number of database instances to return in the response."),
    pageToken: z
      .string()
      .min(1)
      .optional()
      .describe("Token from a previous call to resume listing."),
    showDeleted: z
      .boolean()
      .optional()
      .describe("Include DatabaseInstances in the DELETED state."),
    ...systemParamsShape,
  })
  .strict();

const createSchema = z
  .object({
    parent: parentSchema,
    databaseId: z.string().min(1).optional().describe("The globally unique identifier of the instance."),
    validateOnly: z
      .boolean()
      .optional()
      .describe("When true the request is validated but not submitted."),
    body: instanceSchema.describe("The DatabaseInstance to create."),
    ...systemParamsShape,
  })
  .strict();

type SystemParams = GoogleQueryParams;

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; "))
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function systemOptions(parsed: SystemParams): SystemParams {
  const out: SystemParams = {};
  if (parsed["$.xgafv"] !== undefined) out["$.xgafv"] = parsed["$.xgafv"];
  if (parsed.access_token !== undefined) out.access_token = parsed.access_token;
  if (parsed.alt !== undefined) out.alt = parsed.alt;
  if (parsed.callback !== undefined) out.callback = parsed.callback;
  if (parsed.fields !== undefined) out.fields = parsed.fields;
  if (parsed.key !== undefined) out.key = parsed.key;
  if (parsed.oauth_token !== undefined) out.oauth_token = parsed.oauth_token;
  if (parsed.prettyPrint !== undefined) out.prettyPrint = parsed.prettyPrint;
  if (parsed.quotaUser !== undefined) out.quotaUser = parsed.quotaUser;
  if (parsed.upload_protocol !== undefined) out.upload_protocol = parsed.upload_protocol;
  if (parsed.uploadType !== undefined) out.uploadType = parsed.uploadType;
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "firebasedatabase_instances_get",
      description:
        "Gets the DatabaseInstance identified by the specified resource name. Wildcards `-` are " +
        "allowed in place of projects and locations collections.",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "firebasedatabase.projects.locations.instances.get",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<DatabaseInstance> =>
          client.getInstance(parsed.name, systemOptions(parsed))
        ),
    },
    {
      name: "firebasedatabase_instances_delete",
      description:
        "Marks a DatabaseInstance to be deleted. The instance enters the DELETED state for 20 " +
        "days and is purged within 30 days. The default database cannot be deleted and the " +
        "database must already be DISABLED.",
      method: "DELETE",
      path: "/v1beta/{name}",
      operationId: "firebasedatabase.projects.locations.instances.delete",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<DatabaseInstance> =>
          client.deleteInstance(parsed.name, systemOptions(parsed))
        ),
    },
    {
      name: "firebasedatabase_instances_disable",
      description:
        "Disables a DatabaseInstance. When disabled all reads and writes are denied, including " +
        "view access in the Firebase console. Re-enable later with reenable.",
      method: "POST",
      path: "/v1beta/{name}:disable",
      operationId: "firebasedatabase.projects.locations.instances.disable",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<DatabaseInstance> => {
          const body: DisableDatabaseInstanceRequest = {};
          return client.disableInstance(parsed.name, body, systemOptions(parsed));
        }),
    },
    {
      name: "firebasedatabase_instances_reenable",
      description:
        "Enables a previously disabled DatabaseInstance. A successfully re-enabled instance is ACTIVE.",
      method: "POST",
      path: "/v1beta/{name}:reenable",
      operationId: "firebasedatabase.projects.locations.instances.reenable",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<DatabaseInstance> => {
          const body: ReenableDatabaseInstanceRequest = {};
          return client.reenableInstance(parsed.name, body, systemOptions(parsed));
        }),
    },
    {
      name: "firebasedatabase_instances_undelete",
      description:
        "Restores a DatabaseInstance that was previously marked to be deleted. Only valid for " +
        "instances in the DELETED state; purged instances cannot be recovered.",
      method: "POST",
      path: "/v1beta/{name}:undelete",
      operationId: "firebasedatabase.projects.locations.instances.undelete",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<DatabaseInstance> => {
          const body: UndeleteDatabaseInstanceRequest = {};
          return client.undeleteInstance(parsed.name, body, systemOptions(parsed));
        }),
    },
    {
      name: "firebasedatabase_instances_list",
      description:
        "Lists each DatabaseInstance associated with the specified parent project, optionally " +
        "including DELETED instances. Results are paginated with pageToken.",
      method: "GET",
      path: "/v1beta/{parent}/instances",
      operationId: "firebasedatabase.projects.locations.instances.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListDatabaseInstancesResponse> =>
          client.listInstances(parsed.parent, {
            ...systemOptions(parsed),
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            showDeleted: parsed.showDeleted,
          })
        ),
    },
    {
      name: "firebasedatabase_instances_create",
      description:
        "Requests that a new DatabaseInstance be created. A successfully created instance is " +
        "ACTIVE. Only available for projects on the Blaze plan.",
      method: "POST",
      path: "/v1beta/{parent}/instances",
      operationId: "firebasedatabase.projects.locations.instances.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DatabaseInstance> => {
          const body: DatabaseInstance = parsed.body as DatabaseInstance;
          return client.createInstance(parsed.parent, body, {
            ...systemOptions(parsed),
            databaseId: parsed.databaseId,
            validateOnly: parsed.validateOnly,
          });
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

export type {
  ClientOptions,
  DatabaseInstance,
  DatabaseInstanceState,
  DatabaseInstanceType,
  ListDatabaseInstancesResponse,
};
