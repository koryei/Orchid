/**
 * Semantic MCP server for the Adyen Disputes API (v30).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DisputeClient,
  type AcceptDisputeRequest,
  type AcceptDisputeResponse,
  type DefendDisputeRequest,
  type DefendDisputeResponse,
  type DefenseReasonsRequest,
  type DefenseReasonsResponse,
  type DeleteDefenseDocumentRequest,
  type DeleteDefenseDocumentResponse,
  type SDKConfig,
  type SupplyDefenseDocumentRequest,
  type SupplyDefenseDocumentResponse,
} from "./client";

const disputeReferenceShape = {
  merchantAccountCode: z.string().min(1).describe("The merchant account identifier that owns the dispute."),
  disputePspReference: z.string().min(1).describe("The PSP reference assigned to the dispute."),
};

const defenseDocumentSchema = z
  .object({
    content: z.string().min(1).describe("The base64 encoded content of the defense document."),
    contentType: z.string().min(1).describe("The content type of the defense document, for example application/pdf."),
    defenseDocumentTypeCode: z.string().min(1).describe("The document type code of the defense document."),
  })
  .strict();

export const acceptDisputeInput = z.object({ ...disputeReferenceShape }).strict();

export const defendDisputeInput = z
  .object({
    ...disputeReferenceShape,
    defenseReasonCode: z.string().min(1).describe("The defense reason code selected to defend this dispute."),
  })
  .strict();

export const deleteDisputeDefenseDocumentInput = z
  .object({
    ...disputeReferenceShape,
    defenseDocumentType: z.string().min(1).describe("The document type code of the defense document to delete."),
  })
  .strict();

export const retrieveApplicableDefenseReasonsInput = z.object({ ...disputeReferenceShape }).strict();

export const supplyDefenseDocumentInput = z
  .object({
    ...disputeReferenceShape,
    defenseDocuments: z
      .array(defenseDocumentSchema)
      .min(1)
      .describe("The defense documents to supply for the dispute."),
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
  const client = new DisputeClient(config);
  return [
    {
      name: "acceptDispute",
      description: "Accept a dispute, acknowledging the chargeback without defending it.",
      method: "POST",
      path: "/acceptDispute",
      inputSchema: acceptDisputeInput,
      handler: async (input: unknown): Promise<AcceptDisputeResponse> => {
        const parsed = acceptDisputeInput.parse(input);
        const body: AcceptDisputeRequest = {
          merchantAccountCode: parsed.merchantAccountCode,
          disputePspReference: parsed.disputePspReference,
        };
        return client.acceptDispute(body);
      },
    },
    {
      name: "defendDispute",
      description: "Defend a dispute with a defense reason code so the scheme can review the evidence.",
      method: "POST",
      path: "/defendDispute",
      inputSchema: defendDisputeInput,
      handler: async (input: unknown): Promise<DefendDisputeResponse> => {
        const parsed = defendDisputeInput.parse(input);
        const body: DefendDisputeRequest = {
          merchantAccountCode: parsed.merchantAccountCode,
          disputePspReference: parsed.disputePspReference,
          defenseReasonCode: parsed.defenseReasonCode,
        };
        return client.defendDispute(body);
      },
    },
    {
      name: "deleteDisputeDefenseDocument",
      description: "Delete a dispute defense document that was supplied earlier for a dispute.",
      method: "POST",
      path: "/deleteDisputeDefenseDocument",
      inputSchema: deleteDisputeDefenseDocumentInput,
      handler: async (input: unknown): Promise<DeleteDefenseDocumentResponse> => {
        const parsed = deleteDisputeDefenseDocumentInput.parse(input);
        const body: DeleteDefenseDocumentRequest = {
          merchantAccountCode: parsed.merchantAccountCode,
          disputePspReference: parsed.disputePspReference,
          defenseDocumentType: parsed.defenseDocumentType,
        };
        return client.deleteDisputeDefenseDocument(body);
      },
    },
    {
      name: "retrieveApplicableDefenseReasons",
      description: "List every defense reason applicable to a dispute together with the documents each reason needs.",
      method: "POST",
      path: "/retrieveApplicableDefenseReasons",
      inputSchema: retrieveApplicableDefenseReasonsInput,
      handler: async (input: unknown): Promise<DefenseReasonsResponse> => {
        const parsed = retrieveApplicableDefenseReasonsInput.parse(input);
        const body: DefenseReasonsRequest = {
          merchantAccountCode: parsed.merchantAccountCode,
          disputePspReference: parsed.disputePspReference,
        };
        return client.retrieveApplicableDefenseReasons(body);
      },
    },
    {
      name: "supplyDefenseDocument",
      description: "Supply one or more base64 encoded defense documents as evidence for a dispute.",
      method: "POST",
      path: "/supplyDefenseDocument",
      inputSchema: supplyDefenseDocumentInput,
      handler: async (input: unknown): Promise<SupplyDefenseDocumentResponse> => {
        const parsed = supplyDefenseDocumentInput.parse(input);
        const body: SupplyDefenseDocumentRequest = {
          merchantAccountCode: parsed.merchantAccountCode,
          disputePspReference: parsed.disputePspReference,
          defenseDocuments: parsed.defenseDocuments.map((document) => ({
            content: document.content,
            contentType: document.contentType,
            defenseDocumentTypeCode: document.defenseDocumentTypeCode,
          })),
        };
        return client.supplyDefenseDocument(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
