/**
 * Semantic MCP server for the Azure Network Watcher API.
 *
 * One tool per OpenAPI operation, built from the SDK route table. The tool
 * naming, result envelopes and server object come from `@factory/core`; this
 * module only declares the Network Watcher vocabulary (path segment limits and
 * the validated request bodies) and generates each tool's strict Zod schema
 * from the path placeholders of its row.
 */
import { z } from "zod";
import { assembleServer, assembleTool, type ToolOperation, type ToolServer, type ToolSpec } from "@factory/core/mcp-kit";
import { watcherParamNames } from "@factory/core/network-watcher-params";
import { OPERATIONS, OrchidClient, operationFor } from "./client";
import type { MethodName, OperationMeta } from "./types";

export type {
  ToolResult as McpToolResult,
  ToolServer as McpServer,
  ToolTextContent as McpTextContent,
  ToolSpec as McpTool,
} from "@factory/core/mcp-kit";

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Per-placeholder constraints, derived from the Azure resource identifier rules. */
const SEGMENT_LIMITS: Readonly<Record<string, number>> = {
  subscriptionId: 256,
  resourceGroupName: 90,
  networkWatcherName: 80,
  connectionMonitorName: 80,
  packetCaptureName: 80,
};

const SEGMENT = /^[0-9a-zA-Z._() -]+$/;

const apiVersionSchema = z
  .string()
  .min(1)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2018-01-01)");

const resourceIdSchema = z.string().min(1).describe("Azure resource identifier");
const ipAddressSchema = z.string().describe("IPv4 address");
const portSchema = z.string().min(1).describe("Port or port wildcard");
const endpointSchema = z
  .object({
    address: z.string().optional(),
    port: z.number().int().min(0).optional(),
    resourceId: resourceIdSchema.optional(),
  })
  .strict();

/** Body schemas for operations that validate their payload; others accept any object. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  NetworkWatchers_VerifyIPFlow: z
    .object({
      targetResourceId: resourceIdSchema,
      direction: z.enum(["Inbound", "Outbound"]),
      protocol: z.enum(["TCP", "UDP"]),
      localPort: portSchema,
      remotePort: portSchema,
      localIPAddress: ipAddressSchema,
      remoteIPAddress: ipAddressSchema,
      targetNicResourceId: resourceIdSchema.optional(),
    })
    .strict(),
  NetworkWatchers_GetNextHop: z
    .object({
      targetResourceId: resourceIdSchema,
      sourceIPAddress: ipAddressSchema,
      destinationIPAddress: ipAddressSchema,
      targetNicResourceId: resourceIdSchema.optional(),
    })
    .strict(),
  NetworkWatchers_CheckConnectivity: z
    .object({
      source: z.object({ resourceId: resourceIdSchema, port: z.number().int().min(0).optional() }).strict(),
      destination: endpointSchema,
    })
    .strict(),
  NetworkWatchers_GetTopology: z
    .object({
      targetResourceGroupName: z.string().min(1).optional(),
      targetVirtualNetwork: z.object({ id: resourceIdSchema.optional() }).strict().optional(),
      targetSubnet: z.object({ id: resourceIdSchema.optional() }).strict().optional(),
    })
    .strict(),
  PacketCaptures_Create: z
    .object({
      properties: z
        .object({
          target: resourceIdSchema,
          storageLocation: z
            .object({
              storageId: resourceIdSchema.optional(),
              storagePath: z.string().optional(),
              filePath: z.string().optional(),
            })
            .strict(),
          bytesToCapturePerPacket: z.number().int().min(0).optional(),
          totalBytesPerSession: z.number().int().min(0).optional(),
          timeLimitInSeconds: z.number().int().min(0).optional(),
        })
        .strict(),
    })
    .strict(),
  ConnectionMonitors_CreateOrUpdate: z
    .object({
      location: z.string().optional(),
      tags: z.record(z.string()).optional(),
      properties: z
        .object({
          source: z.object({ resourceId: resourceIdSchema, port: z.number().int().min(0).optional() }).strict(),
          destination: endpointSchema,
          autoStart: z.boolean().optional(),
          monitoringIntervalInSeconds: z.number().int().min(30).max(1800).optional(),
        })
        .strict(),
    })
    .strict(),
};

const ANY_BODY = z.record(z.unknown());

/** IPv4 literal accepted for the addresses of a verified IP flow. */
const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;

/** Address fields of a verified IP flow body that must be IPv4 literals. */
const IP_KEYS: readonly string[] = ["localIPAddress", "remoteIPAddress"];

/** Build the strict input schema for one operation from its path placeholders. */
function inputSchemaFor(operation: ToolOperation): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of watcherParamNames(operation.path)) {
    const limit = SEGMENT_LIMITS[name] ?? 256;
    shape[name] = z
      .string()
      .min(1)
      .max(limit)
      .regex(SEGMENT)
      .describe(`Path parameter ${name}`);
  }
  shape.apiVersion = apiVersionSchema;
  if (operation.hasBody) {
    shape.body = (BODY_SCHEMAS[operation.operationId] ?? ANY_BODY).optional();
  }
  const schema = z.object(shape).strict();
  if (operation.operationId !== "NetworkWatchers_VerifyIPFlow") {
    return schema;
  }
  return schema.superRefine((value: unknown, ctx) => {
    const body = (value as { body?: Record<string, unknown> }).body ?? {};
    for (const key of IP_KEYS) {
      const address = body[key];
      if (typeof address === "string" && !IPV4.test(address)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${key} must be an IPv4 address` });
      }
    }
  });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly ToolSpec<OperationMeta>[] {
  return OPERATIONS.map((operation) =>
    assembleTool(
      operation,
      (method, params, options) => client.call(method as MethodName, params, options),
      inputSchemaFor
    )
  );
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): ToolServer {
  return assembleServer(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly ToolSpec<OperationMeta>[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: ToolServer = createMcpServer(new OrchidClient());

export { operationFor };
