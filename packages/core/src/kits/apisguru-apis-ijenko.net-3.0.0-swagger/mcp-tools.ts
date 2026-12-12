/**
 * Builds the MCP tool catalogue of the IoE² API from the endpoint table and
 * the documentation table: one strict Zod schema per operation, generated from
 * the path parameters of the template and the query vocabulary of each name.
 */
import { z } from "zod";
import { DOC_ROWS } from "./catalogue";
import {
  MAX_ARRAY_ITEMS,
  MAX_STRING_CHARS,
  actionArgsSchema,
  boundedString,
  electricityFlowSchema,
  embedMetadataSchema,
  idSchema,
  metadataPatchSchema,
  selectorSchema,
  spanSchema,
  tagsPatchSchema,
} from "./mcp-schemas";
import { operation, type McpTool, type OperationSpec } from "./mcp-support";
import { pathKeysOf, ROWS } from "./rows";
import type { OrchidClient } from "./transport";

const DOC_BY_ID: ReadonlyMap<string, readonly [string, string]> = new Map(
  DOC_ROWS.map(([id, tool, description]) => [id, [tool, description] as const])
);

/** Zod schema of each query parameter name used by the table. */
const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  embedMetadata: embedMetadataSchema.optional(),
  withPairing: z.boolean().optional().describe("Filter out buses without pairing window"),
  devices: selectorSchema.optional(),
  functionalities: selectorSchema.optional(),
  flows: z.array(electricityFlowSchema).min(1).max(MAX_ARRAY_ITEMS).describe("Names of the flows requested"),
  when: idSchema.describe("A time part of the time span (ISO date-time)"),
  span: spanSchema,
  names: z.array(idSchema).max(MAX_ARRAY_ITEMS).optional().describe("Attribute names, comma separated on the wire"),
  from: boundedString.optional().describe("Beginning of the time interval (ISO date-time)"),
  to: boundedString.optional().describe("End of the interval (ISO date-time)"),
  surround: z.boolean().optional().describe("Also return one value before from and one after to"),
};

/** Query names whose wire name differs from the input name. */
const QUERY_RENAME: Readonly<Record<string, string>> = { embedMetadata: "embed-metadata" };

/** Body schema of one operation, keyed by operation id. */
function bodySchema(operationId: string): z.ZodTypeAny {
  if (operationId.endsWith("patchMetadata")) {
    return metadataPatchSchema;
  }
  if (operationId.endsWith("patchTags")) {
    return tagsPatchSchema;
  }
  if (operationId.endsWith(".run")) {
    return actionArgsSchema;
  }
  if (operationId === "AuthAccountLogin") {
    return z
      .object({
        login: idSchema,
        password: z.string().min(5).max(MAX_STRING_CHARS),
        appId: idSchema,
        ttl: z.number().int().min(0).optional().describe("Maximum lifetime in seconds of the refresh token"),
      })
      .strict();
  }
  if (operationId === "AuthRefreshToken") {
    return z.object({ refreshToken: idSchema, appId: idSchema }).strict();
  }
  return z.unknown().describe("JSON request body");
}

/** Tool name of an operation id, falling back to a snake-cased id. */
function toolName(operationId: string): string {
  const doc = DOC_BY_ID.get(operationId);
  if (doc) {
    return doc[0];
  }
  return operationId.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`).replace(/^_/, "");
}

/** Mutable form of {@link OperationSpec} used while a tool is assembled. */
interface DraftSpec {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  pathShape?: z.ZodRawShape;
  queryShape?: z.ZodRawShape;
  queryRename?: Record<string, string>;
  body?: z.ZodTypeAny;
}

/** Every MCP tool of the API, bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [];
  for (const row of ROWS as readonly (readonly string[])[]) {
    const operationId = row[0] ?? "";
    const draft: DraftSpec = {
      name: toolName(operationId),
      description: DOC_BY_ID.get(operationId)?.[1] ?? operationId,
      method: row[1] ?? "",
      path: row[2] ?? "",
      operationId,
    };
    const tail = row.slice(4);
    const keys = pathKeysOf(draft.path);
    if (keys.length > 0) {
      const pathShape: Record<string, z.ZodTypeAny> = {};
      for (const key of keys) {
        pathShape[key] = idSchema;
      }
      draft.pathShape = pathShape;
    }
    const queryShape: Record<string, z.ZodTypeAny> = {};
    const rename: Record<string, string> = {};
    for (const name of tail) {
      if (name === "body") {
        continue;
      }
      queryShape[name] = QUERY_SCHEMAS[name] ?? boundedString.optional();
      const wire = QUERY_RENAME[name];
      if (wire !== undefined) {
        rename[name] = wire;
      }
    }
    if (Object.keys(queryShape).length > 0) {
      draft.queryShape = queryShape;
      draft.queryRename = rename;
    }
    if (tail.includes("body")) {
      draft.body = bodySchema(operationId);
    }
    tools.push(operation(client, draft));
  }
  return tools;
}
