/**
 * Semantic MCP server for the PocketSmith API v2.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link PocketSmithClient}.
 */
import { z } from "zod";
import {
  PocketSmithClient,
  type AccountType,
  type BudgetQuery,
  type BudgetSummaryQuery,
  type ClientConfig,
  type EventBehaviour,
  type RefundBehaviour,
  type RepeatType,
  type TransactionQuery,
  type TrendAnalysisQuery,
} from "./client.js";

const idSchema = z.number().int().positive().describe("The unique numeric identifier of the resource.");
const stringIdSchema = z.string().min(1).describe("The unique identifier of the resource.");
const commaSeparatedIds = z
  .string()
  .min(1)
  .describe("A comma-separated list of resource IDs, e.g. '42,43'.");

const transactionQueryShape = {
  start_date: z.string().optional().describe("Limit to transactions on or after this date (YYYY-MM-DD)."),
  end_date: z.string().optional().describe("Limit to transactions on or before this date (YYYY-MM-DD)."),
  updated_since: z.string().optional().describe("Limit to transactions updated since an ISO 8601 timestamp."),
  uncategorised: z.number().int().optional().describe("Limit to uncategorised transactions."),
  type: z.enum(["debit", "credit"]).optional().describe("Limit to transactions of this type."),
  needs_review: z.number().int().optional().describe("Limit to transactions that need to be reviewed."),
  search: z.string().optional().describe("Limit to transactions matching a keyword search string."),
  page: z.number().int().positive().optional().describe("Choose a particular page of the results."),
};

const accountTypeSchema = z
  .enum([
    "bank",
    "credits",
    "cash",
    "loans",
    "mortgage",
    "stocks",
    "vehicle",
    "property",
    "insurance",
    "other_asset",
    "other_liability",
  ])
  .describe("The type of the account.");

const refundBehaviourSchema = z
  .enum(["debits_are_deductions", "credits_are_refunds"])
  .nullable()
  .describe("The refund behaviour of the category.");

const repeatTypeSchema = z
  .enum(["once", "daily", "weekly", "fortnightly", "monthly", "yearly", "each weekday"])
  .describe("The repeat type of the event.");

const eventBehaviourSchema = z
  .enum(["one", "forward", "all"])
  .describe("Whether the delete applies only to this event, forward from it, or to the whole series.");

const accountUpdateSchema = z
  .object({
    currency_code: z.string().optional().describe("A new currency code for the account."),
    is_net_worth: z.boolean().optional().describe("Whether the account is a net worth account."),
    title: z.string().optional().describe("A new title for the account."),
    type: accountTypeSchema.optional(),
  })
  .strict();

const accountCreateSchema = z
  .object({
    currency_code: z.string().min(1).describe("A currency code for the account."),
    institution_id: z.number().int().positive().describe("The ID of the institution to create this account in."),
    title: z.string().min(1).describe("A title for the account."),
    type: accountTypeSchema,
  })
  .strict();

const attachmentUpdateSchema = z
  .object({
    title: z.string().optional().describe("The new title of the attachment."),
  })
  .strict();

const attachmentCreateSchema = z
  .object({
    file_data: z.string().optional().describe("The base64-encoded contents of the source file."),
    file_name: z.string().optional().describe("The file name of the attachment."),
    title: z.string().optional().describe("The title of the attachment."),
  })
  .strict();

const attachmentAssignSchema = z
  .object({
    attachment_id: z.number().int().positive().optional().describe("The unique identifier of the attachment."),
  })
  .strict();

const categoryUpdateSchema = z
  .object({
    colour: z.string().optional().describe("A new CSS-style hex colour for the category."),
    is_bill: z.boolean().optional().describe("Set the category as a bill category."),
    is_transfer: z.boolean().optional().describe("Set the category as a transfer category."),
    parent_id: z.number().int().optional().describe("The identifier of a parent category."),
    refund_behaviour: refundBehaviourSchema.optional(),
    roll_up: z.boolean().optional().describe("Set the category to be rolled up into its parent category."),
    title: z.string().optional().describe("A new title for the category."),
  })
  .strict();

const categoryCreateSchema = z
  .object({
    title: z.string().min(1).describe("A title for the category."),
    colour: z.string().optional().describe("A CSS-style hex colour for the category."),
    is_bill: z.boolean().optional().describe("Set the category as a bill category."),
    is_transfer: z.boolean().optional().describe("Set the category as a transfer category."),
    parent_id: z.number().int().optional().describe("The identifier of a parent category."),
    refund_behaviour: refundBehaviourSchema.optional(),
    roll_up: z.boolean().optional().describe("Set the category to be rolled up into its parent category."),
  })
  .strict();

