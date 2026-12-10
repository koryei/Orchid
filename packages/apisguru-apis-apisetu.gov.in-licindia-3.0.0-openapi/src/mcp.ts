import { z } from "zod";
import {
  LicIndiaSdkClient,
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

const PolicyDocumentInputShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z
    .literal("pdf")
    .describe("Response format of the certificate; the publisher only supports pdf."),
  DOB: z.string().min(1).describe("Date of birth of the policy holder in DD-MM-YYYY format."),
  FullName: z.string().min(1).describe("Full name of the policy holder."),
  PolDOB: z.string().min(1).describe("Date of birth recorded on the policy in yyyy-mm-dd format."),
  PolicyNo: z.string().min(1).describe("Policy number issued by LIC."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const PolicyDocumentInput = z.object(PolicyDocumentInputShape).strict();
export type PolicyDocumentInput = z.infer<typeof PolicyDocumentInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: PolicyDocumentInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      DOB: input.DOB,
      FullName: input.FullName,
      PolDOB: input.PolDOB,
      PolicyNo: input.PolicyNo,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createPolicyDocumentTool(
  options: ClientOptions = {}
): McpTool<PolicyDocumentInput> {
  return {
    name: "get_policy_document",
    description:
      "Verify and fetch a Life Insurance Corporation of India policy document through DigiLocker.",
    method: "POST",
    path: "/podoc/certificate",
    operationId: "podoc",
    inputSchema: PolicyDocumentInput,
    handler: async (input: PolicyDocumentInput): Promise<CertificateResult> => {
      const parsed = PolicyDocumentInput.parse(input);
      const client = new LicIndiaSdkClient(options);
      return client.getPolicyDocument(toRequest(parsed));
    },
  };
}

export type LicIndiaMcpTool = McpTool<PolicyDocumentInput>;

export const MCP_TOOLS: readonly LicIndiaMcpTool[] = [createPolicyDocumentTool()];

export function findTool(name: string): LicIndiaMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
