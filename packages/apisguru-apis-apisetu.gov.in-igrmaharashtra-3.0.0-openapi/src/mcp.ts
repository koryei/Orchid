import { z } from "zod";
import {
  IgrmaharashtraSdkClient,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
} from "./client.js";

const ConsentArtifactInput: z.ZodType<ConsentArtifact> = z.object({
  consent: z.object({
    consentId: z.string().min(1),
    timestamp: z.string().min(1),
    dataConsumer: z.object({ id: z.string().min(1) }),
    dataProvider: z.object({ id: z.string().min(1) }),
    purpose: z.object({ description: z.string().min(1) }),
    user: z.object({
      idType: z.string().min(1),
      idNumber: z.string().min(1),
      mobile: z.string().min(1),
      email: z.string().min(1),
    }),
    data: z.object({ id: z.string().min(1) }),
    permission: z.object({
      access: z.string().min(1),
      dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }),
      frequency: z.object({ unit: z.string().min(1), value: z.number(), repeats: z.number() }),
    }),
  }),
  signature: z.object({ signature: z.string() }),
});

export const LeaveAndLicenseCertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z
      .literal("pdf")
      .describe("Response format of the certificate; the publisher only supports pdf."),
    UDF1: z.string().min(1).describe("Document SRO code, for example 547."),
    UDF2: z.string().min(1).describe("Document number, for example 1."),
    UDF3: z.string().min(1).describe("Document year, for example 2020."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the pull."
    ),
  })
  .strict();
export type LeaveAndLicenseCertificateInput = z.infer<typeof LeaveAndLicenseCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

export function createLeaveAndLicenseCertificateTool(
  options: ClientOptions = {}
): McpTool<LeaveAndLicenseCertificateInput> {
  return {
    name: "get_leave_and_license_certificate",
    description:
      "Verify and fetch a Leave and License certificate issued by the Department of Registration & Stamps, Maharashtra through DigiLocker.",
    method: "POST",
    path: "/llcer/certificate",
    operationId: "llcer",
    inputSchema: LeaveAndLicenseCertificateInput,
    handler: async (input: LeaveAndLicenseCertificateInput): Promise<CertificateResult> => {
      const parsed = LeaveAndLicenseCertificateInput.parse(input);
      const client = new IgrmaharashtraSdkClient(options);
      return client.getLeaveAndLicenseCertificate({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: { UDF1: parsed.UDF1, UDF2: parsed.UDF2, UDF3: parsed.UDF3 },
        ...(parsed.consentArtifact === undefined
          ? {}
          : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export type IgrmaharashtraMcpTool = McpTool<LeaveAndLicenseCertificateInput>;

export const MCP_TOOLS: readonly IgrmaharashtraMcpTool[] = [createLeaveAndLicenseCertificateTool()];

export function findTool(name: string): IgrmaharashtraMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
