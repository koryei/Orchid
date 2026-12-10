import { z } from "zod";
import {
  ApiError,
  RajasthanStatisticsClient,
  type BirthCertificateRequest,
  type CertificateResponse,
  type DeathCertificateRequest,
  type MarriageCertificateRequest,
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

/** Semantic MCP server exposing every operation of the Rajasthan statistics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apisetu.gov.in-statisticsrajasthan-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const uuidSchema = z
  .string()
  .uuid()
  .describe("A unique transaction id for this request in UUID format, used for tracking.");

const formatSchema = z.enum(["pdf"]).describe("The format of the certificate in response.");

const registrationParametersSchema = z
  .object({
    RegisNumber: z.string().min(1).describe("Registration number printed on the certificate."),
    DateofEvent: z
      .string()
      .min(1)
      .describe("Date of the registered event, formatted dd-mm-yyyy."),
    Year: z.string().min(1).describe("Year of registration."),
  })
  .strict();

const birthCertificateParametersSchema = registrationParametersSchema
  .extend({
    Cert_Type: z
      .string()
      .min(1)
      .describe("Type of certificate, e.g. Birth_Certificate or Still_Birth_Certificate."),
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

const consentArtifactMember = consentArtifactSchema
  .optional()
  .describe("Consent artifact authorising the data exchange.");

const birthCertificateRequestSchema = z
  .object({
    txnId: uuidSchema,
    format: formatSchema,
    certificateParameters: birthCertificateParametersSchema
      .optional()
      .describe("Parameters identifying the birth or still-birth registration."),
    consentArtifact: consentArtifactMember,
  })
  .strict();

const deathCertificateRequestSchema = z
  .object({
    txnId: uuidSchema,
    format: formatSchema,
    certificateParameters: registrationParametersSchema
      .optional()
      .describe("Parameters identifying the death registration."),
    consentArtifact: consentArtifactMember,
  })
  .strict();

const marriageCertificateRequestSchema = z
  .object({
    txnId: uuidSchema,
    format: formatSchema,
    certificateParameters: registrationParametersSchema
      .optional()
      .describe("Parameters identifying the marriage registration."),
    consentArtifact: consentArtifactMember,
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
export function createMcpTools(client: RajasthanStatisticsClient): readonly McpTool[] {
  return [
    {
      name: "get_birth_certificate",
      description:
        "Verify a Rajasthan birth or still-birth certificate and download it as PDF from POST /btcer/certificate.",
      method: "POST",
      path: "/btcer/certificate",
      operationId: "btcer",
      inputSchema: birthCertificateRequestSchema,
      handler: (input) =>
        run(
          birthCertificateRequestSchema,
          input,
          async (parsed): Promise<Record<string, unknown>> => {
            const request: BirthCertificateRequest = { txnId: parsed.txnId, format: parsed.format };
            if (parsed.certificateParameters !== undefined) {
              request.certificateParameters = parsed.certificateParameters;
            }
            if (parsed.consentArtifact !== undefined) {
              request.consentArtifact = parsed.consentArtifact;
            }
            return serializeCertificate(await client.getBirthCertificate(request));
          }
        ),
    },
    {
      name: "get_death_certificate",
      description:
        "Verify a Rajasthan death certificate and download it as PDF from POST /dtcer/certificate.",
      method: "POST",
      path: "/dtcer/certificate",
      operationId: "dtcer",
      inputSchema: deathCertificateRequestSchema,
      handler: (input) =>
        run(
          deathCertificateRequestSchema,
          input,
          async (parsed): Promise<Record<string, unknown>> => {
            const request: DeathCertificateRequest = { txnId: parsed.txnId, format: parsed.format };
            if (parsed.certificateParameters !== undefined) {
              request.certificateParameters = parsed.certificateParameters;
            }
            if (parsed.consentArtifact !== undefined) {
              request.consentArtifact = parsed.consentArtifact;
            }
            return serializeCertificate(await client.getDeathCertificate(request));
          }
        ),
    },
    {
      name: "get_marriage_certificate",
      description:
        "Verify a Rajasthan marriage certificate and download it as PDF from POST /rmcer/certificate.",
      method: "POST",
      path: "/rmcer/certificate",
      operationId: "rmcer",
      inputSchema: marriageCertificateRequestSchema,
      handler: (input) =>
        run(
          marriageCertificateRequestSchema,
          input,
          async (parsed): Promise<Record<string, unknown>> => {
            const request: MarriageCertificateRequest = {
              txnId: parsed.txnId,
              format: parsed.format,
            };
            if (parsed.certificateParameters !== undefined) {
              request.certificateParameters = parsed.certificateParameters;
            }
            if (parsed.consentArtifact !== undefined) {
              request.consentArtifact = parsed.consentArtifact;
            }
            return serializeCertificate(await client.getMarriageCertificate(request));
          }
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RajasthanStatisticsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RajasthanStatisticsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RajasthanStatisticsClient());
