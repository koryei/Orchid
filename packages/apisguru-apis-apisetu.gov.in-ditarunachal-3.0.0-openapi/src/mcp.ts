import { z } from "zod";
import {
  DitarunachalSdkClient,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
} from "./client.js";

const ConsentArtifactInput: z.ZodType<ConsentArtifact> = z.object({
  consent: z.object({
    consentId: z.string().uuid(),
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

export const InnerLinePermitInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("Response format of the certificate; only pdf is supported."),
    FullName: z.string().min(1).describe("Full name of the permit holder."),
    UID: z.string().min(1).describe("Aadhaar number of the permit holder."),
    eILPAppId: z.string().min(1).describe("Inner Line Permit application id."),
    eILPContactNumber: z.string().min(1).describe("Contact number registered with the application."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the pull."
    ),
  })
  .strict();
export type InnerLinePermitInput = z.infer<typeof InnerLinePermitInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

export function createInnerLinePermitTool(
  options: ClientOptions = {}
): McpTool<InnerLinePermitInput> {
  return {
    name: "get_inner_line_permit_certificate",
    description:
      "Verify and fetch an Inner Line Permit (eILP) certificate issued by the Department of IT and Communication, Arunachal Pradesh, through DigiLocker.",
    method: "POST",
    path: "/ilpmt/certificate",
    operationId: "ilpmt",
    inputSchema: InnerLinePermitInput,
    handler: async (input: InnerLinePermitInput): Promise<CertificateResult> => {
      const parsed = InnerLinePermitInput.parse(input);
      const client = new DitarunachalSdkClient(options);
      return client.getInnerLinePermitCertificate({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: {
          FullName: parsed.FullName,
          UID: parsed.UID,
          eILPAppId: parsed.eILPAppId,
          eILPContactNumber: parsed.eILPContactNumber,
        },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<InnerLinePermitInput>[] = [createInnerLinePermitTool()];

export function findTool(name: string): McpTool<InnerLinePermitInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
