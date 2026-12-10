import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddRecipientAddressRequest,
  type ChangePasswordRequest,
  type ClientOptions,
  type CreateCustomCardRequest,
  type DeleteRecipientRequest,
  type DeleteTemplateRequest,
  type FilterableCardDetailsRequest,
  type ListCardsRequest,
  type LoginRequest,
  type LogoutRequest,
  type RegistrationRequest,
  type ResetPasswordRequest,
  type SingleStepOrderRequest,
  type TemplateCategoriesRequest,
  type TemplateDetailRequest,
  type TemplateListRequest,
  type TemplateRequest,
  type UidRequest,
  type UpdateRecipientRequest,
  type UpdateTemplateRequest,
  type UpdateUserAddressRequest,
  type UploadCustomLogoRequest,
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

/** Semantic MCP server exposing every operation of the Handwrytten API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-handwrytten.com-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const uid = z.string().min(1).describe("Authorized UID of the session");
const optionalUid = z
  .string()
  .min(1)
  .optional()
  .describe("Optional authorized UID of the session for user-specific results");

const loginSchema = z
  .object({
    login: z.string().min(1).describe("Email address of the account"),
    password: z.string().min(1).describe("Account password"),
  })
  .strict();

const changePasswordSchema = z
  .object({
    uid,
    old_password: z.string().min(1).describe("The existing password"),
    new_password: z.string().min(1).describe("The new password"),
  })
  .strict();

const logoutSchema = z.object({ uid }).strict();

const registerSchema = z
  .object({
    login: z.string().min(1).describe("Email address"),
    password: z.string().min(1).describe("Password"),
    fname: z.string().min(1).describe("First name"),
    lname: z.string().min(1).describe("Last name"),
    discount_code: z.string().min(1).optional().describe("Optional discount code"),
  })
  .strict();

const resetPasswordSchema = z
  .object({ login: z.string().min(1).describe("Email address of the user") })
  .strict();

const createCustomCardSchema = z
  .object({
    uid: optionalUid,
    card_id: z.number().int().optional().describe("Card template id to start from"),
    cover_id: z.number().int().optional().describe("Image id used as the card cover"),
    cover_size_percent: z.number().int().optional().describe("Scaling of the cover image"),
    footer_align: z.enum(["left", "center", "right"]).optional().describe("Footer alignment"),
    footer_font_id: z.number().int().optional().describe("Font id of the footer text"),
    footer_font_size: z.number().int().optional().describe("Font size of the footer text"),
    footer_text: z.string().optional().describe("Optional footer text"),
    header_align: z.enum(["left", "center", "right"]).optional().describe("Header alignment"),
    header_auto_size: z.boolean().optional().describe("Maximize the header to fill its area"),
    header_font_id: z.number().int().optional().describe("Font id of the header text"),
    header_font_size: z.number().int().optional().describe("Font size of the header text"),
    header_text: z.string().optional().describe("Header text when type is text"),
    logo_id: z.number().int().optional().describe("Logo id when type is logo"),
    logo_size_percent: z.number().int().optional().describe("Scaling of the logo"),
    name: z.string().min(1).optional().describe("Name of the new card"),
    type: z.enum(["logo", "text"]).optional().describe("Top of the back of the card"),
  })
  .strict();

const listCardsSchema = z
  .object({
    category_id: z.number().int().optional().describe("Optional category id filter"),
    uid: optionalUid,
  })
  .strict();

const uploadLogoFileSchema = z
  .union([z.string().min(1), z.instanceof(Blob)])
  .describe("Image file contents (Blob) or a local file path string");

const uploadCustomLogoSchema = z
  .object({
    file: uploadLogoFileSchema,
    type: z.enum(["cover", "header"]).describe("Where the image is used"),
    uid,
  })
  .strict();

const cardDetailsSchema = z
  .object({
    card_id: z.number().int().optional().describe("The card id to view"),
    uid: optionalUid,
  })
  .strict();

const singleStepOrderSchema = z
  .object({
    uid,
    card_id: z.number().int().describe("Card to send"),
    message: z.string().min(1).describe("Full message body, use \\n for new lines"),
    credit_card_id: z.number().int().optional().describe("Credit card id charged for the order"),
    denomination_id: z.number().int().optional().describe("Gift card denomination id"),
    font_label: z.string().min(1).optional().describe("Colloquial font name, e.g. 'Chill Charity'"),
    recipient_address1: z.string().optional(),
    recipient_address2: z.string().optional(),
    recipient_business_name: z.string().optional(),
    recipient_city: z.string().optional(),
    recipient_country: z.string().optional(),
    recipient_country_id: z.number().int().optional(),
    recipient_name: z.string().optional(),
    recipient_state: z.string().optional(),
    recipient_zip: z.string().optional(),
    sender_address1: z.string().optional(),
    sender_address2: z.string().optional(),
    sender_business_name: z.string().optional(),
    sender_city: z.string().optional(),
    sender_country: z.string().optional(),
    sender_country_id: z.number().int().optional(),
    sender_name: z.string().optional(),
    sender_state: z.string().optional(),
    sender_zip: z.string().optional(),
  })
  .strict();

const addressFields = {
  address1: z.string().optional().describe("First line of the address"),
  address2: z.string().optional().describe("Second line of the address"),
  business_name: z.string().optional().describe("Optional business name"),
  city: z.string().optional().describe("City of the address"),
  country: z.string().optional().describe("Country name of the address"),
  country_id: z.number().int().optional().describe("Country id of the address"),
  name: z.string().optional().describe("Name on the address"),
  state: z.string().optional().describe("Abbreviated state or province"),
  zip: z.string().optional().describe("Zip or postal code"),
};

const userAddressSchema = z.object({ uid: optionalUid }).strict();

const deleteRecipientSchema = z
  .object({
    uid,
    address_id: z.number().int().describe("Id of the address to delete"),
  })
  .strict();

const addRecipientSchema = z.object({ uid: optionalUid, ...addressFields }).strict();

const recipientsListSchema = z.object({ uid }).strict();

const updateAddressSchema = z
  .object({
    uid,
    address_id: z.number().int().describe("The address being updated"),
    ...addressFields,
  })
  .strict();

const updateRecipientSchema = z
  .object({
    uid,
    id: z.number().int().describe("Id of the address to update"),
    ...addressFields,
  })
  .strict();

const templateCategoriesSchema = z.object({ uid: optionalUid }).strict();

const createTemplateSchema = z
  .object({
    uid: optionalUid,
    name: z.string().min(1).optional().describe("Name of the template"),
    message: z.string().min(1).optional().describe("Message body of the template"),
  })
  .strict();

const deleteTemplateSchema = z
  .object({
    uid: optionalUid,
    template_id: z.number().int().describe("Id of the template to delete"),
  })
  .strict();

const templateListSchema = z
  .object({
    uid: optionalUid,
    category_id: z.number().int().optional().describe("Optional category filter"),
  })
  .strict();

const updateTemplateSchema = z
  .object({
    uid: optionalUid,
    template_id: z.number().int().describe("Id of the template to update"),
    name: z.string().min(1).optional().describe("New name of the template"),
    message: z.string().min(1).optional().describe("New message of the template"),
  })
  .strict();

const templateDetailSchema = z
  .object({
    uid: optionalUid,
    template_id: z.number().int().describe("Id of the template to view"),
  })
  .strict();

const noInputSchema = z.object({}).strict();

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

async function resolveUploadFile(file: string | Blob): Promise<Blob | string> {
  if (typeof file !== "string") {
    return file;
  }
  const { readFile } = await import("node:fs/promises");
  const bytes = await readFile(file);
  return new Blob([bytes]);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "login",
      description: "Logs in to an existing Handwrytten account and returns the session UID.",
      method: "POST",
      path: "/auth/authorization",
      operationId: "login",
      inputSchema: loginSchema,
      handler: (input) =>
        run(loginSchema, input, async (parsed) => client.login(parsed as LoginRequest)),
    },
    {
      name: "change_password",
      description: "Changes the password of the account owning the session UID.",
      method: "POST",
      path: "/auth/changePassword",
      operationId: "changePassword",
      inputSchema: changePasswordSchema,
      handler: (input) =>
        run(changePasswordSchema, input, async (parsed) =>
          client.changePassword(parsed as ChangePasswordRequest)
        ),
    },
    {
      name: "logout",
      description: "Logs out a session UID.",
      method: "POST",
      path: "/auth/logout",
      operationId: "logout",
      inputSchema: logoutSchema,
      handler: (input) =>
        run(logoutSchema, input, async (parsed) => client.logout(parsed as LogoutRequest)),
    },
    {
      name: "register",
      description: "Registers a new Handwrytten account.",
      method: "POST",
      path: "/auth/register",
      operationId: "register",
      inputSchema: registerSchema,
      handler: (input) =>
        run(registerSchema, input, async (parsed) => client.register(parsed as RegistrationRequest)),
    },
    {
      name: "reset_password_request",
      description: "Requests a password reset email for a user.",
      method: "POST",
      path: "/auth/resetPasswordRequest",
      operationId: "resetPasswordRequest",
      inputSchema: resetPasswordSchema,
      handler: (input) =>
        run(resetPasswordSchema, input, async (parsed) =>
          client.resetPasswordRequest(parsed as ResetPasswordRequest)
        ),
    },
    {
      name: "create_custom_card",
      description: "Creates a new custom card design in the account.",
      method: "POST",
      path: "/cards/createCustomCard",
      operationId: "CreateCustomCard",
      inputSchema: createCustomCardSchema,
      handler: (input) =>
        run(createCustomCardSchema, input, async (parsed) =>
          client.createCustomCard(parsed as CreateCustomCardRequest)
        ),
    },
    {
      name: "simple_list_cards",
      description: "Lists cards; includes user-specific cards when a UID header is configured.",
      method: "GET",
      path: "/cards/list",
      operationId: "simpleListCards",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, async () => client.simpleListCards()),
    },
    {
      name: "list_cards",
      description: "Lists cards with an optional category filter and optional session UID.",
      method: "POST",
      path: "/cards/list",
      operationId: "listCards",
      inputSchema: listCardsSchema,
      handler: (input) =>
        run(listCardsSchema, input, async (parsed) => client.listCards(parsed as ListCardsRequest)),
    },
    {
      name: "upload_custom_logo",
      description: "Uploads a logo or cover image used by custom cards (multipart/form-data).",
      method: "POST",
      path: "/cards/uploadCustomLogo",
      operationId: "uploadCustomLogo",
      inputSchema: uploadCustomLogoSchema,
      handler: (input) =>
        run(uploadCustomLogoSchema, input, async (parsed) => {
          const file = await resolveUploadFile(parsed.file);
          const body: UploadCustomLogoRequest = { file, type: parsed.type, uid: parsed.uid };
          return client.uploadCustomLogo(body);
        }),
    },
    {
      name: "filterable_card_details",
      description: "Provides full information on a specific card, optionally user-specific.",
      method: "POST",
      path: "/cards/view",
      operationId: "filterableCardDetails",
      inputSchema: cardDetailsSchema,
      handler: (input) =>
        run(cardDetailsSchema, input, async (parsed) =>
          client.filterableCardDetails(parsed as FilterableCardDetailsRequest)
        ),
    },
    {
      name: "list_countries",
      description: "Lists the countries Handwrytten can mail to, with ids and delivery costs.",
      method: "GET",
      path: "/countries/list",
      operationId: "getCountries",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, async () => client.getCountries()),
    },
    {
      name: "list_fonts",
      description: "Lists the handwriting styles available for use.",
      method: "GET",
      path: "/fonts/list",
      operationId: "fontsList",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, async () => client.fontsList()),
    },
    {
      name: "list_fonts_for_customizer",
      description: "Lists the fonts available to the card customizer.",
      method: "GET",
      path: "/fonts/listForCustomizer",
      operationId: "fontsListForCustomizer",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, async () => client.fontsListForCustomizer()),
    },
    {
      name: "get_gift_card_details",
      description: "Returns images, details and denominations of all gift cards.",
      method: "GET",
      path: "/giftCards/view",
      operationId: "getGiftCardDetails",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, async () => client.getGiftCardDetails()),
    },
    {
      name: "gift_card_details",
      description: "Returns images, details and denominations of all gift cards (POST form).",
      method: "POST",
      path: "/giftCards/view",
      operationId: "giftCardDetails",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, async () => client.giftCardDetails()),
    },
    {
      name: "single_step_order",
      description: "Sends an order in one step, optionally including a gift card.",
      method: "POST",
      path: "/orders/singleStepOrder",
      operationId: "singleStepOrder",
      inputSchema: singleStepOrderSchema,
      handler: (input) =>
        run(singleStepOrderSchema, input, async (parsed) =>
          client.singleStepOrder(parsed as SingleStepOrderRequest)
        ),
    },
    {
      name: "get_user_address",
      description: "Gets the user's return address information.",
      method: "POST",
      path: "/profile/address",
      operationId: "userAddress",
      inputSchema: userAddressSchema,
      handler: (input) =>
        run(userAddressSchema, input, async (parsed) => client.userAddress(parsed as UidRequest)),
    },
    {
      name: "delete_recipient",
      description: "Deletes an existing recipient address from the account.",
      method: "POST",
      path: "/profile/deleteRecipient",
      operationId: "deleteRecipient",
      inputSchema: deleteRecipientSchema,
      handler: (input) =>
        run(deleteRecipientSchema, input, async (parsed) =>
          client.deleteRecipient(parsed as DeleteRecipientRequest)
        ),
    },
    {
      name: "add_recipient_address",
      description: "Adds a new recipient address to the account.",
      method: "POST",
      path: "/profile/profileAddRecipient",
      operationId: "addRecipientAddress",
      inputSchema: addRecipientSchema,
      handler: (input) =>
        run(addRecipientSchema, input, async (parsed) =>
          client.addRecipientAddress(parsed as AddRecipientAddressRequest)
        ),
    },
    {
      name: "list_recipients",
      description: "Lists the addresses stored in the user's account.",
      method: "POST",
      path: "/profile/recipientsList",
      operationId: "recipientsList",
      inputSchema: recipientsListSchema,
      handler: (input) =>
        run(recipientsListSchema, input, async (parsed) => client.recipientsList(parsed as UidRequest)),
    },
    {
      name: "update_user_address",
      description: "Updates the user's return address information.",
      method: "POST",
      path: "/profile/updateAddress",
      operationId: "updateUserAddress",
      inputSchema: updateAddressSchema,
      handler: (input) =>
        run(updateAddressSchema, input, async (parsed) =>
          client.updateUserAddress(parsed as UpdateUserAddressRequest)
        ),
    },
    {
      name: "update_recipient",
      description: "Updates an existing recipient address.",
      method: "POST",
      path: "/profile/updateRecipient",
      operationId: "updateRecipient",
      inputSchema: updateRecipientSchema,
      handler: (input) =>
        run(updateRecipientSchema, input, async (parsed) =>
          client.updateRecipient(parsed as UpdateRecipientRequest)
        ),
    },
    {
      name: "get_template_categories",
      description: "Lists the common template categories available to all users.",
      method: "GET",
      path: "/templateCategories/list",
      operationId: "getTemplateCategories",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, async () => client.getTemplateCategories()),
    },
    {
      name: "get_template_categories_authorized",
      description: "Lists template categories including user-specific ones when a UID is given.",
      method: "POST",
      path: "/templateCategories/list",
      operationId: "getTemplateCategoriesAuthorized",
      inputSchema: templateCategoriesSchema,
      handler: (input) =>
        run(templateCategoriesSchema, input, async (parsed) =>
          client.getTemplateCategoriesAuthorized(parsed as TemplateCategoriesRequest)
        ),
    },
    {
      name: "create_template",
      description: "Creates a new message template in the user's account.",
      method: "POST",
      path: "/templates/create",
      operationId: "createTemplate",
      inputSchema: createTemplateSchema,
      handler: (input) =>
        run(createTemplateSchema, input, async (parsed) =>
          client.createTemplate(parsed as TemplateRequest)
        ),
    },
    {
      name: "delete_template",
      description: "Deletes a message template from the user's account.",
      method: "POST",
      path: "/templates/delete",
      operationId: "deleteTemplate",
      inputSchema: deleteTemplateSchema,
      handler: (input) =>
        run(deleteTemplateSchema, input, async (parsed) =>
          client.deleteTemplate(parsed as DeleteTemplateRequest)
        ),
    },
    {
      name: "list_templates",
      description: "Lists the common message templates available to all users.",
      method: "GET",
      path: "/templates/list",
      operationId: "getTemplates",
      inputSchema: noInputSchema,
      handler: (input) => run(noInputSchema, input, async () => client.getTemplates()),
    },
    {
      name: "list_templates_authorized",
      description: "Lists templates including user-specific ones, optionally by category.",
      method: "POST",
      path: "/templates/list",
      operationId: "getTemplatessAuthorized",
      inputSchema: templateListSchema,
      handler: (input) =>
        run(templateListSchema, input, async (parsed) =>
          client.getTemplatessAuthorized(parsed as TemplateListRequest)
        ),
    },
    {
      name: "update_template",
      description: "Updates an existing message template in the user's account.",
      method: "POST",
      path: "/templates/update",
      operationId: "updateTemplate",
      inputSchema: updateTemplateSchema,
      handler: (input) =>
        run(updateTemplateSchema, input, async (parsed) =>
          client.updateTemplate(parsed as UpdateTemplateRequest)
        ),
    },
    {
      name: "get_template_detail",
      description: "Returns all details of a single message template.",
      method: "POST",
      path: "/templates/view",
      operationId: "getTemplateDetail",
      inputSchema: templateDetailSchema,
      handler: (input) =>
        run(templateDetailSchema, input, async (parsed) =>
          client.getTemplateDetail(parsed as TemplateDetailRequest)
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

export type { ClientOptions };
