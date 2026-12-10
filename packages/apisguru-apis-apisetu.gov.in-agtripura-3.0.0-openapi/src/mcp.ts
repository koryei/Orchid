import { z } from "zod";
import {
  AgtripuraClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

export const CertificateFormatSchema = z
  .enum(["pdf"])
  .describe("The format of the certificate in the response.");

export const CertificateParametersSchema = z
  .object({
    AC_NO: z.string().min(1).describe("Account No./PPO No., for example T/AIS/XX or 123456789."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format, for example 31-12-1980."),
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

export function createPensionCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput, CertificateToolResult> {
  return {
    name: "pecer_certificate",
    description:
      "Verify and download a Pension Certificate from the Accountants General, Tripura service. Send a UUID txnId plus the PPO account number and date of birth to receive the certificate document.",
    method: "POST",
    path: "/pecer/certificate",
    operationId: "pecer",
    inputSchema: CertificateRequestSchema,
    handler: async (input: CertificateRequestInput): Promise<CertificateToolResult> => {
      const parsed = CertificateRequestSchema.parse(input);
      const client = new AgtripuraClient(options);
      return toResult(await client.fetchPensionCertificate(parsed));
    },
  };
}

export function createProvidentFundTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput, CertificateToolResult> {
  return {
    name: "prfnd_certificate",
    description:
      "Verify and download a Provident Fund statement from the Accountants General, Tripura service. Send a UUID txnId plus the account number and date of birth to receive the document.",
    method: "POST",
    path: "/prfnd/certificate",
    operationId: "prfnd",
    inputSchema: CertificateRequestSchema,
    handler: async (input: CertificateRequestInput): Promise<CertificateToolResult> => {
      const parsed = CertificateRequestSchema.parse(input);
      const client = new AgtripuraClient(options);
      return toResult(await client.fetchProvidentFundCertificate(parsed));
    },
  };
}

export const MCP_TOOLS: readonly McpTool<CertificateRequestInput, CertificateToolResult>[] = [
  createPensionCertificateTool(),
  createProvidentFundTool(),
];

export function findTool(
  name: string
): McpTool<CertificateRequestInput, CertificateToolResult> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
