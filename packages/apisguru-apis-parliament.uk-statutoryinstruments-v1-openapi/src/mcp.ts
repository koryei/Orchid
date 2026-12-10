/**
 * Semantic MCP (Model Context Protocol) server surface for the UK Parliament
 * Statutory Instruments API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link StatutoryInstrumentsClient}.
 */
import { z } from "zod";
import { StatutoryInstrumentsClient } from "./client";

/** A single MCP tool exposing one statutory instruments operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: StatutoryInstrumentsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: StatutoryInstrumentsClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: StatutoryInstrumentsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas --------------------------------------------

const resourceId = z.string().min(1).max(256).describe("Resource identifier");

const laidPaperType = z.enum(["StatutoryInstrument", "ProposedNegative"]).describe("Laid paper type filter");

const house = z.enum(["Commons", "Lords"]).describe("House of Parliament");

const parliamentaryProcess = z.enum(["NotConcluded", "Concluded"]).describe("Whether the parliamentary process is concluded");

const statutoryInstrumentType = z
  .enum(["DraftAffirmative", "DraftNegative", "MadeAffirmative", "MadeNegative"])
  .describe("Statutory instrument type");

const departmentId = z
  .number()
  .int()
  .min(1)
  .max(2147483647)
  .describe("Department identifier");

const layingBodyId = z
  .string()
  .regex(/^[a-zA-Z0-9]{8}$/)
  .describe("Eight character alphanumeric laying body identifier");

const skip = z.number().int().min(0).max(2147483647).describe("Number of records to skip, default 0");

const take = z.number().int().min(0).max(2147483647).describe("Number of records to return, default 20");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_business_item_by_id",
    description: "Returns the parliamentary business item with the given ID, optionally filtered by laid paper type.",
    method: "GET",
    path: "/api/v1/BusinessItem/{id}",
    inputSchema: z.object({ id: resourceId, LaidPaper: laidPaperType.optional() }).strict(),
    handler: (input, client) => client.getBusinessItemById(input.id, { LaidPaper: input.LaidPaper }),
  }),
  defineTool({
    name: "get_laying_bodies",
    description: "Returns every laying body able to lay statutory instruments before Parliament.",
    method: "GET",
    path: "/api/v1/LayingBody",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getLayingBodies(),
  }),
  defineTool({
    name: "get_procedures",
    description: "Returns every parliamentary procedure that statutory instruments can follow.",
    method: "GET",
    path: "/api/v1/Procedure",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getProcedures(),
  }),
  defineTool({
    name: "get_procedure_by_id",
    description: "Returns the procedure with the given ID, including its description.",
    method: "GET",
    path: "/api/v1/Procedure/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getProcedureById(input.id),
  }),
  defineTool({
    name: "get_proposed_negative_statutory_instruments",
    description: "Returns a filtered, paged list of proposed negative statutory instruments.",
    method: "GET",
    path: "/api/v1/ProposedNegativeStatutoryInstrument",
    inputSchema: z
      .object({
        Name: z.string().describe("Paper name filter").optional(),
        RecommendedForProcedureChange: z
          .boolean()
          .describe("Only instruments recommended for a procedure change")
          .optional(),
        DepartmentId: departmentId.optional(),
        LayingBodyId: layingBodyId.optional(),
        Skip: skip.optional(),
        Take: take.optional(),
      })
      .strict(),
    handler: (input, client) => client.getProposedNegativeStatutoryInstruments(input),
  }),
  defineTool({
    name: "get_proposed_negative_statutory_instrument_by_id",
    description: "Returns the proposed negative statutory instrument with the given ID.",
    method: "GET",
    path: "/api/v1/ProposedNegativeStatutoryInstrument/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getProposedNegativeStatutoryInstrumentById(input.id),
  }),
  defineTool({
    name: "get_business_items_by_proposed_negative_statutory_instrument_id",
    description: "Returns the business items belonging to a proposed negative statutory instrument.",
    method: "GET",
    path: "/api/v1/ProposedNegativeStatutoryInstrument/{id}/BusinessItems",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getBusinessItemsByProposedNegativeStatutoryInstrumentId(input.id),
  }),
  defineTool({
    name: "get_statutory_instruments",
    description: "Returns a filtered, paged list of statutory instruments laid before Parliament.",
    method: "GET",
    path: "/api/v1/StatutoryInstrument",
    inputSchema: z
      .object({
        Name: z.string().describe("Paper name filter").optional(),
        StatutoryInstrumentType: statutoryInstrumentType.optional(),
        ScheduledDebate: z.boolean().describe("Only instruments with a scheduled debate").optional(),
        MotionToStop: z.boolean().describe("Only instruments with a motion to stop").optional(),
        ConcernsRaisedByCommittee: z.boolean().describe("Only instruments with committee concerns").optional(),
        ParliamentaryProcessConcluded: parliamentaryProcess.optional(),
        DepartmentId: departmentId.optional(),
        LayingBodyId: layingBodyId.optional(),
        House: house.optional(),
        Skip: skip.optional(),
        Take: take.optional(),
      })
      .strict(),
    handler: (input, client) => client.getStatutoryInstruments(input),
  }),
  defineTool({
    name: "get_statutory_instrument_by_id",
    description: "Returns the statutory instrument with the given ID.",
    method: "GET",
    path: "/api/v1/StatutoryInstrument/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getStatutoryInstrumentById(input.id),
  }),
  defineTool({
    name: "get_business_items_by_statutory_instrument_id",
    description: "Returns the business items belonging to a statutory instrument.",
    method: "GET",
    path: "/api/v1/StatutoryInstrument/{id}/BusinessItems",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getBusinessItemsByStatutoryInstrumentId(input.id),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: StatutoryInstrumentsClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
