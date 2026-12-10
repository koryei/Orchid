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

const SERVER_NAME = "apisguru-apis-apisetu.gov.in-jac-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const uuidSchema = z
  .string()
  .uuid()
  .describe("A unique transaction id for this request in UUID format, used for tracking.");

const certificateParametersSchema = z
  .object({
    rollcode: z.string().min(1).describe("Roll Code of the examination centre."),
    rollno: z.string().min(1).describe("Roll Number of the student."),
    year: z.string().min(1).describe("Examination year, one of 2009-2017."),
    FullName: z.string().min(1).describe("Full name of the student."),
  })
  .strict();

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
  .strict();

const certificateRequestSchema = z
  .object({
    txnId: uuidSchema,
    format: z.literal("pdf").describe("The format of the certificate in response."),
    certificateParameters: certificateParametersSchema
      .optional()
      .describe("Parameters identifying the student."),
    consentArtifact: consentArtifactSchema
      .optional()
      .describe("Consent artifact authorising the data exchange."),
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

interface OperationDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly invoke: (client: OrchidClient, request: CertificateRequest) => Promise<CertificateResponse>;
}

const OPERATIONS: readonly OperationDefinition[] = [
  {
    name: "class_xii_passing_certificate",
    description:
      "Verify a Class XII Passing Certificate of the Jharkhand Academic Council and download it in PDF format from POST /hpcer/certificate.",
    method: "POST",
    path: "/hpcer/certificate",
    operationId: "hpcer",
    invoke: (client, request) => client.classXiiPassingCertificate(request),
  },
  {
    name: "class_xii_marksheet",
    description:
      "Verify a Class XII Marksheet of the Jharkhand Academic Council and download it in PDF format from POST /hscer/certificate.",
    method: "POST",
    path: "/hscer/certificate",
    operationId: "hscer",
    invoke: (client, request) => client.classXiiMarksheet(request),
  },
  {
    name: "class_x_passing_certificate",
    description:
      "Verify a Class X Passing Certificate of the Jharkhand Academic Council and download it in PDF format from POST /spcer/certificate.",
    method: "POST",
    path: "/spcer/certificate",
    operationId: "spcer",
    invoke: (client, request) => client.classXPassingCertificate(request),
  },
  {
    name: "class_x_marksheet",
    description:
      "Verify a Class X Marksheet of the Jharkhand Academic Council and download it in PDF format from POST /sscer/certificate.",
    method: "POST",
    path: "/sscer/certificate",
    operationId: "sscer",
    invoke: (client, request) => client.classXMarksheet(request),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => ({
    name: operation.name,
    description: operation.description,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: certificateRequestSchema,
    handler: (input) =>
      run(certificateRequestSchema, input, async (parsed): Promise<Record<string, unknown>> =>
        serializeCertificate(await operation.invoke(client, toRequest(parsed)))
      ),
  }));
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
