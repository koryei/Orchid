/**
 * Semantic MCP server for the VTEX Customer Credit API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { type ClientOptions, CustomerCreditClient } from "./client.js";

const acceptSchema = z.string().min(1).describe("Accept header value, defaults to application/json.");
const contentTypeSchema = z.string().min(1).describe("Content-Type header value, defaults to application/json.");

const idSchema = (label: string) =>
  z.string().min(1).max(512).describe(`${label}, an alphanumeric identifier.`);

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

function tool<TInput, TOutput>(definition: McpTool<TInput, TOutput>): McpTool {
  return definition as McpTool;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: CustomerCreditClient): readonly McpTool[] {
  return [
    tool({
      name: "customer_credit_search_all_accounts",
      description: "Search every credit account in the store, returning the account list and a count summary.",
      method: "GET",
      path: "/api/creditcontrol/accounts",
      operationId: "Searchallaccounts",
      inputSchema: z.object({ accept: acceptSchema.optional(), contentType: contentTypeSchema.optional() }).strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({ accept: acceptSchema.optional(), contentType: contentTypeSchema.optional() })
          .strict()
          .parse(input);
        return client.searchAllAccounts({ accept: args.accept, contentType: args.contentType });
      },
    }),
    tool({
      name: "customer_credit_open_account",
      description: "Open a new credit account for a customer identified by document, email and credit limit.",
      method: "POST",
      path: "/api/creditcontrol/accounts",
      operationId: "OpenanAccount",
      inputSchema: z
        .object({
          document: z.string().min(1).describe("Customer document number (CPF or CNPJ)."),
          documentType: z.string().min(1).describe("Document type: CPF, CNPJ or Other."),
          email: z.string().min(1).describe("Customer email address."),
          creditLimit: z.string().min(1).describe("Initial credit limit as a decimal string."),
          description: z.string().describe("Free-form description of the account."),
          tolerance: z.string().min(1).describe("Tolerance factor where 1 means 100%."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            document: z.string().min(1),
            documentType: z.string().min(1),
            email: z.string().min(1),
            creditLimit: z.string().min(1),
            description: z.string(),
            tolerance: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.openAccount(
          {
            document: args.document,
            documentType: args.documentType,
            email: args.email,
            creditLimit: args.creditLimit,
            description: args.description,
            tolerance: args.tolerance,
          },
          { accept: args.accept, contentType: args.contentType }
        );
      },
    }),
    tool({
      name: "customer_credit_open_or_change_account",
      description: "Open a new account or change an existing one by its account id.",
      method: "PUT",
      path: "/api/creditcontrol/accounts/{accountId}",
      operationId: "OpenorChangeAccount",
      inputSchema: z
        .object({
          accountId: idSchema("Account identifier"),
          email: z.string().min(1).describe("Account email address."),
          id: z.string().min(1).describe("Internal account id."),
          creditLimit: z.number().int().describe("Credit limit; the API defaults to 100 when omitted.").optional(),
          document: z.string().describe("Customer document number.").optional(),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            accountId: z.string().min(1),
            email: z.string().min(1),
            id: z.string().min(1),
            creditLimit: z.number().int().optional(),
            document: z.string().optional(),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.openOrChangeAccount(
          args.accountId,
          { email: args.email, id: args.id, creditLimit: args.creditLimit, document: args.document },
          { accept: args.accept, contentType: args.contentType }
        );
      },
    }),
    tool({
      name: "customer_credit_close_account",
      description: "Close a credit account, optionally identifying the holder by document and email.",
      method: "DELETE",
      path: "/api/creditcontrol/accounts/{creditAccountId}",
      operationId: "CloseanAccount",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          document: z.string().min(1).describe("Customer document number."),
          documentType: z.string().min(1).describe("Document type: CPF, CNPJ or Other."),
          email: z.string().min(1).describe("Customer email address."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            document: z.string().min(1),
            documentType: z.string().min(1),
            email: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        await client.closeAccount(
          args.creditAccountId,
          { document: args.document, documentType: args.documentType, email: args.email },
          { accept: args.accept, contentType: args.contentType }
        );
        return { ok: true };
      },
    }),
    tool({
      name: "customer_credit_get_account",
      description: "Retrieve a single credit account by its identifier, including balance and credit limit.",
      method: "GET",
      path: "/api/creditcontrol/accounts/{creditAccountId}",
      operationId: "RetrieveaAccountbyId",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.getAccountById(args.creditAccountId, {
          accept: args.accept,
          contentType: args.contentType,
        });
      },
    }),
    tool({
      name: "customer_credit_update_account",
      description: "Update the email and description of an existing credit account.",
      method: "PUT",
      path: "/api/creditcontrol/accounts/{creditAccountId}",
      operationId: "Updateemailanddescriptionofaaccount",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          description: z.string().describe("New account description."),
          email: z.string().min(1).describe("New account email address."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            description: z.string(),
            email: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.updateAccount(
          args.creditAccountId,
          { description: args.description, email: args.email },
          { accept: args.accept, contentType: args.contentType }
        );
      },
    }),
    tool({
      name: "customer_credit_change_credit_limit",
      description: "Change the credit limit of a credit account to a new integer value.",
      method: "PUT",
      path: "/api/creditcontrol/accounts/{creditAccountId}/creditlimit",
      operationId: "ChangecreditlimitofanAccount",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          value: z.number().int().describe("New credit limit."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            value: z.number().int(),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        await client.changeCreditLimit(args.creditAccountId, { value: args.value }, {
          accept: args.accept,
          contentType: args.contentType,
        });
        return { ok: true };
      },
    }),
    tool({
      name: "customer_credit_add_holder",
      description: "Add a holder, identified by email claim, to an existing credit account.",
      method: "POST",
      path: "/api/creditcontrol/accounts/{creditAccountId}/holders",
      operationId: "AddanaccountHolder",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          email: z.string().min(1).describe("Email of the new account holder."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            email: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.addHolder(args.creditAccountId, { claims: { email: args.email } }, {
          accept: args.accept,
          contentType: args.contentType,
        });
      },
    }),
    tool({
      name: "customer_credit_delete_holder",
      description: "Remove a holder from a credit account by the holder identifier.",
      method: "DELETE",
      path: "/api/creditcontrol/accounts/{creditAccountId}/holders/{holderId}",
      operationId: "Deleteanaccountholder",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          holderId: idSchema("Holder identifier"),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            holderId: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.deleteHolder(args.creditAccountId, args.holderId, {
          accept: args.accept,
          contentType: args.contentType,
        });
      },
    }),
    tool({
      name: "customer_credit_get_account_invoices",
      description: "List every invoice associated with one credit account.",
      method: "GET",
      path: "/api/creditcontrol/accounts/{creditAccountId}/invoices",
      operationId: "SearchallinvoicesofaAccount",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.getAccountInvoices(args.creditAccountId, {
          accept: args.accept,
          contentType: args.contentType,
        });
      },
    }),
    tool({
      name: "customer_credit_cancel_invoice",
      description: "Cancel an invoice, changing its status to cancelled.",
      method: "DELETE",
      path: "/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}",
      operationId: "CancelInvoice",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          invoiceId: idSchema("Invoice identifier"),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            invoiceId: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        await client.cancelInvoice(args.creditAccountId, args.invoiceId, {
          accept: args.accept,
          contentType: args.contentType,
        });
        return { ok: true };
      },
    }),
    tool({
      name: "customer_credit_get_invoice",
      description: "Retrieve one invoice by credit account id and invoice id.",
      method: "GET",
      path: "/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}",
      operationId: "RetrieveInvoicebyId",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          invoiceId: idSchema("Invoice identifier"),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            invoiceId: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.getInvoiceById(args.creditAccountId, args.invoiceId, {
          accept: args.accept,
          contentType: args.contentType,
        });
      },
    }),
    tool({
      name: "customer_credit_change_invoice",
      description: "Update an invoice status, observation and payment link, optionally by friendly id.",
      method: "PUT",
      path: "/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}",
      operationId: "ChangeInvoice",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          invoiceId: idSchema("Invoice identifier"),
          friendlyId: z.string().min(1).describe("Human readable invoice identifier.").optional(),
          status: z.string().min(1).describe("Invoice status: Paid, Cancelled or Open."),
          observation: z.string().describe("Free-form observation about the invoice."),
          paymentLink: z.string().describe("Payment link URL for the invoice."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            invoiceId: z.string().min(1),
            friendlyId: z.string().min(1).optional(),
            status: z.string().min(1),
            observation: z.string(),
            paymentLink: z.string(),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        await client.changeInvoice(
          args.creditAccountId,
          args.invoiceId,
          { status: args.status, observation: args.observation, paymentLink: args.paymentLink },
          { friendlyId: args.friendlyId, accept: args.accept, contentType: args.contentType }
        );
        return { ok: true };
      },
    }),
    tool({
      name: "customer_credit_pay_invoice",
      description: "Mark an invoice as paid, returning the paid invoice identifier.",
      method: "POST",
      path: "/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}/payments",
      operationId: "MarkaninvoiceasPaid",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          invoiceId: idSchema("Invoice identifier"),
          value: z.string().min(1).describe("Full invoice value, deprecated by the API."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            invoiceId: z.string().min(1),
            value: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.payInvoice(args.creditAccountId, args.invoiceId, { value: args.value }, {
          accept: args.accept,
          contentType: args.contentType,
        });
      },
    }),
    tool({
      name: "customer_credit_postpone_invoice",
      description: "Postpone an invoice due date by a number of days.",
      method: "PUT",
      path: "/api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}/postponement",
      operationId: "Postponeaninvoice",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          invoiceId: idSchema("Invoice identifier"),
          dueDays: z.string().min(1).describe("Number of days to postpone the invoice due date."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            invoiceId: z.string().min(1),
            dueDays: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        await client.postponeInvoice(args.creditAccountId, args.invoiceId, { dueDays: args.dueDays }, {
          accept: args.accept,
          contentType: args.contentType,
        });
        return { ok: true };
      },
    }),
    tool({
      name: "customer_credit_get_statements",
      description: "Get the statement ledger of a credit account with balances and movements.",
      method: "GET",
      path: "/api/creditcontrol/accounts/{creditAccountId}/statements",
      operationId: "Accountstatements",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.getStatements(args.creditAccountId, {
          accept: args.accept,
          contentType: args.contentType,
        });
      },
    }),
    tool({
      name: "customer_credit_decrease_balance",
      description: "Create a debit entry that decreases the balance of a credit account.",
      method: "PUT",
      path: "/api/creditcontrol/accounts/{creditAccountId}/statements/{statementId}",
      operationId: "Decreasebalanceofanaccount",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          statementId: idSchema("Statement identifier"),
          value: z.string().min(1).describe("Negative decimal value to debit from the balance."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            statementId: z.string().min(1),
            value: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        await client.decreaseBalance(args.creditAccountId, args.statementId, { value: args.value }, {
          accept: args.accept,
          contentType: args.contentType,
        });
        return { ok: true };
      },
    }),
    tool({
      name: "customer_credit_change_tolerance",
      description: "Change the tolerance percentage applied to a credit account.",
      method: "PUT",
      path: "/api/creditcontrol/accounts/{creditAccountId}/tolerance",
      operationId: "Changetoleranceofanaccount",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          value: z.number().describe("Tolerance as a fraction, where 0.2 means 20%."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            value: z.number(),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        await client.changeTolerance(args.creditAccountId, { value: args.value }, {
          accept: args.accept,
          contentType: args.contentType,
        });
        return { ok: true };
      },
    }),
    tool({
      name: "customer_credit_create_pre_authorization",
      description: "Create a pre-authorization, reserving credit for a future settlement.",
      method: "POST",
      path: "/api/creditcontrol/accounts/{creditAccountId}/transaction",
      operationId: "CreateaPreAuthorization",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          value: z.string().min(1).describe("Decimal amount to pre-authorize."),
          settle: z.boolean().describe("Whether the pre-authorization settles immediately."),
          installments: z.string().min(1).describe("Number of installments, defaults to 1."),
          expirationDate: z.string().min(1).describe("ISO 8601 UTC expiration date, defaults to one day."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            value: z.string().min(1),
            settle: z.boolean(),
            installments: z.string().min(1),
            expirationDate: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        await client.createPreAuthorization(
          args.creditAccountId,
          {
            value: args.value,
            settle: args.settle,
            installments: args.installments,
            expirationDate: args.expirationDate,
          },
          { accept: args.accept, contentType: args.contentType }
        );
        return { ok: true };
      },
    }),
    tool({
      name: "customer_credit_cancel_pre_authorization",
      description: "Cancel an existing pre-authorization by transaction id.",
      method: "DELETE",
      path: "/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}",
      operationId: "CancelaPreAuthorization",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          transactionId: idSchema("Transaction identifier"),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            transactionId: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        await client.cancelPreAuthorization(args.creditAccountId, args.transactionId, {
          accept: args.accept,
          contentType: args.contentType,
        });
        return { ok: true };
      },
    }),
    tool({
      name: "customer_credit_create_pre_authorization_with_id",
      description: "Create or update a pre-authorization reusing a known transaction id.",
      method: "PUT",
      path: "/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}",
      operationId: "CreateaPreAuthorization(usingid)",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          transactionId: idSchema("Transaction identifier"),
          value: z.string().min(1).describe("Decimal amount to pre-authorize."),
          settle: z.boolean().describe("Whether the pre-authorization settles immediately."),
          installments: z.string().min(1).describe("Number of installments, defaults to 1."),
          expirationDate: z.string().min(1).describe("ISO 8601 UTC expiration date, defaults to one day."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            transactionId: z.string().min(1),
            value: z.string().min(1),
            settle: z.boolean(),
            installments: z.string().min(1),
            expirationDate: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        await client.createPreAuthorizationWithId(
          args.creditAccountId,
          args.transactionId,
          {
            value: args.value,
            settle: args.settle,
            installments: args.installments,
            expirationDate: args.expirationDate,
          },
          { accept: args.accept, contentType: args.contentType }
        );
        return { ok: true };
      },
    }),
    tool({
      name: "customer_credit_refund_settlement",
      description: "Partially or totally refund an already settled transaction.",
      method: "POST",
      path: "/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}/refunds",
      operationId: "PartialorTotalRefundaSettlement",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          transactionId: idSchema("Transaction identifier"),
          value: z.string().min(1).describe("Decimal amount to refund."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            transactionId: z.string().min(1),
            value: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.refundSettlement(args.creditAccountId, args.transactionId, { value: args.value }, {
          accept: args.accept,
          contentType: args.contentType,
        });
      },
    }),
    tool({
      name: "customer_credit_create_or_update_settlement",
      description: "Debit a value from a credit account by creating or updating a settlement.",
      method: "PUT",
      path: "/api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}/settlement",
      operationId: "CreateorUpdateSettlement",
      inputSchema: z
        .object({
          creditAccountId: idSchema("Credit account identifier"),
          transactionId: idSchema("Transaction identifier"),
          value: z.string().min(1).describe("Decimal amount to settle."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            creditAccountId: z.string().min(1),
            transactionId: z.string().min(1),
            value: z.string().min(1),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.createOrUpdateSettlement(args.creditAccountId, args.transactionId, { value: args.value }, {
          accept: args.accept,
          contentType: args.contentType,
        });
      },
    }),
    tool({
      name: "customer_credit_search_all_invoices",
      description: "Search every invoice, filtered by period, value, status, friendly id or credit account id.",
      method: "GET",
      path: "/api/creditcontrol/invoices",
      operationId: "Searchallinvoices",
      inputSchema: z
        .object({
          from: z.string().describe("Start of the pagination range.").optional(),
          to: z.string().describe("End of the pagination range.").optional(),
          createdDateFrom: z.string().describe("Minimum creation date.").optional(),
          createdDateTo: z.string().describe("Maximum creation date.").optional(),
          value: z.number().describe("Invoice value.").optional(),
          status: z.string().describe("Invoice status: Paid, Cancelled or Open.").optional(),
          friendlyId: z.string().describe("Human readable invoice identifier.").optional(),
          creditAccountId: z.string().describe("Credit account identifier.").optional(),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            from: z.string().optional(),
            to: z.string().optional(),
            createdDateFrom: z.string().optional(),
            createdDateTo: z.string().optional(),
            value: z.number().optional(),
            status: z.string().optional(),
            friendlyId: z.string().optional(),
            creditAccountId: z.string().optional(),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.searchAllInvoices(
          {
            from: args.from,
            to: args.to,
            createdDateFrom: args.createdDateFrom,
            createdDateTo: args.createdDateTo,
            value: args.value,
            status: args.status,
            friendlyId: args.friendlyId,
            creditAccountId: args.creditAccountId,
          },
          { accept: args.accept, contentType: args.contentType }
        );
      },
    }),
    tool({
      name: "customer_credit_get_store_config",
      description: "Retrieve the store configuration of the Customer Credit module.",
      method: "GET",
      path: "/api/creditcontrol/storeconfig",
      operationId: "Retrievestoreconfiguration",
      inputSchema: z.object({ accept: acceptSchema.optional(), contentType: contentTypeSchema.optional() }).strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({ accept: acceptSchema.optional(), contentType: contentTypeSchema.optional() })
          .strict()
          .parse(input);
        return client.getStoreConfig({ accept: args.accept, contentType: args.contentType });
      },
    }),
    tool({
      name: "customer_credit_save_store_config",
      description: "Create or change the store configuration of the Customer Credit module.",
      method: "PUT",
      path: "/api/creditcontrol/storeconfig",
      operationId: "Createorchangestoreconfiguration",
      inputSchema: z
        .object({
          automaticCheckingAccountCreationEnabled: z
            .boolean()
            .describe("Whether checking accounts are created automatically."),
          dailyInterestRate: z.string().min(1).describe("Daily interest rate as a decimal string."),
          defaultCreditValue: z.string().min(1).describe("Default credit value as a decimal string."),
          invoicePostponementLimit: z.string().min(1).describe("Maximum postponements per invoice."),
          maxPostponementDays: z.string().min(1).describe("Maximum postponement window in days."),
          maxPreAuthorizationGrowthRate: z.string().min(1).describe("Maximum pre-authorization growth rate."),
          myCreditsEnabled: z.boolean().describe("Whether the My Credits feature is enabled."),
          postponementEnabled: z.boolean().describe("Whether invoice postponement is enabled."),
          taxRate: z.string().min(1).describe("Tax rate as a decimal string."),
          toleranceEnabled: z.boolean().describe("Whether tolerance is enabled for accounts."),
          accept: acceptSchema.optional(),
          contentType: contentTypeSchema.optional(),
        })
        .strict(),
      handler: async (input: unknown) => {
        const args = z
          .object({
            automaticCheckingAccountCreationEnabled: z.boolean(),
            dailyInterestRate: z.string().min(1),
            defaultCreditValue: z.string().min(1),
            invoicePostponementLimit: z.string().min(1),
            maxPostponementDays: z.string().min(1),
            maxPreAuthorizationGrowthRate: z.string().min(1),
            myCreditsEnabled: z.boolean(),
            postponementEnabled: z.boolean(),
            taxRate: z.string().min(1),
            toleranceEnabled: z.boolean(),
            accept: acceptSchema.optional(),
            contentType: contentTypeSchema.optional(),
          })
          .strict()
          .parse(input);
        return client.saveStoreConfig(
          {
            automaticCheckingAccountCreationEnabled: args.automaticCheckingAccountCreationEnabled,
            dailyInterestRate: args.dailyInterestRate,
            defaultCreditValue: args.defaultCreditValue,
            invoicePostponementLimit: args.invoicePostponementLimit,
            maxPostponementDays: args.maxPostponementDays,
            maxPreAuthorizationGrowthRate: args.maxPreAuthorizationGrowthRate,
            myCreditsEnabled: args.myCreditsEnabled,
            postponementEnabled: args.postponementEnabled,
            taxRate: args.taxRate,
            toleranceEnabled: args.toleranceEnabled,
          },
          { accept: args.accept, contentType: args.contentType }
        );
      },
    }),
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new CustomerCreditClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new CustomerCreditClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return found.handler(args);
    },
  };
}
