import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Certificate } from "./client";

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

/** Semantic MCP server exposing every operation of the Certificates API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-certificates-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID. This is a GUID-formatted string.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs.");
const certificateName = z.string().min(1).describe("Name of the certificate.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter, defaults to 2019-08-01.");

const hostingEnvironmentProfileSchema = z
  .object({
    id: z.string().optional().describe("Resource ID of the App Service Environment."),
  })
  .strict();

const certificatePropertiesSchema = z
  .object({
    canonicalName: z.string().optional().describe("CNAME of the certificate to be issued via free certificate."),
    hostNames: z.array(z.string()).optional().describe("Host names the certificate applies to."),
    hostingEnvironmentProfile: hostingEnvironmentProfileSchema
      .optional()
      .describe("Specification for an App Service Environment to use for this resource."),
    keyVaultId: z.string().optional().describe("Key Vault Csm resource Id."),
    keyVaultSecretName: z.string().optional().describe("Key Vault secret name."),
    password: z.string().optional().describe("Certificate password."),
    pfxBlob: z.string().optional().describe("Pfx blob (base64 encoded bytes)."),
    serverFarmId: z.string().optional().describe("Resource ID of the associated App Service plan."),
  })
  .strict();

const certificateBodySchema = z
  .object({
    kind: z.string().optional().describe("Kind of resource."),
    location: z.string().min(1).describe("Resource Location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: certificatePropertiesSchema.optional().describe("Certificate resource specific properties."),
  })
  .strict();

const certificatePatchBodySchema = z
  .object({
    kind: z.string().optional().describe("Kind of resource."),
    properties: certificatePropertiesSchema.optional().describe("CertificatePatchResource resource specific properties."),
  })
  .strict();

const listSchema = z.object({ subscriptionId, apiVersion }).strict();

const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const nameSchema = z.object({ subscriptionId, resourceGroupName, name: certificateName, apiVersion }).strict();

const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    name: certificateName,
    apiVersion,
    body: certificatePatchBodySchema.describe("Details of certificate, if it exists already."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    name: certificateName,
    apiVersion,
    body: certificateBodySchema.describe("Details of certificate, if it exists already."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates";
const NAME_PATH = `${GROUP_PATH}/{name}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "certificates_list",
      description: "Get all certificates for a subscription from GET " + LIST_PATH + ".",
      method: "GET",
      path: LIST_PATH,
      operationId: "Certificates_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listCertificates({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "certificates_list_by_resource_group",
      description: "Get all certificates in a resource group from GET " + GROUP_PATH + ".",
      method: "GET",
      path: GROUP_PATH,
      operationId: "Certificates_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed) =>
          client.listCertificatesByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificates_delete",
      description: "Delete a certificate with DELETE " + NAME_PATH + ".",
      method: "DELETE",
      path: NAME_PATH,
      operationId: "Certificates_Delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => {
          await client.deleteCertificate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "certificates_get",
      description: "Get a certificate with GET " + NAME_PATH + ".",
      method: "GET",
      path: NAME_PATH,
      operationId: "Certificates_Get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) =>
          client.getCertificate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificates_update",
      description: "Create or update a certificate with PATCH " + NAME_PATH + ".",
      method: "PATCH",
      path: NAME_PATH,
      operationId: "Certificates_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.updateCertificate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "certificates_create_or_update",
      description: "Create or update a certificate with PUT " + NAME_PATH + ".",
      method: "PUT",
      path: NAME_PATH,
      operationId: "Certificates_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Certificate> =>
          client.createOrUpdateCertificate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
