import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Credential,
  type CredentialListResult,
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

/** Semantic MCP server exposing every operation of the Credential API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-credential-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const CREDENTIALS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/credentials";
const CREDENTIAL_PATH = `${CREDENTIALS_PATH}/{credentialName}`;

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials which uniquely identify Microsoft Azure subscription."),
  resourceGroupName: z.string().min(1).max(90).describe("Name of an Azure Resource group."),
  automationAccountName: z.string().min(1).describe("The name of the automation account."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Client API version, defaults to 2015-10-31."),
};

const credentialName = z.string().min(1).describe("The name of the credential.");

const listSchema = z
  .object({
    ...scopeShape,
    skip: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Continuation offset ($skip) for the next page of results."),
  })
  .strict();

const getSchema = z.object({ ...scopeShape, credentialName }).strict();

const deleteSchema = z.object({ ...scopeShape, credentialName }).strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    credentialName,
    body: z
      .object({
        name: z.string().min(1).describe("The name of the credential."),
        properties: z
          .object({
            description: z.string().optional(),
            password: z.string().min(1),
            userName: z.string().min(1),
          })
          .strict(),
      })
      .strict()
      .describe("The parameters supplied to the create or update credential operation."),
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    credentialName,
    body: z
      .object({
        name: z.string().min(1).optional(),
        properties: z
          .object({
            description: z.string().optional(),
            password: z.string().min(1).optional(),
            userName: z.string().min(1).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("The parameters supplied to the update credential operation."),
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
      name: "credential_list_by_automation_account",
      description:
        "Retrieve a list of credentials stored in an Azure Automation account (GET .../credentials).",
      method: "GET",
      path: CREDENTIALS_PATH,
      operationId: "Credential_ListByAutomationAccount",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<CredentialListResult> =>
          client.listCredentials(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
            },
            { apiVersion: parsed.apiVersion, skip: parsed.skip }
          )
        ),
    },
    {
      name: "credential_delete",
      description:
        "Delete the credential identified by name (DELETE .../credentials/{credentialName}).",
      method: "DELETE",
      path: CREDENTIAL_PATH,
      operationId: "Credential_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteCredential(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              credentialName: parsed.credentialName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return `deleted ${parsed.credentialName}`;
        }),
    },
    {
      name: "credential_get",
      description:
        "Retrieve the credential identified by credential name (GET .../credentials/{credentialName}).",
      method: "GET",
      path: CREDENTIAL_PATH,
      operationId: "Credential_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Credential> =>
          client.getCredential(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              credentialName: parsed.credentialName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "credential_update",
      description:
        "Update a credential's description, user name or password (PATCH .../credentials/{credentialName}).",
      method: "PATCH",
      path: CREDENTIAL_PATH,
      operationId: "Credential_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Credential> =>
          client.updateCredential(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              credentialName: parsed.credentialName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "credential_create_or_update",
      description:
        "Create or replace a credential with a user name and password (PUT .../credentials/{credentialName}).",
      method: "PUT",
      path: CREDENTIAL_PATH,
      operationId: "Credential_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Credential> =>
          client.createOrUpdateCredential(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              credentialName: parsed.credentialName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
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
