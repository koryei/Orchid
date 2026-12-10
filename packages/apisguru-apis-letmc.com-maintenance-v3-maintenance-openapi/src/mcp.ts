import { z } from "zod";
import { ApiError, OrchidClient, type MaintenanceJobResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the Maintenance Call Group API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-letmc.com-maintenance-v3-maintenance-openapi";
const SERVER_VERSION = "0.0.1";

const documentSchema = z
  .object({
    MimeType: z.string().optional().describe("The document Mime Type"),
    URL: z.string().optional().describe("The document URL (has to be public)"),
  })
  .strict();

const issueSchema = z
  .object({
    Documents: z
      .array(documentSchema)
      .optional()
      .describe("Documents linked to the maintenance job"),
    ExternalID: z
      .string()
      .max(10)
      .optional()
      .describe("External job identifier (10 character limit)"),
    IssueFault: z.string().optional().describe("The fault title if applicable"),
    IssueNotes: z.string().optional().describe("Fault notes"),
    IssuePriority: z
      .enum(["Low", "Medium", "High"])
      .optional()
      .describe("Job priority (defaults to Low when empty or invalid)"),
    IssueTitle: z.string().optional().describe("The title of the issue"),
    PropertyAddress1: z.string().optional().describe("First line of the property address"),
    PropertyAddress2: z.string().optional().describe("Second line of the property address"),
    PropertyAddress3: z.string().optional().describe("Third line of the property address"),
    PropertyAddress4: z.string().optional().describe("Fourth line of the property address"),
    PropertyCountry: z.string().optional().describe("Country the property is located in"),
    PropertyPostcode: z.string().optional().describe("The property postcode"),
    ReportedAt: z
      .string()
      .datetime({ offset: true })
      .optional()
      .describe("When the job was reported"),
    TenantEMailAddress: z.string().optional().describe("The email address of the tenant"),
    TenantForename: z.string().optional().describe("The forename of the tenant"),
    TenantPhonePrimary: z.string().optional().describe("Primary phone number of the tenant"),
    TenantPhoneSecondary: z.string().optional().describe("Secondary phone number of the tenant"),
    TenantPresenceRequested: z
      .boolean()
      .optional()
      .describe("Is the tenant's presence requested during the visit?"),
    TenantSurname: z.string().optional().describe("The surname of the tenant"),
    TenantTitle: z.string().optional().describe("The title of the tenant"),
  })
  .strict();

const createMaintenanceJobSchema = z
  .object({
    shortName: z.string().min(1).describe("The unique client short-name"),
    branchID: z.string().min(1).describe("The unique ID of the branch"),
    issue: issueSchema.describe("Details of the maintenance job to create"),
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
      name: "create_maintenance_job",
      description:
        "Create a maintenance job for a specific branch via POST /v3/maintenance/{shortName}/maintenance/{branchID}/createmaintenancejob.",
      method: "POST",
      path: "/v3/maintenance/{shortName}/maintenance/{branchID}/createmaintenancejob",
      operationId: "MaintenanceController_CreateMaintenanceJob",
      inputSchema: createMaintenanceJobSchema,
      handler: (input) =>
        run(createMaintenanceJobSchema, input, async (parsed): Promise<MaintenanceJobResponse> =>
          client.createMaintenanceJob({
            shortName: parsed.shortName,
            branchID: parsed.branchID,
            issue: parsed.issue,
          })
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
