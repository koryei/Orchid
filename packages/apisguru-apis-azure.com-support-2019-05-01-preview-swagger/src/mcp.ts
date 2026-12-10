import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityInput,
  type CheckNameAvailabilityOutput,
  type ClientOptions,
  type Communication,
  type CommunicationsListResult,
  type ProblemClassification,
  type ProblemClassificationsListResult,
  type Service,
  type ServicesListResult,
  type SupportTicket,
  type SupportTicketsListResult,
  type UpdateSupportTicket,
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

/** Semantic MCP server exposing every operation of the Azure Support API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-support-2019-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const serviceNameSchema = z.string().min(1).describe("Name (GUID) of the Azure service, from Services_List");
const problemClassificationNameSchema = z
  .string()
  .min(1)
  .describe("Name (GUID) of the problem classification, from ProblemClassifications_List");
const supportTicketNameSchema = z.string().min(1).describe("Name of the support ticket");
const communicationNameSchema = z.string().min(1).describe("Name of the communication on the support ticket");
const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription id");
const topSchema = z.number().int().positive().optional().describe("Maximum number of values returned");
const filterSchema = z.string().min(1).optional().describe("OData v4.0 filter expression");
const severitySchema = z.enum(["minimal", "moderate", "critical"]).describe("Urgency of the case");

const nameAvailabilityInputSchema = z
  .object({
    name: z.string().min(1).describe("Resource name to validate"),
    type: z
      .enum(["Microsoft.Support/supportTickets", "Microsoft.Support/communications"])
      .describe("Type of the resource whose name is checked"),
  })
  .strict()
  .describe("Input of the name availability API");

const contactProfileSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  preferredContactMethod: z.enum(["email", "phone"]).optional(),
  primaryEmailAddress: z.string().optional(),
  preferredTimeZone: z.string().optional(),
  country: z.string().optional(),
  preferredSupportLanguage: z.string().optional(),
  phoneNumber: z.string().optional(),
  additionalEmailAddresses: z.array(z.string()).optional(),
});

const updateSupportTicketSchema = z
  .object({
    severity: severitySchema.optional(),
    contactDetails: contactProfileSchema.optional(),
  })
  .strict()
  .describe("Fields to update on the support ticket");

const supportTicketBodySchema = z
  .object({
    properties: z
      .object({
        title: z.string().optional(),
        description: z.string().optional(),
        problemClassificationId: z.string().optional(),
        severity: severitySchema.optional(),
        serviceId: z.string().optional(),
        contactDetails: contactProfileSchema.optional(),
        require24X7Response: z.boolean().optional(),
        problemStartTime: z.string().optional(),
        supportTicketId: z.string().optional(),
        technicalTicketDetails: z.object({ resourceId: z.string().optional() }).optional(),
        quotaTicketDetails: z
          .object({
            quotaChangeRequestSubType: z.string().optional(),
            quotaChangeRequestVersion: z.string().optional(),
            quotaChangeRequests: z
              .array(z.object({ region: z.string().optional(), payload: z.string().optional() }))
              .optional(),
          })
          .optional(),
      })
      .optional(),
  })
  .describe("Support ticket request payload");

const communicationBodySchema = z
  .object({
    properties: z
      .object({
        subject: z.string().optional(),
        body: z.string().optional(),
        sender: z.string().optional(),
      })
      .optional(),
  })
  .describe("Communication request payload");

const operationsListSchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const serviceParamsSchema = z.object({ serviceName: serviceNameSchema }).strict();
  const problemClassificationParamsSchema = z
    .object({ serviceName: serviceNameSchema, problemClassificationName: problemClassificationNameSchema })
    .strict();
  const ticketParamsSchema = z
    .object({ supportTicketName: supportTicketNameSchema, subscriptionId: subscriptionIdSchema })
    .strict();
  const communicationParamsSchema = z
    .object({
      supportTicketName: supportTicketNameSchema,
      communicationName: communicationNameSchema,
      subscriptionId: subscriptionIdSchema,
    })
    .strict();

  return [
    {
      name: "operations_list",
      description: "List every operation supported by the Microsoft Support resource provider (GET /providers/Microsoft.Support/operations).",
      method: "GET",
      path: "/providers/Microsoft.Support/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<unknown> => client.listOperations()),
    },
    {
      name: "services_list",
      description: "List the Azure services available for support ticket creation (GET /providers/Microsoft.Support/services).",
      method: "GET",
      path: "/providers/Microsoft.Support/services",
      operationId: "Services_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<unknown> => client.listServices()),
    },
    {
      name: "services_get",
      description: "Get one Azure service available for support ticket creation by service name (GUID).",
      method: "GET",
      path: "/providers/Microsoft.Support/services/{serviceName}",
      operationId: "Services_Get",
      inputSchema: serviceParamsSchema,
      handler: (input) =>
        run(serviceParamsSchema, input, async (parsed): Promise<unknown> => client.getService(parsed.serviceName)),
    },
    {
      name: "problem_classifications_list",
      description: "List the problem classifications (issue categories) of an Azure service.",
      method: "GET",
      path: "/providers/Microsoft.Support/services/{serviceName}/problemClassifications",
      operationId: "ProblemClassifications_List",
      inputSchema: serviceParamsSchema,
      handler: (input) =>
        run(serviceParamsSchema, input, async (parsed): Promise<unknown> =>
          client.listProblemClassifications(parsed.serviceName)
        ),
    },
    {
      name: "problem_classifications_get",
      description: "Get the details of one problem classification of an Azure service.",
      method: "GET",
      path: "/providers/Microsoft.Support/services/{serviceName}/problemClassifications/{problemClassificationName}",
      operationId: "ProblemClassifications_Get",
      inputSchema: problemClassificationParamsSchema,
      handler: (input) =>
        run(problemClassificationParamsSchema, input, async (parsed): Promise<unknown> =>
          client.getProblemClassification(parsed.serviceName, parsed.problemClassificationName)
        ),
    },
    {
      name: "support_tickets_check_name_availability",
      description: "Check whether a support ticket name is unique for a subscription before creating it.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/checkNameAvailability",
      operationId: "SupportTickets_CheckNameAvailability",
      inputSchema: z
        .object({ input: nameAvailabilityInputSchema, subscriptionId: subscriptionIdSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ input: nameAvailabilityInputSchema, subscriptionId: subscriptionIdSchema }).strict(),
          input,
          async (parsed): Promise<unknown> =>
            client.checkSupportTicketNameAvailability(parsed.input as CheckNameAvailabilityInput, parsed.subscriptionId)
        ),
    },
    {
      name: "support_tickets_list",
      description: "List the support tickets of a subscription, optionally filtered by status or created date.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets",
      operationId: "SupportTickets_List",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, $top: topSchema, $filter: filterSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema, $top: topSchema, $filter: filterSchema }).strict(),
          input,
          async (parsed): Promise<unknown> =>
            client.listSupportTickets({ $top: parsed.$top, $filter: parsed.$filter }, parsed.subscriptionId)
        ),
    },
    {
      name: "support_tickets_get",
      description: "Get the details of one support ticket of a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}",
      operationId: "SupportTickets_Get",
      inputSchema: ticketParamsSchema,
      handler: (input) =>
        run(ticketParamsSchema, input, async (parsed): Promise<unknown> =>
          client.getSupportTicket(parsed.supportTicketName, parsed.subscriptionId)
        ),
    },
    {
      name: "support_tickets_update",
      description: "Update the severity or the contact details of an existing support ticket.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}",
      operationId: "SupportTickets_Update",
      inputSchema: z
        .object({
          supportTicketName: supportTicketNameSchema,
          update: updateSupportTicketSchema,
          subscriptionId: subscriptionIdSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              supportTicketName: supportTicketNameSchema,
              update: updateSupportTicketSchema,
              subscriptionId: subscriptionIdSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<unknown> =>
            client.updateSupportTicket(
              parsed.supportTicketName,
              parsed.update as UpdateSupportTicket,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "support_tickets_create",
      description: "Create a new support ticket for quota, technical, billing or subscription management issues.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}",
      operationId: "SupportTickets_Create",
      inputSchema: z
        .object({
          supportTicketName: supportTicketNameSchema,
          ticket: supportTicketBodySchema,
          subscriptionId: subscriptionIdSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              supportTicketName: supportTicketNameSchema,
              ticket: supportTicketBodySchema,
              subscriptionId: subscriptionIdSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<unknown> =>
            client.createSupportTicket(
              parsed.supportTicketName,
              parsed.ticket as SupportTicket,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "communications_check_name_availability",
      description: "Check whether a communication name is unique on a support ticket before adding it.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/checkNameAvailability",
      operationId: "Communications_CheckNameAvailability",
      inputSchema: z
        .object({
          supportTicketName: supportTicketNameSchema,
          input: nameAvailabilityInputSchema,
          subscriptionId: subscriptionIdSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              supportTicketName: supportTicketNameSchema,
              input: nameAvailabilityInputSchema,
              subscriptionId: subscriptionIdSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<unknown> =>
            client.checkCommunicationNameAvailability(
              parsed.supportTicketName,
              parsed.input as CheckNameAvailabilityInput,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "communications_list",
      description: "List the communications of a support ticket (attachments excluded).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications",
      operationId: "Communications_List",
      inputSchema: z
        .object({
          supportTicketName: supportTicketNameSchema,
          subscriptionId: subscriptionIdSchema,
          $top: topSchema,
          $filter: filterSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              supportTicketName: supportTicketNameSchema,
              subscriptionId: subscriptionIdSchema,
              $top: topSchema,
              $filter: filterSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<unknown> =>
            client.listCommunications(
              parsed.supportTicketName,
              { $top: parsed.$top, $filter: parsed.$filter },
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "communications_get",
      description: "Get the details of one communication of a support ticket.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}",
      operationId: "Communications_Get",
      inputSchema: communicationParamsSchema,
      handler: (input) =>
        run(communicationParamsSchema, input, async (parsed): Promise<unknown> =>
          client.getCommunication(parsed.supportTicketName, parsed.communicationName, parsed.subscriptionId)
        ),
    },
    {
      name: "communications_create",
      description: "Add a new customer communication to an Azure support ticket.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}",
      operationId: "Communications_Create",
      inputSchema: z
        .object({
          supportTicketName: supportTicketNameSchema,
          communicationName: communicationNameSchema,
          communication: communicationBodySchema,
          subscriptionId: subscriptionIdSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              supportTicketName: supportTicketNameSchema,
              communicationName: communicationNameSchema,
              communication: communicationBodySchema,
              subscriptionId: subscriptionIdSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<unknown> =>
            client.createCommunication(
              parsed.supportTicketName,
              parsed.communicationName,
              parsed.communication as Communication,
              parsed.subscriptionId
            )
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type {
  CheckNameAvailabilityInput,
  CheckNameAvailabilityOutput,
  ClientOptions,
  Communication,
  CommunicationsListResult,
  ProblemClassification,
  ProblemClassificationsListResult,
  Service,
  ServicesListResult,
  SupportTicket,
  SupportTicketsListResult,
  UpdateSupportTicket,
};
