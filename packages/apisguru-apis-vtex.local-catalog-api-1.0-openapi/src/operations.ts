/**
 * Machine-readable table of every operation in the VTEX Catalog API (1.0).
 *
 * The table is the single source of truth for both the SDK manifest
 * (`SDK_ENDPOINTS` in `./client`) and the MCP tool surface (`MCP_TOOLS` in
 * `./mcp`), which guarantees 100% `(METHOD, path)` parity between them.
 */

/** How the request body of an operation is encoded. */
export type BodyKind = "none" | "json" | "form";

/** A single OpenAPI operation. */
export interface Operation {
  /** Stable, unique identifier derived from the method and path. */
  readonly id: string;
  /** Upper-case HTTP method. */
  readonly method: string;
  /** Templated path, exactly as declared in the OpenAPI document. */
  readonly path: string;
  /** Human readable summary used as MCP tool description. */
  readonly summary: string;
  /** Query parameter names accepted by the operation. */
  readonly query: readonly string[];
  /** Request body encoding. */
  readonly body: BodyKind;
}

interface OperationExtras {
  query?: readonly string[];
  body?: BodyKind;
}

function slugify(method: string, path: string): string {
  const cleaned = path.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `${method.toLowerCase()}_${cleaned}`;
}

const usedIds = new Set<string>();
const operations: Operation[] = [];

function op(method: string, path: string, summary: string, extras: OperationExtras = {}): void {
  const base = slugify(method, path);
  let id = base;
  let suffix = 2;
  while (usedIds.has(id)) {
    id = `${base}_${suffix}`;
    suffix += 1;
  }
  usedIds.add(id);
  operations.push({
    id,
    method,
    path,
    summary,
    query: extras.query ?? [],
    body: extras.body ?? "none",
  });
}

// Gift List and review addons
op("GET", "/api/addon/pvt/giftlist/get/{listId}", "Get Gift List", {});
op("GET", "/api/addon/pvt/review/GetProductRate/{productId}", "Get Product Review Rate by Product ID");

// Attachment
op("POST", "/api/catalog/pvt/attachment", "Create attachment", { body: "json" });
op("DELETE", "/api/catalog/pvt/attachment/{attachmentid}", "Delete attachment");
op("GET", "/api/catalog/pvt/attachment/{attachmentid}", "Get attachment");
op("PUT", "/api/catalog/pvt/attachment/{attachmentid}", "Update attachment", { body: "json" });
op("GET", "/api/catalog/pvt/attachments", "Get all attachments");

// Brand
op("POST", "/api/catalog/pvt/brand", "Create Brand", { body: "json" });
op("DELETE", "/api/catalog/pvt/brand/{brandId}", "Delete Brand");
op("GET", "/api/catalog/pvt/brand/{brandId}", "Get Brand and context");
op("PUT", "/api/catalog/pvt/brand/{brandId}", "Update Brand", { body: "json" });

// Category
op("POST", "/api/catalog/pvt/category", "Create Category", { body: "json" });
op("GET", "/api/catalog/pvt/category/{categoryId}", "Get Category by ID");
op("PUT", "/api/catalog/pvt/category/{categoryId}", "Update Category", { body: "json" });

// Collection (legacy)
op("POST", "/api/catalog/pvt/collection", "Create Collection", { body: "json" });
op("POST", "/api/catalog/pvt/collection/", "Create Collection (Beta)", { body: "json" });
op("GET", "/api/catalog/pvt/collection/inactive", "Get All Inactive Collections");
op("GET", "/api/catalog/pvt/collection/stockkeepingunit/importfileexample", "Import Collection file example");
op("DELETE", "/api/catalog/pvt/collection/{collectionId}", "Delete Collection");
op("GET", "/api/catalog/pvt/collection/{collectionId}", "Get Collection");
op("PUT", "/api/catalog/pvt/collection/{collectionId}", "Update Collection", { body: "json" });
op("POST", "/api/catalog/pvt/collection/{collectionId}/position", "Reposition SKU on the Subcollection", {
  body: "json",
});
op("GET", "/api/catalog/pvt/collection/{collectionId}/products", "Get products from a collection", {
  query: [
    "page",
    "pageSize",
    "Filter",
    "Active",
    "Visible",
    "CategoryId",
    "BrandId",
    "SupplierId",
    "SalesChannelId",
    "ReleaseFrom",
    "ReleaseTo",
    "SpecificationProduct",
    "SpecificationFieldId",
  ],
});
op("POST", "/api/catalog/pvt/collection/{collectionId}/stockkeepingunit/importexclude", "Remove products from Collection by imported file", {
  body: "form",
});
op("POST", "/api/catalog/pvt/collection/{collectionId}/stockkeepingunit/importinsert", "Add products to Collection by imported file", {
  body: "form",
});
op("GET", "/api/catalog/pvt/collection/{collectionId}/subcollection", "Get Subcollection by Collection ID");

