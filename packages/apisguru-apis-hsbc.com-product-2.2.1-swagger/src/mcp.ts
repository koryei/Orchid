import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BCADefinitionMeta,
  type CCCDefinitionMeta,
  type ClientOptions,
  type PCADefinitionMeta,
  type ProductDefinition,
  type SMELendingDefinitionMeta,
} from "./client";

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

/** Semantic MCP server exposing every operation of the HSBC Product Finder API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hsbc.com-product-2.2.1-swagger";
const SERVER_VERSION = "2.2.1";

const noInputSchema = z.object({}).strict();

const segmentSchema = z
  .object({
    segment: z
      .string()
      .min(1)
      .max(64)
      .describe(
        "Product segment name, e.g. Standard, ClientAccount, General, Graduate, Business, SectorSpecific"
      ),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_business_current_accounts",
      description:
        "Open Banking BCA product data (OBIE data dictionary 2.2, UK only) from GET /open-banking/v2.2/business-current-accounts.",
      method: "GET",
      path: "/open-banking/v2.2/business-current-accounts",
      operationId: "listBusinessCurrentAccounts",
      inputSchema: noInputSchema,
      handler: (input) =>
        run(noInputSchema, input, async (): Promise<BCADefinitionMeta> =>
          client.listBusinessCurrentAccounts()
        ),
    },
    {
      name: "list_commercial_credit_cards",
      description:
        "Commercial credit card product data (OBIE 2.2, UK only) from GET /open-banking/v2.2/commercial-credit-cards.",
      method: "GET",
      path: "/open-banking/v2.2/commercial-credit-cards",
      operationId: "listCommercialCreditCards",
      inputSchema: noInputSchema,
      handler: (input) =>
        run(noInputSchema, input, async (): Promise<CCCDefinitionMeta> =>
          client.listCommercialCreditCards()
        ),
    },
    {
      name: "list_personal_current_accounts",
      description:
        "Personal current account product data (OBIE 2.2, UK only) from GET /open-banking/v2.2/personal-current-accounts.",
      method: "GET",
      path: "/open-banking/v2.2/personal-current-accounts",
      operationId: "listPersonalCurrentAccounts",
      inputSchema: noInputSchema,
      handler: (input) =>
        run(noInputSchema, input, async (): Promise<PCADefinitionMeta> =>
          client.listPersonalCurrentAccounts()
        ),
    },
    {
      name: "list_unsecured_sme_loans",
      description:
        "Unsecured SME lending product data (OBIE 2.2, UK only) from GET /open-banking/v2.2/unsecured-sme-loans.",
      method: "GET",
      path: "/open-banking/v2.2/unsecured-sme-loans",
      operationId: "listUnsecuredSmeLoans",
      inputSchema: noInputSchema,
      handler: (input) =>
        run(noInputSchema, input, async (): Promise<SMELendingDefinitionMeta> =>
          client.listUnsecuredSmeLoans()
        ),
    },
    {
      name: "list_business_current_accounts_by_segment",
      description:
        "BCA products filtered by segment (ClientAccount, Standard, NonCommercial, Religious, SectorSpecific, Startup, Switcher) from GET /x-open-banking/v2.2/business-current-accounts/segment/{segment}.",
      method: "GET",
      path: "/x-open-banking/v2.2/business-current-accounts/segment/{segment}",
      operationId: "listBusinessCurrentAccountsBySegment",
      inputSchema: segmentSchema,
      handler: (input) =>
        run(segmentSchema, input, async (parsed): Promise<BCADefinitionMeta> =>
          client.listBusinessCurrentAccountsBySegment(parsed.segment)
        ),
    },
    {
      name: "list_commercial_credit_cards_by_segment",
      description:
        "Commercial credit card products filtered by segment (General) from GET /x-open-banking/v2.2/commercial-credit-cards/segment/{segment}.",
      method: "GET",
      path: "/x-open-banking/v2.2/commercial-credit-cards/segment/{segment}",
      operationId: "listCommercialCreditCardsBySegment",
      inputSchema: segmentSchema,
      handler: (input) =>
        run(segmentSchema, input, async (parsed): Promise<CCCDefinitionMeta> =>
          client.listCommercialCreditCardsBySegment(parsed.segment)
        ),
    },
    {
      name: "list_personal_current_accounts_by_segment",
      description:
        "PCA products filtered by segment (Basic, General, Graduate, Packaged, Premium, Reward, Student, YoungAdult, Youth) from GET /x-open-banking/v2.2/personal-current-accounts/segment/{segment}.",
      method: "GET",
      path: "/x-open-banking/v2.2/personal-current-accounts/segment/{segment}",
      operationId: "listPersonalCurrentAccountsBySegment",
      inputSchema: segmentSchema,
      handler: (input) =>
        run(segmentSchema, input, async (parsed): Promise<PCADefinitionMeta> =>
          client.listPersonalCurrentAccountsBySegment(parsed.segment)
        ),
    },
    {
      name: "list_unsecured_sme_loans_by_segment",
      description:
        "SME lending products filtered by segment (AgricultureSector, Business, FixedGroup, FlexibleBusinessLoan, GovernmentScheme, Other, SectorSpecific) from GET /x-open-banking/v2.2/unsecured-sme-loans/segment/{segment}.",
      method: "GET",
      path: "/x-open-banking/v2.2/unsecured-sme-loans/segment/{segment}",
      operationId: "listUnsecuredSmeLoansBySegment",
      inputSchema: segmentSchema,
      handler: (input) =>
        run(segmentSchema, input, async (parsed): Promise<SMELendingDefinitionMeta> =>
          client.listUnsecuredSmeLoansBySegment(parsed.segment)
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

export type { ClientOptions, ProductDefinition };
