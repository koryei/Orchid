import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the certificate API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apisetu.gov.in-mbse-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const uuidSchema = z
  .string()
  .uuid()
  .describe("A unique transaction id for this request in UUID format, used for tracking.");

const certificateParametersSchema = z
  .object({
    FullName: z.string().min(1).describe("Full name."),
    RROLL: z.string().min(1).describe("Roll number."),
    year: z.string().min(1).describe("Examination year, e.g. 2018."),
  })
  .strict()
  .describe("Parameters identifying the certificate holder.");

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
            dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }).strict(),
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

const certificateRequestSchema = z
  .object({
    txnId: uuidSchema,
    format: z.literal("pdf").describe("The format of the certificate in response."),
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
    status: certificate.status,
    byteLength: certificate.bytes.byteLength,
    encoding: "base64",
    data: toBase64(certificate.bytes),
  };
}

async function run(
  input: unknown,
  execute: (parsed: z.infer<typeof certificateRequestSchema>) => Promise<Record<string, unknown>>
): Promise<McpToolResult> {
  let parsed: z.infer<typeof certificateRequestSchema>;
  try {
    parsed = certificateRequestSchema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function toRequest(parsed: z.infer<typeof certificateRequestSchema>): CertificateRequest {
  const request: CertificateRequest = { txnId: parsed.txnId, format: parsed.format };
  if (parsed.certificateParameters !== undefined) {
    request.certificateParameters = parsed.certificateParameters;
  }
  if (parsed.consentArtifact !== undefined) {
    request.consentArtifact = parsed.consentArtifact;
  }
  return request;
}

function certificateTool(
  client: OrchidClient,
  spec: {
    name: string;
    description: string;
    path: string;
    operationId: string;
  }
): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: certificateRequestSchema,
    handler: (input) =>
      run(input, async (parsed) => {
        const request = toRequest(parsed);
        switch (spec.operationId) {
          case "hpcer":
            return serializeCertificate(await client.class12PassingCertificate(request));
          case "hscer":
            return serializeCertificate(await client.class12Marksheet(request));
          case "spcer":
            return serializeCertificate(await client.class10PassingCertificate(request));
          case "sscer":
            return serializeCertificate(await client.class10Marksheet(request));
          default:
            throw new Error(`Unsupported operation: ${spec.operationId}`);
        }
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    certificateTool(client, {
      name: "class12_passing_certificate",
      description:
        "Verify a Class XII passing certificate and download it in PDF format from POST /hpcer/certificate.",
      path: "/hpcer/certificate",
      operationId: "hpcer",
    }),
    certificateTool(client, {
      name: "class12_marksheet",
      description: "Verify a Class XII marksheet and download it in PDF format from POST /hscer/certificate.",
      path: "/hscer/certificate",
      operationId: "hscer",
    }),
    certificateTool(client, {
      name: "class10_passing_certificate",
      description:
        "Verify a Class X passing certificate and download it in PDF format from POST /spcer/certificate.",
      path: "/spcer/certificate",
      operationId: "spcer",
    }),
    certificateTool(client, {
      name: "class10_marksheet",
      description: "Verify a Class X marksheet and download it in PDF format from POST /sscer/certificate.",
      path: "/sscer/certificate",
      operationId: "sscer",
    }),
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

export type { CertificateRequest, CertificateResponse, ClientOptions };