// Product
op("POST", "/api/catalog/pvt/product", "Create Product with Category and Brand", { body: "json" });
op("GET", "/api/catalog/pvt/product/{productId}", "Get Product by ID");
op("PUT", "/api/catalog/pvt/product/{productId}", "Update Product", { body: "json" });
op("GET", "/api/catalog/pvt/product/{productId}/salespolicy", "Get Trade Policies by Product ID");
op("DELETE", "/api/catalog/pvt/product/{productId}/salespolicy/{tradepolicyId}", "Remove Product from Trade Policy");
op("POST", "/api/catalog/pvt/product/{productId}/salespolicy/{tradepolicyId}", "Associate Product with Trade Policy");
op("GET", "/api/catalog/pvt/product/{productId}/similarcategory/", "Get Similar Categories");
op("DELETE", "/api/catalog/pvt/product/{productId}/similarcategory/{categoryId}", "Delete Similar Category");
op("POST", "/api/catalog/pvt/product/{productId}/similarcategory/{categoryId}", "Add Similar Category");
op("DELETE", "/api/catalog/pvt/product/{productId}/specification", "Delete all Product Specifications by Product ID");
op("GET", "/api/catalog/pvt/product/{productId}/specification", "Get Product Specification by Product ID");
op("POST", "/api/catalog/pvt/product/{productId}/specification", "Associate Product Specification", { body: "json" });
op("DELETE", "/api/catalog/pvt/product/{productId}/specification/{specificationId}", "Delete a specific Product Specification");
op("PUT", "/api/catalog/pvt/product/{productId}/specificationvalue", "Associate product specification by name", {
  body: "json",
});

// SKU Attachment
op("DELETE", "/api/catalog/pvt/skuattachment", "Dissociate attachments and SKUs", { query: ["skuId", "attachmentId"] });
op("POST", "/api/catalog/pvt/skuattachment", "Associate SKU Attachment", { body: "json" });
op("DELETE", "/api/catalog/pvt/skuattachment/{skuAttachmentAssociationId}", "Delete SKU Attachment by Association ID");

// SKU Complement
op("POST", "/api/catalog/pvt/skucomplement", "Create SKU Complement", { body: "json" });
op("DELETE", "/api/catalog/pvt/skucomplement/{skuComplementId}", "Delete SKU Complement by ID");
op("GET", "/api/catalog/pvt/skucomplement/{skuComplementId}", "Get SKU Complement by ID");

// SKU Service
op("POST", "/api/catalog/pvt/skuservice", "Associate SKU Service", { body: "json" });
op("DELETE", "/api/catalog/pvt/skuservice/{skuServiceId}", "Dissociate SKU Service");
op("GET", "/api/catalog/pvt/skuservice/{skuServiceId}", "Get SKU Service");
op("PUT", "/api/catalog/pvt/skuservice/{skuServiceId}", "Update SKU Service", { body: "json" });

// SKU Service Type
op("POST", "/api/catalog/pvt/skuservicetype", "Create SKU Service Type", { body: "json" });
op("DELETE", "/api/catalog/pvt/skuservicetype/{skuServiceTypeId}", "Delete SKU Service Type");
op("GET", "/api/catalog/pvt/skuservicetype/{skuServiceTypeId}", "Get SKU Service Type");
op("PUT", "/api/catalog/pvt/skuservicetype/{skuServiceTypeId}", "Update SKU Service Type", { body: "json" });

// SKU Service Attachment
op("DELETE", "/api/catalog/pvt/skuservicetypeattachment", "Dissociate Attachment by Attachment ID or SKU Service Type ID", {
  query: ["attachmentId", "skuServiceTypeId"],
});
op("POST", "/api/catalog/pvt/skuservicetypeattachment", "Associate SKU Service Attachment", { body: "json" });
op("DELETE", "/api/catalog/pvt/skuservicetypeattachment/{skuServiceTypeAttachmentId}", "Dissociate Attachment from SKU Service Type");

