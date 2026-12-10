import { z } from "zod";
import { EnvoiceClient, type ClientOptions, type JsonValue } from "./client.js";

export type ToolInput = Record<string, unknown>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: ToolInput) => Promise<unknown>;
}

interface QuerySpec {
  field: string;
  query: string;
  schema: z.ZodTypeAny;
  description: string;
}

interface EndpointSpec {
  name: string;
  summary: string;
  method: string;
  path: string;
  operationId: string;
  query?: QuerySpec[];
  body?: z.ZodTypeAny;
  invoke: (client: EnvoiceClient, input: ToolInput) => Promise<unknown>;
}

const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

const objectBody: z.ZodTypeAny = z.record(jsonValue);
const intBody: z.ZodTypeAny = z.number().int();

const Q = {
  id: { field: "id", query: "id", schema: z.number().int(), description: "Entity id." },
  page: {
    field: "page",
    query: "queryOptions.page",
    schema: z.number().int().optional(),
    description: "Zero-based page index.",
  },
  pageSize: {
    field: "pageSize",
    query: "queryOptions.pageSize",
    schema: z.number().int().optional(),
    description: "Number of records returned per page.",
  },
  query: {
    field: "query",
    query: "query",
    schema: z.string().optional(),
    description: "Free-text search query.",
  },
  orderBy: {
    field: "orderBy",
    query: "queryOptions.orderBy",
    schema: z.string().optional(),
    description: "Field used for ordering.",
  },
  order: {
    field: "order",
    query: "queryOptions.order",
    schema: z.enum(["None", "Asc", "Desc"]).optional(),
    description: "Sort direction.",
  },
  signedVersion: {
    field: "signedVersion",
    query: "signedVersion",
    schema: z.boolean().optional(),
    description: "Return the digitally signed PDF version when available.",
  },
  orderId: {
    field: "orderId",
    query: "orderId",
    schema: z.number().int(),
    description: "Id of the order.",
  },
  workTypeId: {
    field: "workTypeId",
    query: "workTypeId",
    schema: z.number().int(),
    description: "Id of the work type.",
  },
} satisfies Record<string, QuerySpec>;

const str = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);
const num = (value: unknown): number => (typeof value === "number" ? value : Number(value));
const optNum = (value: unknown): number | undefined => (typeof value === "number" ? value : undefined);
const optBool = (value: unknown): boolean | undefined => (typeof value === "boolean" ? value : undefined);
const json = (value: unknown): JsonValue => value as JsonValue;
const orderEnum = (value: unknown): "None" | "Asc" | "Desc" | undefined =>
  value === "None" || value === "Asc" || value === "Desc" ? value : undefined;

const auth = (input: ToolInput): { key: string | undefined; secret: string | undefined } => ({
  key: str(input.key),
  secret: str(input.secret),
});

const pagination = (input: ToolInput): { page: number | undefined; pageSize: number | undefined } => ({
  page: optNum(input.page),
  pageSize: optNum(input.pageSize),
});

