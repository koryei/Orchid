import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateResponse,
  type ClientOptions,
  type DrivingLicenseRequest,
  type VehicleRegistrationRequest,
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

/** Semantic MCP server exposing every operation of the transport API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apisetu.gov.in-transportpy-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const txnIdSchema = z
  .string()
  .uuid()
  .describe("A unique transaction id for this request in UUID format, used for tracking.");

const consentIdSchema = z
  .string()
  .uuid()
  .describe("A unique consent id in UUID format.");

const formatSchema = z
  .enum(["xml", "pdf"])
  .describe("The format of the certificate in the response.");

const consentArtifactSchema = z
  .object({
    consent: z
      .object({
        consentId: consentIdSchema,
        timestamp: z.string().min(1).describe("UTC date-time, YYYY-MM-DDThh:mm:ss.vZ."),
        dataConsumer: z.object({ id: z.string().min(1) }).strict(),
        dataProvider: z.object({ id: z.string().min(1) }).strict(),
        purpose: z.object({ description: z.string().min(1) }).strict(),
        user: z
          .object({
            idType: z.string().min(1).describe("Type of the user identifier."),
            idNumber: z.string().min(1).describe("Value of the user identifier."),
            mobile: z.string().min(1).describe("Mobile number of the user."),
            email: z.string().min(1).describe("Email address of the user."),
          })
          .strict(),
        data: z.object({ id: z.string().min(1) }).strict(),
        permission: z
          .object({
            access: z.string().min(1).describe("Access level granted by the consent."),
            dateRange: z
              .object({
                from: z.string().min(1).describe("Start of the consent validity window."),
                to: z.string().min(1).describe("End of the consent validity window."),
              })
              .strict(),
            frequency: z
              .object({
                unit: z.string().min(1).describe("Unit of the consent frequency."),
                value: z.number().describe("Number of frequency units."),
                repeats: z.number().describe("How many times the frequency repeats."),
              })
              .strict(),
          })
          .strict(),
      })
      .strict(),
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict();

const drivingLicenseParametersSchema = z
  .object({
    dlno: z.string().min(1).describe("Driving License No, as printed on the license."),
    UID: z.string().min(1).describe("Aadhaar number."),
    FullName: z.string().min(1).describe("Full name."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  })
  .strict();

const vehicleRegistrationParametersSchema = z
  .object({
    reg_no: z.string().min(1).describe("Vehicle Registration No, as printed on the RC."),
    chasis_no: z.string().min(1).describe("Chassis No."),
    UID: z.string().min(1).describe("Aadhaar number."),
    FullName: z.string().min(1).describe("Full name."),
  })
  .strict();

const drivingLicenseSchema = z
  .object({
    txnId: txnIdSchema,
    format: formatSchema,
    certificateParameters: drivingLicenseParametersSchema
      .optional()
      .describe("Parameters identifying the driving license holder."),
    consentArtifact: consentArtifactSchema
      .optional()
      .describe("Consent artifact authorising the data exchange."),
  })
  .strict();

const vehicleRegistrationSchema = z
  .object({
    txnId: txnIdSchema,
    format: formatSchema,
    certificateParameters: vehicleRegistrationParametersSchema
      .optional()
      .describe("Parameters identifying the registered vehicle."),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "download_driving_license",
      description:
        "Verify a driving license record and download the certificate from POST /drvlc/certificate in PDF or XML format.",
      method: "POST",
      path: "/drvlc/certificate",
      operationId: "drvlc",
      inputSchema: drivingLicenseSchema,
      handler: (input) =>
        run(
          drivingLicenseSchema,
          input,
          async (parsed): Promise<Record<string, unknown>> => {
            const request: DrivingLicenseRequest = {
              txnId: parsed.txnId,
              format: parsed.format,
            };
            if (parsed.certificateParameters !== undefined) {
              request.certificateParameters = parsed.certificateParameters;
            }
            if (parsed.consentArtifact !== undefined) {
              request.consentArtifact = parsed.consentArtifact;
            }
            return serializeCertificate(await client.downloadDrivingLicense(request));
          }
        ),
    },
    {
      name: "download_vehicle_registration",
      description:
        "Verify a vehicle registration record and download the RC certificate from POST /rvcer/certificate in PDF or XML format.",
      method: "POST",
      path: "/rvcer/certificate",
      operationId: "rvcer",
      inputSchema: vehicleRegistrationSchema,
      handler: (input) =>
        run(
          vehicleRegistrationSchema,
          input,
          async (parsed): Promise<Record<string, unknown>> => {
            const request: VehicleRegistrationRequest = {
              txnId: parsed.txnId,
              format: parsed.format,
            };
            if (parsed.certificateParameters !== undefined) {
              request.certificateParameters = parsed.certificateParameters;
            }
            if (parsed.consentArtifact !== undefined) {
              request.consentArtifact = parsed.consentArtifact;
            }
            return serializeCertificate(await client.downloadVehicleRegistration(request));
          }
        ),
    },
  ];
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

export type { CertificateResponse, ClientOptions, DrivingLicenseRequest, VehicleRegistrationRequest };
