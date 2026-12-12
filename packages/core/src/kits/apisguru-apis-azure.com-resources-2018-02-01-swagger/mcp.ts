/**
 * MCP surface of the Azure Resource Management SDK: one Zod input schema per
 * operation generated from its path template, a strict object schema that also
 * carries the optional query parameters and the JSON body, and a handler that
 * forwards the validated input to the SDK dispatcher.
 */
import { z } from "zod";
import { assertSafePayload } from "./guards";
import type { ArmClient, RequestInput } from "./client";

/** One MCP tool: name, HTTP method, path template, response effect and body key. */
export interface McpRow {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly effect: string;
  readonly bodyKey: string;
}

/** One exposed MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");
const deploymentName = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the deployment. The name is case insensitive.");
const resourceProviderNamespace = z.string().min(1).describe("The namespace of the resource provider.");
const parentResourcePath = z.string().min(1).describe("The parent resource identity.");
const resourceType = z.string().min(1).describe("The resource type.");
const resourceName = z.string().min(1).describe("The name of the resource.");
const operationId = z.string().min(1).describe("The ID of the operation to get.");
const resourceId = z.string().min(1).describe("The fully qualified ID of the resource.");
const tagName = z.string().min(1).describe("The name of the tag.");
const tagValue = z.string().min(1).describe("The value of the tag.");
const sourceResourceGroupName = z.string().min(1).describe("The name of the resource group to move resources from.");

/** Path parameter schemas, keyed by placeholder name. */
const PATH_SCHEMAS: Record<string, z.ZodTypeAny> = {
  subscriptionId,
  resourceGroupName,
  deploymentName,
  resourceProviderNamespace,
  parentResourcePath,
  resourceType,
  resourceName,
  operationId,
  resourceId,
  tagName,
  tagValue,
  sourceResourceGroupName,
};

/** Optional query parameter schemas, keyed by their `$name` wire name. */
const QUERY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  top: z.number().int().positive().optional().describe("The number of results to return."),
  expand: z.string().optional().describe("The $expand query parameter."),
  filter: z.string().optional().describe("The filter to apply on the operation."),
};

/** Request body schemas, keyed by the row's body key. */
const BODY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  template: z.record(z.string(), z.unknown()).describe("The template provided to calculate hash."),
  resourceGroup: z
    .object({
      id: z.string().optional(),
      name: z.string().optional(),
      type: z.string().optional(),
      location: z.string().min(1).describe("The location of the resource group."),
      managedBy: z.string().optional(),
      properties: z.object({ provisioningState: z.string().optional() }).strict().optional(),
      tags: z.record(z.string(), z.string()).optional(),
    })
    .strict(),
  resourceGroupPatchable: z
    .object({
      managedBy: z.string().optional(),
      name: z.string().optional(),
      properties: z.object({ provisioningState: z.string().optional() }).strict().optional(),
      tags: z.record(z.string(), z.string()).optional(),
    })
    .strict(),
  resourcesMoveInfo: z
    .object({
      resources: z.array(z.string()).optional().describe("The IDs of the resources."),
      targetResourceGroup: z.string().optional().describe("The target resource group."),
    })
    .strict(),
  exportTemplateRequest: z
    .object({
      options: z.string().optional().describe("The export template options."),
      resources: z.array(z.string()).optional().describe("The IDs of the resources to filter the export by."),
    })
    .strict(),
  deployment: z
    .object({
      properties: z
        .object({
          debugSetting: z.object({ detailLevel: z.string().optional() }).strict().optional(),
          mode: z.enum(["Incremental", "Complete"]),
          onErrorDeployment: z
            .object({
              deploymentName: z.string().optional(),
              type: z.enum(["LastSuccessful", "SpecificDeployment"]).optional(),
            })
            .strict()
            .optional(),
          parameters: z.record(z.string(), z.unknown()).optional(),
          parametersLink: z
            .object({ contentVersion: z.string().optional(), uri: z.string().min(1) })
            .strict()
            .optional(),
          template: z.record(z.string(), z.unknown()).optional(),
          templateLink: z.object({ contentVersion: z.string().optional(), uri: z.string().min(1) }).strict().optional(),
        })
        .strict(),
    })
    .strict(),
  genericResource: z
    .object({
      id: z.string().optional(),
      name: z.string().optional(),
      type: z.string().optional(),
      location: z.string().optional(),
      tags: z.record(z.string(), z.string()).optional(),
      identity: z
        .object({
          principalId: z.string().optional(),
          tenantId: z.string().optional(),
          type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]).optional(),
        })
        .strict()
        .optional(),
      kind: z.string().optional(),
      managedBy: z.string().optional(),
      plan: z
        .object({
          name: z.string().optional(),
          product: z.string().optional(),
          promotionCode: z.string().optional(),
          publisher: z.string().optional(),
          version: z.string().optional(),
        })
        .strict()
        .optional(),
      properties: z.record(z.string(), z.unknown()).optional(),
      sku: z
        .object({
          capacity: z.number().int().optional(),
          family: z.string().optional(),
          model: z.string().optional(),
          name: z.string().optional(),
          size: z.string().optional(),
          tier: z.string().optional(),
        })
        .strict()
        .optional(),
    })
    .strict(),
};

