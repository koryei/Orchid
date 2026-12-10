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

const SERVER_NAME = "apisguru-apis-apisetu.gov.in-jharsewa-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const uuidSchema = z
  .string()
  .uuid()
  .describe("A unique transaction id for this request in UUID format, used for tracking.");

const certificateParametersSchema = z
  .object({
    RefNo: z.string().min(1).describe("Application Reference Number, e.g. JHRC/2018/236543."),
    TokenNo: z
      .string()
      .min(1)
      .describe(
        "Certificate Token Number, or the date of issue in dd/mm/yyyy when the token number is shorter than 8 characters."
      ),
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
      .describe("Parameters identifying the certificate being verified."),
    consentArtifact: consentArtifactSchema
      .optional()
      .describe("Consent artifact authorising the data exchange."),
  })
  .strict();

type CertificateInput = z.infer<typeof certificateRequestSchema>;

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

function toRequest(input: CertificateInput): CertificateRequest {
  const request: CertificateRequest = { txnId: input.txnId, format: input.format };
  if (input.certificateParameters !== undefined) {
    request.certificateParameters = input.certificateParameters;
  }
  if (input.consentArtifact !== undefined) {
    request.consentArtifact = input.consentArtifact;
  }
  return request;
}

async function run(
  input: unknown,
  execute: (parsed: CertificateInput) => Promise<CertificateResponse>
): Promise<McpToolResult> {
  const parsed = certificateRequestSchema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(serializeCertificate(await execute(parsed.data)));
  } catch (error) {
    return errorResult(error);
  }
}

interface CertificateToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly invoke: (client: OrchidClient, request: CertificateRequest) => Promise<CertificateResponse>;
}

const CERTIFICATE_TOOLS: readonly CertificateToolSpec[] = [
  {
    name: "verify_birth_certificate",
    description: "Verify a Birth Certificate and download it in PDF format from POST /btcer/certificate.",
    method: "POST",
    path: "/btcer/certificate",
    operationId: "btcer",
    invoke: (client, request) => client.verifyBirthCertificate(request),
  },
  {
    name: "verify_caste_certificate",
    description: "Verify a Caste Certificate and download it in PDF format from POST /ctcer/certificate.",
    method: "POST",
    path: "/ctcer/certificate",
    operationId: "ctcer",
    invoke: (client, request) => client.verifyCasteCertificate(request),
  },
  {
    name: "verify_death_certificate",
    description: "Verify a Death Certificate and download it in PDF format from POST /dtcer/certificate.",
    method: "POST",
    path: "/dtcer/certificate",
    operationId: "dtcer",
    invoke: (client, request) => client.verifyDeathCertificate(request),
  },
  {
    name: "verify_ews_certificate",
    description:
      "Verify an Economically Weaker Section Certificate and download it in PDF format from POST /ewcer/certificate.",
    method: "POST",
    path: "/ewcer/certificate",
    operationId: "ewcer",
    invoke: (client, request) => client.verifyEwsCertificate(request),
  },
  {
    name: "verify_income_certificate",
    description: "Verify an Income Certificate and download it in PDF format from POST /incer/certificate.",
    method: "POST",
    path: "/incer/certificate",
    operationId: "incer",
    invoke: (client, request) => client.verifyIncomeCertificate(request),
  },
  {
    name: "verify_marriage_certificate",
    description: "Verify a Marriage Certificate and download it in PDF format from POST /rmcer/certificate.",
    method: "POST",
    path: "/rmcer/certificate",
    operationId: "rmcer",
    invoke: (client, request) => client.verifyMarriageCertificate(request),
  },
  {
    name: "verify_residence_certificate",
    description: "Verify a Residence Certificate and download it in PDF format from POST /rscer/certificate.",
    method: "POST",
    path: "/rscer/certificate",
    operationId: "rscer",
    invoke: (client, request) => client.verifyResidenceCertificate(request),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return CERTIFICATE_TOOLS.map((spec) => ({
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: certificateRequestSchema,
    handler: (input) => run(input, (parsed) => spec.invoke(client, toRequest(parsed))),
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
