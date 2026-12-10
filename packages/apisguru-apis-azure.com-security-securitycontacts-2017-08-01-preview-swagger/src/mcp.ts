import { z } from "zod";
import {
  ApiError,
  SecurityContactsClient,
  type SecurityContact,
  type SecurityContactList,
  type SecurityContactProperties,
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

/** Semantic MCP server exposing every operation of the security contacts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-securitycontacts-2017-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .regex(
    /^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/,
    "Expected an Azure subscription GUID"
  )
  .describe("Azure subscription ID.");
const securityContactNameSchema = z.string().min(1).describe("Name of the security contact object.");
const notificationStateSchema = z.enum(["On", "Off"]);

const securityContactPropertiesSchema: z.ZodType<SecurityContactProperties> = z
  .object({
    alertNotifications: notificationStateSchema
      .optional()
      .describe("Whether to send security alerts notifications to the security contact."),
    alertsToAdmins: notificationStateSchema
      .optional()
      .describe("Whether to send security alerts notifications to subscription admins."),
    email: z.string().describe("The email of this security contact."),
    phone: z.string().optional().describe("The phone number of this security contact."),
  })
  .strict();

const securityContactSchema: z.ZodType<SecurityContact> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: securityContactPropertiesSchema
      .optional()
      .describe("Security contact properties."),
  })
  .strict();

const listSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const contactKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    securityContactName: securityContactNameSchema,
  })
  .strict();

const writeContactSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    securityContactName: securityContactNameSchema,
    body: securityContactSchema.describe("Security contact object."),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SecurityContactsClient): readonly McpTool[] {
  return [
    {
      name: "security_contacts_list",
      description: "Lists the security contact configurations for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts",
      operationId: "SecurityContacts_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<SecurityContactList> =>
            client.listSecurityContacts(parsed.subscriptionId)
        ),
    },
    {
      name: "security_contacts_delete",
      description: "Deletes a security contact configuration.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      operationId: "SecurityContacts_Delete",
      inputSchema: contactKeySchema,
      handler: (input) =>
        run(contactKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteSecurityContact(parsed.subscriptionId, parsed.securityContactName);
          return null;
        }),
    },
    {
      name: "security_contacts_get",
      description: "Gets a security contact configuration.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      operationId: "SecurityContacts_Get",
      inputSchema: contactKeySchema,
      handler: (input) =>
        run(
          contactKeySchema,
          input,
          async (parsed): Promise<SecurityContact> =>
            client.getSecurityContact(parsed.subscriptionId, parsed.securityContactName)
        ),
    },
    {
      name: "security_contacts_update",
      description: "Updates a security contact configuration.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      operationId: "SecurityContacts_Update",
      inputSchema: writeContactSchema,
      handler: (input) =>
        run(
          writeContactSchema,
          input,
          async (parsed): Promise<SecurityContact> =>
            client.updateSecurityContact(
              parsed.subscriptionId,
              parsed.securityContactName,
              parsed.body
            )
        ),
    },
    {
      name: "security_contacts_create",
      description: "Creates or replaces a security contact configuration.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      operationId: "SecurityContacts_Create",
      inputSchema: writeContactSchema,
      handler: (input) =>
        run(
          writeContactSchema,
          input,
          async (parsed): Promise<SecurityContact> =>
            client.createSecurityContact(
              parsed.subscriptionId,
              parsed.securityContactName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SecurityContactsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SecurityContactsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SecurityContactsClient());
