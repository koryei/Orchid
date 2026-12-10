import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Application,
  type ApplicationList,
  type ApplicationType,
  type CreateApplicationBody,
  type CreatedApplication,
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

/** Semantic MCP server exposing every operation of the Application API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nexmo.com-application-1.0.2-openapi";
const SERVER_VERSION = "1.0.2";

const apiKeySchema = z
  .string()
  .min(1)
  .describe("Nexmo API key from the account overview (api_key query parameter)");

const apiSecretSchema = z
  .string()
  .min(1)
  .describe("Nexmo API secret from the account overview (api_secret query parameter)");

const appIdSchema = z
  .string()
  .min(1)
  .describe("Application id allocated by Nexmo, e.g. aaaaaaaa-bbbb-cccc-dddd-0123456789ab");

const applicationTypeSchema = z
  .enum(["voice", "messages"])
  .describe("Nexmo product or products accessed with this application");

const applicationBodyFields = {
  api_key: apiKeySchema,
  api_secret: apiSecretSchema,
  name: z.string().min(1).describe("The name of your application"),
  type: applicationTypeSchema,
  answer_url: z
    .string()
    .min(1)
    .optional()
    .describe("Webhook URL delivering the Nexmo Call Control Object"),
  answer_method: z.string().min(1).optional().describe("HTTP method used for answer_url (default GET)"),
  event_url: z.string().min(1).optional().describe("Webhook URL receiving asynchronous call events"),
  event_method: z.string().min(1).optional().describe("HTTP method used for event_url (default POST)"),
  inbound_url: z.string().min(1).optional().describe("Webhook URL receiving inbound messages"),
  inbound_method: z.string().min(1).optional().describe("HTTP method used for inbound_url (default POST)"),
  status_url: z.string().min(1).optional().describe("Webhook URL receiving message status updates"),
  status_method: z.string().min(1).optional().describe("HTTP method used for status_url (default POST)"),
};

const createBodySchema = z.object(applicationBodyFields).strict();

const listInputSchema = z
  .object({
    api_key: apiKeySchema,
    api_secret: apiSecretSchema,
    page_size: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Number of items returned per call (default 10)"),
    page_index: z.number().int().min(0).optional().describe("Offset from the first page (default 0)"),
  })
  .strict();

const retrieveInputSchema = z
  .object({ app_id: appIdSchema, api_key: apiKeySchema, api_secret: apiSecretSchema })
  .strict();

const updateInputSchema = z.object({ app_id: appIdSchema, ...applicationBodyFields }).strict();

const deleteInputSchema = z.object({ app_id: appIdSchema }).strict();

interface WireApplicationBody {
  readonly api_key: string;
  readonly api_secret: string;
  readonly name: string;
  readonly type: ApplicationType;
  readonly answer_url?: string;
  readonly answer_method?: string;
  readonly event_url?: string;
  readonly event_method?: string;
  readonly inbound_url?: string;
  readonly inbound_method?: string;
  readonly status_url?: string;
  readonly status_method?: string;
}

function toSdkBody(wire: WireApplicationBody): CreateApplicationBody {
  const { api_key: apiKey, api_secret: apiSecret, ...rest } = wire;
  return { ...rest, apiKey, apiSecret };
}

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
      name: "retrieve_applications",
      description:
        "Retrieve every Nexmo application associated with the account, paginated with page_size/page_index (GET /).",
      method: "GET",
      path: "/",
      operationId: "retrieveApplications",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, async (parsed): Promise<ApplicationList> =>
          client.retrieveApplications({
            apiKey: parsed.api_key,
            apiSecret: parsed.api_secret,
            pageSize: parsed.page_size,
            pageIndex: parsed.page_index,
          })
        ),
    },
    {
      name: "create_application",
      description:
        "Create a Nexmo application with voice and/or messages webhooks; returns the generated keys including the private key (POST /).",
      method: "POST",
      path: "/",
      operationId: "createApplication",
      inputSchema: createBodySchema,
      handler: (input) =>
        run(createBodySchema, input, async (parsed): Promise<CreatedApplication> =>
          client.createApplication(toSdkBody(parsed))
        ),
    },
    {
      name: "retrieve_application",
      description: "Retrieve details about a single Nexmo application by id (GET /{app_id}).",
      method: "GET",
      path: "/{app_id}",
      operationId: "retrieveApplication",
      inputSchema: retrieveInputSchema,
      handler: (input) =>
        run(retrieveInputSchema, input, async (parsed): Promise<Application> =>
          client.retrieveApplication(parsed.app_id, {
            apiKey: parsed.api_key,
            apiSecret: parsed.api_secret,
          })
        ),
    },
    {
      name: "update_application",
      description:
        "Update an existing Nexmo application's name and webhook configuration; the type cannot change (PUT /{app_id}).",
      method: "PUT",
      path: "/{app_id}",
      operationId: "updateApplication",
      inputSchema: updateInputSchema,
      handler: (input) =>
        run(updateInputSchema, input, async (parsed): Promise<Application> => {
          const { app_id: appId, ...wire } = parsed;
          return client.updateApplication(appId, toSdkBody(wire));
        }),
    },
    {
      name: "delete_application",
      description: "Destroy a Nexmo application by id; responds with no content (DELETE /{app_id}).",
      method: "DELETE",
      path: "/{app_id}",
      operationId: "deleteApplication",
      inputSchema: deleteInputSchema,
      handler: (input) =>
        run(deleteInputSchema, input, async (parsed): Promise<string> => {
          await client.deleteApplication(parsed.app_id);
          return `deleted ${parsed.app_id}`;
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