const categoryRuleCreateSchema = z
  .object({
    category_id: z.number().int().positive().optional().describe("The identifier of the category to allocate."),
    payee_matches: z.string().min(1).describe("The keyword/s to match the transaction payees."),
    apply_to_all: z.boolean().optional().describe("Apply the created category rule to all transactions."),
    apply_to_uncategorised: z
      .boolean()
      .optional()
      .describe("Apply the created category rule to all uncategorised transactions."),
  })
  .strict();

const eventUpdateSchema = z
  .object({
    behaviour: eventBehaviourSchema,
    amount: z.number().optional().describe("The amount of the event."),
    note: z.string().optional().describe("A note for the event."),
    repeat_interval: z.number().int().optional().describe("The repeat interval of the event."),
    repeat_type: repeatTypeSchema.optional(),
  })
  .strict();

const scenarioEventCreateSchema = z
  .object({
    amount: z.number().describe("The amount of the event."),
    category_id: z.number().int().positive().describe("The identifier of the category for the event."),
    date: z.string().min(1).describe("The starting date of the event (YYYY-MM-DD)."),
    repeat_type: repeatTypeSchema,
    note: z.string().optional().describe("A note for the event."),
    repeat_interval: z.number().int().optional().describe("The repeat interval of the event."),
  })
  .strict();

const institutionUpdateSchema = z
  .object({
    currency_code: z.string().optional().describe("A new currency code for the institution."),
    title: z.string().optional().describe("A new title for the institution."),
  })
  .strict();

const institutionCreateSchema = z
  .object({
    currency_code: z.string().min(1).describe("A currency code for the institution."),
    title: z.string().min(1).describe("A title for the institution."),
  })
  .strict();

const transactionAccountUpdateSchema = z
  .object({
    institution_id: z.number().int().positive().optional().describe("The identifier of a new institution."),
    starting_balance: z.number().optional().describe("The starting balance amount."),
    starting_balance_date: z.string().optional().describe("The starting balance date (YYYY-MM-DD)."),
  })
  .strict();

const transactionCreateSchema = z
  .object({
    amount: z.number().describe("The amount of the transaction."),
    date: z.string().min(1).describe("The date when the transaction occurred (YYYY-MM-DD)."),
    payee: z.string().min(1).describe("The payee/merchant of the transaction."),
    category_id: z.number().int().positive().optional().describe("The identifier of a category."),
    cheque_number: z.string().optional().describe("A cheque number for the transaction."),
    is_transfer: z.boolean().optional().describe("Whether the transaction is a transfer."),
    labels: z.string().optional().describe("A set of comma-separated labels."),
    memo: z.string().optional().describe("A memo for the transaction."),
    needs_review: z.boolean().optional().describe("Whether the transaction needs to be reviewed."),
    note: z.string().optional().describe("A note for the transaction."),
  })
  .strict();

const transactionUpdateSchema = z
  .object({
    amount: z.number().optional().describe("A new amount for the transaction."),
    category_id: z.number().int().positive().optional().describe("The identifier of a new category."),
    cheque_number: z.string().optional().describe("A new cheque number."),
    date: z.string().optional().describe("A new date for the transaction (YYYY-MM-DD)."),
    is_transfer: z.boolean().optional().describe("Whether the transaction is a transfer."),
    labels: z.string().optional().describe("A new comma-separated set of labels."),
    memo: z.string().optional().describe("A new memo for the transaction."),
    needs_review: z.boolean().optional().describe("Whether the transaction needs to be reviewed."),
    note: z.string().optional().describe("A new note for the transaction."),
    payee: z.string().optional().describe("A new payee for the transaction."),
  })
  .strict();

const userUpdateSchema = z
  .object({
    always_show_base_currency: z.boolean().optional().describe("Show all monetary values in the base currency."),
    base_currency_code: z.string().optional().describe("A new base currency code for the user."),
    beta_user: z.boolean().optional().describe("Whether the user is a beta user."),
    email: z.string().optional().describe("A new email address for the user."),
    name: z.string().optional().describe("A new name for the user."),
    time_zone: z.string().optional().describe("A new time zone for the user."),
    week_start_day: z.number().int().min(0).max(6).optional().describe("The day of the week calendars start on."),
  })
  .strict();

