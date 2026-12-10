import { z } from "zod";
import { MailscriptClient, type ClientOptions, type RequestOptions } from "./client.js";

const id = (what: string) => z.string().min(1).describe(`ID of ${what}`);

const ActionConfigSchema = z
  .object({
    type: z.string().optional(),
    subject: z.string().optional(),
    text: z.string().optional(),
    html: z.string().optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    key: z.string().optional(),
    forward: z.string().optional(),
    alias: z.string().optional(),
    number: z.string().optional(),
    url: z.string().optional(),
    body: z.string().optional(),
    daemon: z.string().optional(),
    opts: z
      .object({
        method: z.enum(["POST", "GET", "DELETE"]),
        headers: z.record(z.string()),
      })
      .strict()
      .optional(),
  })
  .strict();

const AddActionBody = z
  .object({
    name: z.string().min(1).describe("Human readable action name."),
    type: z.enum(["mailscript-email", "sms", "webhook", "daemon"]).optional().describe("Action kind."),
    config: ActionConfigSchema.optional().describe("Action specific configuration."),
    list: z.array(z.string()).optional().describe("Addresses used by a combine action."),
  })
  .strict();

const AddTriggerCriteria = z
  .object({
    domain: z.string().optional(),
    from: z.string().optional(),
    hasAttachments: z.boolean().optional(),
    hasTheWords: z.string().optional(),
    sentTo: z.string().optional(),
    subjectContains: z.string().optional(),
    and: z.array(z.string()).optional(),
    or: z.array(z.string()).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "criteria must not be empty");

const AddTriggerBody = z
  .object({
    name: z.string().min(1).describe("Trigger name."),
    criteria: AddTriggerCriteria,
  })
  .strict();

const AddWorkflowBody = z
  .object({
    name: z.string().min(1),
    input: z.string().min(1),
    action: z.string().min(1),
    active: z.boolean().optional(),
    trigger: z.string().optional(),
  })
  .strict();

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolDef<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: S;
  request: (input: z.infer<S>) => RequestOptions;
}

/**
 * Builds the full semantic MCP tool surface for the Mailscript API.
 * Every tool validates its input with a strict Zod schema and executes the
 * matching SDK request through the supplied client.
 */