// SKU Service Value
op("POST", "/api/catalog/pvt/skuservicevalue", "Create SKU Service Value", { body: "json" });
op("DELETE", "/api/catalog/pvt/skuservicevalue/{skuServiceValueId}", "Delete SKU Service Value");
op("GET", "/api/catalog/pvt/skuservicevalue/{skuServiceValueId}", "Get SKU Service Value");
op("PUT", "/api/catalog/pvt/skuservicevalue/{skuServiceValueId}", "Update SKU Service Value", { body: "json" });

// Specification
op("POST", "/api/catalog/pvt/specification", "Create Specification", { body: "json" });
op("DELETE", "/api/catalog/pvt/specification/nonstructured", "Delete Non Structured Specification by SKU ID", {
  query: ["skuId"],
});
op("GET", "/api/catalog/pvt/specification/nonstructured", "Get Non Structured Specification by SKU ID", {
  query: ["skuId"],
});
op("DELETE", "/api/catalog/pvt/specification/nonstructured/{Id}", "Delete Non Structured Specification");
op("GET", "/api/catalog/pvt/specification/nonstructured/{Id}", "Get Non Structured Specification by ID");
op("GET", "/api/catalog/pvt/specification/{specificationId}", "Get Specification");
op("PUT", "/api/catalog/pvt/specification/{specificationId}", "Update Specification", { body: "json" });

// Specification group and value
op("POST", "/api/catalog/pvt/specificationgroup", "Create Specification Group", { body: "json" });
op("PUT", "/api/catalog/pvt/specificationgroup/{groupId}", "Update Specification Group", { body: "json" });
op("POST", "/api/catalog/pvt/specificationvalue", "Create Specification Value", { body: "json" });
op("GET", "/api/catalog/pvt/specificationvalue/{specificationValueId}", "Get Specification Value");
op("PUT", "/api/catalog/pvt/specificationvalue/{specificationValueId}", "Update Specification Value", { body: "json" });

// SKU
op("GET", "/api/catalog/pvt/stockkeepingunit", "Get SKU by RefId", { query: ["refId"] });
op("POST", "/api/catalog/pvt/stockkeepingunit", "Create SKU", { body: "json" });
op("PUT", "/api/catalog/pvt/stockkeepingunit/copy/{skuIdfrom}/{skuIdto}/file/", "Copy Files from an SKU to another SKU");
op("DELETE", "/api/catalog/pvt/stockkeepingunit/disassociate/{skuId}/file/{skuFileId}", "Disassociate SKU File");
op("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}", "Get SKU");
op("PUT", "/api/catalog/pvt/stockkeepingunit/{skuId}", "Update SKU", { body: "json" });
op("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}/attachment", "Get SKU Attachments by SKU ID");
op("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}/complement", "Get SKU Complement by SKU ID");
op("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}/complement/{complementTypeId}", "Get SKU Complements by Type ID");
op("DELETE", "/api/catalog/pvt/stockkeepingunit/{skuId}/ean", "Delete all SKU EAN values");
op("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}/ean", "Get EAN by SKU ID");
op("DELETE", "/api/catalog/pvt/stockkeepingunit/{skuId}/ean/{ean}", "Delete SKU EAN");
op("POST", "/api/catalog/pvt/stockkeepingunit/{skuId}/ean/{ean}", "Create SKU EAN");
op("DELETE", "/api/catalog/pvt/stockkeepingunit/{skuId}/file", "Delete All SKU Files");
op("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}/file", "Get SKU Files");
op("POST", "/api/catalog/pvt/stockkeepingunit/{skuId}/file", "Create SKU File", { body: "json" });
op("DELETE", "/api/catalog/pvt/stockkeepingunit/{skuId}/file/{skuFileId}", "Delete SKU Image File");
op("PUT", "/api/catalog/pvt/stockkeepingunit/{skuId}/file/{skuFileId}", "Update SKU File", { body: "json" });
op("DELETE", "/api/catalog/pvt/stockkeepingunit/{skuId}/specification", "Delete all SKU Specifications");
op("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}/specification", "Get SKU Specifications");
op("POST", "/api/catalog/pvt/stockkeepingunit/{skuId}/specification", "Associate SKU Specification", { body: "json" });
op("PUT", "/api/catalog/pvt/stockkeepingunit/{skuId}/specification", "Update SKU Specification", { body: "json" });
op("DELETE", "/api/catalog/pvt/stockkeepingunit/{skuId}/specification/{specificationId}", "Delete SKU Specification");
op("PUT", "/api/catalog/pvt/stockkeepingunit/{skuId}/specificationvalue", "Associate SKU specification by name", {
  body: "json",
});

