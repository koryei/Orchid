import { z } from "zod";
import {
  MboseSdkClient,
  type CertificateRequest,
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

const CertificateInputShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
  RROLL: z.string().min(1).describe("Roll number of the candidate."),
  YEAR: z.string().min(1).describe("Examination year, for example 2019."),
  FullName: z.string().min(1).describe("Full name of the candidate."),
  consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
};

export const ClassXiiMarksheetInput = z.object(CertificateInputShape).strict();
export type ClassXiiMarksheetInput = z.infer<typeof ClassXiiMarksheetInput>;

export const ClassXMarksheetInput = z.object(CertificateInputShape).strict();
export type ClassXMarksheetInput = z.infer<typeof ClassXMarksheetInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: ClassXiiMarksheetInput): CertificateRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: { RROLL: input.RROLL, YEAR: input.YEAR, FullName: input.FullName },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createClassXiiMarksheetTool(
  options: ClientOptions = {}
): McpTool<ClassXiiMarksheetInput> {
  return {
    name: "get_class_xii_marksheet",
    description:
      "Verify and fetch the Class XII marksheet of a candidate from the Meghalaya Board of School Education through DigiLocker.",
    method: "POST",
    path: "/hscer/certificate",
    operationId: "hscer",
    inputSchema: ClassXiiMarksheetInput,
    handler: async (input: ClassXiiMarksheetInput): Promise<CertificateResult> => {
      const parsed = ClassXiiMarksheetInput.parse(input);
      const client = new MboseSdkClient(options);
      return client.getClassXiiMarksheet(toRequest(parsed));
    },
  };
}

export function createClassXMarksheetTool(
  options: ClientOptions = {}
): McpTool<ClassXMarksheetInput> {
  return {
    name: "get_class_x_marksheet",
    description:
      "Verify and fetch the Class X marksheet of a candidate from the Meghalaya Board of School Education through DigiLocker.",
    method: "POST",
    path: "/sscer/certificate",
    operationId: "sscer",
    inputSchema: ClassXMarksheetInput,
    handler: async (input: ClassXMarksheetInput): Promise<CertificateResult> => {
      const parsed = ClassXMarksheetInput.parse(input);
      const client = new MboseSdkClient(options);
      return client.getClassXMarksheet(toRequest(parsed));
    },
  };
}

export type MboseMcpTool =
  | McpTool<ClassXiiMarksheetInput>
  | McpTool<ClassXMarksheetInput>;

export const MCP_TOOLS: readonly MboseMcpTool[] = [
  createClassXiiMarksheetTool(),
  createClassXMarksheetTool(),
];

export function findTool(name: string): MboseMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
