import { z } from "zod";
import {
  PAGE_SHAPE,
  buildServer,
  buildTools,
  type CallFn,
  type ExtraFields,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi/mcp-kit";
import { OrchidClient, SDK_ENDPOINTS } from "./client";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi/mcp-kit";

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const SHORT_TEXT = z.string().min(1).max(255);
const OPTIONAL_TEXT = z.string().min(1).max(450);

/** Extra (non-path) input fields for the operations that accept them. */
const EXTRA: ExtraFields = {
  ListService: PAGE_SHAPE,
  CreateService: {
    UniqueName: z.string().min(1).max(50),
    FriendlyName: SHORT_TEXT,
    IncludeCredentials: z.boolean().optional(),
    UiEditable: z.boolean().optional(),
  },
  ListAsset: PAGE_SHAPE,
  CreateAsset: { FriendlyName: SHORT_TEXT },
  ListAssetVersion: PAGE_SHAPE,
  UpdateAsset: { FriendlyName: SHORT_TEXT },
  ListBuild: PAGE_SHAPE,
  CreateBuild: {
    AssetVersions: z.array(z.string().min(1).max(128)).max(200).optional(),
    Dependencies: z.string().max(4096).optional(),
    FunctionVersions: z.array(z.string().min(1).max(128)).max(200).optional(),
    Runtime: z.string().max(64).optional(),
  },
  ListEnvironment: PAGE_SHAPE,
  CreateEnvironment: {
    UniqueName: z.string().min(1).max(100),
    DomainSuffix: z.string().min(1).max(16).optional(),
  },
  ListDeployment: PAGE_SHAPE,
  CreateDeployment: { BuildSid: z.string().min(1).max(128).optional() },
  ListLog: {
    FunctionSid: z.string().min(1).max(128).optional(),
    StartDate: z.string().min(1).max(64).optional(),
    EndDate: z.string().min(1).max(64).optional(),
    ...PAGE_SHAPE,
  },
  ListVariable: PAGE_SHAPE,
  CreateVariable: { Key: z.string().min(1).max(128), Value: OPTIONAL_TEXT },
  UpdateVariable: { Key: z.string().min(1).max(128).optional(), Value: OPTIONAL_TEXT.optional() },
  ListFunction: PAGE_SHAPE,
  CreateFunction: { FriendlyName: SHORT_TEXT },
  ListFunctionVersion: PAGE_SHAPE,
  UpdateFunction: { FriendlyName: SHORT_TEXT },
  UpdateService: {
    FriendlyName: SHORT_TEXT.optional(),
    IncludeCredentials: z.boolean().optional(),
    UiEditable: z.boolean().optional(),
  },
};

function methodTable(client: OrchidClient): Record<string, CallFn | undefined> {
  return client as unknown as Record<string, CallFn | undefined>;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return buildTools(SDK_ENDPOINTS, methodTable(client), EXTRA);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return buildServer(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Default SDK client backing the exported MCP instances. */
const DEFAULT_CLIENT = new OrchidClient();

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(DEFAULT_CLIENT);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(DEFAULT_CLIENT);
