import { z } from "zod";
import { ApiError, OrchidClient, assertSafeInput, methodName, safeJson, sanitize } from "./client";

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

/** Non-throwing guard so Zod refinements can never blow up a parse. */
function isSafe(value: string): boolean {
  try {
    return assertSafeInput(value) === value;
  } catch {
    return false;
  }
}

/** Azure name rules: no separators, bounded length, no nested quantifiers (ReDoS-safe). */
const NAME_RULE = /^[0-9a-zA-Z._()-]{1,90}$/;

function safeName(description: string): z.ZodTypeAny {
  return z.string().min(1).max(90).regex(NAME_RULE).refine(isSafe, { message: "Unsafe path parameter" }).describe(description);
}

const KNOWN_PARAMS: Record<string, z.ZodTypeAny> = {
  subscriptionid: z
    .string()
    .min(1)
    .max(256)
    .regex(/^[0-9a-zA-Z._-]+$/)
    .refine(isSafe, { message: "Unsafe subscription id" })
    .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription"),
  resourcegroupname: safeName("The resource group name"),
};

function paramSchema(name: string): z.ZodTypeAny {
  return KNOWN_PARAMS[name.toLowerCase()] ?? safeName(`The ${name} path parameter`);
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2018-07-01)");

const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Walk raw input (before Zod copies it) looking for prototype-pollution keys. */
function hasPollutionKey(value: unknown, depth = 0): boolean {
  if (depth > 64 || value === null || typeof value !== "object") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((entry) => hasPollutionKey(entry, depth + 1));
  }
  const record = value as Record<string, unknown>;
  return Object.keys(record).some(
    (key) => POLLUTION_KEYS.has(key) || hasPollutionKey(record[key], depth + 1)
  );
}

function boundedBody(body: Record<string, unknown>): boolean {
  try {
    safeJson(body);
    return true;
  } catch {
    return false;
  }
}

const tagsBodySchema = z
  .object({
    tags: z
      .record(z.string().max(256).regex(/^[^\r\n\0]*$/))
      .refine((tags) => Object.keys(tags).length > 0, { message: "At least one tag is required" })
      .refine((tags) => Object.keys(tags).length <= 50, { message: "Too many tags" }),
  })
  .strict();

/** Bounded, pollution-proof JSON payload schema for create-or-update bodies. */
const resourceBodySchema = z
  .record(z.unknown())
  .refine((body) => Object.keys(body).length <= 64, { message: "Payload has too many keys" })
  .refine(boundedBody, { message: "Payload rejected: too deep, too large, or unsafe" })
  .describe("Azure resource payload");

const outputBlobSasUrlSchema = z
  .string()
  .min(1)
  .max(2048)
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, { message: "outputBlobSasUrl must be an absolute https URL" })
  .describe("The sas-url to download the configurations for vpn-sites");

const vpnSitesSchema = z
  .array(z.object({ id: z.string().max(1024).regex(/^[^\r\n\0]*$/).optional() }).strict())
  .max(100)
  .optional()
  .describe("List of resource-ids of the vpn-sites");

/** Normalize a path-parameter name to its camel-cased input key. */
function paramKey(name: string): string {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

function pathNames(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textOf(data: unknown): McpToolResult {
  const text = data === undefined ? "accepted" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function failOf(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = sanitize(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

type Caller = (...args: unknown[]) => Promise<unknown>;

/** Build one MCP tool (strict Zod schema + real handler) from a route table row. */
export function buildTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
  const names = pathNames(path);
  const fields: Record<string, z.ZodTypeAny> = { apiVersion: apiVersionSchema };
  for (const name of names) {
    fields[paramKey(name)] = paramSchema(name);
  }
  if (method === "PATCH") {
    fields.body = tagsBodySchema;
  } else if (method === "PUT") {
    fields.body = resourceBodySchema;
  } else if (method === "POST") {
    fields.outputBlobSasUrl = outputBlobSasUrlSchema;
    fields.vpnSites = vpnSitesSchema;
  }
  const schema = z.object(fields).strict();

  const handler = async (input: unknown): Promise<McpToolResult> => {
    if (hasPollutionKey(input)) {
      return failOf(new Error("Unsafe payload key"));
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return failOf(parsed.error);
    }
    const data = parsed.data as Record<string, unknown>;
    const params: Record<string, string> = {};
    for (const name of names) {
      params[name] = String(data[paramKey(name)]);
    }
    const options = { apiVersion: data.apiVersion as string | undefined };
    const caller = (client as unknown as Record<string, Caller>)[methodName(operationId)];
    if (!caller) {
      return failOf(new Error(`Unbound operation: ${operationId}`));
    }
    try {
      if (method === "POST") {
        return textOf(
          await caller(params, { outputBlobSasUrl: data.outputBlobSasUrl, vpnSites: data.vpnSites }, options)
        );
      }
      if (method === "PUT" || method === "PATCH") {
        return textOf(await caller(params, data.body, options));
      }
      return textOf(await caller(params, options));
    } catch (error) {
      return failOf(error);
    }
  };

  return {
    name: toolName(operationId),
    description: `${operationId}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler,
  };
}
