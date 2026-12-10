/**
 * Semantic MCP server for the Google Cloud Essential Contacts API (v1).
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link EssentialContactsClient}.
 */
import { z } from "zod";
import {
  EssentialContactsClient,
  type ClientConfig,
  type Contact,
  type Empty,
  type NotificationCategory,
  type SendTestMessageRequest,
} from "./client.js";

const notificationCategoryValues = [
  "NOTIFICATION_CATEGORY_UNSPECIFIED",
  "ALL",
  "SUSPENSION",
  "SECURITY",
  "TECHNICAL",
  "BILLING",
  "LEGAL",
  "PRODUCT_UPDATES",
  "TECHNICAL_INCIDENTS",
] as const;

const notificationCategory = z.enum(notificationCategoryValues);
const validationState = z.enum(["VALIDATION_STATE_UNSPECIFIED", "VALID", "INVALID"]);

const resourceName = (label: string) =>
  z
    .string()
    .min(1)
    .regex(/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_.:-]+)*$/)
    .describe(label);

const standardShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier, at most 40 characters."),
  upload_protocol: z.string().optional().describe("Upload protocol for media, e.g. 'raw'."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media, e.g. 'media'."),
};

const contactSchema = z
  .object({
    email: z.string().min(1).describe("Required. Email address that receives notifications."),
    languageTag: z.string().min(1).describe("Required. Preferred ISO 639-1 language code for notifications."),
    name: z.string().optional().describe("Output only. Identifier of the contact."),
    notificationCategorySubscriptions: z
      .array(notificationCategory)
      .describe("Required. Notification categories the contact subscribes to."),
    validateTime: z.string().optional().describe("Last time the validation state was updated."),
    validationState: validationState.optional().describe("Validity of the contact."),
  })
  .strict();

const contactPatchSchema = z
  .object({
    email: z.string().min(1).optional().describe("Email address; cannot be changed by an update."),
    languageTag: z.string().min(1).optional().describe("Preferred ISO 639-1 language code."),
    name: z.string().optional().describe("Output only. Identifier of the contact."),
    notificationCategorySubscriptions: z.array(notificationCategory).optional(),
    validateTime: z.string().optional().describe("Last time the validation state was updated."),
    validationState: validationState.optional().describe("Validity of the contact."),
  })
  .strict();

