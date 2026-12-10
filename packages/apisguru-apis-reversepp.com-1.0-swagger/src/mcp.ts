import { z } from "zod";
import { ApiError, OrchidClient, type SearchCriteria, type SearchResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the Reverse Planning Permission API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-reversepp.com-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .optional()
  .describe("Optional result cap, the API returns at most 50 applications");

const applicantMultiSchema = z
  .object({
    applicant: z.string().min(1).describe("Applicant name, e.g. John Smith"),
    limit: limitSchema,
  })
  .strict();

const applicantSingleSchema = z
  .object({
    applicant: z.string().min(1).describe("Applicant name, e.g. John Smith"),
  })
  .strict();

const freeSchema = z
  .object({
    query: z.string().min(1).describe("Free-text proposal keyword, e.g. Swimming Pool"),
  })
  .strict();

const partialAddressMultiSchema = z
  .object({
    address: z.string().min(1).describe("Partial address, e.g. Station Road"),
    limit: limitSchema,
  })
  .strict();

const partialAddressSingleSchema = z
  .object({
    address: z.string().min(1).describe("Partial address, e.g. Station Road"),
  })
  .strict();

const postcodeMultiSchema = z
  .object({
    postcode: z.string().min(1).describe("UK postcode, e.g. SW1A 1AA"),
    limit: limitSchema,
  })
  .strict();

const postcodeSingleSchema = z
  .object({
    postcode: z.string().min(1).describe("UK postcode, e.g. SW1A 1AA"),
  })
  .strict();

const proposalSchema = z
  .object({
    proposal: z.string().min(1).describe("Proposal keyword, e.g. Swimming Pool"),
    limit: limitSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function criteria(entries: Record<string, string | number | undefined>): SearchCriteria {
  const out: SearchCriteria = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "applicant_multi",
      description:
        "Retrieve 50 planning applications for an applicant name from POST /applicant_multi. Rate limit is 100/day;10/minute.",
      method: "POST",
      path: "/applicant_multi",
      operationId: "post_applicant_single_/applicant_multi",
      inputSchema: applicantMultiSchema,
      handler: (input) =>
        run(applicantMultiSchema, input, async (parsed): Promise<SearchResponse> =>
          client.applicantMulti(criteria({ applicant: parsed.applicant, limit: parsed.limit }))
        ),
    },
    {
      name: "applicant_single",
      description:
        "Retrieve a single planning application for an applicant from POST /applicant_single. Rate limit is 100/day;10/minute.",
      method: "POST",
      path: "/applicant_single",
      operationId: "post_applicant_single_/applicant_single",
      inputSchema: applicantSingleSchema,
      handler: (input) =>
        run(applicantSingleSchema, input, async (parsed): Promise<SearchResponse> =>
          client.applicantSingle(criteria({ applicant: parsed.applicant }))
        ),
    },
    {
      name: "free_search",
      description:
        "Retrieve 1 planning application for a proposal keyword from POST /free. Rate limit is 100/day;10/minute.",
      method: "POST",
      path: "/free",
      operationId: "post_free_end_point_/free",
      inputSchema: freeSchema,
      handler: (input) =>
        run(freeSchema, input, async (parsed): Promise<SearchResponse> =>
          client.freeSearch(criteria({ query: parsed.query }))
        ),
    },
    {
      name: "partial_address_multi",
      description:
        "Retrieve 50 planning applications for a partial address from POST /partial_address_multi. Rate limit is 100/day;10/minute.",
      method: "POST",
      path: "/partial_address_multi",
      operationId: "post_partial_address_multi_/partial_address_multi",
      inputSchema: partialAddressMultiSchema,
      handler: (input) =>
        run(partialAddressMultiSchema, input, async (parsed): Promise<SearchResponse> =>
          client.partialAddressMulti(criteria({ address: parsed.address, limit: parsed.limit }))
        ),
    },
    {
      name: "partial_address_single",
      description:
        "Retrieve a single planning application for a partial address from POST /partial_address_single. Rate limit is 100/day;10/minute.",
      method: "POST",
      path: "/partial_address_single",
      operationId: "post_partial_addres_single_/partial_address_single",
      inputSchema: partialAddressSingleSchema,
      handler: (input) =>
        run(partialAddressSingleSchema, input, async (parsed): Promise<SearchResponse> =>
          client.partialAddressSingle(criteria({ address: parsed.address }))
        ),
    },
    {
      name: "postcode_multi",
      description:
        "Retrieve 50 planning applications for a postcode from POST /postcode_multi. Rate limit is 100/day;10/minute.",
      method: "POST",
      path: "/postcode_multi",
      operationId: "post_postcode_multi_/postcode_multi",
      inputSchema: postcodeMultiSchema,
      handler: (input) =>
        run(postcodeMultiSchema, input, async (parsed): Promise<SearchResponse> =>
          client.postcodeMulti(criteria({ postcode: parsed.postcode, limit: parsed.limit }))
        ),
    },
    {
      name: "postcode_single",
      description:
        "Retrieve a single planning application for a postcode from POST /postcode_single. Rate limit is 100/day;10/minute.",
      method: "POST",
      path: "/postcode_single",
      operationId: "post_postcode_single_/postcode_single",
      inputSchema: postcodeSingleSchema,
      handler: (input) =>
        run(postcodeSingleSchema, input, async (parsed): Promise<SearchResponse> =>
          client.postcodeSingle(criteria({ postcode: parsed.postcode }))
        ),
    },
    {
      name: "proposal",
      description:
        "Retrieve 50 planning applications for a proposal keyword from POST /proposal. Rate limit is 100/day;10/minute.",
      method: "POST",
      path: "/proposal",
      operationId: "post_proposal_multi_/proposal",
      inputSchema: proposalSchema,
      handler: (input) =>
        run(proposalSchema, input, async (parsed): Promise<SearchResponse> =>
          client.proposal(criteria({ proposal: parsed.proposal, limit: parsed.limit }))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
