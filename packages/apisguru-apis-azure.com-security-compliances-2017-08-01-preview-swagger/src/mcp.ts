import { z } from "zod";
import {
  CompliancesClient,
  type ClientOptions,
  type Compliance,
  type ComplianceList,
} from "./client.js";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version for the operation; defaults to 2017-08-01-preview.");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "Scope of the query, can be subscription (/subscriptions/0b06d9ea-afe6-4779-bd59-30e5c2d9d13f) or management group (/providers/Microsoft.Management/managementGroups/mgName)."
  );

const complianceNameSchema = z
  .string()
  .min(1)
  .describe("Name of the Compliance, for example 2018-01-01Z.");

export const CompliancesListInput = z
  .object({ scope: scopeSchema, apiVersion: apiVersionSchema })
  .strict();

export const CompliancesGetInput = z
  .object({ scope: scopeSchema, complianceName: complianceNameSchema })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

/**
 * Builds the semantic MCP tool set for the Compliances API. One tool is emitted
 * per (METHOD, path) pair of the OpenAPI document, each with a strict Zod input
 * schema and a handler wired to the SDK client.
 */
export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new CompliancesClient(options);
  return [
    {
      name: "security_compliances_list",
      description:
        "The Compliance scores of the specific management group or subscription, with a nextLink for paging.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/compliances",
      operationId: "Compliances_List",
      inputSchema: CompliancesListInput,
      handler: async (input: unknown): Promise<ComplianceList | undefined> => {
        const parsed = CompliancesListInput.parse(input);
        return client.listCompliances(parsed);
      },
    },
    {
      name: "security_compliances_get",
      description: "Details of a specific Compliance for a scope on a given day.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/compliances/{complianceName}",
      operationId: "Compliances_Get",
      inputSchema: CompliancesGetInput,
      handler: async (input: unknown): Promise<Compliance | undefined> => {
        const parsed = CompliancesGetInput.parse(input);
        return client.getCompliance(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
