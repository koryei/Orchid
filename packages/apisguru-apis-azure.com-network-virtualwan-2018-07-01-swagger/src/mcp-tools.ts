import { z } from "zod";
import { ApiError, OrchidClient, methodName } from "./client";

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

const KNOWN_PARAMS: Record<string, z.ZodTypeAny> = {
  subscriptionid: z
    .string()
    .min(1)
    .max(256)
    .regex(/^[0-9a-zA-Z._-]+$/)
    .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription"),
  resourcegroupname: z
    .string()
    .min(1)
    .max(90)
    .regex(/^[0-9a-zA-Z._()-]+$/)
    .describe("The resource group name"),
};

function paramSchema(name: string): z.ZodTypeAny {
  return (
    KNOWN_PARAMS[name.toLowerCase()] ??
    z
      .string()
      .min(1)
      .max(80)
      .regex(/^[0-9a-zA-Z._-]+$/)
      .describe(`The ${name} path parameter`)
  );
}

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-07-01)");

const tagsBodySchema = z
  .object({
    tags: z
      .record(z.string())
      .refine((tags) => Object.keys(tags).length > 0, { message: "At least one tag is required" }),
  })
  .strict();

const resourceBodySchema = z.record(z.unknown()).describe("Azure resource payload");

const outputBlobSasUrlSchema = z
  .string()
  .min(1)
  .describe("The sas-url to download the configurations for vpn-sites");

const vpnSitesSchema = z
  .array(z.object({ id: z.string().optional() }).strict())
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
  const message = error instanceof Error ? error.message : "Unknown error";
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
