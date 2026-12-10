/**
 * Semantic MCP server for the Adyen Data Protection API (v1).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DataProtectionClient,
  type SDKConfig,
  type SubjectErasureByPspReferenceRequest,
  type SubjectErasureResponse,
} from "./client";

export const subjectErasureInput = z
  .object({
    forceErasure: z
      .boolean()
      .optional()
      .describe(
        "Set to true to delete shopper-related data even if the shopper has an existing recurring transaction."
      ),
    merchantAccount: z.string().min(1).optional().describe("Your merchant account."),
    pspReference: z
      .string()
      .min(1)
      .optional()
      .describe("The PSP reference of the payment whose shopper-related data will be deleted."),
  })
  .strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new DataProtectionClient(config);
  return [
    {
      name: "requestSubjectErasure",
      description:
        "Submit a GDPR subject erasure request: deletes shopper-related data (payment details, address, email) for a payment identified by its PSP reference.",
      method: "POST",
      path: "/requestSubjectErasure",
      inputSchema: subjectErasureInput,
      handler: async (input: unknown): Promise<SubjectErasureResponse> => {
        const parsed = subjectErasureInput.parse(input);
        const body: SubjectErasureByPspReferenceRequest = {
          ...(parsed.forceErasure === undefined ? {} : { forceErasure: parsed.forceErasure }),
          ...(parsed.merchantAccount === undefined ? {} : { merchantAccount: parsed.merchantAccount }),
          ...(parsed.pspReference === undefined ? {} : { pspReference: parsed.pspReference }),
        };
        return client.requestSubjectErasure(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