export function createTools(options: ClientOptions = {}): McpTool[] {
  const client = new MailscriptClient(options);

  const tool = <S extends z.ZodTypeAny>(def: ToolDef<S>): McpTool => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: async (raw: unknown): Promise<unknown> => {
      const input = def.inputSchema.parse(raw);
      return client.dispatch(def.method, def.path, def.request(input));
    },
  });

  const empty = z.object({}).strict();

  return [
    tool({
      name: "list_actions",
      description: "List every action configured for the authenticated Mailscript user.",
      method: "GET",
      path: "/actions",
      operationId: "getAllActions",
      inputSchema: empty,
      request: () => ({}),
    }),
    tool({
      name: "create_action",
      description: "Create a Mailscript action such as send, forward, reply, webhook, sms, daemon or alias.",
      method: "POST",
      path: "/actions",
      operationId: "addAction",
      inputSchema: AddActionBody,
      request: (input) => ({ body: input }),
    }),
    tool({
      name: "delete_action",
      description: "Delete a Mailscript action by its identifier.",
      method: "DELETE",
      path: "/actions/{action}",
      operationId: "deleteAction",
      inputSchema: z.object({ action: id("the action") }).strict(),
      request: (input) => ({ pathParams: { action: input.action } }),
    }),
    tool({
      name: "update_action",
      description: "Replace the configuration of an existing Mailscript action.",
      method: "PUT",
      path: "/actions/{action}",
      operationId: "updateAction",
      inputSchema: AddActionBody.extend({ action: id("the action") }).strict(),
      request: ({ action, ...body }) => ({ pathParams: { action }, body }),
    }),
    tool({
      name: "list_addresses",
      description: "List every Mailscript address the authenticated user has access to.",
      method: "GET",
      path: "/addresses",
      operationId: "getAllAddresses",
      inputSchema: empty,
      request: () => ({}),
    }),
    tool({
      name: "claim_address",
      description: "Claim a new Mailscript address for the authenticated user.",
      method: "POST",
      path: "/addresses",
      operationId: "addAddress",
      inputSchema: z.object({ address: z.string().min(1).describe("Address to claim.") }).strict(),
      request: (input) => ({ body: input }),
    }),
    tool({
      name: "delete_address",
      description: "Delete a Mailscript address and everything attached to it.",
      method: "DELETE",
      path: "/addresses/{address}",
      operationId: "deleteAddress",
      inputSchema: z.object({ address: id("the address") }).strict(),
      request: (input) => ({ pathParams: { address: input.address } }),
    }),
    tool({
      name: "list_address_keys",
      description: "List the API keys issued for one Mailscript address.",
      method: "GET",
      path: "/addresses/{address}/keys",
      operationId: "getAllKeys",
      inputSchema: z.object({ address: id("the address") }).strict(),
      request: (input) => ({ pathParams: { address: input.address } }),
    }),
    tool({
      name: "create_address_key",
      description: "Issue a read and/or write API key for a Mailscript address.",
      method: "POST",
      path: "/addresses/{address}/keys",
      operationId: "addKey",
      inputSchema: z
        .object({
          address: id("the address"),
          name: z.string().min(1).describe("Key name."),
          read: z.boolean().describe("Grant read access."),
          write: z.boolean().describe("Grant write access."),
        })
        .strict(),
      request: ({ address, ...body }) => ({ pathParams: { address }, body }),
    }),
    tool({
      name: "delete_address_key",
      description: "Revoke one API key from a Mailscript address.",
      method: "DELETE",
      path: "/addresses/{address}/keys/{key}",
      operationId: "deleteKey",
      inputSchema: z.object({ address: id("the address"), key: id("the key") }).strict(),
      request: (input) => ({ pathParams: { address: input.address, key: input.key } }),
    }),
    tool({
      name: "get_address_key",
      description: "Read the metadata of a single Mailscript address key.",
      method: "GET",
      path: "/addresses/{address}/keys/{key}",
      operationId: "getKey",
      inputSchema: z.object({ address: id("the address"), key: id("the key") }).strict(),
      request: (input) => ({ pathParams: { address: input.address, key: input.key } }),
    }),
    tool({
      name: "update_address_key",
      description: "Update the name and permissions of a Mailscript address key.",
      method: "PUT",
      path: "/addresses/{address}/keys/{key}",
      operationId: "updateKey",
      inputSchema: z
        .object({
          address: id("the address"),
          key: id("the key"),
          name: z.string().min(1),
          read: z.boolean(),
          write: z.boolean(),
        })
        .strict(),
      request: ({ address, key, ...body }) => ({ pathParams: { address, key }, body }),
    }),
    tool({
      name: "get_daemon_token",
      description: "Get a short lived token for opening a Mailscript daemon connection.",
      method: "GET",
      path: "/daemons/{daemon}/token",
      operationId: "getDaemonToken",
      inputSchema: z.object({ daemon: id("the daemon") }).strict(),
      request: (input) => ({ pathParams: { daemon: input.daemon } }),
    }),
    tool({
      name: "list_domains",
      description: "List every domain the authenticated user has access to.",
      method: "GET",
      path: "/domains",
      operationId: "getAllDomains",
      inputSchema: empty,
      request: () => ({}),
    }),
    tool({
      name: "claim_domain",
      description: "Claim a new domain and receive the DNS records required for verification.",
      method: "POST",
      path: "/domains",
      operationId: "addDomain",
      inputSchema: z.object({ domain: z.string().min(1).describe("Domain to claim.") }).strict(),
      request: (input) => ({ body: input }),
    }),
    tool({
      name: "get_domain_verification",
      description: "Read the DNS verification records for a claimed domain.",
      method: "GET",
      path: "/domains/verify/{domain}",
      operationId: "getDomainVerify",
      inputSchema: z.object({ domain: id("the domain") }).strict(),
      request: (input) => ({ pathParams: { domain: input.domain } }),
    }),
    tool({
      name: "check_domain_verification",
      description: "Check whether the DNS records of a claimed domain are correct.",
      method: "POST",
      path: "/domains/verify/{domain}",
      operationId: "CheckDomainVerify",
      inputSchema: z.object({ domain: id("the domain") }).strict(),
      request: (input) => ({ pathParams: { domain: input.domain } }),
    }),
    tool({
      name: "remove_domain",
      description: "Remove a domain from the authenticated user's account.",
      method: "DELETE",
      path: "/domains/{domain}",
      operationId: "removeDomainVerify",
      inputSchema: z.object({ domain: id("the domain") }).strict(),
      request: (input) => ({ pathParams: { domain: input.domain } }),
    }),
    tool({
      name: "list_inputs",
      description: "List every Mailscript input the user has access to, optionally filtered by name.",
      method: "GET",
      path: "/inputs",
      operationId: "getAllInputs",
      inputSchema: z.object({ name: z.string().min(1).optional().describe("Filter by input name.") }).strict(),
      request: (input) => ({ query: { name: input.name } }),
    }),
    tool({
      name: "list_integrations",
      description: "List every integration configured for the authenticated user.",
      method: "GET",
      path: "/integrations",
      operationId: "getAllIntegrations",
      inputSchema: empty,
      request: () => ({}),
    }),
    tool({
      name: "delete_integration",
      description: "Delete one integration from the authenticated user's account.",
      method: "DELETE",
      path: "/integrations/{integration}",
      operationId: "deleteIntegration",
      inputSchema: z.object({ integration: id("the integration") }).strict(),
      request: (input) => ({ pathParams: { integration: input.integration } }),
    }),
    tool({
      name: "send_email",
      description: "Send an email from a verified Mailscript address.",
      method: "POST",
      path: "/send",
      operationId: "send",
      inputSchema: z
        .object({
          to: z.string().min(1),
          from: z.string().min(1),
          subject: z.string().min(1),
          text: z.string().optional(),
          html: z.string().optional(),
        })
        .strict(),
      request: (input) => ({ body: input }),
    }),
    tool({
      name: "list_triggers",
      description: "List every trigger the authenticated user has access to.",
      method: "GET",
      path: "/triggers",
      operationId: "getAllTriggers",
      inputSchema: empty,
      request: () => ({}),
    }),
    tool({
      name: "create_trigger",
      description: "Set up a trigger that matches incoming mail with criteria or boolean operands.",
      method: "POST",
      path: "/triggers",
      operationId: "addTrigger",
      inputSchema: AddTriggerBody,
      request: (input) => ({ body: input }),
    }),
    tool({
      name: "delete_trigger",
      description: "Delete a trigger by its identifier.",
      method: "DELETE",
      path: "/triggers/{trigger}",
      operationId: "deleteTrigger",
      inputSchema: z.object({ trigger: id("the trigger") }).strict(),
      request: (input) => ({ pathParams: { trigger: input.trigger } }),
    }),
    tool({
      name: "update_trigger",
      description: "Update the name and criteria of an existing trigger.",
      method: "PUT",
      path: "/triggers/{trigger}",
      operationId: "updateTrigger",
      inputSchema: AddTriggerBody.extend({ trigger: id("the trigger") }).strict(),
      request: ({ trigger, ...body }) => ({ pathParams: { trigger }, body }),
    }),
    tool({
      name: "get_authenticated_user",
      description: "Get the profile of the authenticated Mailscript user.",
      method: "GET",
      path: "/user",
      operationId: "getAuthenticatedUser",
      inputSchema: empty,
      request: () => ({}),
    }),
    tool({
      name: "update_user",
      description: "Update the display name of the authenticated Mailscript user.",
      method: "PUT",
      path: "/user",
      operationId: "updateUser",
      inputSchema: z.object({ displayName: z.string().min(1) }).strict(),
      request: (input) => ({ body: input }),
    }),
    tool({
      name: "list_verifications",
      description: "List every email and sms verification of the authenticated user.",
      method: "GET",
      path: "/verifications",
      operationId: "getAllVerifications",
      inputSchema: empty,
      request: () => ({}),
    }),
    tool({
      name: "start_verification",
      description: "Start the verification process for an external email address or sms number.",
      method: "POST",
      path: "/verifications",
      operationId: "addVerification",
      inputSchema: z
        .object({
          type: z.enum(["email", "sms"]),
          email: z.string().min(1).optional(),
          sms: z.string().min(1).optional(),
        })
        .strict()
        .refine(
          (value) => (value.type === "email" ? Boolean(value.email) : Boolean(value.sms)),
          "email is required for type email and sms is required for type sms"
        ),
      request: ({ type, email, sms }) => ({
        body: type === "email" ? { type, email } : { type, sms },
      }),
    }),
    tool({
      name: "verify_code",
      description: "Verify an email address or sms number with the code that was sent to it.",
      method: "POST",
      path: "/verifications/{verification}/verify",
      operationId: "verify",
      inputSchema: z
        .object({
          verification: id("the verification"),
          code: z.string().min(1).describe("Verification code."),
          email: z.string().min(1).optional(),
          sms: z.string().min(1).optional(),
        })
        .strict()
        .refine((value) => Boolean(value.email) || Boolean(value.sms), "email or sms is required"),
      request: ({ verification, code, email, sms }) => ({
        pathParams: { verification },
        body: email ? { email, code } : { sms, code },
      }),
    }),
    tool({
      name: "list_workflows",
      description: "List every workflow the authenticated user has access to.",
      method: "GET",
      path: "/workflows",
      operationId: "getAllWorkflows",
      inputSchema: empty,
      request: () => ({}),
    }),
    tool({
      name: "create_workflow",
      description: "Wire an input, a trigger and an action together into a workflow.",
      method: "POST",
      path: "/workflows",
      operationId: "addWorkflow",
      inputSchema: AddWorkflowBody,
      request: (input) => ({ body: input }),
    }),
    tool({
      name: "set_workflow_property",
      description: "Set one or more properties on an existing workflow.",
      method: "POST",
      path: "/workflows/set",
      operationId: "setWorkflow",
      inputSchema: z
        .object({
          id: z.string().min(1).optional().describe("Workflow identifier."),
          pairs: z
            .array(z.object({ key: z.string().min(1), value: z.string() }).strict())
            .optional()
            .describe("Key/value pairs to apply."),
        })
        .strict(),
      request: (input) => ({ body: input }),
    }),
    tool({
      name: "delete_workflow",
      description: "Delete a workflow by its identifier.",
      method: "DELETE",
      path: "/workflows/{workflow}",
      operationId: "deleteWorkflow",
      inputSchema: z.object({ workflow: id("the workflow") }).strict(),
      request: (input) => ({ pathParams: { workflow: input.workflow } }),
    }),
    tool({
      name: "update_workflow",
      description: "Update the name, input, action, trigger or active flag of a workflow.",
      method: "PUT",
      path: "/workflows/{workflow}",
      operationId: "updateWorkflow",
      inputSchema: AddWorkflowBody.extend({ workflow: id("the workflow") }).strict(),
      request: ({ workflow, ...body }) => ({ pathParams: { workflow }, body }),
    }),
    tool({
      name: "list_workspaces",
      description: "List every Mailscript workspace the authenticated user has access to.",
      method: "GET",
      path: "/workspaces",
      operationId: "getAllWorkspaces",
      inputSchema: empty,
      request: () => ({}),
    }),
    tool({
      name: "claim_workspace",
      description: "Claim a Mailscript workspace; an attendant address is created as well.",
      method: "POST",
      path: "/workspaces",
      operationId: "addWorkspace",
      inputSchema: z.object({ workspace: z.string().min(1).describe("Workspace name.") }).strict(),
      request: (input) => ({ body: input }),
    }),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
