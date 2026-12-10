import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonRecord } from "./client";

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

/** Semantic MCP server exposing every operation of the Ecwid element API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cloud-elements.com-ecwid-api-v2-swagger";
const SERVER_VERSION = "0.0.1";

const id = z.string().min(1);
const objectName = z.string().min(1).describe("The name of the object, e.g. customers or orders");
const objectId = z.string().min(1).describe("The ID of the parent object");
const childObjectName = z.string().min(1).describe("The name of the child object");
const childObjectId = z.string().min(1).describe("The ID of the child object");
const pageSize = z.number().int().positive().optional().describe("Page size, defaults to 200");
const nextPage = z.string().min(1).optional().describe("Cursor from the elements-next-page-token header");
const fields = z.string().min(1).optional().describe("Single field or comma-separated list of fields to return");
const where = z.string().min(1).optional().describe("CEQL search expression without the WHERE keyword");
const version = z.enum(["Hydrogen", "Helium"]).optional().describe("Elements metadata version");
const record = z.record(z.string(), z.unknown()).describe("Object payload");

const pageShape = { where, pageSize, nextPage, fields };

const pagedSchema = z.object(pageShape).strict();
const idOnlySchema = z.object({ id }).strict();
const objectOnlySchema = z.object({ objectName }).strict();
const objectWithPageSchema = z.object({ objectName, ...pageShape }).strict();
const parentChildSchema = z.object({ objectName, objectId }).strict();
const parentChildPageSchema = z.object({ objectName, objectId, ...pageShape }).strict();
const grandChildSchema = z.object({ objectName, objectId, childObjectName, childObjectId }).strict();
const bulkIdSchema = z.object({ id }).strict();
const bulkResultSchema = z.object({ id, objectName }).strict();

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

function tool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  handler: (input: unknown) => Promise<McpToolResult>
): McpTool<Schema> {
  return { name, description, method, path, operationId, inputSchema, handler };
}

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 * One tool per OpenAPI operation, with a strict Zod input schema.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const bulkDownloadSchema = z
    .object({
      objectName: z.string().min(1).describe("Object to download, e.g. customers"),
      format: z.enum(["application/json", "txt/csv", "application/jsonl"]).describe("Download file format"),
      where: where,
      selectFields: z.string().min(1).optional().describe("Comma-separated fields to select"),
      from: z.string().min(1).optional().describe("Filter created/updated from, ISO-8601"),
      to: z.string().min(1).optional().describe("Filter created/updated to, ISO-8601"),
      pageSize: z.number().int().positive().optional().describe("Records per page"),
      limit: z.number().int().positive().optional().describe("Maximum number of records"),
      apiLimit: z.number().int().positive().optional().describe("Provider API request limit"),
      continueFromJobId: z.number().int().optional().describe("Resume from this job ID"),
      filterDateField: z.string().min(1).optional().describe("Date field used by from/to"),
      filterNulls: z.boolean().optional().describe("Drop null values"),
      notificationUrl: z.string().url().optional().describe("URL notified when the job completes"),
    })
    .strict();

  const bulkQuerySchema = z
    .object({
      q: z.string().min(1).optional().describe("CEQL query, all objects are returned when omitted"),
      lastRunDate: z.string().min(1).optional().describe("Last time this query was run"),
      from: z.string().min(1).optional().describe("Created/updated from date"),
      to: z.string().min(1).optional().describe("Created/updated to date"),
      callbackUrl: z.string().url().optional().describe("URL notified when the job completes"),
      metaData: z.string().min(1).optional().describe("JSON metadata with callback-payload and fileName"),
    })
    .strict();

  const bulkUploadSchema = z
    .object({
      objectName: z.string().min(1).describe("Object the file is loaded into"),
      callbackUrl: z.string().url().optional().describe("URL notified when the job completes"),
      metaData: z.string().min(1).optional().describe("JSON metadata with path, format and callback-payload"),
      file: z.string().min(1).optional().describe("File content, one JSON record per line"),
    })
    .strict();

  const objectBodySchema = z.object({ objectName, body: record }).strict();
  const objectByIdBodySchema = z.object({ objectName, objectId, body: record }).strict();
  const childBodySchema = z.object({ objectName, objectId, childObjectName, body: record }).strict();
  const childByIdBodySchema = z
    .object({ objectName, objectId, childObjectName, childObjectId, body: record })
    .strict();

  return [
    tool(
      "bulk_download",
      "Create a new asynchronous bulk download job (POST /bulk/download).",
      "POST",
      "/bulk/download",
      "createBulkDownload",
      bulkDownloadSchema,
      (input) =>
        run(bulkDownloadSchema, input, async (p) =>
          client.createBulkDownload({
            objectName: p.objectName,
            format: p.format,
            where: p.where,
            selectFields: p.selectFields,
            from: p.from,
            to: p.to,
            pageSize: p.pageSize,
            limit: p.limit,
            apiLimit: p.apiLimit,
            continueFromJobId: p.continueFromJobId,
            filterDateField: p.filterDateField,
            filterNulls: p.filterNulls,
            notificationUrl: p.notificationUrl,
          })
        )
    ),
    tool(
      "bulk_jobs",
      "Fetch all the bulk jobs for an instance (GET /bulk/jobs).",
      "GET",
      "/bulk/jobs",
      "getBulkJobs",
      pagedSchema,
      (input) => run(pagedSchema, input, async (p) => client.getBulkJobs(p))
    ),
    tool(
      "bulk_query",
      "Create an asynchronous bulk query job (POST /bulk/query).",
      "POST",
      "/bulk/query",
      "createBulkQuery",
      bulkQuerySchema,
      (input) =>
        run(bulkQuerySchema, input, async (p) =>
          client.createBulkQuery(
            { q: p.q, lastRunDate: p.lastRunDate, from: p.from, to: p.to },
            { callbackUrl: p.callbackUrl, metaData: p.metaData }
          )
        )
    ),
    tool(
      "bulk_cancel",
      "Cancel an asynchronous bulk query job (PUT /bulk/{id}/cancel).",
      "PUT",
      "/bulk/{id}/cancel",
      "replaceBulkCancel",
      bulkIdSchema,
      (input) => run(bulkIdSchema, input, async (p) => client.replaceBulkCancel(p.id))
    ),
    tool(
      "bulk_errors",
      "Retrieve the errors of a bulk job (GET /bulk/{id}/errors).",
      "GET",
      "/bulk/{id}/errors",
      "getBulkErrors",
      z.object({ id, pageSize, nextPage, fields }).strict(),
      (input) =>
        run(
          z.object({ id, pageSize, nextPage, fields }).strict(),
          input,
          async (p) => client.getBulkErrors(p.id, { pageSize: p.pageSize, nextPage: p.nextPage, fields: p.fields })
        )
    ),
    tool(
      "bulk_status",
      "Retrieve the status of a bulk job (GET /bulk/{id}/status).",
      "GET",
      "/bulk/{id}/status",
      "getBulkStatus",
      bulkIdSchema,
      (input) => run(bulkIdSchema, input, async (p) => client.getBulkStatus(p.id))
    ),
    tool(
      "bulk_results",
      "Retrieve the results of an asynchronous bulk query (GET /bulk/{id}/{objectName}).",
      "GET",
      "/bulk/{id}/{objectName}",
      "getBulkByObjectName",
      bulkResultSchema,
      (input) =>
        run(bulkResultSchema, input, async (p) => client.getBulkByObjectName(p.id, p.objectName))
    ),
    tool(
      "bulk_upload",
      "Upload a file of objects for a bulk load (POST /bulk/{objectName}).",
      "POST",
      "/bulk/{objectName}",
      "createBulkByObjectName",
      bulkUploadSchema,
      (input) =>
        run(bulkUploadSchema, input, async (p) =>
          client.createBulkByObjectName(p.objectName, {
            callbackUrl: p.callbackUrl,
            metaData: p.metaData,
            file: p.file,
          })
        )
    ),
    tool(
      "customers_list",
      "Find customers using a CEQL search expression (GET /customers).",
      "GET",
      "/customers",
      "getCustomers",
      pagedSchema,
      (input) => run(pagedSchema, input, async (p) => client.getCustomers(p))
    ),
    tool(
      "customers_create",
      "Create a new customer (POST /customers).",
      "POST",
      "/customers",
      "createCustomer",
      z.object({ body: record }).strict(),
      (input) =>
        run(z.object({ body: record }).strict(), input, async (p) => client.createCustomer(p.body))
    ),
    tool(
      "customers_delete",
      "Delete a customer by ID (DELETE /customers/{id}).",
      "DELETE",
      "/customers/{id}",
      "deleteCustomerById",
      idOnlySchema,
      (input) =>
        run(idOnlySchema, input, async (p) => {
          await client.deleteCustomerById(p.id);
          return { deleted: p.id };
        })
    ),
    tool(
      "customers_get",
      "Retrieve a customer by ID (GET /customers/{id}).",
      "GET",
      "/customers/{id}",
      "getCustomerById",
      idOnlySchema,
      (input) => run(idOnlySchema, input, async (p) => client.getCustomerById(p.id))
    ),
    tool(
      "customers_update",
      "Partially update a customer by ID (PATCH /customers/{id}).",
      "PATCH",
      "/customers/{id}",
      "updateCustomerById",
      z.object({ id, body: record }).strict(),
      (input) =>
        run(z.object({ id, body: record }).strict(), input, async (p) =>
          client.updateCustomerById(p.id, p.body)
        )
    ),
    tool(
      "customers_orders",
      "List the orders of a customer (GET /customers/{id}/orders).",
      "GET",
      "/customers/{id}/orders",
      "getCustomersOrders",
      z.object({ id, pageSize, nextPage, fields }).strict(),
      (input) =>
        run(
          z.object({ id, pageSize, nextPage, fields }).strict(),
          input,
          async (p) =>
            client.getCustomersOrders(p.id, { pageSize: p.pageSize, nextPage: p.nextPage, fields: p.fields })
        )
    ),
    tool(
      "objects_list",
      "List all available objects (GET /objects).",
      "GET",
      "/objects",
      "getObjects",
      z.object({ version }).strict(),
      (input) => run(z.object({ version }).strict(), input, async (p) => client.getObjects(p.version))
    ),
    tool(
      "objects_docs",
      "Get swagger docs for an object (GET /objects/{objectName}/docs).",
      "GET",
      "/objects/{objectName}/docs",
      "getObjectsObjectNameDocs",
      z
        .object({
          objectName,
          discovery: z.boolean().optional().describe("Include discovery metadata in definitions"),
          resolveReferences: z.boolean().optional().describe("Resolve swagger references"),
          basic: z.boolean().optional().describe("Include only OpenAPI properties"),
          version: z.string().min(1).optional().describe("Element swagger version, -1 for latest"),
        })
        .strict(),
      (input) =>
        run(
          z
            .object({
              objectName,
              discovery: z.boolean().optional(),
              resolveReferences: z.boolean().optional(),
              basic: z.boolean().optional(),
              version: z.string().min(1).optional(),
            })
            .strict(),
          input,
          async (p) =>
            client.getObjectsObjectNameDocs(p.objectName, {
              discovery: p.discovery,
              resolveReferences: p.resolveReferences,
              basic: p.basic,
              version: p.version,
            })
        )
    ),
    tool(
      "objects_metadata",
      "Get the field metadata of an object (GET /objects/{objectName}/metadata).",
      "GET",
      "/objects/{objectName}/metadata",
      "getObjectsObjectNameMetadata",
      z.object({ objectName, version }).strict(),
      (input) =>
        run(z.object({ objectName, version }).strict(), input, async (p) =>
          client.getObjectsObjectNameMetadata(p.objectName, p.version)
        )
    ),
    tool(
      "orders_list",
      "Find orders using a CEQL search expression (GET /orders).",
      "GET",
      "/orders",
      "getOrders",
      pagedSchema,
      (input) => run(pagedSchema, input, async (p) => client.getOrders(p))
    ),
    tool(
      "orders_create",
      "Create an order (POST /orders).",
      "POST",
      "/orders",
      "createOrder",
      z.object({ body: record }).strict(),
      (input) => run(z.object({ body: record }).strict(), input, async (p) => client.createOrder(p.body))
    ),
    tool(
      "orders_delete",
      "Delete an order by ID (DELETE /orders/{id}).",
      "DELETE",
      "/orders/{id}",
      "deleteOrderById",
      idOnlySchema,
      (input) =>
        run(idOnlySchema, input, async (p) => {
          await client.deleteOrderById(p.id);
          return { deleted: p.id };
        })
    ),
    tool(
      "orders_get",
      "Retrieve an order by ID (GET /orders/{id}).",
      "GET",
      "/orders/{id}",
      "getOrderById",
      idOnlySchema,
      (input) => run(idOnlySchema, input, async (p) => client.getOrderById(p.id))
    ),
    tool(
      "orders_update",
      "Partially update an order, optionally with an action (PATCH /orders/{id}).",
      "PATCH",
      "/orders/{id}",
      "updateOrderById",
      z.object({ id, action: z.string().min(1).optional(), body: record }).strict(),
      (input) =>
        run(z.object({ id, action: z.string().min(1).optional(), body: record }).strict(), input, async (p) =>
          client.updateOrderById(p.id, p.body, p.action)
        )
    ),
    tool(
      "orders_payments",
      "Retrieve the payments of an order (GET /orders/{orderId}/payments).",
      "GET",
      "/orders/{orderId}/payments",
      "getOrdersPayments",
      z.object({ orderId: id, pageSize, nextPage, fields }).strict(),
      (input) =>
        run(
          z.object({ orderId: id, pageSize, nextPage, fields }).strict(),
          input,
          async (p) =>
            client.getOrdersPayments(p.orderId, { pageSize: p.pageSize, nextPage: p.nextPage, fields: p.fields })
        )
    ),
    tool(
      "orders_refunds",
      "Retrieve the refunds of an order (GET /orders/{orderId}/refunds).",
      "GET",
      "/orders/{orderId}/refunds",
      "getOrdersRefunds",
      z.object({ orderId: id, pageSize, nextPage, fields }).strict(),
      (input) =>
        run(
          z.object({ orderId: id, pageSize, nextPage, fields }).strict(),
          input,
          async (p) =>
            client.getOrdersRefunds(p.orderId, { pageSize: p.pageSize, nextPage: p.nextPage, fields: p.fields })
        )
    ),
    tool(
      "ping",
      "Ping the element to confirm it has a heartbeat (GET /ping).",
      "GET",
      "/ping",
      "getPing",
      z.object({}).strict(),
      (input) => run(z.object({}).strict(), input, async () => client.getPing())
    ),
    tool(
      "products_list",
      "Find products using a CEQL search expression (GET /products).",
      "GET",
      "/products",
      "getProducts",
      pagedSchema,
      (input) => run(pagedSchema, input, async (p) => client.getProducts(p))
    ),
    tool(
      "products_create",
      "Create a product (POST /products).",
      "POST",
      "/products",
      "createProduct",
      z.object({ body: record }).strict(),
      (input) => run(z.object({ body: record }).strict(), input, async (p) => client.createProduct(p.body))
    ),
    tool(
      "products_delete",
      "Delete a product by ID (DELETE /products/{id}).",
      "DELETE",
      "/products/{id}",
      "deleteProductById",
      idOnlySchema,
      (input) =>
        run(idOnlySchema, input, async (p) => {
          await client.deleteProductById(p.id);
          return { deleted: p.id };
        })
    ),
    tool(
      "products_get",
      "Retrieve a product by ID (GET /products/{id}).",
      "GET",
      "/products/{id}",
      "getProductById",
      idOnlySchema,
      (input) => run(idOnlySchema, input, async (p) => client.getProductById(p.id))
    ),
    tool(
      "products_update",
      "Partially update a product by ID (PATCH /products/{id}).",
      "PATCH",
      "/products/{id}",
      "updateProductById",
      z.object({ id, body: record }).strict(),
      (input) =>
        run(z.object({ id, body: record }).strict(), input, async (p) =>
          client.updateProductById(p.id, p.body)
        )
    ),
    tool(
      "object_search",
      "Search a generic object (GET /{objectName}).",
      "GET",
      "/{objectName}",
      "getByObjectName",
      objectWithPageSchema,
      (input) =>
        run(objectWithPageSchema, input, async (p) =>
          client.getByObjectName(p.objectName, {
            where: p.where,
            pageSize: p.pageSize,
            nextPage: p.nextPage,
            fields: p.fields,
          })
        )
    ),
    tool(
      "object_create",
      "Create a generic object (POST /{objectName}).",
      "POST",
      "/{objectName}",
      "createByObjectName",
      objectBodySchema,
      (input) =>
        run(objectBodySchema, input, async (p) => {
          await client.createByObjectName(p.objectName, p.body);
          return { created: p.objectName };
        })
    ),
    tool(
      "object_delete",
      "Delete a generic object (DELETE /{objectName}/{objectId}).",
      "DELETE",
      "/{objectName}/{objectId}",
      "deleteObjectNameByObjectId",
      parentChildSchema,
      (input) =>
        run(parentChildSchema, input, async (p) => {
          await client.deleteObjectNameByObjectId(p.objectName, p.objectId);
          return { deleted: p.objectId };
        })
    ),
    tool(
      "object_get",
      "Retrieve a generic object (GET /{objectName}/{objectId}).",
      "GET",
      "/{objectName}/{objectId}",
      "getObjectNameByObjectId",
      parentChildSchema,
      (input) =>
        run(parentChildSchema, input, async (p) => client.getObjectNameByObjectId(p.objectName, p.objectId))
    ),
    tool(
      "object_patch",
      "Partially update a generic object (PATCH /{objectName}/{objectId}).",
      "PATCH",
      "/{objectName}/{objectId}",
      "updateObjectNameByObjectId",
      objectByIdBodySchema,
      (input) =>
        run(objectByIdBodySchema, input, async (p) =>
          client.updateObjectNameByObjectId(p.objectName, p.objectId, p.body)
        )
    ),
    tool(
      "object_put",
      "Replace a generic object (PUT /{objectName}/{objectId}).",
      "PUT",
      "/{objectName}/{objectId}",
      "replaceObjectNameByObjectId",
      objectByIdBodySchema,
      (input) =>
        run(objectByIdBodySchema, input, async (p) =>
          client.replaceObjectNameByObjectId(p.objectName, p.objectId, p.body)
        )
    ),
    tool(
      "object_child_search",
      "Search a child object (GET /{objectName}/{objectId}/{childObjectName}).",
      "GET",
      "/{objectName}/{objectId}/{childObjectName}",
      "getObjectNameByChildObjectName",
      z.object({ objectName, objectId, childObjectName, ...pageShape }).strict(),
      (input) =>
        run(
          z.object({ objectName, objectId, childObjectName, ...pageShape }).strict(),
          input,
          async (p) =>
            client.getObjectNameByChildObjectName(p.objectName, p.objectId, p.childObjectName, {
              where: p.where,
              pageSize: p.pageSize,
              nextPage: p.nextPage,
              fields: p.fields,
            })
        )
    ),
    tool(
      "object_child_create",
      "Create a child object (POST /{objectName}/{objectId}/{childObjectName}).",
      "POST",
      "/{objectName}/{objectId}/{childObjectName}",
      "createObjectNameByChildObjectName",
      childBodySchema,
      (input) =>
        run(childBodySchema, input, async (p) => {
          await client.createObjectNameByChildObjectName(p.objectName, p.objectId, p.childObjectName, p.body);
          return { created: p.childObjectName };
        })
    ),
    tool(
      "object_child_delete",
      "Delete a child object (DELETE /{objectName}/{objectId}/{childObjectName}/{childObjectId}).",
      "DELETE",
      "/{objectName}/{objectId}/{childObjectName}/{childObjectId}",
      "deleteObjectNameByChildObjectId",
      grandChildSchema,
      (input) =>
        run(grandChildSchema, input, async (p) => {
          await client.deleteObjectNameByChildObjectId(
            p.objectName,
            p.objectId,
            p.childObjectName,
            p.childObjectId
          );
          return { deleted: p.childObjectId };
        })
    ),
    tool(
      "object_child_get",
      "Retrieve a child object (GET /{objectName}/{objectId}/{childObjectName}/{childObjectId}).",
      "GET",
      "/{objectName}/{objectId}/{childObjectName}/{childObjectId}",
      "getObjectNameByChildObjectId",
      grandChildSchema,
      (input) =>
        run(grandChildSchema, input, async (p) =>
          client.getObjectNameByChildObjectId(p.objectName, p.objectId, p.childObjectName, p.childObjectId)
        )
    ),
    tool(
      "object_child_patch",
      "Update a child object (PATCH /{objectName}/{objectId}/{childObjectName}/{childObjectId}).",
      "PATCH",
      "/{objectName}/{objectId}/{childObjectName}/{childObjectId}",
      "updateObjectNameByChildObjectId",
      childByIdBodySchema,
      (input) =>
        run(childByIdBodySchema, input, async (p) =>
          client.updateObjectNameByChildObjectId(
            p.objectName,
            p.objectId,
            p.childObjectName,
            p.childObjectId,
            p.body
          )
        )
    ),
    tool(
      "object_child_put",
      "Replace a child object (PUT /{objectName}/{objectId}/{childObjectName}/{childObjectId}).",
      "PUT",
      "/{objectName}/{objectId}/{childObjectName}/{childObjectId}",
      "replaceObjectNameByChildObjectId",
      childByIdBodySchema,
      (input) =>
        run(childByIdBodySchema, input, async (p) =>
          client.replaceObjectNameByChildObjectId(
            p.objectName,
            p.objectId,
            p.childObjectName,
            p.childObjectId,
            p.body
          )
        )
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions, JsonRecord };
