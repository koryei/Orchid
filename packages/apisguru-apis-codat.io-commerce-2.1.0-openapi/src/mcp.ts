import { z } from "zod";
import {
  CommerceClient,
  ENDPOINT_PATHS,
  type ClientOptions,
  type CommercePage,
  type CompanyInfo,
  type Customer,
  type Dispute,
  type Location,
  type Order,
  type Payment,
  type PaymentMethod,
  type Product,
  type ProductCategory,
  type TaxComponentsResponse,
  type Transaction,
} from "./client.js";

const PageNumber = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Page number to return. Codat paging starts at page 1.");

const PageSize = z
  .number()
  .int()
  .min(1)
  .max(5000)
  .optional()
  .describe("Number of records to return in a page (1-5000, default 100).");

const Query = z
  .string()
  .min(1)
  .optional()
  .describe("Codat query string used to filter results, for example `status=Paid`.");

const OrderBy = z
  .string()
  .min(1)
  .optional()
  .describe("Field to order results by. Prefix with `-` for descending order.");

const CompanyId = z.string().min(1).describe("Unique identifier for the SMB company in Codat.");

const ConnectionId = z.string().min(1).describe("Unique identifier for a company's data connection.");

export const CompanyPathInput = z.object({
  companyId: CompanyId,
  connectionId: ConnectionId,
});

export const PagedCompanyPathInput = z.object({
  companyId: CompanyId,
  connectionId: ConnectionId,
  page: PageNumber,
  pageSize: PageSize,
  query: Query,
  orderBy: OrderBy,
});

export type CompanyPathInput = z.infer<typeof CompanyPathInput>;
export type PagedCompanyPathInput = z.infer<typeof PagedCompanyPathInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

type McpToolUnion =
  | McpTool<CompanyPathInput, CompanyInfo>
  | McpTool<CompanyPathInput, CommercePage<Location>>
  | McpTool<CompanyPathInput, TaxComponentsResponse>
  | McpTool<PagedCompanyPathInput, CommercePage<Customer>>
  | McpTool<PagedCompanyPathInput, CommercePage<Dispute>>
  | McpTool<PagedCompanyPathInput, CommercePage<Order>>
  | McpTool<PagedCompanyPathInput, CommercePage<PaymentMethod>>
  | McpTool<PagedCompanyPathInput, CommercePage<Payment>>
  | McpTool<PagedCompanyPathInput, CommercePage<ProductCategory>>
  | McpTool<PagedCompanyPathInput, CommercePage<Product>>
  | McpTool<PagedCompanyPathInput, CommercePage<Transaction>>;

export function createTools(options: ClientOptions = {}): McpToolUnion[] {
  const client = new CommerceClient(options);
  const paged = (params: PagedCompanyPathInput): PagedCompanyPathInput => params;
  return [
    {
      name: "list_customers",
      description:
        "List every commerce customer of a company's data connection, including contact details, addresses and default currency.",
      method: "GET",
      path: ENDPOINT_PATHS.customers,
      operationId: "list-customers",
      inputSchema: PagedCompanyPathInput,
      handler: (input: PagedCompanyPathInput) => client.listCustomers(paged(input)),
    },
    {
      name: "list_disputes",
      description:
        "List payment disputes raised by customers, with status, disputed transactions and total amounts.",
      method: "GET",
      path: ENDPOINT_PATHS.disputes,
      operationId: "list-disputes",
      inputSchema: PagedCompanyPathInput,
      handler: (input: PagedCompanyPathInput) => client.listDisputes(paged(input)),
    },
    {
      name: "get_company_info",
      description:
        "Retrieve commercial details about the company as seen in the commerce platform: legal name, addresses, phone numbers, weblinks and account balances.",
      method: "GET",
      path: ENDPOINT_PATHS.companyInfo,
      operationId: "get-company-info",
      inputSchema: CompanyPathInput,
      handler: (input: CompanyPathInput) => client.getCompanyInfo(input),
    },
    {
      name: "list_locations",
      description:
        "Retrieve the geographic locations of the company's commerce platform where stock is held or orders were placed.",
      method: "GET",
      path: ENDPOINT_PATHS.locations,
      operationId: "list-locations",
      inputSchema: CompanyPathInput,
      handler: (input: CompanyPathInput) => client.listLocations(input),
    },
    {
      name: "list_orders",
      description:
        "List orders placed or held on the linked commerce platform, including line items, payments, service charges and totals.",
      method: "GET",
      path: ENDPOINT_PATHS.orders,
      operationId: "list-orders",
      inputSchema: PagedCompanyPathInput,
      handler: (input: PagedCompanyPathInput) => client.listOrders(paged(input)),
    },
    {
      name: "list_payment_methods",
      description: "List the payment methods configured in the linked commerce platform.",
      method: "GET",
      path: ENDPOINT_PATHS.paymentMethods,
      operationId: "list-payment-methods",
      inputSchema: PagedCompanyPathInput,
      handler: (input: PagedCompanyPathInput) => client.listPaymentMethods(paged(input)),
    },
    {
      name: "list_payments",
      description:
        "List payments made by customers, including amounts, currencies, providers and statuses.",
      method: "GET",
      path: ENDPOINT_PATHS.payments,
      operationId: "list-payments",
      inputSchema: PagedCompanyPathInput,
      handler: (input: PagedCompanyPathInput) => client.listPayments(paged(input)),
    },
    {
      name: "list_product_categories",
      description:
        "List product categories used to classify products, including ancestor references and child flags.",
      method: "GET",
      path: ENDPOINT_PATHS.productCategories,
      operationId: "list-product-categories",
      inputSchema: PagedCompanyPathInput,
      handler: (input: PagedCompanyPathInput) => client.listProductCategories(paged(input)),
    },
    {
      name: "list_products",
      description:
        "List the company's product inventory with variants, prices, stock levels and tax settings.",
      method: "GET",
      path: ENDPOINT_PATHS.products,
      operationId: "list-products",
      inputSchema: PagedCompanyPathInput,
      handler: (input: PagedCompanyPathInput) => client.listProducts(paged(input)),
    },
    {
      name: "get_tax_components",
      description:
        "List tax rates from the commerce platform, including tax rate names, values and compound flags.",
      method: "GET",
      path: ENDPOINT_PATHS.taxComponents,
      operationId: "get-tax-components",
      inputSchema: CompanyPathInput,
      handler: (input: CompanyPathInput) => client.getTaxComponents(input),
    },
    {
      name: "list_transactions",
      description:
        "List all financial transactions recorded in the commerce or point of sale system, such as payments, service charges and fees.",
      method: "GET",
      path: ENDPOINT_PATHS.transactions,
      operationId: "list-transactions",
      inputSchema: PagedCompanyPathInput,
      handler: (input: PagedCompanyPathInput) => client.listTransactions(paged(input)),
    },
  ];
}

export const MCP_TOOLS: readonly McpToolUnion[] = createTools();

export function findTool(name: string): McpToolUnion | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
