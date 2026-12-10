import { z } from "zod";
import {
  ApiError,
  CowinCertClient,
  type CertificateRequest,
  type CertificateResponse,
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

/** Semantic MCP server exposing every operation of the Co-WIN certificate API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cowin.gov.cin-cowincert-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const certificateRequestSchema = z
  .object({
    beneficiaryId: z
      .string()
      .min(1)
      .optional()
      .describe("Beneficiary identifier the vaccination certificate is issued for."),
    mobile: z
      .string()
      .min(1)
      .optional()
      .describe("Mobile number registered against the beneficiary."),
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

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function serializeCertificate(certificate: CertificateResponse): Record<string, unknown> {
  return {
    contentType: certificate.contentType,
    byteLength: certificate.bytes.byteLength,
    encoding: "base64",
    data: toBase64(certificate.bytes),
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
export function createMcpTools(client: CowinCertClient): readonly McpTool[] {
  return [
    {
      name: "get_certificate_pdf",
      description:
        "Download the Co-WIN vaccination certificate in PDF format from POST /pdf/certificate.",
      method: "POST",
      path: "/pdf/certificate",
      operationId: "getCertificatePdf",
      inputSchema: certificateRequestSchema,
      handler: (input) =>
        run(certificateRequestSchema, input, async (parsed): Promise<Record<string, unknown>> => {
          const request: CertificateRequest = {};
          if (parsed.beneficiaryId !== undefined) {
            request.beneficiaryId = parsed.beneficiaryId;
          }
          if (parsed.mobile !== undefined) {
            request.mobile = parsed.mobile;
          }
          return serializeCertificate(await client.downloadCertificatePdf(request));
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CowinCertClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CowinCertClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CowinCertClient());

export type { CertificateRequest, CertificateResponse, ClientOptions };
