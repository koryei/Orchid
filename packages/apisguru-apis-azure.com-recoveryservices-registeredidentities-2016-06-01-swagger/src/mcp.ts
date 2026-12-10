import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateRequest,
  type ClientOptions,
  type VaultCertificateResponse,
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

/** Semantic MCP server exposing every operation of the Recovery Services RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservices-registeredidentities-2016-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const CERTIFICATE_PATH =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/certificates/{certificateName}";
const IDENTITY_PATH =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/registeredIdentities/{identityName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2016-06-01");

const subscriptionIdSchema = z.string().min(1).describe("The subscription Id.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group where the recovery services vault is present.");

const vaultNameSchema = z.string().min(1).describe("The name of the recovery services vault.");

const rawCertificateDataSchema = z
  .object({
    authType: z
      .enum(["Invalid", "ACS", "AAD", "AccessControlService", "AzureActiveDirectory"])
      .optional()
      .describe("Specifies the authentication type."),
    certificate: z.string().optional().describe("The base64 encoded certificate raw data string."),
  })
  .strict();

const certificateRequestSchema = z
  .object({
    properties: rawCertificateDataSchema.optional(),
  })
  .strict()
  .describe("Details of the certificate to be uploaded to the vault.");

const vaultCertificatesCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vaultName: vaultNameSchema,
    certificateName: z.string().min(1).describe("Certificate friendly name."),
    body: certificateRequestSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const registeredIdentitiesDeleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vaultName: vaultNameSchema,
    identityName: z.string().min(1).describe("Name of the protection container to unregister."),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "vault_certificates_create",
      description:
        "Uploads a certificate for a resource from PUT " + `${CERTIFICATE_PATH}.`,
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "VaultCertificates_Create",
      inputSchema: vaultCertificatesCreateSchema,
      handler: (input) =>
        run(
          vaultCertificatesCreateSchema,
          input,
          async (parsed): Promise<VaultCertificateResponse> =>
            client.vaultCertificatesCreate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              certificateName: parsed.certificateName,
              body: parsed.body as CertificateRequest,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "registered_identities_delete",
      description:
        "Unregisters the given container from your Recovery Services vault from DELETE " +
        `${IDENTITY_PATH}.`,
      method: "DELETE",
      path: IDENTITY_PATH,
      operationId: "RegisteredIdentities_Delete",
      inputSchema: registeredIdentitiesDeleteSchema,
      handler: (input) =>
        run(
          registeredIdentitiesDeleteSchema,
          input,
          async (parsed): Promise<void> =>
            client.registeredIdentitiesDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              identityName: parsed.identityName,
              apiVersion: parsed.apiVersion,
            })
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
