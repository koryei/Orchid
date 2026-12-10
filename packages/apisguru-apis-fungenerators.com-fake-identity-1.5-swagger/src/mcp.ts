import { z } from "zod";
import { ApiError, FakeIdentityClient, type ClientOptions } from "./client";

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

/** Summary of a tool as advertised by `tools/list`. */
export interface McpToolSummary {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Fake Identity API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolSummary[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fungenerators.com-fake-identity-1.5-swagger";
const SERVER_VERSION = "1.5";

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Number of entries to return. Defaults to 1.");

const genderSchema = z
  .string()
  .min(2)
  .max(32)
  .regex(/^[A-Za-z]+$/, "gender must contain letters only")
  .optional()
  .describe("Gender of the generated names (male or female). Both are used when omitted.");

const emptySchema = z.object({}).strict();

const limitOnlySchema = z.object({ limit: limitSchema }).strict();

const nameSchema = z.object({ gender: genderSchema, limit: limitSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: FakeIdentityClient): readonly McpTool[] {
  return [
    {
      name: "get_company_identity",
      description:
        "Generate a complete fake company identity: name, phone, domain, email and postal address (GET /identity/company).",
      method: "GET",
      path: "/identity/company",
      operationId: "getCompanyIdentity",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async () => client.getCompanyIdentity()),
    },
    {
      name: "get_company_addresses",
      description:
        "Generate fake company postal addresses with street, city, state, country and postal code (GET /identity/company/address).",
      method: "GET",
      path: "/identity/company/address",
      operationId: "getCompanyAddresses",
      inputSchema: limitOnlySchema,
      handler: (input) =>
        run(limitOnlySchema, input, async (parsed) =>
          client.getCompanyAddresses(parsed.limit === undefined ? {} : { limit: parsed.limit })
        ),
    },
    {
      name: "get_company_names",
      description: "Generate fake company names such as \"Wisoky Group Inc\" (GET /identity/company/name).",
      method: "GET",
      path: "/identity/company/name",
      operationId: "getCompanyNames",
      inputSchema: limitOnlySchema,
      handler: (input) =>
        run(limitOnlySchema, input, async (parsed) =>
          client.getCompanyNames(parsed.limit === undefined ? {} : { limit: parsed.limit })
        ),
    },
    {
      name: "get_company_phone_numbers",
      description: "Generate fake company phone numbers (GET /identity/company/phonenumber).",
      method: "GET",
      path: "/identity/company/phonenumber",
      operationId: "getCompanyPhoneNumbers",
      inputSchema: limitOnlySchema,
      handler: (input) =>
        run(limitOnlySchema, input, async (parsed) =>
          client.getCompanyPhoneNumbers(parsed.limit === undefined ? {} : { limit: parsed.limit })
        ),
    },
    {
      name: "get_person_identity",
      description:
        "Generate a complete fake person identity: name, phone, email, birthday, address and credit card (GET /identity/person).",
      method: "GET",
      path: "/identity/person",
      operationId: "getPersonIdentity",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getPersonIdentity()),
    },
    {
      name: "get_person_addresses",
      description:
        "Generate fake person postal addresses with street, city, state, country and postal code (GET /identity/person/address).",
      method: "GET",
      path: "/identity/person/address",
      operationId: "getPersonAddresses",
      inputSchema: limitOnlySchema,
      handler: (input) =>
        run(limitOnlySchema, input, async (parsed) =>
          client.getPersonAddresses(parsed.limit === undefined ? {} : { limit: parsed.limit })
        ),
    },
    {
      name: "get_person_credit_cards",
      description:
        "Generate fake credit card details: card holder name, type, number and expiration date (GET /identity/person/creditcard).",
      method: "GET",
      path: "/identity/person/creditcard",
      operationId: "getPersonCreditCards",
      inputSchema: limitOnlySchema,
      handler: (input) =>
        run(limitOnlySchema, input, async (parsed) =>
          client.getPersonCreditCards(parsed.limit === undefined ? {} : { limit: parsed.limit })
        ),
    },
    {
      name: "get_person_emails",
      description: "Generate fake email addresses (GET /identity/person/email).",
      method: "GET",
      path: "/identity/person/email",
      operationId: "getPersonEmails",
      inputSchema: limitOnlySchema,
      handler: (input) =>
        run(limitOnlySchema, input, async (parsed) =>
          client.getPersonEmails(parsed.limit === undefined ? {} : { limit: parsed.limit })
        ),
    },
    {
      name: "get_person_names",
      description:
        "Generate fake full person names, optionally filtered by gender (GET /identity/person/name).",
      method: "GET",
      path: "/identity/person/name",
      operationId: "getPersonNames",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) =>
          client.getPersonNames({
            ...(parsed.gender === undefined ? {} : { gender: parsed.gender }),
            ...(parsed.limit === undefined ? {} : { limit: parsed.limit }),
          })
        ),
    },
    {
      name: "get_person_first_names",
      description:
        "Generate fake first names, optionally filtered by gender (GET /identity/person/name/first).",
      method: "GET",
      path: "/identity/person/name/first",
      operationId: "getPersonFirstNames",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) =>
          client.getPersonFirstNames({
            ...(parsed.gender === undefined ? {} : { gender: parsed.gender }),
            ...(parsed.limit === undefined ? {} : { limit: parsed.limit }),
          })
        ),
    },
    {
      name: "get_person_last_names",
      description: "Generate fake last names (GET /identity/person/name/last).",
      method: "GET",
      path: "/identity/person/name/last",
      operationId: "getPersonLastNames",
      inputSchema: limitOnlySchema,
      handler: (input) =>
        run(limitOnlySchema, input, async (parsed) =>
          client.getPersonLastNames(parsed.limit === undefined ? {} : { limit: parsed.limit })
        ),
    },
    {
      name: "get_person_phone_numbers",
      description: "Generate fake person phone numbers (GET /identity/person/phonenumber).",
      method: "GET",
      path: "/identity/person/phonenumber",
      operationId: "getPersonPhoneNumbers",
      inputSchema: limitOnlySchema,
      handler: (input) =>
        run(limitOnlySchema, input, async (parsed) =>
          client.getPersonPhoneNumbers(parsed.limit === undefined ? {} : { limit: parsed.limit })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FakeIdentityClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FakeIdentityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FakeIdentityClient());

export type { ClientOptions };