// SKU Kit
op("DELETE", "/api/catalog/pvt/stockkeepingunitkit", "Delete SKU Kit by SKU ID or Parent SKU ID", {
  query: ["skuId", "parentSkuId"],
});
op("GET", "/api/catalog/pvt/stockkeepingunitkit", "Get SKU Kit by SKU ID or Parent SKU ID", {
  query: ["skuId", "parentSkuId"],
});
op("POST", "/api/catalog/pvt/stockkeepingunitkit", "Create SKU Kit", { body: "json" });
op("DELETE", "/api/catalog/pvt/stockkeepingunitkit/{kitId}", "Delete SKU Kit by KitId");
op("GET", "/api/catalog/pvt/stockkeepingunitkit/{kitId}", "Get SKU Kit");

// Subcollection
op("POST", "/api/catalog/pvt/subcollection", "Create Subcollection", { body: "json" });
op("DELETE", "/api/catalog/pvt/subcollection/{subCollectionId}", "Delete Subcollection");
op("GET", "/api/catalog/pvt/subcollection/{subCollectionId}", "Get Subcollection");
op("PUT", "/api/catalog/pvt/subcollection/{subCollectionId}", "Update Subcollection", { body: "json" });
op("POST", "/api/catalog/pvt/subcollection/{subCollectionId}/brand", "Associate Brand to Subcollection", {
  body: "json",
});
op("DELETE", "/api/catalog/pvt/subcollection/{subCollectionId}/brand/{brandId}", "Delete Brand from Subcollection");
op("DELETE", "/api/catalog/pvt/subcollection/{subCollectionId}/brand/{categoryId}", "Delete Category from Subcollection");
op("POST", "/api/catalog/pvt/subcollection/{subCollectionId}/category", "Associate Category to Subcollection", {
  body: "json",
});
op("POST", "/api/catalog/pvt/subcollection/{subCollectionId}/stockkeepingunit", "Add SKU to Subcollection", {
  body: "json",
});
op("DELETE", "/api/catalog/pvt/subcollection/{subCollectionId}/stockkeepingunit/{skuId}", "Delete SKU from Subcollection");

// Supplier
op("POST", "/api/catalog/pvt/supplier", "Create Supplier", { body: "json" });
op("DELETE", "/api/catalog/pvt/supplier/{supplierId}", "Delete Supplier");
op("PUT", "/api/catalog/pvt/supplier/{supplierId}", "Update Supplier", { body: "json" });

// Public catalog system
op("GET", "/api/catalog_system/pub/category/tree/{categoryLevels}", "Get Category Tree");
op("GET", "/api/catalog_system/pub/products/variations/{productId}", "Get Product's SKUs by Product ID");
op("GET", "/api/catalog_system/pub/saleschannel/{salesChannelId}", "Get Sales Channel by ID");
op("POST", "/api/catalog_system/pub/sku/stockkeepingunitidsbyrefids", "Retrieve SKU ID list by Reference ID list", {
  body: "json",
});
op("GET", "/api/catalog_system/pub/specification/field/listByCategoryId/{categoryId}", "Get Specifications By Category ID");
op("GET", "/api/catalog_system/pub/specification/field/listTreeByCategoryId/{categoryId}", "Get Specifications Tree By Category ID");
op("GET", "/api/catalog_system/pub/specification/fieldGet/{fieldId}", "Get Specification Field");
op("GET", "/api/catalog_system/pub/specification/fieldvalue/{fieldId}", "Get Specification Values By Field ID");
op("GET", "/api/catalog_system/pub/specification/groupGet/{groupId}", "Get Specification Group");

