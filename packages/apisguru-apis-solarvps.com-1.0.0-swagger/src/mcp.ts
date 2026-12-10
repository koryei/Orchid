import { z } from "zod";
import { SolarVpsClient, type ClientOptions, type Json } from "./client.js";

/**
 * Semantic MCP tool definition: one tool per OpenAPI operation, with a strict
 * Zod input schema and an executable handler wired to the SDK client.
 */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<Json>;
}

const DomainPath = z.string().min(1).describe("Domain name, for example example.com.");

const AddDnsRecordInput = z
  .object({
    domain: DomainPath,
    name: z.string().min(1).describe("Fully qualified DNS name, for example www.example.com."),
    type: z.string().min(1).describe("DNS record type: A, CNAME, NS, TXT, MX, SRV or SPF."),
    content: z.string().min(1).describe("Content value of the DNS record."),
    ttl: z.string().min(1).describe("Time to live for the DNS record, in seconds."),
    prio: z.string().min(1).describe("Priority of the DNS record."),
  })
  .strict();

const UpdateDnsRecordInput = z
  .object({
    domain: DomainPath,
    id: z.string().min(1).describe("Id of the DNS record to update."),
    name: z.string().min(1).optional().describe("New fully qualified name for the DNS record."),
    type: z.string().min(1).optional().describe("New DNS record type."),
    content: z.string().min(1).optional().describe("New content for the DNS record."),
    ttl: z.string().min(1).optional().describe("New time to live for the DNS record."),
    prio: z.string().min(1).optional().describe("New priority for the DNS record."),
  })
  .strict();

const CredentialsInput = z
  .object({
    username: z.string().min(1).describe("Email address used to log in to SolarSystem."),
    password: z.string().min(1).describe("Password used to log in to SolarSystem."),
  })
  .strict();

const PodIdInput = z
  .object({
    podId: z.number().int().describe("Id of the pod to operate on."),
  })
  .strict();

const PodActionInput = z
  .object({
    podId: z.number().int().describe("Id of the pod to operate on."),
    action: z
      .string()
      .min(1)
      .describe("Action to perform on the pod: reboot, shutdown or boot."),
  })
  .strict();

const OpenTicketInput = z
  .object({
    department: z
      .string()
      .min(1)
      .describe("Department to open the ticket with: support, billing or sales."),
    subject: z.string().min(1).describe("Subject line of the ticket."),
    contents: z.string().min(1).describe("Message body of the ticket."),
  })
  .strict();

const UpdateTicketInput = z
  .object({
    ticketid: z.number().int().describe("Id of the ticket to reply to."),
    contents: z.string().min(1).describe("Message reply being sent."),
  })
  .strict();

const TicketIdInput = z
  .object({
    ticketId: z.number().int().describe("Id of the ticket to view."),
  })
  .strict();

const EmptyInput = z.object({}).strict();

/**
 * Build the semantic MCP tool set. Each tool maps 1:1 to an OpenAPI operation
 * and delegates to the zero-dependency SDK client.
 */
