import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Organization,
  type Receiver,
  type Report,
  type ResponseMeta,
  type Sender,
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

/** Semantic MCP server exposing every operation of the Prime ReportStream API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cdcgov.local-prime-data-hub-0.2.0-oas3-openapi";
const SERVER_VERSION = "0.2.0";

const orgName = z.string().min(1).describe("The name of the organization, e.g. az-phd");
const receiverName = z.string().min(1).describe("The name of the receiver, e.g. elr");
const senderName = z.string().min(1).describe("The name of the sender, e.g. default");

const settingMetadataSchema = z
  .object({
    createdAt: z.string().optional(),
    createdBy: z.string().optional(),
    version: z.number().optional(),
  })
  .strict();

const organizationSchema = z
  .object({
    name: z.string().min(1).describe("the unique id for the organization"),
    description: z.string().min(1).describe("the displayable description of the organization"),
    jurisdiction: z.enum(["National", "State", "County"]),
    stateCode: z.string().optional().describe("the two letter code for the organization"),
    countyName: z.string().optional().describe("the county name (must match FIPS name)"),
    meta: settingMetadataSchema.optional(),
  })
  .strict();

const receiverSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().min(1),
    topic: z.string().min(1),
    organizationName: z.string().optional(),
    meta: settingMetadataSchema.optional(),
    jurisdictionalFilters: z.array(z.record(z.unknown())).optional(),
    timing: z
      .object({
        frequency: z.enum(["REAL_TIME", "HOURLY", "DAILY"]),
        dailyAt: z.number().optional(),
      })
      .strict()
      .optional(),
    translations: z.array(z.record(z.unknown())).optional(),
  })
  .strict();

const senderSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().min(1),
    topic: z.string().min(1),
    schema: z.string().min(1),
    format: z.enum(["CSV"]),
    organizationName: z.string().optional(),
    meta: settingMetadataSchema.optional(),
  })
  .strict();

const postReportSchema = z
  .object({
    client: z.string().min(1).describe("The client's name that matches the client name in metadata"),
    body: z.string().min(1).describe("The CSV public health payload being routed"),
    option: z
      .enum(["ValidatePayload", "CheckConnections", "SendImmediately", "SkipSend", "SkipInvalidItems"])
      .optional()
      .describe("Optional ways to process the request"),
    default: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .optional()
      .describe("Dynamic default values as element:value pairs, e.g. processing_mode_code:D"),
    routeTo: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .optional()
      .describe("Limit the possible receivers to these comma separated receiver names"),
  })
  .strict();

const orgOnlySchema = z.object({ organizationName: orgName }).strict();
const orgPutSchema = z.object({ organizationName: orgName, organization: organizationSchema }).strict();
const receiverKeySchema = z.object({ organizationName: orgName, receiverName }).strict();
const receiverPutSchema = z
  .object({ organizationName: orgName, receiverName, receiver: receiverSchema })
  .strict();
const senderKeySchema = z.object({ organizationName: orgName, senderName }).strict();
const senderPutSchema = z.object({ organizationName: orgName, senderName, sender: senderSchema }).strict();
const emptySchema = z.object({}).strict();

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
      name: "post_report",
      description:
        "Post a CSV report to the data hub for routing to public health receivers (POST /reports).",
      method: "POST",
      path: "/reports",
      operationId: "post_report",
      inputSchema: postReportSchema,
      handler: (input) =>
        run(postReportSchema, input, async (parsed): Promise<Report> => client.postReport(parsed)),
    },
    {
      name: "get_organizations",
      description: "Read the settings for all organizations of the system; requires admin access.",
      method: "GET",
      path: "/settings/organizations",
      operationId: "get_organizations",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<Organization[]> => client.getOrganizations()),
    },
    {
      name: "head_organizations",
      description: "Retrieve the Last-Modified header for all settings of the system; requires admin access.",
      method: "HEAD",
      path: "/settings/organizations",
      operationId: "head_organizations",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ResponseMeta> => client.headOrganizations()),
    },
    {
      name: "get_organization",
      description: "Read a single organization's settings by name.",
      method: "GET",
      path: "/settings/organizations/{organizationName}",
      operationId: "get_organization",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed): Promise<Organization> =>
          client.getOrganization(parsed.organizationName)
        ),
    },
    {
      name: "put_organization",
      description: "Create or update the direct settings associated with an organization.",
      method: "PUT",
      path: "/settings/organizations/{organizationName}",
      operationId: "put_organization",
      inputSchema: orgPutSchema,
      handler: (input) =>
        run(orgPutSchema, input, async (parsed): Promise<Organization> =>
          client.putOrganization(parsed.organizationName, parsed.organization)
        ),
    },
    {
      name: "delete_organization",
      description: "Delete an organization along with its associated receivers and senders.",
      method: "DELETE",
      path: "/settings/organizations/{organizationName}",
      operationId: "delete_organization",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed): Promise<Organization> =>
          client.deleteOrganization(parsed.organizationName)
        ),
    },
    {
      name: "get_receivers",
      description: "List the receivers of an organization and their current settings.",
      method: "GET",
      path: "/settings/organizations/{organizationName}/receivers",
      operationId: "get_receivers",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed): Promise<Receiver[]> => client.getReceivers(parsed.organizationName)),
    },
    {
      name: "get_receiver",
      description: "Read the settings of a single receiver of an organization.",
      method: "GET",
      path: "/settings/organizations/{organizationName}/receivers/{receiverName}",
      operationId: "get_receiver",
      inputSchema: receiverKeySchema,
      handler: (input) =>
        run(receiverKeySchema, input, async (parsed): Promise<Receiver> =>
          client.getReceiver(parsed.organizationName, parsed.receiverName)
        ),
    },
    {
      name: "put_receiver",
      description: "Update a single receiver of an organization.",
      method: "PUT",
      path: "/settings/organizations/{organizationName}/receivers/{receiverName}",
      operationId: "put_receiver",
      inputSchema: receiverPutSchema,
      handler: (input) =>
        run(receiverPutSchema, input, async (parsed): Promise<Receiver> =>
          client.putReceiver(parsed.organizationName, parsed.receiverName, parsed.receiver)
        ),
    },
    {
      name: "delete_receiver",
      description: "Delete a receiver from an organization.",
      method: "DELETE",
      path: "/settings/organizations/{organizationName}/receivers/{receiverName}",
      operationId: "delete_receiver",
      inputSchema: receiverKeySchema,
      handler: (input) =>
        run(receiverKeySchema, input, async (parsed): Promise<Receiver> =>
          client.deleteReceiver(parsed.organizationName, parsed.receiverName)
        ),
    },
    {
      name: "get_senders",
      description: "List the senders of an organization.",
      method: "GET",
      path: "/settings/organizations/{organizationName}/senders",
      operationId: "get_senders",
      inputSchema: orgOnlySchema,
      handler: (input) =>
        run(orgOnlySchema, input, async (parsed): Promise<Sender[]> => client.getSenders(parsed.organizationName)),
    },
    {
      name: "get_sender",
      description: "Read the settings of a single sender of an organization.",
      method: "GET",
      path: "/settings/organizations/{organizationName}/senders/{senderName}",
      operationId: "get_sender",
      inputSchema: senderKeySchema,
      handler: (input) =>
        run(senderKeySchema, input, async (parsed): Promise<Sender> =>
          client.getSender(parsed.organizationName, parsed.senderName)
        ),
    },
    {
      name: "put_sender",
      description: "Update a single sender of an organization.",
      method: "PUT",
      path: "/settings/organizations/{organizationName}/senders/{senderName}",
      operationId: "put_sender",
      inputSchema: senderPutSchema,
      handler: (input) =>
        run(senderPutSchema, input, async (parsed): Promise<Sender[]> =>
          client.putSender(parsed.organizationName, parsed.senderName, parsed.sender)
        ),
    },
    {
      name: "delete_sender",
      description: "Delete a sender from an organization.",
      method: "DELETE",
      path: "/settings/organizations/{organizationName}/senders/{senderName}",
      operationId: "delete_sender",
      inputSchema: senderKeySchema,
      handler: (input) =>
        run(senderKeySchema, input, async (parsed): Promise<Sender> =>
          client.deleteSender(parsed.organizationName, parsed.senderName)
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
