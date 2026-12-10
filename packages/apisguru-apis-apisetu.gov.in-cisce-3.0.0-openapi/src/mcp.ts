import { z } from "zod";
import {
  CisceSdkClient,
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
  CUID: z.string().min(1).describe("Candidate ID."),
  YOE: z.string().min(1).describe("Year of examination, YYYY."),
  IDXN: z.string().min(1).describe("Index number, for example 1234567/001."),
  UID: z.string().min(1).describe("Aadhaar number of the candidate."),
  FullName: z.string().min(1).describe("Full name of the candidate."),
  DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const ClassXiiPassingCertificateInput = z.object(CertificateInputShape).strict();
export type ClassXiiPassingCertificateInput = z.infer<typeof ClassXiiPassingCertificateInput>;

export const ClassXiiMarksheetInput = z.object(CertificateInputShape).strict();
export type ClassXiiMarksheetInput = z.infer<typeof ClassXiiMarksheetInput>;

export const ClassXiiMigrationCertificateInput = z.object(CertificateInputShape).strict();
export type ClassXiiMigrationCertificateInput = z.infer<typeof ClassXiiMigrationCertificateInput>;

export const ClassXPassingCertificateInput = z.object(CertificateInputShape).strict();
export type ClassXPassingCertificateInput = z.infer<typeof ClassXPassingCertificateInput>;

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

function toRequest(input: ClassXiiPassingCertificateInput): CertificateRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      CUID: input.CUID,
      YOE: input.YOE,
      IDXN: input.IDXN,
      UID: input.UID,
      FullName: input.FullName,
      DOB: input.DOB,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createClassXiiPassingCertificateTool(
  options: ClientOptions = {}
): McpTool<ClassXiiPassingCertificateInput> {
  return {
    name: "get_class_xii_passing_certificate",
    description:
      "Verify and fetch the Class XII Passing Certificate issued by CISCE through DigiLocker.",
    method: "POST",
    path: "/hpcer/certificate",
    operationId: "hpcer",
    inputSchema: ClassXiiPassingCertificateInput,
    handler: async (input: ClassXiiPassingCertificateInput): Promise<CertificateResult> => {
      const parsed = ClassXiiPassingCertificateInput.parse(input);
      return new CisceSdkClient(options).getClassXiiPassingCertificate(toRequest(parsed));
    },
  };
}

export function createClassXiiMarksheetTool(
  options: ClientOptions = {}
): McpTool<ClassXiiMarksheetInput> {
  return {
    name: "get_class_xii_marksheet",
    description: "Verify and fetch the Class XII Marksheet issued by CISCE through DigiLocker.",
    method: "POST",
    path: "/hscer/certificate",
    operationId: "hscer",
    inputSchema: ClassXiiMarksheetInput,
    handler: async (input: ClassXiiMarksheetInput): Promise<CertificateResult> => {
      const parsed = ClassXiiMarksheetInput.parse(input);
      return new CisceSdkClient(options).getClassXiiMarksheet(toRequest(parsed));
    },
  };
}

export function createClassXiiMigrationCertificateTool(
  options: ClientOptions = {}
): McpTool<ClassXiiMigrationCertificateInput> {
  return {
    name: "get_class_xii_migration_certificate",
    description:
      "Verify and fetch the Class XII Migration Certificate issued by CISCE through DigiLocker.",
    method: "POST",
    path: "/hsmgr/certificate",
    operationId: "hsmgr",
    inputSchema: ClassXiiMigrationCertificateInput,
    handler: async (input: ClassXiiMigrationCertificateInput): Promise<CertificateResult> => {
      const parsed = ClassXiiMigrationCertificateInput.parse(input);
      return new CisceSdkClient(options).getClassXiiMigrationCertificate(toRequest(parsed));
    },
  };
}

export function createClassXPassingCertificateTool(
  options: ClientOptions = {}
): McpTool<ClassXPassingCertificateInput> {
  return {
    name: "get_class_x_passing_certificate",
    description:
      "Verify and fetch the Class X Passing Certificate issued by CISCE through DigiLocker.",
    method: "POST",
    path: "/spcer/certificate",
    operationId: "spcer",
    inputSchema: ClassXPassingCertificateInput,
    handler: async (input: ClassXPassingCertificateInput): Promise<CertificateResult> => {
      const parsed = ClassXPassingCertificateInput.parse(input);
      return new CisceSdkClient(options).getClassXPassingCertificate(toRequest(parsed));
    },
  };
}

export function createClassXMarksheetTool(
  options: ClientOptions = {}
): McpTool<ClassXMarksheetInput> {
  return {
    name: "get_class_x_marksheet",
    description: "Verify and fetch the Class X Marksheet issued by CISCE through DigiLocker.",
    method: "POST",
    path: "/sscer/certificate",
    operationId: "sscer",
    inputSchema: ClassXMarksheetInput,
    handler: async (input: ClassXMarksheetInput): Promise<CertificateResult> => {
      const parsed = ClassXMarksheetInput.parse(input);
      return new CisceSdkClient(options).getClassXMarksheet(toRequest(parsed));
    },
  };
}

export type CisceMcpTool =
  | McpTool<ClassXiiPassingCertificateInput>
  | McpTool<ClassXiiMarksheetInput>
  | McpTool<ClassXiiMigrationCertificateInput>
  | McpTool<ClassXPassingCertificateInput>
  | McpTool<ClassXMarksheetInput>;

export const MCP_TOOLS: readonly CisceMcpTool[] = [
  createClassXiiPassingCertificateTool(),
  createClassXiiMarksheetTool(),
  createClassXiiMigrationCertificateTool(),
  createClassXPassingCertificateTool(),
  createClassXMarksheetTool(),
];

export function findTool(name: string): CisceMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