const ENDPOINTS: EndpointSpec[] = [
  {
    name: "client-all",
    summary: "Return all clients for the account.",
    method: "GET",
    path: "/api/client/all",
    operationId: "ClientApi_All",
    invoke: (c, p) => c.clientAll(auth(p)),
  },
  {
    name: "client-can-delete",
    summary: "Check if the provided client can be deleted.",
    method: "GET",
    path: "/api/client/candelete",
    operationId: "ClientApi_CanDelete",
    query: [Q.id],
    invoke: (c, p) => c.clientCanDelete({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "client-delete",
    summary: "Delete an existing client.",
    method: "POST",
    path: "/api/client/delete",
    operationId: "ClientApi_Delete",
    body: objectBody,
    invoke: (c, p) => c.clientDelete({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "client-details",
    summary: "Return client details including activities and invoices.",
    method: "GET",
    path: "/api/client/details",
    operationId: "ClientApi_Details",
    query: [Q.id],
    invoke: (c, p) => c.clientDetails({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "client-new",
    summary: "Create a client.",
    method: "POST",
    path: "/api/client/new",
    operationId: "ClientApi_New",
    body: objectBody,
    invoke: (c, p) => c.clientNew({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "client-update",
    summary: "Update an existing client.",
    method: "POST",
    path: "/api/client/update",
    operationId: "ClientApi_Update",
    body: objectBody,
    invoke: (c, p) => c.clientUpdate({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "estimation-all",
    summary: "Return all estimations for the account.",
    method: "GET",
    path: "/api/estimation/all",
    operationId: "EstimationApi_All",
    query: [Q.page, Q.pageSize],
    invoke: (c, p) => c.estimationAll({ ...auth(p), ...pagination(p) }),
  },
  {
    name: "estimation-change-status",
    summary: "Change estimation status.",
    method: "POST",
    path: "/api/estimation/changestatus",
    operationId: "EstimationApi_ChangeStatus",
    body: objectBody,
    invoke: (c, p) => c.estimationChangeStatus({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "estimation-convert",
    summary: "Convert the estimation to an invoice.",
    method: "POST",
    path: "/api/estimation/convert",
    operationId: "EstimationApi_Convert",
    body: intBody,
    invoke: (c, p) => c.estimationConvert({ ...auth(p), body: num(p.body) }),
  },
  {
    name: "estimation-delete",
    summary: "Delete an existing estimation.",
    method: "POST",
    path: "/api/estimation/delete",
    operationId: "EstimationApi_Delete",
    body: objectBody,
    invoke: (c, p) => c.estimationDelete({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "estimation-details",
    summary: "Return estimation data.",
    method: "GET",
    path: "/api/estimation/details",
    operationId: "EstimationApi_Details",
    query: [Q.id],
    invoke: (c, p) => c.estimationDetails({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "estimation-new",
    summary: "Create an estimation.",
    method: "POST",
    path: "/api/estimation/new",
    operationId: "EstimationApi_New",
    body: objectBody,
    invoke: (c, p) => c.estimationNew({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "estimation-send-to-client",
    summary: "Send the provided estimation to the client.",
    method: "POST",
    path: "/api/estimation/sendtoclient",
    operationId: "EstimationApi_SendToClient",
    body: objectBody,
    invoke: (c, p) => c.estimationSendToClient({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "estimation-status",
    summary: "Retrieve the status of the estimation.",
    method: "GET",
    path: "/api/estimation/status",
    operationId: "EstimationApi_Status",
    query: [Q.id],
    invoke: (c, p) => c.estimationStatus({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "estimation-update",
    summary: "Update an existing estimation.",
    method: "POST",
    path: "/api/estimation/update",
    operationId: "EstimationApi_Update",
    body: objectBody,
    invoke: (c, p) => c.estimationUpdate({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "estimation-uri",
    summary: "Return the unique url to the client's estimation.",
    method: "GET",
    path: "/api/estimation/uri",
    operationId: "EstimationApi_Uri",
    query: [Q.id],
    invoke: (c, p) => c.estimationUri({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "general-countries",
    summary: "Return all of the platform supported countries.",
    method: "GET",
    path: "/api/general/countries",
    operationId: "GeneralApi_Countries",
    invoke: (c, p) => c.generalCountries(auth(p)),
  },
  {
    name: "general-currencies",
    summary: "Return all of the platform supported currencies.",
    method: "GET",
    path: "/api/general/currencies",
    operationId: "GeneralApi_Currencies",
    invoke: (c, p) => c.generalCurrencies(auth(p)),
  },
  {
    name: "general-date-formats",
    summary: "Return all of the platform supported date formats.",
    method: "GET",
    path: "/api/general/dateformats",
    operationId: "GeneralApi_DateFormats",
    invoke: (c, p) => c.generalDateFormats(auth(p)),
  },
  {
    name: "general-ui-languages",
    summary: "Return all of the platform supported UI languages.",
    method: "GET",
    path: "/api/general/uilanguages",
    operationId: "GeneralApi_UiLanguages",
    invoke: (c, p) => c.generalUiLanguages(auth(p)),
  },
  {
    name: "invoice-all",
    summary: "Return all invoices for the account.",
    method: "GET",
    path: "/api/invoice/all",
    operationId: "InvoiceApi_All",
    query: [Q.page, Q.pageSize],
    invoke: (c, p) => c.invoiceAll({ ...auth(p), ...pagination(p) }),
  },
  {
    name: "invoice-all-categories",
    summary: "Return all invoice categories for the account.",
    method: "GET",
    path: "/api/invoice/allcategories",
    operationId: "InvoiceApi_AllCategories",
    query: [Q.query],
    invoke: (c, p) => c.invoiceAllCategories({ ...auth(p), query: str(p.query) }),
  },
  {
    name: "invoice-change-status",
    summary: "Change invoice status.",
    method: "POST",
    path: "/api/invoice/changestatus",
    operationId: "InvoiceApi_ChangeStatus",
    body: objectBody,
    invoke: (c, p) => c.invoiceChangeStatus({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "invoice-delete",
    summary: "Delete an existing invoice.",
    method: "POST",
    path: "/api/invoice/delete",
    operationId: "InvoiceApi_Delete",
    body: objectBody,
    invoke: (c, p) => c.invoiceDelete({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "invoice-delete-category",
    summary: "Delete an existing invoice category.",
    method: "POST",
    path: "/api/invoice/deletecategory",
    operationId: "InvoiceApi_DeleteCategory",
    body: objectBody,
    invoke: (c, p) => c.invoiceDeleteCategory({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "invoice-details",
    summary: "Return invoice data.",
    method: "GET",
    path: "/api/invoice/details",
    operationId: "InvoiceApi_Details",
    query: [Q.id],
    invoke: (c, p) => c.invoiceDetails({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "invoice-new",
    summary: "Create an invoice.",
    method: "POST",
    path: "/api/invoice/new",
    operationId: "InvoiceApi_New",
    body: objectBody,
    invoke: (c, p) => c.invoiceNew({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "invoice-new-category",
    summary: "Create an invoice category.",
    method: "POST",
    path: "/api/invoice/newcategory",
    operationId: "InvoiceApi_NewCategory",
    body: objectBody,
    invoke: (c, p) => c.invoiceNewCategory({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "invoice-pdf",
    summary: "Return the PDF for the invoice.",
    method: "GET",
    path: "/api/invoice/pdf",
    operationId: "InvoiceApi_Pdf",
    query: [Q.id, Q.signedVersion],
    invoke: (c, p) => c.invoicePdf({ ...auth(p), id: num(p.id), signedVersion: optBool(p.signedVersion) }),
  },
  {
    name: "invoice-send-to-accountant",
    summary: "Send the provided invoice to the accountant.",
    method: "POST",
    path: "/api/invoice/sendtoaccountant",
    operationId: "InvoiceApi_SendToAccountant",
    body: objectBody,
    invoke: (c, p) => c.invoiceSendToAccountant({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "invoice-send-to-client",
    summary: "Send the provided invoice to the client.",
    method: "POST",
    path: "/api/invoice/sendtoclient",
    operationId: "InvoiceApi_SendToClient",
    body: objectBody,
    invoke: (c, p) => c.invoiceSendToClient({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "invoice-status",
    summary: "Retrieve the status of the invoice.",
    method: "GET",
    path: "/api/invoice/status",
    operationId: "InvoiceApi_Status",
    query: [Q.id],
    invoke: (c, p) => c.invoiceStatus({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "invoice-update",
    summary: "Update an existing invoice.",
    method: "POST",
    path: "/api/invoice/update",
    operationId: "InvoiceApi_Update",
    body: objectBody,
    invoke: (c, p) => c.invoiceUpdate({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "invoice-update-category",
    summary: "Update an existing invoice category.",
    method: "POST",
    path: "/api/invoice/updatecategory",
    operationId: "InvoiceApi_UpdateCategory",
    body: objectBody,
    invoke: (c, p) => c.invoiceUpdateCategory({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "invoice-uri",
    summary: "Return the unique url to the client's invoice.",
    method: "GET",
    path: "/api/invoice/uri",
    operationId: "InvoiceApi_Uri",
    query: [Q.id],
    invoke: (c, p) => c.invoiceUri({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "order-all",
    summary: "Return all orders for the account.",
    method: "GET",
    path: "/api/order/all",
    operationId: "OrderApi_All",
    query: [Q.page, Q.pageSize],
    invoke: (c, p) => c.orderAll({ ...auth(p), ...pagination(p) }),
  },
  {
    name: "order-change-shipping-details",
    summary: "Change order shipping details.",
    method: "POST",
    path: "/api/order/changeshippingdetails",
    operationId: "OrderApi_ChangeShippingDetails",
    query: [Q.orderId],
    body: objectBody,
    invoke: (c, p) => c.orderChangeShippingDetails({ ...auth(p), orderId: num(p.orderId), body: json(p.body) }),
  },
  {
    name: "order-change-status",
    summary: "Change order status.",
    method: "POST",
    path: "/api/order/changestatus",
    operationId: "OrderApi_ChangeStatus",
    body: objectBody,
    invoke: (c, p) => c.orderChangeStatus({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "order-delete",
    summary: "Delete an existing order.",
    method: "POST",
    path: "/api/order/delete",
    operationId: "OrderApi_Delete",
    body: objectBody,
    invoke: (c, p) => c.orderDelete({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "order-details",
    summary: "Return order details.",
    method: "GET",
    path: "/api/order/details",
    operationId: "OrderApi_Details",
    query: [Q.id],
    invoke: (c, p) => c.orderDetails({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "order-new",
    summary: "Create an order.",
    method: "POST",
    path: "/api/order/new",
    operationId: "OrderApi_New",
    body: objectBody,
    invoke: (c, p) => c.orderNew({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "payment-supported",
    summary: "Return all supported payment gateways.",
    method: "GET",
    path: "/api/payment/supported",
    operationId: "PaymentApi_Supported",
    invoke: (c, p) => c.paymentSupported(auth(p)),
  },
  {
    name: "payment-link-all",
    summary: "Return all payment links for the account.",
    method: "GET",
    path: "/api/paymentlink/all",
    operationId: "PaymentLinkApi_All",
    query: [Q.page, Q.pageSize],
    invoke: (c, p) => c.paymentLinkAll({ ...auth(p), ...pagination(p) }),
  },
  {
    name: "payment-link-delete",
    summary: "Delete an existing payment link.",
    method: "POST",
    path: "/api/paymentlink/delete",
    operationId: "PaymentLinkApi_Delete",
    body: objectBody,
    invoke: (c, p) => c.paymentLinkDelete({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "payment-link-new",
    summary: "Create a payment link.",
    method: "POST",
    path: "/api/paymentlink/new",
    operationId: "PaymentLinkApi_New",
    body: objectBody,
    invoke: (c, p) => c.paymentLinkNew({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "payment-link-uri",
    summary: "Return the unique url to the client's payment link.",
    method: "GET",
    path: "/api/paymentlink/uri",
    operationId: "PaymentLinkApi_Uri",
    query: [Q.id],
    invoke: (c, p) => c.paymentLinkUri({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "product-all",
    summary: "Return all products for the account.",
    method: "GET",
    path: "/api/product/all",
    operationId: "ProductApi_All",
    query: [Q.page, Q.pageSize],
    invoke: (c, p) => c.productAll({ ...auth(p), ...pagination(p) }),
  },
  {
    name: "product-delete",
    summary: "Delete an existing product.",
    method: "POST",
    path: "/api/product/delete",
    operationId: "ProductApi_Delete",
    body: objectBody,
    invoke: (c, p) => c.productDelete({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "product-details",
    summary: "Return product details.",
    method: "GET",
    path: "/api/product/details",
    operationId: "ProductApi_Details",
    query: [Q.id],
    invoke: (c, p) => c.productDetails({ ...auth(p), id: num(p.id) }),
  },
  {
    name: "product-new",
    summary: "Create a product.",
    method: "POST",
    path: "/api/product/new",
    operationId: "ProductApi_New",
    body: objectBody,
    invoke: (c, p) => c.productNew({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "product-update",
    summary: "Update an existing product.",
    method: "POST",
    path: "/api/product/update",
    operationId: "ProductApi_Update",
    body: objectBody,
    invoke: (c, p) => c.productUpdate({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "tax-all",
    summary: "Return all taxes for the account.",
    method: "GET",
    path: "/api/tax/all",
    operationId: "TaxApi_All",
    invoke: (c, p) => c.taxAll(auth(p)),
  },
  {
    name: "tax-delete",
    summary: "Delete an existing tax.",
    method: "POST",
    path: "/api/tax/delete",
    operationId: "TaxApi_Delete",
    body: objectBody,
    invoke: (c, p) => c.taxDelete({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "tax-new",
    summary: "Create a tax.",
    method: "POST",
    path: "/api/tax/new",
    operationId: "TaxApi_New",
    body: objectBody,
    invoke: (c, p) => c.taxNew({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "tax-update",
    summary: "Update an existing tax.",
    method: "POST",
    path: "/api/tax/update",
    operationId: "TaxApi_Update",
    body: objectBody,
    invoke: (c, p) => c.taxUpdate({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "work-type-all",
    summary: "Return all work types for the account.",
    method: "GET",
    path: "/api/worktype/all",
    operationId: "WorkTypeApi_All",
    invoke: (c, p) => c.workTypeAll(auth(p)),
  },
  {
    name: "work-type-delete",
    summary: "Delete an existing work type.",
    method: "POST",
    path: "/api/worktype/delete",
    operationId: "WorkTypeApi_Delete",
    body: objectBody,
    invoke: (c, p) => c.workTypeDelete({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "work-type-details",
    summary: "Return work type details.",
    method: "GET",
    path: "/api/worktype/details",
    operationId: "WorkTypeApi_Details",
    query: [Q.workTypeId],
    invoke: (c, p) => c.workTypeDetails({ ...auth(p), workTypeId: num(p.workTypeId) }),
  },
  {
    name: "work-type-new",
    summary: "Create a work type.",
    method: "POST",
    path: "/api/worktype/new",
    operationId: "WorkTypeApi_New",
    body: objectBody,
    invoke: (c, p) => c.workTypeNew({ ...auth(p), body: json(p.body) }),
  },
  {
    name: "work-type-search",
    summary: "Return all work types for the account that match the query param.",
    method: "GET",
    path: "/api/worktype/search",
    operationId: "WorkTypeApi_Search",
    query: [Q.query, Q.orderBy, Q.order, Q.page, Q.pageSize],
    invoke: (c, p) =>
      c.workTypeSearch({
        ...auth(p),
        query: str(p.query),
        orderBy: str(p.orderBy),
        order: orderEnum(p.order),
        page: optNum(p.page),
        pageSize: optNum(p.pageSize),
      }),
  },
  {
    name: "work-type-update",
    summary: "Update an existing work type.",
    method: "POST",
    path: "/api/worktype/update",
    operationId: "WorkTypeApi_Update",
    body: objectBody,
    invoke: (c, p) => c.workTypeUpdate({ ...auth(p), body: json(p.body) }),
  },
];

const authShape: Record<string, z.ZodTypeAny> = {
  key: z.string().min(1).optional().describe("Account API key, sent as the x-auth-key header."),
  secret: z.string().min(1).optional().describe("Account API secret, sent as the x-auth-secret header."),
};

function buildTool(spec: EndpointSpec, options: ClientOptions): McpTool {
  const shape: Record<string, z.ZodTypeAny> = { ...authShape };
  for (const param of spec.query ?? []) {
    shape[param.field] = param.schema.describe(param.description);
  }
  if (spec.body) {
    shape.body = spec.body.describe("JSON request body for this endpoint.");
  }
  const inputSchema = z.object(shape).strict();
  return {
    name: spec.name,
    description: spec.summary,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input: ToolInput): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as ToolInput;
      return spec.invoke(new EnvoiceClient(options), parsed);
    },
  };
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  return ENDPOINTS.map((spec) => buildTool(spec, options));
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