const budgetSummaryShape = {
  period: z.enum(["weeks", "months", "years", "event"]).describe("The period to analyse in."),
  interval: z.number().int().positive().describe("The period interval."),
  start_date: z.string().min(1).describe("The date to start analysing from (YYYY-MM-DD)."),
  end_date: z.string().min(1).describe("The date to stop analysing at (YYYY-MM-DD)."),
};

const eventRangeShape = {
  start_date: z.string().min(1).describe("Return entries from and including this date (YYYY-MM-DD)."),
  end_date: z.string().min(1).describe("Return entries until and including this date (YYYY-MM-DD)."),
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PocketSmithClient;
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

interface IdInput {
  readonly id: number;
}

interface StringIdInput {
  readonly id: string;
}

interface EmptyInput {
  readonly [key: string]: never;
}

const emptySchema = z.object({}).strict() as z.ZodType<EmptyInput, z.ZodTypeDef, unknown>;

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "pocketsmith_deleteAccount",
    description: "Deletes an account and all its data by ID, optionally merging scenarios into another account.",
    method: "DELETE",
    path: "/accounts/{id}",
    operationId: "deleteAccount",
    inputSchema: z
      .object({
        id: idSchema.describe("The unique identifier of the account."),
        merge_into_account_id: z.number().int().positive().optional().describe("The account to merge into."),
      })
      .strict(),
    handler: (input: IdInput & { merge_into_account_id?: number }, { client }) =>
      client.deleteAccount(input.id, input.merge_into_account_id),
  }),
  defineTool({
    name: "pocketsmith_getAccount",
    description: "Gets an account by its ID.",
    method: "GET",
    path: "/accounts/{id}",
    operationId: "getAccount",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.getAccount(input.id),
  }),
  defineTool({
    name: "pocketsmith_updateAccount",
    description: "Updates and returns an account by its ID.",
    method: "PUT",
    path: "/accounts/{id}",
    operationId: "updateAccount",
    inputSchema: z.object({ id: idSchema, account: accountUpdateSchema }).strict(),
    handler: (
      input: IdInput & {
        account: {
          currency_code?: string;
          is_net_worth?: boolean;
          title?: string;
          type?: AccountType;
        };
      },
      { client }
    ) => client.updateAccount(input.id, input.account),
  }),
  defineTool({
    name: "pocketsmith_listAccountTransactions",
    description: "Lists transactions belonging to an account by its ID.",
    method: "GET",
    path: "/accounts/{id}/transactions",
    operationId: "listAccountTransactions",
    inputSchema: z.object({ id: idSchema, ...transactionQueryShape }).strict(),
    handler: (input: IdInput & TransactionQuery, { client }) => {
      const { id, ...query } = input;
      return client.listAccountTransactions(id, query);
    },
  }),
  defineTool({
    name: "pocketsmith_deleteAttachment",
    description: "Deletes a particular attachment by its ID.",
    method: "DELETE",
    path: "/attachments/{id}",
    operationId: "deleteAttachment",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.deleteAttachment(input.id),
  }),
  defineTool({
    name: "pocketsmith_getAttachment",
    description: "Gets a particular attachment by its ID.",
    method: "GET",
    path: "/attachments/{id}",
    operationId: "getAttachment",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.getAttachment(input.id),
  }),
  defineTool({
    name: "pocketsmith_updateAttachment",
    description: "Updates the title of the attachment.",
    method: "PUT",
    path: "/attachments/{id}",
    operationId: "updateAttachment",
    inputSchema: z.object({ id: idSchema, attachment: attachmentUpdateSchema }).strict(),
    handler: (input: IdInput & { attachment: { title?: string } }, { client }) =>
      client.updateAttachment(input.id, input.attachment),
  }),
  defineTool({
    name: "pocketsmith_deleteCategory",
    description: "Deletes a particular category by its ID.",
    method: "DELETE",
    path: "/categories/{id}",
    operationId: "deleteCategory",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.deleteCategory(input.id),
  }),
  defineTool({
    name: "pocketsmith_getCategory",
    description: "Gets a particular category by its ID.",
    method: "GET",
    path: "/categories/{id}",
    operationId: "getCategory",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.getCategory(input.id),
  }),
  defineTool({
    name: "pocketsmith_updateCategory",
    description: "Updates a category by its ID.",
    method: "PUT",
    path: "/categories/{id}",
    operationId: "updateCategory",
    inputSchema: z.object({ id: idSchema, category: categoryUpdateSchema }).strict(),
    handler: (
      input: IdInput & {
        category: {
          colour?: string;
          is_bill?: boolean;
          is_transfer?: boolean;
          parent_id?: number;
          refund_behaviour?: RefundBehaviour;
          roll_up?: boolean;
          title?: string;
        };
      },
      { client }
    ) => client.updateCategory(input.id, input.category),
  }),
  defineTool({
    name: "pocketsmith_createCategoryRule",
    description: "Creates a rule to allocate a category to transactions.",
    method: "POST",
    path: "/categories/{id}/category_rules",
    operationId: "createCategoryRule",
    inputSchema: z.object({ id: idSchema, rule: categoryRuleCreateSchema }).strict(),
    handler: (
      input: IdInput & {
        rule: { category_id?: number; payee_matches: string; apply_to_all?: boolean; apply_to_uncategorised?: boolean };
      },
      { client }
    ) => client.createCategoryRule(input.id, input.rule),
  }),
  defineTool({
    name: "pocketsmith_listCategoryTransactions",
    description: "Lists transactions belonging to one or more categories by their IDs.",
    method: "GET",
    path: "/categories/{id}/transactions",
    operationId: "listCategoryTransactions",
    inputSchema: z.object({ id: commaSeparatedIds, ...transactionQueryShape }).strict(),
    handler: (input: { id: string } & TransactionQuery, { client }) => {
      const { id, ...query } = input;
      return client.listCategoryTransactions(id, query);
    },
  }),
  defineTool({
    name: "pocketsmith_listCurrencies",
    description: "Lists currencies supported by PocketSmith.",
    method: "GET",
    path: "/currencies",
    operationId: "listCurrencies",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.listCurrencies(),
  }),
  defineTool({
    name: "pocketsmith_getCurrency",
    description: "Gets a particular currency by its ID.",
    method: "GET",
    path: "/currencies/{id}",
    operationId: "getCurrency",
    inputSchema: z.object({ id: z.string().min(1).describe("The ISO 4217 currency code.") }).strict(),
    handler: (input: StringIdInput, { client }) => client.getCurrency(input.id),
  }),
  defineTool({
    name: "pocketsmith_deleteEvent",
    description: "Deletes an event by its ID.",
    method: "DELETE",
    path: "/events/{id}",
    operationId: "deleteEvent",
    inputSchema: z.object({ id: stringIdSchema, behaviour: eventBehaviourSchema }).strict(),
    handler: (input: StringIdInput & { behaviour: EventBehaviour }, { client }) =>
      client.deleteEvent(input.id, input.behaviour),
  }),
  defineTool({
    name: "pocketsmith_getEvent",
    description: "Gets a particular event by its ID.",
    method: "GET",
    path: "/events/{id}",
    operationId: "getEvent",
    inputSchema: z.object({ id: stringIdSchema }).strict(),
    handler: (input: StringIdInput, { client }) => client.getEvent(input.id),
  }),
  defineTool({
    name: "pocketsmith_updateEvent",
    description: "Updates an event by its ID.",
    method: "PUT",
    path: "/events/{id}",
    operationId: "updateEvent",
    inputSchema: z.object({ id: stringIdSchema, event: eventUpdateSchema }).strict(),
    handler: (
      input: StringIdInput & {
        event: {
          behaviour: EventBehaviour;
          amount?: number;
          note?: string;
          repeat_interval?: number;
          repeat_type?: RepeatType;
        };
      },
      { client }
    ) => client.updateEvent(input.id, input.event),
  }),
  defineTool({
    name: "pocketsmith_deleteInstitution",
    description: "Deletes an institution and all data within, optionally merging into another institution.",
    method: "DELETE",
    path: "/institutions/{id}",
    operationId: "deleteInstitution",
    inputSchema: z
      .object({
        id: idSchema.describe("The unique identifier of the institution."),
        merge_into_institution_id: z
          .number()
          .int()
          .positive()
          .optional()
          .describe("The institution to merge the data into."),
      })
      .strict(),
    handler: (input: IdInput & { merge_into_institution_id?: number }, { client }) =>
      client.deleteInstitution(input.id, input.merge_into_institution_id),
  }),
  defineTool({
    name: "pocketsmith_getInstitution",
    description: "Gets an institution by its ID.",
    method: "GET",
    path: "/institutions/{id}",
    operationId: "getInstitution",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.getInstitution(input.id),
  }),
  defineTool({
    name: "pocketsmith_updateInstitution",
    description: "Updates the title and currency code for an institution.",
    method: "PUT",
    path: "/institutions/{id}",
    operationId: "updateInstitution",
    inputSchema: z.object({ id: idSchema, institution: institutionUpdateSchema }).strict(),
    handler: (input: IdInput & { institution: { currency_code?: string; title?: string } }, { client }) =>
      client.updateInstitution(input.id, input.institution),
  }),
  defineTool({
    name: "pocketsmith_listInstitutionAccounts",
    description: "Lists accounts belonging to an institution by its ID.",
    method: "GET",
    path: "/institutions/{id}/accounts",
    operationId: "listInstitutionAccounts",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.listInstitutionAccounts(input.id),
  }),
  defineTool({
    name: "pocketsmith_getAuthorisedUser",
    description: "Gets the user that corresponds to the access token used in the request.",
    method: "GET",
    path: "/me",
    operationId: "getAuthorisedUser",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.getAuthorisedUser(),
  }),
  defineTool({
    name: "pocketsmith_listScenarioEvents",
    description: "Lists events belonging to a scenario by their ID.",
    method: "GET",
    path: "/scenarios/{id}/events",
    operationId: "listScenarioEvents",
    inputSchema: z
      .object({ id: idSchema.describe("The unique identifier of the scenario."), ...eventRangeShape })
      .strict(),
    handler: (input: IdInput & { start_date: string; end_date: string }, { client }) =>
      client.listScenarioEvents(input.id, { start_date: input.start_date, end_date: input.end_date }),
  }),
  defineTool({
    name: "pocketsmith_createScenarioEvent",
    description: "Creates an event in a scenario by its ID.",
    method: "POST",
    path: "/scenarios/{id}/events",
    operationId: "createScenarioEvent",
    inputSchema: z.object({ id: idSchema, event: scenarioEventCreateSchema }).strict(),
    handler: (
      input: IdInput & {
        event: {
          amount: number;
          category_id: number;
          date: string;
          repeat_type: RepeatType;
          note?: string;
          repeat_interval?: number;
        };
      },
      { client }
    ) => client.createScenarioEvent(input.id, input.event),
  }),
  defineTool({
    name: "pocketsmith_listTimeZones",
    description: "Lists time zones.",
    method: "GET",
    path: "/time_zones",
    operationId: "listTimeZones",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.listTimeZones(),
  }),
  defineTool({
    name: "pocketsmith_getTransactionAccount",
    description: "Gets a transaction account by its ID.",
    method: "GET",
    path: "/transaction_accounts/{id}",
    operationId: "getTransactionAccount",
    inputSchema: z
      .object({ id: idSchema.describe("The unique identifier of the transaction account.") })
      .strict(),
    handler: (input: IdInput, { client }) => client.getTransactionAccount(input.id),
  }),
  defineTool({
    name: "pocketsmith_updateTransactionAccount",
    description: "Updates the transaction account by its ID.",
    method: "PUT",
    path: "/transaction_accounts/{id}",
    operationId: "updateTransactionAccount",
    inputSchema: z.object({ id: idSchema, transaction_account: transactionAccountUpdateSchema }).strict(),
    handler: (
      input: IdInput & {
        transaction_account: { institution_id?: number; starting_balance?: number; starting_balance_date?: string };
      },
      { client }
    ) => client.updateTransactionAccount(input.id, input.transaction_account),
  }),
  defineTool({
    name: "pocketsmith_listTransactionAccountTransactions",
    description: "Lists transactions belonging to a transaction account by its ID.",
    method: "GET",
    path: "/transaction_accounts/{id}/transactions",
    operationId: "listTransactionAccountTransactions",
    inputSchema: z.object({ id: idSchema, ...transactionQueryShape }).strict(),
    handler: (input: IdInput & TransactionQuery, { client }) => {
      const { id, ...query } = input;
      return client.listTransactionAccountTransactions(id, query);
    },
  }),
  defineTool({
    name: "pocketsmith_createTransaction",
    description: "Creates a transaction in a transaction account by its ID.",
    method: "POST",
    path: "/transaction_accounts/{id}/transactions",
    operationId: "createTransaction",
    inputSchema: z.object({ id: idSchema, transaction: transactionCreateSchema }).strict(),
    handler: (
      input: IdInput & {
        transaction: {
          amount: number;
          date: string;
          payee: string;
          category_id?: number;
          cheque_number?: string;
          is_transfer?: boolean;
          labels?: string;
          memo?: string;
          needs_review?: boolean;
          note?: string;
        };
      },
      { client }
    ) => client.createTransaction(input.id, input.transaction),
  }),
  defineTool({
    name: "pocketsmith_deleteTransaction",
    description: "Deletes a transaction and all its data by ID.",
    method: "DELETE",
    path: "/transactions/{id}",
    operationId: "deleteTransaction",
    inputSchema: z
      .object({ id: idSchema.describe("The unique identifier of the transaction.") })
      .strict(),
    handler: (input: IdInput, { client }) => client.deleteTransaction(input.id),
  }),
  defineTool({
    name: "pocketsmith_getTransaction",
    description: "Gets a transaction by its ID.",
    method: "GET",
    path: "/transactions/{id}",
    operationId: "getTransaction",
    inputSchema: z
      .object({ id: idSchema.describe("The unique identifier of the transaction.") })
      .strict(),
    handler: (input: IdInput, { client }) => client.getTransaction(input.id),
  }),
  defineTool({
    name: "pocketsmith_updateTransaction",
    description: "Updates a transaction by its ID.",
    method: "PUT",
    path: "/transactions/{id}",
    operationId: "updateTransaction",
    inputSchema: z.object({ id: idSchema, transaction: transactionUpdateSchema }).strict(),
    handler: (
      input: IdInput & {
        transaction: {
          amount?: number;
          category_id?: number;
          cheque_number?: string;
          date?: string;
          is_transfer?: boolean;
          labels?: string;
          memo?: string;
          needs_review?: boolean;
          note?: string;
          payee?: string;
        };
      },
      { client }
    ) => client.updateTransaction(input.id, input.transaction),
  }),
  defineTool({
    name: "pocketsmith_listTransactionAttachments",
    description: "Lists attachments belonging to a transaction by their ID.",
    method: "GET",
    path: "/transactions/{id}/attachments",
    operationId: "listTransactionAttachments",
    inputSchema: z
      .object({ id: idSchema.describe("The unique identifier of the transaction.") })
      .strict(),
    handler: (input: IdInput, { client }) => client.listTransactionAttachments(input.id),
  }),
  defineTool({
    name: "pocketsmith_assignAttachmentToTransaction",
    description: "Assigns an attachment to the transaction by their ID.",
    method: "POST",
    path: "/transactions/{id}/attachments",
    operationId: "assignAttachmentToTransaction",
    inputSchema: z.object({ id: idSchema, attachment: attachmentAssignSchema }).strict(),
    handler: (input: IdInput & { attachment: { attachment_id?: number } }, { client }) =>
      client.assignAttachmentToTransaction(input.id, input.attachment),
  }),
  defineTool({
    name: "pocketsmith_unassignAttachmentFromTransaction",
    description: "Unassigns a particular attachment by its ID from the transaction ID.",
    method: "DELETE",
    path: "/transactions/{transaction_id}/attachments/{attachment_id}",
    operationId: "unassignAttachmentFromTransaction",
    inputSchema: z
      .object({
        transaction_id: z.number().int().positive().describe("The unique identifier of the transaction."),
        attachment_id: z.number().int().positive().describe("The unique identifier of the attachment."),
      })
      .strict(),
    handler: (input: { transaction_id: number; attachment_id: number }, { client }) =>
      client.unassignAttachmentFromTransaction(input.transaction_id, input.attachment_id),
  }),
  defineTool({
    name: "pocketsmith_getUser",
    description: "Gets a user by ID. You must be authorised as the target user in order to make this request.",
    method: "GET",
    path: "/users/{id}",
    operationId: "getUser",
    inputSchema: z.object({ id: idSchema.describe("The unique identifier of the user.") }).strict(),
    handler: (input: IdInput, { client }) => client.getUser(input.id),
  }),
  defineTool({
    name: "pocketsmith_updateUser",
    description: "Updates the user by their ID. You must be authorised as the target user in order to make this request.",
    method: "PUT",
    path: "/users/{id}",
    operationId: "updateUser",
    inputSchema: z.object({ id: idSchema, user: userUpdateSchema }).strict(),
    handler: (
      input: IdInput & {
        user: {
          always_show_base_currency?: boolean;
          base_currency_code?: string;
          beta_user?: boolean;
          email?: string;
          name?: string;
          time_zone?: string;
          week_start_day?: number;
        };
      },
      { client }
    ) => client.updateUser(input.id, input.user),
  }),
  defineTool({
    name: "pocketsmith_listUserAccounts",
    description: "Lists all accounts belonging to the user by their ID.",
    method: "GET",
    path: "/users/{id}/accounts",
    operationId: "listUserAccounts",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.listUserAccounts(input.id),
  }),
  defineTool({
    name: "pocketsmith_createUserAccount",
    description: "Creates and returns an account belonging to the user by their ID.",
    method: "POST",
    path: "/users/{id}/accounts",
    operationId: "createUserAccount",
    inputSchema: z.object({ id: idSchema, account: accountCreateSchema }).strict(),
    handler: (
      input: IdInput & {
        account: { currency_code: string; institution_id: number; title: string; type: AccountType };
      },
      { client }
    ) => client.createUserAccount(input.id, input.account),
  }),
  defineTool({
    name: "pocketsmith_updateUserAccountOrder",
    description: "Updates the display order of accounts belonging to the user.",
    method: "PUT",
    path: "/users/{id}/accounts",
    operationId: "updateUserAccountOrder",
    inputSchema: z
      .object({
        id: idSchema,
        accounts: z.array(z.record(z.unknown())).describe("List the account objects in their new display order."),
      })
      .strict(),
    handler: (input: IdInput & { accounts: Array<Record<string, unknown>> }, { client }) =>
      client.updateUserAccountOrder(input.id, { accounts: input.accounts }),
  }),
  defineTool({
    name: "pocketsmith_listUserAttachments",
    description: "Lists attachments belonging to a user by their ID.",
    method: "GET",
    path: "/users/{id}/attachments",
    operationId: "listUserAttachments",
    inputSchema: z
      .object({
        id: idSchema,
        unassigned: z.number().int().optional().describe("Return unassigned attachments available for assigning."),
      })
      .strict(),
    handler: (input: IdInput & { unassigned?: number }, { client }) =>
      client.listUserAttachments(input.id, input.unassigned),
  }),
  defineTool({
    name: "pocketsmith_createUserAttachment",
    description: "Creates an attachment belonging to the user by their ID.",
    method: "POST",
    path: "/users/{id}/attachments",
    operationId: "createUserAttachment",
    inputSchema: z.object({ id: idSchema, attachment: attachmentCreateSchema }).strict(),
    handler: (input: IdInput & { attachment: { file_data?: string; file_name?: string; title?: string } }, { client }) =>
      client.createUserAttachment(input.id, input.attachment),
  }),
  defineTool({
    name: "pocketsmith_getUserBudget",
    description: "Lists the user's budget, consisting of one or more budget analysis packages, one per category.",
    method: "GET",
    path: "/users/{id}/budget",
    operationId: "getUserBudget",
    inputSchema: z
      .object({
        id: idSchema,
        roll_up: z.boolean().optional().describe("Whether parent categories should roll their children up."),
      })
      .strict(),
    handler: (input: IdInput & BudgetQuery, { client }) =>
      client.getUserBudget(input.id, { roll_up: input.roll_up }),
  }),
  defineTool({
    name: "pocketsmith_getUserBudgetSummary",
    description: "Get the user's budget summary with expense and income analysis for the given period and range.",
    method: "GET",
    path: "/users/{id}/budget_summary",
    operationId: "getUserBudgetSummary",
    inputSchema: z.object({ id: idSchema, ...budgetSummaryShape }).strict(),
    handler: (input: IdInput & BudgetSummaryQuery, { client }) => {
      const { id, ...query } = input;
      return client.getUserBudgetSummary(id, query);
    },
  }),
  defineTool({
    name: "pocketsmith_listUserCategories",
    description: "Lists all categories belonging to a user by their ID.",
    method: "GET",
    path: "/users/{id}/categories",
    operationId: "listUserCategories",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.listUserCategories(input.id),
  }),
  defineTool({
    name: "pocketsmith_createUserCategory",
    description: "Creates a category belonging to the user by their ID.",
    method: "POST",
    path: "/users/{id}/categories",
    operationId: "createUserCategory",
    inputSchema: z.object({ id: idSchema, category: categoryCreateSchema }).strict(),
    handler: (
      input: IdInput & {
        category: {
          title: string;
          colour?: string;
          is_bill?: boolean;
          is_transfer?: boolean;
          parent_id?: number;
          refund_behaviour?: RefundBehaviour;
          roll_up?: boolean;
        };
      },
      { client }
    ) => client.createUserCategory(input.id, input.category),
  }),
  defineTool({
    name: "pocketsmith_listUserCategoryRules",
    description: "Lists all category rules belonging to a user by their ID.",
    method: "GET",
    path: "/users/{id}/category_rules",
    operationId: "listUserCategoryRules",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.listUserCategoryRules(input.id),
  }),
  defineTool({
    name: "pocketsmith_listUserEvents",
    description: "Lists events belonging to a user by their ID.",
    method: "GET",
    path: "/users/{id}/events",
    operationId: "listUserEvents",
    inputSchema: z.object({ id: idSchema, ...eventRangeShape }).strict(),
    handler: (input: IdInput & { start_date: string; end_date: string }, { client }) =>
      client.listUserEvents(input.id, { start_date: input.start_date, end_date: input.end_date }),
  }),
  defineTool({
    name: "pocketsmith_deleteUserForecastCache",
    description: "Delete the user's cached forecast by recalculating the forecast.",
    method: "DELETE",
    path: "/users/{id}/forecast_cache",
    operationId: "deleteUserForecastCache",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.deleteUserForecastCache(input.id),
  }),
  defineTool({
    name: "pocketsmith_listUserInstitutions",
    description: "Lists all the institutions belonging to the user.",
    method: "GET",
    path: "/users/{id}/institutions",
    operationId: "listUserInstitutions",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.listUserInstitutions(input.id),
  }),
  defineTool({
    name: "pocketsmith_createUserInstitution",
    description: "Creates an institution belonging to a user.",
    method: "POST",
    path: "/users/{id}/institutions",
    operationId: "createUserInstitution",
    inputSchema: z.object({ id: idSchema, institution: institutionCreateSchema }).strict(),
    handler: (input: IdInput & { institution: { currency_code: string; title: string } }, { client }) =>
      client.createUserInstitution(input.id, input.institution),
  }),
  defineTool({
    name: "pocketsmith_listUserLabels",
    description: "Lists labels belonging to a user by their ID.",
    method: "GET",
    path: "/users/{id}/labels",
    operationId: "listUserLabels",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.listUserLabels(input.id),
  }),
  defineTool({
    name: "pocketsmith_listUserSavedSearches",
    description: "Lists saved searches belonging to a user by their ID.",
    method: "GET",
    path: "/users/{id}/saved_searches",
    operationId: "listUserSavedSearches",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.listUserSavedSearches(input.id),
  }),
  defineTool({
    name: "pocketsmith_listUserTransactionAccounts",
    description: "List all transaction accounts belonging to a user.",
    method: "GET",
    path: "/users/{id}/transaction_accounts",
    operationId: "listUserTransactionAccounts",
    inputSchema: z.object({ id: idSchema }).strict(),
    handler: (input: IdInput, { client }) => client.listUserTransactionAccounts(input.id),
  }),
  defineTool({
    name: "pocketsmith_listUserTransactions",
    description: "Lists transactions belonging to a user by their ID.",
    method: "GET",
    path: "/users/{id}/transactions",
    operationId: "listUserTransactions",
    inputSchema: z.object({ id: idSchema, ...transactionQueryShape }).strict(),
    handler: (input: IdInput & TransactionQuery, { client }) => {
      const { id, ...query } = input;
      return client.listUserTransactions(id, query);
    },
  }),
  defineTool({
    name: "pocketsmith_getUserTrendAnalysis",
    description: "Get an income and/or expense budget analysis for the given date range and period.",
    method: "GET",
    path: "/users/{id}/trend_analysis",
    operationId: "getUserTrendAnalysis",
    inputSchema: z
      .object({
        id: idSchema,
        ...budgetSummaryShape,
        categories: commaSeparatedIds.describe("A comma-separated list of category IDs to analyse."),
        scenarios: commaSeparatedIds.describe("A comma-separated list of scenario IDs to analyse."),
      })
      .strict(),
    handler: (input: IdInput & TrendAnalysisQuery, { client }) => {
      const { id, ...query } = input;
      return client.getUserTrendAnalysis(id, query);
    },
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new PocketSmithClient(config) };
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
