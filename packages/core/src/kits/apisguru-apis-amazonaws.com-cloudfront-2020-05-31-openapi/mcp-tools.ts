/**
 * Semantic MCP tool surface derived from the CloudFront endpoint table: one
 * tool per OpenAPI operation, each with a strict Zod input schema and an
 * executable handler wired to the SDK client.
 */
import type { z } from "zod";
import type { TableDrivenClient } from "./client-base";
import { redactSecrets } from "./hardening";
import { buildInputSchema } from "./schemas";
import type { OperationSpec, ParamValues } from "./types";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown, client?: TableDrivenClient) => Promise<unknown>;
}

const VERSION_SUFFIX = "_2020_05_31";

/** Turns `GetDistribution2020_05_31` into a readable phrase: `Get Distribution`. */
export function humanize(operationId: string): string {
  const cut = operationId.indexOf(VERSION_SUFFIX);
  const base = cut === -1 ? operationId : operationId.slice(0, cut);
  return base
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .trim();
}

/** One line describing what a tool does, its method, path and parameters. */
export function describeOperation(op: OperationSpec): string {
  const body = op.hasBody ? " Accepts a JSON request body." : "";
  const params =
    op.params.length > 0
      ? ` Parameters: ${op.params.map((p) => `${p.name} (${p.in})`).join(", ")}.`
      : "";
  return `CloudFront ${humanize(op.operationId)} (${op.method} ${op.path}).${params}${body}`.trim();
}

/** Keeps the scalar parameter values of a validated input object. */
export function collectParams(op: OperationSpec, input: Record<string, unknown>): ParamValues {
  const params: ParamValues = {};
  for (const param of op.params) {
    const value = input[param.name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      params[param.name] = value;
    }
  }
  return params;
}

/** Builds the MCP tool of one operation. */
export function buildTool(
  op: OperationSpec,
  fallbackClient: () => TableDrivenClient
): McpTool {
  const inputSchema = buildInputSchema(op);
  return {
    name: op.operationId,
    description: describeOperation(op),
    method: op.method,
    path: op.path,
    inputSchema,
    handler: async (input: unknown, client?: TableDrivenClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      try {
        return await (client ?? fallbackClient()).call({
          operationId: op.operationId,
          params: collectParams(op, parsed),
          body: op.hasBody ? parsed.body : undefined,
        });
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`${op.operationId} failed: ${detail}`));
      }
    },
  };
}
