import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Contact,
  type Health,
  type PolicyCreateInput,
  type PolicyResetInput,
  type PolicyTagInput,
  type PolicyUpdateInput,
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

/** Semantic MCP server exposing every operation of the Reimbursements API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-linuxfoundation.org-reimbursement-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const emptySchema = z.object({}).strict();

const expenseActionSchema = z
  .object({
    action: z
      .enum(["approve", "reject"])
      .describe("Action applied to the expense report: approve or reject"),
    reportId: z.string().min(1).describe("Unique identifier of the expense report"),
  })
  .strict();

const contactSchema: z.ZodType<Contact> = z
  .object({
    EmailAddress: z.string().email().optional().describe("Email address of the contact"),
    Name: z.string().min(1).optional().describe("Full name of the contact"),
  })
  .strict();

const policyUpdateSchema: z.ZodType<PolicyUpdateInput> = z
  .object({
    Beneficiaries: z
      .array(contactSchema)
      .optional()
      .describe("People or entities receiving the reimbursement"),
    Categories: z.array(z.string().min(1)).describe("Expense categories enabled on the policy"),
    EntityType: z.string().optional().describe("Type of legal entity owning the policy"),
    Owner: contactSchema.describe("Owner of the policy"),
    ProjectURL: z.string().url().describe("URL of the project the policy funds"),
  })
  .strict();

const policyCreateSchema: z.ZodType<PolicyCreateInput & PolicyUpdateInput> = z
  .object({
    ProjectName: z.string().min(1).describe("Human readable project name"),
    Beneficiaries: z.array(contactSchema).optional(),
    Categories: z.array(z.string().min(1)),
    EntityType: z.string().optional(),
    Owner: contactSchema,
    ProjectURL: z.string().url(),
  })
  .strict();

const policyResetSchema: z.ZodType<PolicyResetInput> = z
  .object({
    PolicyID: z.string().min(1).describe("Unique ID of the policy to reset"),
    TemplatePolicyID: z.string().min(1).optional().describe("Unique ID of the template policy to copy from"),
  })
  .strict();

const policyTagSchema: z.ZodType<PolicyTagInput> = z
  .object({
    Email: z.string().email().optional().describe("Email of the individual or beneficiary"),
    TicketID: z.string().min(1).optional().describe("Unique ID of the ticket, required for travel funds"),
    TxnType: z.string().min(1).optional().describe("Type of transaction, e.g. Travel Fund"),
    Username: z.string().min(1).optional().describe("Unique username or lfId of the individual"),
  })
  .strict();

const projectIdSchema = z
  .object({
    projectId: z.string().min(1).describe("Unique identifier of the project the policy belongs to"),
  })
  .strict();

const updateProjectSchema = z
  .object({
    projectId: z.string().min(1).describe("Unique identifier of the project the policy belongs to"),
    policy: policyUpdateSchema.describe("Fields of the reimbursement policy to update"),
  })
  .strict();

const createProjectSchema = z
  .object({
    projectId: z.string().min(1).describe("Unique identifier of the project the policy belongs to"),
    policy: policyCreateSchema.describe("Fields of the reimbursement policy to create"),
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
      name: "get_api_documentation",
      description:
        "Fetch the Swagger/OpenAPI documentation served by the Reimbursements API itself (GET /api-docs).",
      method: "GET",
      path: "/api-docs",
      operationId: "getDoc",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getDoc()),
    },
    {
      name: "expense_action",
      description:
        "Approve or reject an expense report for a given report identifier (POST /expense/{action}/{reportId}).",
      method: "POST",
      path: "/expense/{action}/{reportId}",
      operationId: "expenseAction",
      inputSchema: expenseActionSchema,
      handler: (input) =>
        run(expenseActionSchema, input, async (parsed) =>
          client.expenseAction(parsed.action, parsed.reportId)
        ),
    },
    {
      name: "health_check",
      description:
        "Return the API health status, including per-dependency health entries (GET /health).",
      method: "GET",
      path: "/health",
      operationId: "healthCheck",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<Health> => client.healthCheck()),
    },
    {
      name: "update_reimbursement",
      description:
        "Update an existing reimbursement policy for a project: categories, owner, project URL and beneficiaries (PATCH /reimbursement/{projectId}).",
      method: "PATCH",
      path: "/reimbursement/{projectId}",
      operationId: "updateReimbursement",
      inputSchema: updateProjectSchema,
      handler: (input) =>
        run(updateProjectSchema, input, async (parsed) =>
          client.updateReimbursement(parsed.projectId, parsed.policy)
        ),
    },
    {
      name: "create_reimbursement",
      description:
        "Create a new reimbursement policy for a project with a project name, categories, owner and project URL (POST /reimbursement/{projectId}).",
      method: "POST",
      path: "/reimbursement/{projectId}",
      operationId: "createReimbursement",
      inputSchema: createProjectSchema,
      handler: (input) =>
        run(createProjectSchema, input, async (parsed) =>
          client.createReimbursement(parsed.projectId, parsed.policy)
        ),
    },
    {
      name: "reset_policy",
      description:
        "Reset an existing policy so it matches a template policy, copying settings from TemplatePolicyID (POST /reset).",
      method: "POST",
      path: "/reset",
      operationId: "resetPolicy",
      inputSchema: policyResetSchema,
      handler: (input) =>
        run(policyResetSchema, input, async (parsed) => client.resetPolicy(parsed)),
    },
    {
      name: "tag_policy",
      description:
        "Add a tag to a policy, for example travel funds identified by ticket, username and transaction type (POST /tag).",
      method: "POST",
      path: "/tag",
      operationId: "tagPolicy",
      inputSchema: policyTagSchema,
      handler: (input) => run(policyTagSchema, input, async (parsed) => client.tagPolicy(parsed)),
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

export type { ClientOptions, Contact, Health, PolicyResetInput, PolicyTagInput, PolicyUpdateInput };
