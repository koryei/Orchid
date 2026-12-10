import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type TdeCertificate } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure SQL TDE Certificates API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-tdecertificates-2017-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const tdeCertificatePropertiesSchema = z
  .object({
    certPassword: z.string().min(1).optional().describe("The certificate password."),
    privateBlob: z.string().min(1).describe("The base64 encoded certificate private blob."),
  })
  .strict();

const tdeCertificateSchema = z
  .object({
    id: z.string().optional().describe("Resource ID (read-only, returned by the service)."),
    name: z.string().optional().describe("Resource name (read-only, returned by the service)."),
    type: z.string().optional().describe("Resource type (read-only, returned by the service)."),
    properties: tdeCertificatePropertiesSchema
      .optional()
      .describe("Properties of the TDE certificate."),
  })
  .strict();

const createTdeCertificateSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("The subscription ID that identifies an Azure subscription."),
    resourceGroupName: z
      .string()
      .min(1)
      .describe("The name of the resource group that contains the resource."),
    serverName: z.string().min(1).describe("The name of the server."),
    body: tdeCertificateSchema.describe("The requested TDE certificate to be created or updated."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("The API version to use for the request (defaults to 2017-10-01-preview)."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "accepted" }] };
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
  const result = schema.safeParse(input);
  if (!result.success) {
    return errorResult(new Error(result.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(result.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tde_certificates_create",
      description:
        "Creates a TDE certificate for a given server (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/tdeCertificates).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/tdeCertificates",
      operationId: "TdeCertificates_Create",
      inputSchema: createTdeCertificateSchema,
      handler: (input) =>
        run(
          createTdeCertificateSchema,
          input,
          async (parsed): Promise<TdeCertificate | undefined> =>
            client.createTdeCertificate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              body: parsed.body,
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