export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  const client = new SolarVpsClient(options);

  function tool<TSchema extends z.ZodType<unknown>>(
    base: {
      name: string;
      description: string;
      method: string;
      path: string;
      operationId: string;
      inputSchema: TSchema;
    },
    invoke: (input: z.infer<TSchema>) => Promise<Json>
  ): McpTool {
    return {
      name: base.name,
      description: base.description,
      method: base.method,
      path: base.path,
      operationId: base.operationId,
      inputSchema: base.inputSchema,
      handler: async (input: unknown): Promise<Json> => invoke(base.inputSchema.parse(input)),
    };
  }

  return [
    tool(
      {
        name: "list_contacts",
        description: "Shows all contacts under the client account.",
        method: "GET",
        path: "/contacts",
        operationId: "listContacts",
        inputSchema: EmptyInput,
      },
      () => client.listContacts()
    ),
    tool(
      {
        name: "list_dns_records",
        description: "Shows all DNS records for a specific domain.",
        method: "GET",
        path: "/dns/{domain}",
        operationId: "listDnsRecords",
        inputSchema: z.object({ domain: DomainPath }).strict(),
      },
      (input) => client.listDnsRecords(input.domain)
    ),
    tool(
      {
        name: "add_dns_record",
        description: "Adds a DNS record for a given domain.",
        method: "POST",
        path: "/dns/{domain}/add",
        operationId: "addDnsRecord",
        inputSchema: AddDnsRecordInput,
      },
      (input) =>
        client.addDnsRecord(input.domain, {
          name: input.name,
          type: input.type,
          content: input.content,
          ttl: input.ttl,
          prio: input.prio,
        })
    ),
    tool(
      {
        name: "delete_dns_record",
        description: "Deletes a DNS record for a given domain.",
        method: "POST",
        path: "/dns/{domain}/delete",
        operationId: "deleteDnsRecord",
        inputSchema: z
          .object({
            domain: DomainPath,
            id: z.string().min(1).describe("Id of the DNS record to delete."),
          })
          .strict(),
      },
      (input) => client.deleteDnsRecord(input.domain, input.id)
    ),
    tool(
      {
        name: "update_dns_record",
        description: "Updates a DNS record for a given domain.",
        method: "POST",
        path: "/dns/{domain}/update",
        operationId: "updateDnsRecord",
        inputSchema: UpdateDnsRecordInput,
      },
      (input) =>
        client.updateDnsRecord(input.domain, {
          id: input.id,
          name: input.name,
          type: input.type,
          content: input.content,
          ttl: input.ttl,
          prio: input.prio,
        })
    ),
    tool(
      {
        name: "list_domains",
        description: "Shows all domains managed by SolarVPS Distributed DNS.",
        method: "GET",
        path: "/domains",
        operationId: "listDomains",
        inputSchema: EmptyInput,
      },
      () => client.listDomains()
    ),
    tool(
      {
        name: "add_domain",
        description: "Adds a domain to be managed by SolarVPS Distributed DNS.",
        method: "POST",
        path: "/domains/add",
        operationId: "addDomain",
        inputSchema: z.object({ domain: DomainPath }).strict(),
      },
      (input) => client.addDomain(input.domain)
    ),
    tool(
      {
        name: "delete_domain",
        description: "Deletes a domain from SolarVPS Distributed DNS.",
        method: "POST",
        path: "/domains/delete",
        operationId: "deleteDomain",
        inputSchema: z.object({ domain: DomainPath }).strict(),
      },
      (input) => client.deleteDomain(input.domain)
    ),
    tool(
      {
        name: "generate_api_key",
        description: "Generates an API key for a SolarSystem user, regenerating it when one exists.",
        method: "GET",
        path: "/key/generate",
        operationId: "generateApiKey",
        inputSchema: CredentialsInput,
      },
      (input) => client.generateApiKey(input.username, input.password)
    ),
    tool(
      {
        name: "get_api_key",
        description: "Gets the API key for a SolarSystem user.",
        method: "GET",
        path: "/key/get",
        operationId: "getApiKey",
        inputSchema: CredentialsInput,
      },
      (input) => client.getApiKey(input.username, input.password)
    ),
    tool(
      {
        name: "list_pods",
        description: "Shows all pods on the account.",
        method: "GET",
        path: "/pods",
        operationId: "listPods",
        inputSchema: EmptyInput,
      },
      () => client.listPods()
    ),
    tool(
      {
        name: "get_pod",
        description: "Shows details of a specific pod.",
        method: "GET",
        path: "/pods/{podId}",
        operationId: "getPod",
        inputSchema: PodIdInput,
      },
      (input) => client.getPod(input.podId)
    ),
    tool(
      {
        name: "ping_pod",
        description: "Returns the ping response from a specific pod.",
        method: "GET",
        path: "/pods/{podId}/ping",
        operationId: "pingPod",
        inputSchema: PodIdInput,
      },
      (input) => client.pingPod(input.podId)
    ),
    tool(
      {
        name: "pod_action",
        description: "Performs reboot, shutdown or boot on a specific pod.",
        method: "GET",
        path: "/pods/{podId}/{action}",
        operationId: "podAction",
        inputSchema: PodActionInput,
      },
      (input) => client.podAction(input.podId, input.action)
    ),
    tool(
      {
        name: "list_monitors",
        description: "Shows all SolarRay monitors on the account.",
        method: "GET",
        path: "/solarray",
        operationId: "listMonitors",
        inputSchema: EmptyInput,
      },
      () => client.listMonitors()
    ),
    tool(
      {
        name: "list_critical_notifications",
        description: "Shows all critical SolarRay notifications.",
        method: "GET",
        path: "/solarray/critical",
        operationId: "listCriticalNotifications",
        inputSchema: EmptyInput,
      },
      () => client.listCriticalNotifications()
    ),
    tool(
      {
        name: "list_tickets",
        description: "Shows all support, billing and sales tickets.",
        method: "GET",
        path: "/tickets",
        operationId: "listTickets",
        inputSchema: EmptyInput,
      },
      () => client.listTickets()
    ),
    tool(
      {
        name: "open_ticket",
        description: "Opens a ticket with the desired department.",
        method: "POST",
        path: "/tickets/{department}/add",
        operationId: "openTicket",
        inputSchema: OpenTicketInput,
      },
      (input) =>
        client.openTicket(input.department, { subject: input.subject, contents: input.contents })
    ),
    tool(
      {
        name: "get_ticket",
        description: "Shows all information of a specific ticket.",
        method: "GET",
        path: "/tickets/{ticketId}",
        operationId: "getTicket",
        inputSchema: TicketIdInput,
      },
      (input) => client.getTicket(input.ticketId)
    ),
    tool(
      {
        name: "update_ticket",
        description: "Posts a reply to an existing ticket.",
        method: "POST",
        path: "/tickets/{ticketid}/update",
        operationId: "updateTicket",
        inputSchema: UpdateTicketInput,
      },
      (input) => client.updateTicket(input.ticketid, input.contents)
    ),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
