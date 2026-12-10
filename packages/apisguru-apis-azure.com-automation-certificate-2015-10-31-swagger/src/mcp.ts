import { z } from "zod";
import {
  ApiError,
  AutomationCertificateClient,
  type Certificate,
  type CertificateCreateOrUpdateParameters,
  type CertificateListResult,
  type CertificateUpdateParameters,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Automation Certificate API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-certificate-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";
const CERTIFICATES_PATH = `${ACCOUNT_PATH}/certificates`;
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/{certificateName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of an Azure Resource group");

const automationAccountNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the automation account");

const certificateNameSchema = z.string().min(1).max(256).describe("The name of certificate");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version override (defaults to 2015-10-31)");

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const certificateSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    certificateName: certificateNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    certificateName: certificateNameSchema,
    parameters: z
      .object({
        name: z.string().min(1).describe("Gets or sets the name of the certificate"),
        properties: z
          .object({
            base64Value: z.string().min(1).describe("Gets or sets the base64 encoded value of the certificate"),
            description: z.string().optional().describe("Gets or sets the description of the certificate"),
            isExportable: z.boolean().optional().describe("Gets or sets the is exportable flag"),
            thumbprint: z.string().optional().describe("Gets or sets the thumbprint of the certificate"),
          })
          .strict(),
      })
      .strict()
      .describe("The parameters supplied to the create or update certificate operation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    certificateName: certificateNameSchema,
    parameters: z
      .object({
        name: z.string().min(1).optional().describe("Gets or sets the name of the certificate"),
        properties: z
          .object({
            description: z.string().optional().describe("Gets or sets the description of the certificate"),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("The parameters supplied to the update certificate operation"),
    apiVersion: apiVersionSchema,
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

function accountParams(parsed: z.infer<typeof accountSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    automationAccountName: parsed.automationAccountName,
  };
}

function certificateParams(parsed: z.infer<typeof certificateSchemaInput>): {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
  certificateName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    automationAccountName: parsed.automationAccountName,
    certificateName: parsed.certificateName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AutomationCertificateClient): readonly McpTool[] {
  return [
    {
      name: "certificate_list_by_automation_account",
      description: "Retrieve a list of certificates of an automation account.",
      method: "GET",
      path: CERTIFICATES_PATH,
      operationId: "Certificate_ListByAutomationAccount",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<CertificateListResult> =>
          client.listByAutomationAccount(accountParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "certificate_delete",
      description: "Delete the certificate of an automation account.",
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Delete",
      inputSchema: certificateSchemaInput,
      handler: (input) =>
        run(certificateSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteCertificate(certificateParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "certificate_get",
      description: "Retrieve the certificate identified by certificate name.",
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Get",
      inputSchema: certificateSchemaInput,
      handler: (input) =>
        run(certificateSchemaInput, input, async (parsed): Promise<Certificate> =>
          client.getCertificate(certificateParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "certificate_update",
      description: "Update a certificate of an automation account.",
      method: "PATCH",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Certificate> => {
          const body: CertificateUpdateParameters = parsed.parameters;
          return client.updateCertificate(certificateParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "certificate_create_or_update",
      description: "Create a certificate in an automation account.",
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Certificate> => {
          const body: CertificateCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateCertificate(certificateParams(parsed), body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AutomationCertificateClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AutomationCertificateClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AutomationCertificateClient());

export type { ClientOptions };
