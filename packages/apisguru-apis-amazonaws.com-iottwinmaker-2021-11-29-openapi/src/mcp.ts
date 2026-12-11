/**
 * Semantic MCP server for AWS IoT TwinMaker (2021-11-29).
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * generated from the operation table and a handler wired to the SDK client.
 * Payloads are screened for prototype-pollution keys, excessive nesting and
 * oversized strings before Zod validation runs.
 */
import { z } from "zod";
import { TwinMakerClient, type JsonObject, type QueryValue, type RequestOptions } from "./client";
import { OPS, type Op } from "./endpoints";
import { assertSafeInput, isSafeInput } from "./security";

const paramSchemas: Record<string, z.ZodTypeAny> = {
  workspaceId: z.string().min(1).max(2048).describe("The ID (or ARN) of the workspace."),
  componentTypeId: z.string().min(1).max(256).describe("The ID of the component type."),
  entityId: z.string().min(1).max(128).describe("The ID of the entity."),
  sceneId: z.string().min(1).max(128).describe("The ID of the scene."),
  syncSource: z.string().min(1).max(64).describe("The sync source of the SyncJob."),
};

const bodySchemas: Record<string, Record<string, z.ZodTypeAny>> = {
  UpdatePricingPlan: {
    pricingMode: z.enum(["BASIC", "STANDARD", "TIERED_BUNDLE"]).describe("The pricing mode."),
    bundleNames: z.array(z.string()).optional(),
  },
  TagResource: {
    resourceARN: z.string().min(20).max(2048).describe("The ARN of the resource."),
    tags: z.record(z.string(), z.string()).describe("Metadata to add to this resource."),
  },
};

/** Guard that runs on the RAW payload, before Zod copies any key. */
const safeInput = z.custom<unknown>((value) => isSafeInput(value), {
  message: "input rejected: unsafe key, excessive nesting or oversized value",
});

type Call = (this: TwinMakerClient, ...args: unknown[]) => Promise<unknown>;

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TwinMakerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TwinMakerClient) => Promise<unknown>;
}

let sharedClient: TwinMakerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TwinMakerClient {
  if (sharedClient === null) {
    sharedClient = new TwinMakerClient();
  }
  return sharedClient;
}

function defineTool([id, method, path, pathParams, bodyMode, queryKeys]: Op): McpTool {
  const names = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = paramSchemas[name] ?? z.string().min(1).max(2048);
  }
  for (const [key, schema] of Object.entries(bodySchemas[id] ?? {})) {
    shape[key] = schema;
  }
  const inputSchema = z.intersection(safeInput, z.object(shape).passthrough());
  const methodKey = id.charAt(0).toLowerCase() + id.slice(1);

  return {
    name: id,
    description: `${method} ${path} on AWS IoT TwinMaker (${id}).`,
    method,
    path,
    inputSchema,
    handler: async (input: unknown, client?: TwinMakerClient): Promise<unknown> => {
      assertSafeInput(input);
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const active = client ?? getSharedClient();
      const args: unknown[] = [];
      for (let i = 0; i < pathParams; i += 1) {
        args.push(String(parsed[names[i] ?? ""] ?? ""));
      }
      const query: Record<string, QueryValue> = {};
      for (const key of queryKeys) {
        query[key] = parsed[key] as QueryValue;
      }
      if (bodyMode !== 0) {
        const body: JsonObject = {};
        for (const [key, value] of Object.entries(parsed)) {
          if (!names.includes(key) && !queryKeys.includes(key)) {
            body[key] = value;
          }
        }
        args.push(body);
      }
      if (queryKeys.length > 0) {
        args.push(query);
      }
      args.push(undefined as RequestOptions | undefined);
      const api = active as unknown as Record<string, Call>;
      const call = api[methodKey] as Call;
      return call.apply(active, args);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPS.map(defineTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: TwinMakerClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
