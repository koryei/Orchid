import { z } from "zod";
import {
  ApiError,
  UcoBankClient,
  type CertificateResponse,
  type ClientOptions,
  type TdsCertificateRequest,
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

/** Summary of a tool as reported by the MCP `tools/list` method. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the UCO Bank API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apisetu.gov.in-ucobank-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const uuidSchema = z
  .string()
  .uuid()
  .describe("A unique transaction id for this request in UUID format, used for tracking the request.");

const certificateParametersSchema = z
  .object({
    CustID: z
      .string()
      .min(1)
      .describe("14 digit account number; TDS information covers every account of the customer id."),
    finYr: z.string().min(1).describe("Financial year, for example 2018-2019."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  })
  .strict()
  .describe("Parameters identifying the account whose TDS certificate is requested.");

const consentArtifactSchema = z
  .object({
    consent: z
      .object({
        consentId: uuidSchema,
        timestamp: z.string().min(1).describe("UTC date-time, YYYY-MM-DDThh:mm:ss.vZ."),
        dataConsumer: z.object({ id: z.string().min(1) }).strict(),
        dataProvider: z.object({ id: z.string().min(1) }).strict(),
        purpose: z.object({ description: z.string().min(1) }).strict(),
        user: z
          .object({
            idType: z.string().min(1),
            idNumber: z.string().min(1),
            mobile: z.string().min(1),
            email: z.string().min(1),
          })
          .strict(),
        data: z.object({ id: z.string().min(1) }).strict(),
        permission: z
          .object({
            access: z.string().min(1),
            dateRange: z
              .object({
                from: z.string().min(1).describe("UTC date-time, YYYY-MM-DDThh:mm:ss.vZ."),
                to: z.string().min(1).describe("UTC date-time, YYYY-MM-DDThh:mm:ss.vZ."),
              })
              .strict(),
            frequency: z
              .object({ unit: z.string().min(1), value: z.number(), repeats: z.number() })
              .strict(),
          })
          .strict(),
      })
      .strict(),
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict()
  .describe("Consent artifact authorising the data exchange.");

const tdsCertificateSchema = z
  .object({
    txnId: uuidSchema,
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: certificateParametersSchema.optional(),
    consentArtifact: consentArtifactSchema.optional(),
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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
export function createMcpTools(client: UcoBankClient): readonly McpTool[] {
  return [
    {
      name: "get_tds_certificate",
      description:
        "Verify a UCO Bank customer and download the TDS certificate in PDF format from POST /tdcer/certificate.",
      method: "POST",
      path: "/tdcer/certificate",
      operationId: "tdcer",
      inputSchema: tdsCertificateSchema,
      handler: (input: unknown) =>
        run(tdsCertificateSchema, input, async (parsed): Promise<Record<string, unknown>> => {
          const request: TdsCertificateRequest = {
            txnId: parsed.txnId,
            format: parsed.format,
          };
          if (parsed.certificateParameters !== undefined) {
            request.certificateParameters = parsed.certificateParameters;
          }
          if (parsed.consentArtifact !== undefined) {
            request.consentArtifact = parsed.consentArtifact;
          }
          return serializeCertificate(await client.getTdsCertificate(request));
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: UcoBankClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new UcoBankClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new UcoBankClient());

export type { CertificateResponse, ClientOptions, TdsCertificateRequest };
