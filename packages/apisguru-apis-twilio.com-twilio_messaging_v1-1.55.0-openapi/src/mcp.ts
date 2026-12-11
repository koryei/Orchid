/**
 * Semantic MCP server for the Twilio Messaging REST API.
 *
 * One MCP tool per OpenAPI operation. Tools, names, path-parameter schemas and
 * handlers are all derived from the {@link SDK_ENDPOINTS} manifest, so the MCP
 * surface can never drift from the SDK surface.
 *
 * Every schema is bounded (string length, array length, finite numbers) and
 * every handler re-validates the raw input for depth, node count and forbidden
 * prototype keys before parsing, so hostile payloads are refused cheaply.
 */
import { z } from "zod";
import {
  SDK_ENDPOINTS,
  TwilioMessagingClient,
  isPolluted,
  pathParamNames,
  type ClientConfig,
  type FormBody,
  type QueryParams,
  type Resource,
} from "./client.js";

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TwilioMessagingClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

/** Twilio SIDs are a two letter resource prefix plus 32 hex characters. */
const SID_PATTERN = /^[A-Z]{2}[0-9a-fA-F]{32}$/;

/** Hard bounds applied to every MCP input, at the schema and the handler level. */
export const MAX_STRING_LENGTH = 4096;
export const MAX_ARRAY_LENGTH = 64;
export const MAX_INPUT_DEPTH = 8;
export const MAX_INPUT_NODES = 256;

const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function boundedString(description: string): z.ZodString {
  return z.string().max(MAX_STRING_LENGTH).describe(description);
}

/**
 * Walk an untrusted value iteratively (never recursively) and refuse oversized
 * strings, over-long arrays, deep nesting, too many nodes and prototype keys.
 */
export function assertSafeInput(input: unknown): void {
  const stack: Array<{ value: unknown; depth: number }> = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const next = stack.pop();
    if (next === undefined) break;
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) throw new Error("MCP input exceeds the maximum node count");
    if (next.depth > MAX_INPUT_DEPTH) throw new Error("MCP input exceeds the maximum nesting depth");
    const value = next.value;
    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH) throw new Error("MCP input string exceeds the maximum length");
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length > MAX_ARRAY_LENGTH) throw new Error("MCP input array exceeds the maximum length");
      for (const item of value) stack.push({ value: item, depth: next.depth + 1 });
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const [key, nested] of Object.entries(value)) {
        if (POLLUTION_KEYS.has(key)) throw new Error(`MCP input contains a forbidden key: ${key}`);
        stack.push({ value: nested, depth: next.depth + 1 });
      }
    }
  }
}

function pathSchema(name: string): z.ZodTypeAny {
  const prefix = name === "DomainSid" ? "DN" : name.startsWith("Brand") ? "BN" : "MG";
  return z
    .string()
    .max(34)
    .regex(SID_PATTERN)
    .describe(`The ${name} path parameter, e.g. ${prefix}${"a".repeat(32)}.`);
}

/** `name:type` pairs; type is s(tring), n(umber), b(oolean), a(rray) or u(nknown). */
const QUERY_FIELDS =
  "PageSize:n Page:n PageToken:s Date:s Status:s VettingProvider:s TollfreePhoneNumberSid:s BrandRegistrationSid:s";

const BODY_FIELDS = [
  "FriendlyName:s",
  "ValidityPeriod:n",
  "SmartEncoding:b",
  "ScanMessageContent:s",
  "InboundRequestUrl:s",
  "FallbackUrl:s",
  "StatusCallback:s",
  "Usecase:s",
  "TlsCert:s",
  "CallbackUrl:s",
  "ContinueOnFailure:b",
  "DisableHttps:b",
  "EditReason:s",
  "BusinessName:s",
  "BusinessWebsite:s",
  "BusinessCity:s",
  "BusinessContactEmail:s",
  "BusinessContactFirstName:s",
  "BusinessContactLastName:s",
  "BusinessContactPhone:s",
  "NotificationEmail:s",
  "OptInType:s",
  "OptInImageUrls:a",
  "UseCaseCategories:a",
  "UseCaseSummary:s",
  "MessageVolume:s",
  "ProductionMessageSample:s",
  "VettingId:s",
  "HasEmbeddedLinks:b",
  "HasEmbeddedPhone:b",
  "AgeGated:b",
  "DirectLending:b",
  "SubscriberOptIn:b",
  "Description:u",
  "MessageFlow:s",
  "MessageSamples:a",
  "HelpMessage:s",
  "OptInMessage:s",
  "OptOutMessage:s",
  "HelpKeywords:a",
  "OptInKeywords:a",
  "OptOutKeywords:a",
  "UsAppToPersonUsecase:s",
  "AlphaSender:s",
  "PhoneNumberSid:s",
  "ShortCodeSid:s",
  "CampaignId:s",
  "BrandType:s",
  "CustomerProfileBundleSid:s",
  "A2PProfileBundleSid:s",
  "Mock:b",
  "SkipAutomaticSecVet:b",
].join(" ");

function fieldSchema(type: string): z.ZodTypeAny {
  if (type === "n") return z.number().finite();
  if (type === "b") return z.boolean();
  if (type === "a") return z.array(boundedString("A list item.")).max(MAX_ARRAY_LENGTH);
  if (type === "u") return z.unknown().refine((value) => typeof value !== "object" || value === null);
  return boundedString("A Twilio Messaging API string parameter.");
}

function parseFields(spec: string): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const entry of spec.split(" ")) {
    if (entry.length === 0) continue;
    const parts = entry.split(":");
    const name = parts[0] ?? "";
    if (name.length === 0) continue;
    shape[name] = fieldSchema(parts[1] ?? "s").optional().describe(`${name} parameter of the Twilio Messaging API.`);
  }
  return shape;
}

const QUERY_SHAPE = parseFields(QUERY_FIELDS);
const BODY_SHAPE = parseFields(BODY_FIELDS);

function toolName(operationId: string): string {
  return `twilio_messaging_${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`;
}

function buildTool(endpoint: (typeof SDK_ENDPOINTS)[number]): McpTool {
  const names = pathParamNames(endpoint.path);
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) pathShape[name] = pathSchema(name);
  const extras = endpoint.method === "POST" ? { ...QUERY_SHAPE, ...BODY_SHAPE } : QUERY_SHAPE;
  const inputSchema = z.object({ ...pathShape, ...extras }).strict();

  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input, context) => {
      assertSafeInput(input);
      if (isPolluted(input)) throw new Error("MCP input contains a forbidden key");
      const values = inputSchema.parse(input) as Record<string, unknown>;
      const path: Record<string, string> = {};
      for (const name of names) path[name] = String(values[name]);
      const rest: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(values)) {
        if (names.includes(key) || value === undefined) continue;
        if (POLLUTION_KEYS.has(key)) throw new Error(`MCP input contains a forbidden key: ${key}`);
        rest[key] = value;
      }
      const call =
        endpoint.method === "POST" ? { path, form: rest as FormBody } : { path, query: rest as QueryParams };
      return context.client.request<Resource>(endpoint.operationId, call);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map(buildTool);

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new TwilioMessagingClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