/** Parses the MCP route table, one `name method path effect bodyKey` line per tool. */
export function parseMcpRows(table: string): McpRow[] {
  return table.split("\n").map((line) => {
    const [name, method, path, effect, bodyKey] = line.split(" ") as [string, string, string, string, string];
    return { name, method, path, effect, bodyKey };
  });
}

/** Body schema key per tool name; `template` is the only body that is not named `body`. */
export function bodyKeysFor(rows: readonly McpRow[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const row of rows) {
    if (row.bodyKey !== "-") {
      map[row.name] = row.bodyKey;
    }
  }
  return map;
}

/** Builds the strict Zod input schema of one tool from its path, query and body fields. */
export function schemaFor(row: McpRow, bodyKeys: Record<string, string>): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const token of row.path.match(/\{([^}]+)\}/g) ?? []) {
    const key = token.slice(1, -1);
    shape[key] = PATH_SCHEMAS[key] ?? z.string().min(1);
  }
  for (const [key, schema] of Object.entries(QUERY_SCHEMAS)) {
    shape[key] = schema;
  }
  const bodyKey = bodyKeys[row.name];
  if (bodyKey !== undefined) {
    shape[bodyKey] = BODY_SCHEMAS[bodyKey] ?? z.unknown();
  }
  return z.object(shape).strict();
}

/** Wraps a raw result in the effect envelope the tool advertises. */
export function wrap(effect: string, result: unknown): unknown {
  switch (effect) {
    case "e":
      return { exists: result };
    case "d":
      return { deleted: true };
    case "c":
      return { canceled: true };
    case "v":
      return { validated: true };
    case "a":
      return { accepted: true };
    default:
      return result;
  }
}

/** Builds one MCP tool bound to a client. */
export function buildTool(row: McpRow, bodyKeys: Record<string, string>, client: ArmClient): McpTool {
  const schema = schemaFor(row, bodyKeys);
  return {
    name: row.name,
    description: `Azure Resource Management: ${row.name.replace(/_/g, " ")} (${row.method} ${row.path}).`,
    method: row.method,
    path: row.path,
    operationId: row.name,
    inputSchema: schema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = schema.parse(input) as Record<string, unknown>;
      const payload: Record<string, unknown> = { ...parsed };
      const bodyKey = bodyKeys[row.name];
      if (bodyKey !== undefined) {
        payload.body = parsed[bodyKey];
      }
      const result = await client.request(row.method, row.path, payload as RequestInput);
      return wrap(row.effect, result);
    },
  };
}

/** Builds every MCP tool of the given route table. */
export function buildTools(rows: readonly McpRow[], bodyKeys: Record<string, string>, client: ArmClient): McpTool[] {
  return rows.map((row) => buildTool(row, bodyKeys, client));
}

/** Largest MCP tool input accepted, in characters of serialized JSON. */
export const MAX_INPUT_CHARS = 1_000_000;

/** Rejects oversized, deeply nested or prototype-polluting MCP input before a schema walks it. */
export function assertSafeToolInput(input: unknown): void {
  assertSafePayload(input);
  const serialized = JSON.stringify(input ?? null);
  if (serialized.length > MAX_INPUT_CHARS) {
    throw new Error(`Tool input exceeds ${MAX_INPUT_CHARS} characters`);
  }
}

function guardedSchema(schema: z.ZodTypeAny): z.ZodTypeAny {
  return schema.superRefine((value: unknown, ctx) => {
    try {
      assertSafeToolInput(value);
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        message: error instanceof Error ? error.message : "Unsafe tool input",
      });
    }
  });
}

/** Wraps one MCP tool so both its schema and its handler are guarded. */
export function guardTool(tool: McpTool): McpTool {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: guardedSchema(tool.inputSchema),
    handler: async (input: unknown): Promise<unknown> => {
      assertSafeToolInput(input);
      return tool.handler(input);
    },
  };
}