const sendTestMessageSchema = z
  .object({
    contacts: z
      .array(z.string().min(1))
      .describe("Required. Names of the contacts that receive the test message."),
    notificationCategory: notificationCategory
      .optional()
      .describe("Required. Notification category the test message is sent for."),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: EssentialContactsClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

type StandardInput = { [K in keyof typeof standardShape]?: z.infer<(typeof standardShape)[K]> };

interface ListInput extends StandardInput {
  readonly parent: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

interface ComputeInput extends ListInput {
  readonly notificationCategories?: NotificationCategory[];
}

interface NameInput extends StandardInput {
  readonly name: string;
}

interface UpdateInput extends NameInput {
  readonly contact: Contact;
  readonly updateMask?: string;
}

interface CreateInput extends StandardInput {
  readonly parent: string;
  readonly contact: Contact;
}

interface SendTestMessageInput extends StandardInput {
  readonly resource: string;
  readonly request: SendTestMessageRequest;
}

function standardQuery(input: StandardInput): StandardInput {
  const query: { [key: string]: string | number | boolean | undefined } = {};
  for (const key of Object.keys(standardShape) as Array<keyof typeof standardShape>) {
    const value = input[key];
    if (value !== undefined) query[key] = value;
  }
  return query;
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "essentialcontacts_deleteContact",
    description: "Deletes a contact.",
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "essentialcontacts.projects.contacts.delete",
    inputSchema: z
      .object({
        name: resourceName(
          "Required. Contact name, e.g. projects/{project_id}/contacts/{contact_id}."
        ),
        ...standardShape,
      })
      .strict(),
    handler: (input: NameInput, { client }) => client.deleteContact(input.name, standardQuery(input)),
  }),
  defineTool({
    name: "essentialcontacts_getContact",
    description: "Gets a single contact.",
    method: "GET",
    path: "/v1/{name}",
    operationId: "essentialcontacts.projects.contacts.get",
    inputSchema: z
      .object({
        name: resourceName(
          "Required. Contact name, e.g. organizations/{organization_id}/contacts/{contact_id}."
        ),
        ...standardShape,
      })
      .strict(),
    handler: (input: NameInput, { client }) => client.getContact(input.name, standardQuery(input)),
  }),
  defineTool({
    name: "essentialcontacts_updateContact",
    description: "Updates a contact. Note: a contact's email address cannot be changed.",
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "essentialcontacts.projects.contacts.patch",
    inputSchema: z
      .object({
        name: resourceName("Output only. Identifier of the contact, e.g. projects/1/contacts/2."),
        contact: contactPatchSchema.describe("Contact fields to write to the resource."),
        updateMask: z
          .string()
          .optional()
          .describe("Optional. Field mask applied to the resource, e.g. 'languageTag,email'."),
        ...standardShape,
      })
      .strict(),
    handler: (input: UpdateInput, { client }) =>
      client.updateContact(input.name, input.contact, { ...standardQuery(input), updateMask: input.updateMask }),
  }),
  defineTool({
    name: "essentialcontacts_listContacts",
    description: "Lists the contacts that have been set on a resource.",
    method: "GET",
    path: "/v1/{parent}/contacts",
    operationId: "essentialcontacts.projects.contacts.list",
    inputSchema: z
      .object({
        parent: resourceName(
          "Required. Parent resource, e.g. organizations/{organization_id}, folders/{folder_id} or projects/{project_id}."
        ),
        pageSize: z
          .number()
          .int()
          .optional()
          .describe("Optional. Maximum number of results to return; defaults to 100."),
        pageToken: z
          .string()
          .optional()
          .describe("Optional. next_page_token from a previous response."),
        ...standardShape,
      })
      .strict(),
    handler: (input: ListInput, { client }) =>
      client.listContacts(input.parent, {
        ...standardQuery(input),
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "essentialcontacts_createContact",
    description: "Adds a new contact for a resource.",
    method: "POST",
    path: "/v1/{parent}/contacts",
    operationId: "essentialcontacts.projects.contacts.create",
    inputSchema: z
      .object({
        parent: resourceName(
          "Required. Resource to save the contact for, e.g. projects/{project_id}."
        ),
        contact: contactSchema.describe("Contact to create."),
        ...standardShape,
      })
      .strict(),
    handler: (input: CreateInput, { client }) =>
      client.createContact(input.parent, input.contact, standardQuery(input)),
  }),
  defineTool({
    name: "essentialcontacts_computeContacts",
    description:
      "Lists all contacts for the resource subscribed to the specified notification categories, including inherited contacts.",
    method: "GET",
    path: "/v1/{parent}/contacts:compute",
    operationId: "essentialcontacts.projects.contacts.compute",
    inputSchema: z
      .object({
        parent: resourceName("Required. Resource to compute contacts for."),
        notificationCategories: z
          .array(notificationCategory)
          .optional()
          .describe("Notification categories to compute contacts for; ALL matches every category."),
        pageSize: z.number().int().optional().describe("Optional. Maximum number of results to return."),
        pageToken: z.string().optional().describe("Optional. next_page_token from a previous response."),
        ...standardShape,
      })
      .strict(),
    handler: (input: ComputeInput, { client }) =>
      client.computeContacts(input.parent, {
        ...standardQuery(input),
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        notificationCategories: input.notificationCategories,
      }),
  }),
  defineTool({
    name: "essentialcontacts_sendTestMessage",
    description: "Sends a test message to contacts to verify they are configured correctly.",
    method: "POST",
    path: "/v1/{resource}/contacts:sendTestMessage",
    operationId: "essentialcontacts.projects.contacts.sendTestMessage",
    inputSchema: z
      .object({
        resource: resourceName("Required. Resource to send the test message for."),
        request: sendTestMessageSchema.describe("Test message payload."),
        ...standardShape,
      })
      .strict(),
    handler: (input: SendTestMessageInput, { client }) =>
      client.sendTestMessage(input.resource, input.request, standardQuery(input)),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new EssentialContactsClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

export type { Contact, Empty };