// Private catalog system
op("GET", "/api/catalog_system/pvt/brand/list", "Get Brand List");
op("GET", "/api/catalog_system/pvt/brand/pagedlist", "Get Brand List Per Page", { query: ["pageSize", "page"] });
op("GET", "/api/catalog_system/pvt/brand/{brandId}", "Get Brand");
op("GET", "/api/catalog_system/pvt/collection/search", "Get All Collections", { query: ["page", "pageSize", "orderByAsc"] });
op("GET", "/api/catalog_system/pvt/collection/search/{searchTerms}", "Get Collections by search terms", {
  query: ["page", "pageSize", "orderByAsc"],
});
op("GET", "/api/catalog_system/pvt/commercialcondition/list", "Get all commercial conditions");
op("GET", "/api/catalog_system/pvt/commercialcondition/{commercialConditionId}", "Get commercial condition");
op("GET", "/api/catalog_system/pvt/products/GetIndexedInfo/{productId}", "Get Product Indexed Information");
op("GET", "/api/catalog_system/pvt/products/GetProductAndSkuIds", "Get Product and SKU IDs", {
  query: ["categoryId", "_from", "_to"],
});
op("GET", "/api/catalog_system/pvt/products/productget/{productId}", "Get Product and its general context");
op("GET", "/api/catalog_system/pvt/products/productgetbyrefid/{refId}", "Get Product by RefId");
op("GET", "/api/catalog_system/pvt/products/{productId}/specification", "Get Product Specification by Product ID");
op("POST", "/api/catalog_system/pvt/products/{productId}/specification", "Update Product Specification by Product ID", {
  body: "json",
});
op("GET", "/api/catalog_system/pvt/saleschannel/list", "Get Sales Channel List");
op("POST", "/api/catalog_system/pvt/seller", "Create Seller", { body: "json" });
op("PUT", "/api/catalog_system/pvt/seller", "Update Seller", { body: "json" });
op("GET", "/api/catalog_system/pvt/seller/list", "Get Seller List", { query: ["sc", "sellerType", "isBetterScope"] });
op("GET", "/api/catalog_system/pvt/seller/{sellerId}", "Get Seller by ID");
op("GET", "/api/catalog_system/pvt/sellers/{sellerId}", "Get Seller by ID (alternative route)");
op("POST", "/api/catalog_system/pvt/sku/associateattachments", "Associate attachments to an SKU", { body: "json" });
op("GET", "/api/catalog_system/pvt/sku/complements/{parentSkuId}/{type}", "Get SKU complements by type");
op("GET", "/api/catalog_system/pvt/sku/stockkeepingunitByProductId/{productId}", "Get SKU list by Product ID");
op("GET", "/api/catalog_system/pvt/sku/stockkeepingunitbyalternateId/{alternateId}", "Get SKU by Alternate ID");
op("GET", "/api/catalog_system/pvt/sku/stockkeepingunitbyean/{ean}", "Get SKU by EAN");
op("GET", "/api/catalog_system/pvt/sku/stockkeepingunitbyid/{skuId}", "Get SKU and context", { query: ["sc"] });
op("GET", "/api/catalog_system/pvt/sku/stockkeepingunitidbyrefid/{refId}", "Get SKU ID by Reference ID");
op("GET", "/api/catalog_system/pvt/sku/stockkeepingunitids", "List all SKU IDs", { query: ["page", "pagesize"] });
op("GET", "/api/catalog_system/pvt/sku/stockkeepingunitidsbysaleschannel", "List all SKUs of a Trade Policy", {
  query: ["sc", "page", "pageSize", "onlyAssigned"],
});
op("POST", "/api/catalog_system/pvt/skuseller/changenotification/{sellerId}/{sellerSkuId}", "Change Notification with Seller ID and Seller SKU ID");
op("POST", "/api/catalog_system/pvt/skuseller/changenotification/{skuId}", "Change Notification with SKU ID");
op("POST", "/api/catalog_system/pvt/skuseller/remove/{sellerId}/{sellerSkuId}", "Remove a seller's SKU binding");
op("GET", "/api/catalog_system/pvt/skuseller/{sellerId}/{sellerSkuId}", "Get details of a seller's SKU");
op("POST", "/api/catalog_system/pvt/specification/field", "Create Specification Field", { body: "json" });
op("PUT", "/api/catalog_system/pvt/specification/field", "Update Specification Field", { body: "json" });
op("POST", "/api/catalog_system/pvt/specification/fieldValue", "Create Specification Field Value", { body: "json" });
op("PUT", "/api/catalog_system/pvt/specification/fieldValue", "Update Specification Field Value", { body: "json" });
op("GET", "/api/catalog_system/pvt/specification/fieldValue/{fieldValueId}", "Get Specification Field Value");
op("GET", "/api/catalog_system/pvt/specification/groupbycategory/{categoryId}", "List Specification Group by Category");

/** Every operation of the VTEX Catalog API, in OpenAPI document order. */
export const OPERATIONS: readonly Operation[] = operations;

/** Operation identifiers indexed by id. */
export const OPERATIONS_BY_ID: ReadonlyMap<string, Operation> = new Map(operations.map((o) => [o.id, o]));

/** Union of all operation identifiers. */
export type OperationId = string;

/** Extracts the `{name}` placeholders of a templated path. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

/** Looks up an operation by id, throwing when it is unknown. */
export function getOperation(id: string): Operation {
  const found = OPERATIONS_BY_ID.get(id);
  if (!found) {
    throw new Error(`Unknown operation: ${id}`);
  }
  return found;
}
