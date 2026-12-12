/**
 * Semantic MCP server for the Azure IoT Hub Resource Provider.
 *
 * Every OpenAPI operation becomes exactly one tool with a strict Zod input
 * schema and a handler wired to {@link IotHubClient}. Tools are generated from
 * the endpoint table, and each schema is generated from the row's path
 * parameters, so nothing is typed out once per operation.
 */
import { z } from "zod";
import { ApiError, IotHubClient } from "./client";
import { ENDPOINT_ROWS, pathParamNames, toolNameOf } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Azure IoT Hub RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

export const SERVER_NAME = "apisguru-apis-azure.com-iothub-2017-07-01-swagger";
export const SERVER_VERSION = "0.0.1";

/** Maximum accepted identifier length (defence against oversized payloads). */
const MAX_IDENTIFIER = 256;
/** Maximum accepted api-version length. */
const MAX_API_VERSION = 32;
/** Maximum accepted certificate or blob payload length. */
const MAX_PAYLOAD = 1_048_576;
/** Maximum accepted blob container URI length. */
const MAX_URI = 2_048;
/** Linear-time identifier alphabet: no separators, dots runs or backtracking. */
const IDENTIFIER = /^[A-Za-z0-9_-]+$/;
/** Azure resource names additionally allow dots. */
const RESOURCE_NAME = /^[A-Za-z0-9._-]+$/;

const apiVersionSchema = z
  .string()
  .min(1)
  .max(MAX_API_VERSION)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/)
  .optional()
  .describe("api-version query parameter; defaults to 2017-07-01");

const ifMatchSchema = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .regex(/^[A-Za-z0-9=._"-]+$/)
  .optional()
  .describe("ETag sent as the If-Match header.");

/** Schema of one path parameter, keyed by the OpenAPI placeholder name. */
const PATH_PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: z.string().min(1).max(MAX_IDENTIFIER).regex(RESOURCE_NAME).describe("The subscription identifier."),
  resourceGroupName: z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER)
    .regex(RESOURCE_NAME)
    .describe("The resource group containing the IoT hub."),
  resourceName: z.string().min(1).max(MAX_IDENTIFIER).regex(RESOURCE_NAME).describe("The name of the IoT hub."),
  certificateName: z
    .string()
    .max(64)
    .regex(/^[A-Za-z0-9-._]{1,64}$/)
    .describe("The name of the certificate."),
  eventHubEndpointName: z
    .string()
    .min(1)
    .max(64)
    .regex(RESOURCE_NAME)
    .describe("The Event Hub-compatible endpoint name (events or operationsMonitoringEvents)."),
  name: z.string().min(1).max(MAX_IDENTIFIER).regex(RESOURCE_NAME).describe("The consumer group name."),
  keyName: z.string().min(1).max(MAX_IDENTIFIER).regex(IDENTIFIER).describe("The shared access policy name."),
  jobId: z.string().min(1).max(MAX_IDENTIFIER).regex(RESOURCE_NAME).describe("The job identifier."),
};

/** Schema of one path parameter, defaulting to a bounded opaque segment. */
function pathParamSchema(name: string): z.ZodTypeAny {
  return (
    PATH_PARAM_SCHEMAS[name] ??
    z.string().min(1).max(MAX_IDENTIFIER).describe(`Path parameter ${name}.`)
  );
}

const skuSchema = z
  .object({
    name: z.enum(["F1", "S1", "S2", "S3"]).describe("The SKU name."),
    capacity: z.number().int().min(0).max(1_000).describe("The number of provisioned units."),
    tier: z.string().max(64).optional(),
  })
  .strict();

const hubDescriptionBodySchema = z
  .object({
    location: z.string().min(1).max(MAX_IDENTIFIER),
    sku: skuSchema,
    tags: z.record(z.string().max(MAX_IDENTIFIER)).optional(),
    etag: z.string().max(MAX_IDENTIFIER).optional(),
    resourcegroup: z.string().max(MAX_IDENTIFIER).optional(),
    subscriptionid: z.string().max(MAX_IDENTIFIER).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict()
  .describe("IoT hub metadata and security metadata.");

const certificateBodySchema = z
  .object({ certificate: z.string().max(MAX_PAYLOAD).optional() })
  .strict()
  .describe("The JSON-serialized X509 certificate.");

const verificationBodySchema = z
  .object({ certificate: z.string().max(MAX_PAYLOAD).optional() })
  .strict()
  .describe("The JSON-serialized leaf certificate.");

const exportDevicesBodySchema = z
  .object({
    ExportBlobContainerUri: z.string().min(1).max(MAX_URI),
    ExcludeKeys: z.boolean(),
  })
  .strict();

const importDevicesBodySchema = z
  .object({
    InputBlobContainerUri: z.string().min(1).max(MAX_URI),
    OutputBlobContainerUri: z.string().min(1).max(MAX_URI),
  })
  .strict();

/** JSON body schema of one operation; absent when the operation has no body. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  IotHubResource_CheckNameAvailability: z
    .object({ Name: z.string().min(1).max(MAX_IDENTIFIER).regex(RESOURCE_NAME) })
    .strict(),
  IotHubResource_CreateOrUpdate: hubDescriptionBodySchema,
  Certificates_CreateOrUpdate: certificateBodySchema,
  Certificates_Verify: verificationBodySchema,
  IotHubResource_ExportDevices: exportDevicesBodySchema,
  IotHubResource_ImportDevices: importDevicesBodySchema,
};

/** Operations that accept an `If-Match` header. */
const ETAG_OPERATIONS: ReadonlySet<string> = new Set([
  "IotHubResource_CreateOrUpdate",
  "Certificates_Delete",
  "Certificates_CreateOrUpdate",
  "Certificates_GenerateVerificationCode",
  "Certificates_Verify",
]);

/** Strict input schema of one operation, generated from its path template. */
export function toolSchemaFor(method: string, path: string, operationId: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = pathParamSchema(name);
  }
  shape.apiVersion = apiVersionSchema;
  if (ETAG_OPERATIONS.has(operationId)) {
    shape.ifMatch = ifMatchSchema;
  }
  const body = BODY_SCHEMAS[operationId];
  if (body !== undefined) {
    shape.body = body;
  }
  return z.object(shape).strict();
}

/** Human description of one operation. */
export function describeOperation(operationId: string, method: string, path: string): string {
  const spaced = operationId.replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return `${spaced.charAt(0).toUpperCase()}${spaced.slice(1)} (${method} ${path}).`;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Builds one tool from its endpoint row. */
function buildTool(client: IotHubClient, method: string, path: string, operationId: string): McpTool {
  const inputSchema = toolSchemaFor(method, path, operationId);
  const names = pathParamNames(path);
  return {
    name: toolNameOf(operationId),
    description: describeOperation(operationId, method, path),
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const name of names) {
        pathParams[name] = String(values[name]);
      }
      const extraHeaders: Record<string, string> = {};
      if (typeof values.ifMatch === "string") {
        extraHeaders["If-Match"] = values.ifMatch;
      }
      const apiVersion = typeof values.apiVersion === "string" ? values.apiVersion : undefined;
      try {
        const data = await client.request(
          method,
          path,
          pathParams,
          { "api-version": apiVersion ?? client.apiVersion },
          values.body,
          extraHeaders
        );
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IotHubClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map(([method, path, operationId]) => buildTool(client, method, path, operationId));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IotHubClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IotHubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IotHubClient());
