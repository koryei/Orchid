import { z } from "zod";
import {
  TbseClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

export const CertificateFormatSchema = z
  .enum(["pdf"])
  .describe("The format of the certificate in the response.");

export const CertificateParametersSchema = z
  .object({
    FullName: z.string().min(1).describe("Full name of the student, for example Sunil Kumar."),
    RROLL: z.string().min(1).describe("Roll number of the student, for example 270XX."),
    YEAR: z
      .string()
      .min(1)
      .describe("Year of the examination, for example 2017, 2018 or 2019."),
  })
  .strict();

export const DateRangeSchema = z
  .object({
    from: z.string().min(1).describe("UTC date-time (YYYY-MM-DDThh:mm:ss.vZ) the access starts."),
    to: z.string().min(1).describe("UTC date-time (YYYY-MM-DDThh:mm:ss.vZ) the access ends."),
  })
  .strict();

export const FrequencySchema = z
  .object({
    unit: z.string().min(1).describe("Frequency unit, for example HOUR, DAY or MONTH."),
    value: z.number().describe("Numeric frequency value."),
    repeats: z.number().describe("How many times the access may repeat."),
  })
  .strict();

export const ConsentArtifactSchema = z
  .object({
    consent: z
      .object({
        consentId: z.string().min(1).describe("Unique consent id in UUID format."),
        timestamp: z.string().min(1).describe("UTC date-time the consent was granted."),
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
            dateRange: DateRangeSchema,
            frequency: FrequencySchema,
          })
          .strict(),
      })
      .strict(),
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict();

export const CertificateRequestSchema = z
  .object({
    txnId: z
      .string()
      .uuid()
      .describe("A unique transaction id for this request in UUID format, used for tracking."),
    format: CertificateFormatSchema.optional(),
    certificateParameters: CertificateParametersSchema.optional(),
    consentArtifact: ConsentArtifactSchema.optional(),
  })
  .strict();

export type CertificateRequestInput = z.infer<typeof CertificateRequestSchema>;

export interface CertificateToolResult {
  readonly status: number;
  readonly contentType: string;
  readonly byteLength: number;
  readonly base64: string;
}

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += BASE64_ALPHABET[b0 >> 2];
    out += BASE64_ALPHABET[((b0 & 0x03) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? "=" : BASE64_ALPHABET[((b1 & 0x0f) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? "=" : BASE64_ALPHABET[b2 & 0x3f];
  }
  return out;
}

function toResult(response: CertificateResponse): CertificateToolResult {
  return {
    status: response.status,
    contentType: response.contentType,
    byteLength: response.bytes.length,
    base64: toBase64(response.bytes),
  };
}

export function createClass12MarksheetTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput, CertificateToolResult> {
  return {
    name: "hscer_certificate",
    description:
      "Verify and download a Class XII Marksheet issued by the Tripura State Board of Secondary Education. Send a UUID txnId plus the student's full name, roll number and examination year to receive the certificate document.",
    method: "POST",
    path: "/hscer/certificate",
    operationId: "hscer",
    inputSchema: CertificateRequestSchema,
    handler: async (input: CertificateRequestInput): Promise<CertificateToolResult> => {
      const parsed = CertificateRequestSchema.parse(input);
      const client = new TbseClient(options);
      return toResult(await client.fetchClass12Marksheet(parsed));
    },
  };
}

export const MCP_TOOLS: readonly McpTool<CertificateRequestInput, CertificateToolResult>[] = [
  createClass12MarksheetTool(),
];

export function findTool(
  name: string
): McpTool<CertificateRequestInput, CertificateToolResult> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
