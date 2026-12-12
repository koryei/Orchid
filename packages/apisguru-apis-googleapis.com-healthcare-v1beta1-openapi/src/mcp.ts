/**
 * Semantic MCP server for the Google Cloud Healthcare API (v1beta1).
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link HealthcareClient}.
 * Tools are generated from the SDK endpoint table so the registry can never
 * drift from the client. The generation engine lives in `@factory/core`.
 */
import { z } from "zod";
import {
  buildTools,
  callTool as callRegisteredTool,
  createToolContext as createContext,
  listTools as listRegisteredTools,
  type McpTool,
  type McpToolContext,
} from "@factory/core/kits/apisguru-apis-googleapis.com-healthcare-v1beta1-openapi/mcp";
import { HealthcareClient, SDK_ENDPOINTS, type ClientConfig } from "./client.js";

export {
  isSafePathValue,
  pathKeys,
  toolName,
} from "@factory/core/kits/apisguru-apis-googleapis.com-healthcare-v1beta1-openapi/mcp";
export type {
  McpTool,
  McpToolContext,
} from "@factory/core/kits/apisguru-apis-googleapis.com-healthcare-v1beta1-openapi/mcp";

/** Common operation id prefix; the remainder is the short id used by the client. */
const PREFIX = "healthcare.projects.locations.";

/** Query parameters shared by every Cloud Healthcare operation. */
const STANDARD = {
  "$.xgafv": z.enum(["1", "2"]).optional(),
  access_token: z.string().optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauth_token: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().max(40).optional(),
  uploadType: z.string().optional(),
  upload_protocol: z.string().optional(),
};

/** Operation-specific query parameters accepted by the generated schemas. */
const QUERY = {
  filter: z.string().optional(),
  pageSize: z.number().int().positive().optional(),
  pageToken: z.string().optional(),
  orderBy: z.string().optional(),
  view: z.string().optional(),
  updateMask: z.string().optional(),
  ids: z.array(z.string().min(1)).optional(),
  target: z.string().optional(),
  code: z.string().optional(),
  system: z.string().optional(),
  url: z.string().optional(),
  source: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  profile: z.string().optional(),
  resourceId: z.string().optional(),
  conceptMapVersion: z.string().optional(),
  _at: z.string().optional(),
  _count: z.number().int().positive().optional(),
  _page_token: z.string().optional(),
  _since: z.string().optional(),
  _summary: z.string().optional(),
  _type: z.string().optional(),
  datasetId: z.string().optional(),
  fhirStoreId: z.string().optional(),
  hl7V2StoreId: z.string().optional(),
  dicomStoreId: z.string().optional(),
  consentStoreId: z.string().optional(),
  annotationStoreId: z.string().optional(),
  attributeDefinitionId: z.string().optional(),
  "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional(),
};

export const MCP_TOOLS: readonly McpTool[] = buildTools(SDK_ENDPOINTS, {
  prefix: PREFIX,
  query: QUERY,
  standard: STANDARD,
  toolPrefix: "healthcare",
});

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return createContext(SDK_ENDPOINTS, "https://healthcare.googleapis.com", config);
}

export async function callTool(tool: string, input: unknown, context: McpToolContext): Promise<unknown> {
  return callRegisteredTool(MCP_TOOLS, tool, input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return listRegisteredTools(MCP_TOOLS);
}

export { HealthcareClient };
