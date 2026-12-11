import { z } from "zod";
import { ApiError, OrchidClient, type CallArgs, type ClientOptions, type HttpMethod } from "./client";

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

/** Semantic MCP server exposing every operation of the Akeneo PIM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-akeneo.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const scalar = z.union([z.string(), z.number(), z.boolean()]);

/** Shared slice accepted by every tool: optional query, body, headers and signal-free call knobs. */
const callShape = {
  query: z
    .record(z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .optional()
    .describe("Query-string parameters (page, limit, search, with_count, ...)"),
  body: z.unknown().optional().describe("JSON request body, exactly as documented by Akeneo"),
  headers: z.record(z.string()).optional().describe("Extra headers for this call only"),
};

/** Path-parameter schema for a template such as `/api/rest/v1/products/{code}`. */
function pathSchema(template: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const match of template.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      shape[name] = scalar.describe(`Path parameter \`${name}\``);
    }
  }
  return z.object(shape).strict();
}

/** Build a strict input schema from a path template. */
function inputSchemaFor(template: string): z.ZodTypeAny {
  const path = pathSchema(template);
  const base = z.object({ ...callShape }).strict();
  return Object.keys(path.shape).length === 0 ? base : base.extend({ path }).strict();
}

interface OperationDef {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly tag: string;
}

const OPERATIONS: readonly OperationDef[] = [
  { method: "POST", path: "/api/oauth/v1/token", operationId: "post_token", summary: "Get authentication token", tag: "Authentication" },
  { method: "GET", path: "/api/rest/v1", operationId: "get_endpoints", summary: "Get list of all endpoints", tag: "Overview" },
  { method: "GET", path: "/api/rest/v1/asset-categories", operationId: "get_asset_categories", summary: "Get list of PAM asset categories", tag: "PAM asset category" },
  { method: "POST", path: "/api/rest/v1/asset-categories", operationId: "post_asset_categories", summary: "Create a new PAM asset category", tag: "PAM asset category" },
  { method: "PATCH", path: "/api/rest/v1/asset-categories", operationId: "patch_asset_categories", summary: "Update/create several PAM asset categories", tag: "PAM asset category" },
  { method: "GET", path: "/api/rest/v1/asset-categories/{code}", operationId: "get_asset_categories__code_", summary: "Get a PAM asset category", tag: "PAM asset category" },
  { method: "PATCH", path: "/api/rest/v1/asset-categories/{code}", operationId: "patch_asset_categories__code_", summary: "Update/create a PAM asset category", tag: "PAM asset category" },
  { method: "GET", path: "/api/rest/v1/asset-families", operationId: "get_asset_families", summary: "Get list of asset families", tag: "Asset family" },
  { method: "GET", path: "/api/rest/v1/asset-families/{asset_family_code}/assets", operationId: "get_assets", summary: "Get the list of the assets of a given asset family", tag: "Asset" },
  { method: "PATCH", path: "/api/rest/v1/asset-families/{asset_family_code}/assets", operationId: "patch_assets", summary: "Update/create several assets", tag: "Asset" },
  { method: "GET", path: "/api/rest/v1/asset-families/{asset_family_code}/assets/{code}", operationId: "get_assets__code_", summary: "Get an asset of a given asset family", tag: "Asset" },
  { method: "PATCH", path: "/api/rest/v1/asset-families/{asset_family_code}/assets/{code}", operationId: "patch_asset__code_", summary: "Update/create an asset", tag: "Asset" },
  { method: "DELETE", path: "/api/rest/v1/asset-families/{asset_family_code}/assets/{code}", operationId: "delete_assets__code_", summary: "Delete an asset", tag: "Asset" },
  { method: "GET", path: "/api/rest/v1/asset-families/{asset_family_code}/attributes", operationId: "get_asset_families__code__attributes", summary: "Get the list of attributes of a given asset family", tag: "Asset attribute" },
  { method: "GET", path: "/api/rest/v1/asset-families/{asset_family_code}/attributes/{attribute_code}/options", operationId: "get_asset_family_attributes__attribute_code__options", summary: "Get a list of attribute options of a given attribute for a given asset family", tag: "Asset attribute option" },
  { method: "GET", path: "/api/rest/v1/asset-families/{asset_family_code}/attributes/{attribute_code}/options/{code}", operationId: "get_asset_attributes__attribute_code__options__code_", summary: "Get an attribute option for a given attribute of a given asset family", tag: "Asset attribute option" },
  { method: "PATCH", path: "/api/rest/v1/asset-families/{asset_family_code}/attributes/{attribute_code}/options/{code}", operationId: "patch_asset_attributes__attribute_code__options__code_", summary: "Update/create an asset attribute option for a given asset family", tag: "Asset attribute option" },
  { method: "GET", path: "/api/rest/v1/asset-families/{asset_family_code}/attributes/{code}", operationId: "get_asset_family_attributes__code_", summary: "Get an attribute of a given asset family", tag: "Asset attribute" },
  { method: "PATCH", path: "/api/rest/v1/asset-families/{asset_family_code}/attributes/{code}", operationId: "patch_asset_family_attributes__code_", summary: "Update/create an attribute of a given asset family", tag: "Asset attribute" },
  { method: "GET", path: "/api/rest/v1/asset-families/{code}", operationId: "get_asset_family__code_", summary: "Get an asset family", tag: "Asset family" },
  { method: "PATCH", path: "/api/rest/v1/asset-families/{code}", operationId: "patch_asset_family__code_", summary: "Update/create an asset family", tag: "Asset family" },
  { method: "POST", path: "/api/rest/v1/asset-media-files", operationId: "post_asset_media_files", summary: "Create a new media file for an asset", tag: "Asset media file" },
  { method: "GET", path: "/api/rest/v1/asset-media-files/{code}", operationId: "get_asset_media_files__code", summary: "Download the media file associated to an asset", tag: "Asset media file" },
  { method: "GET", path: "/api/rest/v1/asset-tags", operationId: "get_asset_tags", summary: "Get list of PAM asset tags", tag: "PAM asset tag" },
  { method: "GET", path: "/api/rest/v1/asset-tags/{code}", operationId: "get_asset_tags__code_", summary: "Get a PAM asset tag", tag: "PAM asset tag" },
  { method: "PATCH", path: "/api/rest/v1/asset-tags/{code}", operationId: "patch_asset_tags__code_", summary: "Update/create a PAM asset tag", tag: "PAM asset tag" },
  { method: "GET", path: "/api/rest/v1/assets", operationId: "get_pam_assets", summary: "Get list of PAM assets", tag: "PAM asset" },
  { method: "POST", path: "/api/rest/v1/assets", operationId: "post_pam_assets", summary: "Create a new PAM asset", tag: "PAM asset" },
  { method: "PATCH", path: "/api/rest/v1/assets", operationId: "patch_pam_assets", summary: "Update/create several PAM assets", tag: "PAM asset" },
  { method: "GET", path: "/api/rest/v1/assets/{asset_code}/reference-files/{locale_code}", operationId: "get_reference_files__locale_code_", summary: "Get a reference file", tag: "PAM asset reference file" },
  { method: "POST", path: "/api/rest/v1/assets/{asset_code}/reference-files/{locale_code}", operationId: "post_reference_files__locale_code_", summary: "Upload a new reference file", tag: "PAM asset reference file" },
  { method: "GET", path: "/api/rest/v1/assets/{asset_code}/reference-files/{locale_code}/download", operationId: "get_reference_files__channel_code__locale_code__download", summary: "Download a reference file", tag: "PAM asset reference file" },
  { method: "GET", path: "/api/rest/v1/assets/{asset_code}/variation-files/{channel_code}/{locale_code}", operationId: "get_variation_files__channel_code__locale_code", summary: "Get a variation file", tag: "PAM asset variation file" },
  { method: "POST", path: "/api/rest/v1/assets/{asset_code}/variation-files/{channel_code}/{locale_code}", operationId: "post_variation_files__channel_code__locale_code_", summary: "Upload a new variation file", tag: "PAM asset variation file" },
  { method: "GET", path: "/api/rest/v1/assets/{asset_code}/variation-files/{channel_code}/{locale_code}/download", operationId: "get_variation_files__channel_code__locale_code__download", summary: "Download a variation file", tag: "PAM asset variation file" },
  { method: "GET", path: "/api/rest/v1/assets/{code}", operationId: "get_pam_assets__code_", summary: "Get a PAM asset", tag: "PAM asset" },
  { method: "PATCH", path: "/api/rest/v1/assets/{code}", operationId: "patch_pam_assets__code_", summary: "Update/create a PAM asset", tag: "PAM asset" },
  { method: "GET", path: "/api/rest/v1/association-types", operationId: "association_types_get_list", summary: "Get a list of association types", tag: "Association type" },
  { method: "POST", path: "/api/rest/v1/association-types", operationId: "association_types_post", summary: "Create a new association type", tag: "Association type" },
  { method: "PATCH", path: "/api/rest/v1/association-types", operationId: "several_association_types_patch", summary: "Update/create several association types", tag: "Association type" },
  { method: "GET", path: "/api/rest/v1/association-types/{code}", operationId: "association_types_get", summary: "Get an association type", tag: "Association type" },
  { method: "PATCH", path: "/api/rest/v1/association-types/{code}", operationId: "association_types_patch", summary: "Update/create an association type", tag: "Association type" },
  { method: "GET", path: "/api/rest/v1/attribute-groups", operationId: "attribute_groups_get_list", summary: "Get list of attribute groups", tag: "Attribute group" },
  { method: "POST", path: "/api/rest/v1/attribute-groups", operationId: "attribute_groups_post", summary: "Create a new attribute group", tag: "Attribute group" },
  { method: "PATCH", path: "/api/rest/v1/attribute-groups", operationId: "several_attribute_groups_patch", summary: "Update/create several attribute groups", tag: "Attribute group" },
  { method: "GET", path: "/api/rest/v1/attribute-groups/{code}", operationId: "attribute_groups_get", summary: "Get an attribute group", tag: "Attribute group" },
  { method: "PATCH", path: "/api/rest/v1/attribute-groups/{code}", operationId: "attribute_groups_patch", summary: "Update/create an attribute group", tag: "Attribute group" },
  { method: "GET", path: "/api/rest/v1/attributes", operationId: "get_attributes", summary: "Get list of attributes", tag: "Attribute" },
  { method: "POST", path: "/api/rest/v1/attributes", operationId: "post_attributes", summary: "Create a new attribute", tag: "Attribute" },
  { method: "PATCH", path: "/api/rest/v1/attributes", operationId: "patch_attributes", summary: "Update/create several attributes", tag: "Attribute" },
  { method: "GET", path: "/api/rest/v1/attributes/{attribute_code}/options", operationId: "get_attributes__attribute_code__options", summary: "Get list of attribute options", tag: "Attribute option" },
  { method: "POST", path: "/api/rest/v1/attributes/{attribute_code}/options", operationId: "post_attributes__attribute_code__options", summary: "Create a new attribute option", tag: "Attribute option" },
  { method: "PATCH", path: "/api/rest/v1/attributes/{attribute_code}/options", operationId: "patch_attributes__attribute_code__options", summary: "Update/create several attribute options", tag: "Attribute option" },
  { method: "GET", path: "/api/rest/v1/attributes/{attribute_code}/options/{code}", operationId: "get_attributes__attribute_code__options__code_", summary: "Get an attribute option", tag: "Attribute option" },
  { method: "PATCH", path: "/api/rest/v1/attributes/{attribute_code}/options/{code}", operationId: "patch_attributes__attribute_code__options__code_", summary: "Update/create an attribute option", tag: "Attribute option" },
  { method: "GET", path: "/api/rest/v1/attributes/{code}", operationId: "get_attributes__code_", summary: "Get an attribute", tag: "Attribute" },
  { method: "PATCH", path: "/api/rest/v1/attributes/{code}", operationId: "patch_attributes__code_", summary: "Update/create an attribute", tag: "Attribute" },
  { method: "GET", path: "/api/rest/v1/catalogs", operationId: "get_app_catalogs", summary: "Get the list of owned catalogs", tag: "Catalogs" },
  { method: "POST", path: "/api/rest/v1/catalogs", operationId: "post_app_catalog", summary: "Create a new catalog", tag: "Catalogs" },
  { method: "GET", path: "/api/rest/v1/catalogs/{id}", operationId: "get_app_catalog", summary: "Get a catalog", tag: "Catalogs" },
  { method: "PATCH", path: "/api/rest/v1/catalogs/{id}", operationId: "patch_app_catalog", summary: "Update a catalog", tag: "Catalogs" },
  { method: "DELETE", path: "/api/rest/v1/catalogs/{id}", operationId: "delete_app_catalog", summary: "Delete a catalog", tag: "Catalogs" },
  { method: "GET", path: "/api/rest/v1/catalogs/{id}/mapped-products", operationId: "get_app_catalog_mapped_products", summary: "Get the list of mapped products related to a catalog", tag: "Catalog products" },
  { method: "GET", path: "/api/rest/v1/catalogs/{id}/mapping-schemas/product", operationId: "get_app_catalogs_mapping_schema_product", summary: "Get the product mapping schema related to a catalog", tag: "Mapping schema for products" },
  { method: "PUT", path: "/api/rest/v1/catalogs/{id}/mapping-schemas/product", operationId: "put_app_catalogs_mapping_schema_product", summary: "Create or update the product mapping schema related to a catalog", tag: "Mapping schema for products" },
  { method: "DELETE", path: "/api/rest/v1/catalogs/{id}/mapping-schemas/product", operationId: "delete_app_catalogs_mapping_schema_product", summary: "Delete the product mapping schema related to a catalog", tag: "Mapping schema for products" },
  { method: "GET", path: "/api/rest/v1/catalogs/{id}/product-uuids", operationId: "get_app_catalog_product_uuids", summary: "Get the list of product uuids", tag: "Catalog products" },
  { method: "GET", path: "/api/rest/v1/catalogs/{id}/products", operationId: "get_app_catalog_products", summary: "Get the list of products related to a catalog", tag: "Catalog products" },
  { method: "GET", path: "/api/rest/v1/catalogs/{id}/products/{uuid}", operationId: "get_app_catalog_products_uuid", summary: "Get a product related to a catalog", tag: "Catalog products" },
  { method: "GET", path: "/api/rest/v1/categories", operationId: "get_categories", summary: "Get list of categories", tag: "Category" },
  { method: "POST", path: "/api/rest/v1/categories", operationId: "post_categories", summary: "Create a new category", tag: "Category" },
  { method: "PATCH", path: "/api/rest/v1/categories", operationId: "patch_categories", summary: "Update/create several categories", tag: "Category" },
  { method: "GET", path: "/api/rest/v1/categories/{code}", operationId: "get_categories__code_", summary: "Get a category", tag: "Category" },
  { method: "PATCH", path: "/api/rest/v1/categories/{code}", operationId: "patch_categories__code_", summary: "Update/create a category", tag: "Category" },
  { method: "GET", path: "/api/rest/v1/category-media-files/{code}/download", operationId: "get_category_media_files__code__download", summary: "Download a category media file", tag: "Category" },
  { method: "GET", path: "/api/rest/v1/channels", operationId: "get_channels", summary: "Get a list of channels", tag: "Channel" },
  { method: "POST", path: "/api/rest/v1/channels", operationId: "channels_post", summary: "Create a new channel", tag: "Channel" },
  { method: "PATCH", path: "/api/rest/v1/channels", operationId: "several_channels_patch", summary: "Update/create several channels", tag: "Channel" },
  { method: "GET", path: "/api/rest/v1/channels/{code}", operationId: "get_channels__code_", summary: "Get a channel", tag: "Channel" },
  { method: "PATCH", path: "/api/rest/v1/channels/{code}", operationId: "channels_patch", summary: "Update/create a channel", tag: "Channel" },
  { method: "GET", path: "/api/rest/v1/currencies", operationId: "currencies_get_list", summary: "Get a list of currencies", tag: "Currency" },
  { method: "GET", path: "/api/rest/v1/currencies/{code}", operationId: "currencies_get", summary: "Get a currency", tag: "Currency" },
  { method: "GET", path: "/api/rest/v1/families", operationId: "get_families", summary: "Get list of families", tag: "Family" },
  { method: "POST", path: "/api/rest/v1/families", operationId: "post_families", summary: "Create a new family", tag: "Family" },
  { method: "PATCH", path: "/api/rest/v1/families", operationId: "patch_families", summary: "Update/create several families", tag: "Family" },
  { method: "GET", path: "/api/rest/v1/families/{code}", operationId: "get_families__code_", summary: "Get a family", tag: "Family" },
  { method: "PATCH", path: "/api/rest/v1/families/{code}", operationId: "patch_families__code_", summary: "Update/create a family", tag: "Family" },
  { method: "GET", path: "/api/rest/v1/families/{family_code}/variants", operationId: "get_families__family_code__variants", summary: "Get list of family variants", tag: "Family variant" },
  { method: "POST", path: "/api/rest/v1/families/{family_code}/variants", operationId: "post_families__family_code__variants", summary: "Create a new family variant", tag: "Family" },
  { method: "PATCH", path: "/api/rest/v1/families/{family_code}/variants", operationId: "patch_families__family_code__variants", summary: "Update/create several family variants", tag: "Family variant" },
  { method: "GET", path: "/api/rest/v1/families/{family_code}/variants/{code}", operationId: "get_families__family_code__variants__code__", summary: "Get a family variant", tag: "Family variant" },
  { method: "PATCH", path: "/api/rest/v1/families/{family_code}/variants/{code}", operationId: "patch_families__family_code__variants__code__", summary: "Update/create a family variant", tag: "Family variant" },
  { method: "GET", path: "/api/rest/v1/locales", operationId: "get_locales", summary: "Get a list of locales", tag: "Locale" },
  { method: "GET", path: "/api/rest/v1/locales/{code}", operationId: "get_locales__code_", summary: "Get a locale", tag: "Locale" },
  { method: "GET", path: "/api/rest/v1/measure-families", operationId: "measure_families_get_list", summary: "Get list of measure familiy", tag: "Measure family" },
  { method: "GET", path: "/api/rest/v1/measure-families/{code}", operationId: "measure_families_get", summary: "Get a measure family", tag: "Measure family" },
  { method: "GET", path: "/api/rest/v1/measurement-families", operationId: "measurement_families_get_list", summary: "Get list of measurement families", tag: "Measurement family" },
  { method: "PATCH", path: "/api/rest/v1/measurement-families", operationId: "patch_measurement_families", summary: "Update/create several measurement families", tag: "Measurement family" },
  { method: "GET", path: "/api/rest/v1/media-files", operationId: "get_media_files", summary: "Get a list of product media files", tag: "Product media file" },
  { method: "POST", path: "/api/rest/v1/media-files", operationId: "post_media_files", summary: "Create a new product media file", tag: "Product media file" },
  { method: "GET", path: "/api/rest/v1/media-files/{code}", operationId: "get_media_files__code_", summary: "Get a product media file", tag: "Product media file" },
  { method: "GET", path: "/api/rest/v1/media-files/{code}/download", operationId: "get_media_files__code__download", summary: "Download a product media file", tag: "Product media file" },
  { method: "GET", path: "/api/rest/v1/product-models", operationId: "get_product_models", summary: "Get list of product models", tag: "Product model" },
  { method: "POST", path: "/api/rest/v1/product-models", operationId: "post_product_models", summary: "Create a new product model", tag: "Product model" },
  { method: "PATCH", path: "/api/rest/v1/product-models", operationId: "patch_product_models", summary: "Update/create several product models", tag: "Product model" },
  { method: "GET", path: "/api/rest/v1/product-models/{code}", operationId: "get_product_models__code_", summary: "Get a product model", tag: "Product model" },
  { method: "PATCH", path: "/api/rest/v1/product-models/{code}", operationId: "patch_product_models__code_", summary: "Update/create a product model", tag: "Product model" },
  { method: "DELETE", path: "/api/rest/v1/product-models/{code}", operationId: "delete_product_models__code_", summary: "Delete a product model", tag: "Product model" },
  { method: "GET", path: "/api/rest/v1/product-models/{code}/draft", operationId: "get_product_model_draft__code_", summary: "Get a draft", tag: "Product model" },
  { method: "POST", path: "/api/rest/v1/product-models/{code}/proposal", operationId: "post_product_model_proposal", summary: "Submit a draft for approval", tag: "Product model" },
  { method: "GET", path: "/api/rest/v1/products", operationId: "get_products", summary: "Get list of products", tag: "Product [identifier]" },
  { method: "POST", path: "/api/rest/v1/products", operationId: "post_products", summary: "Create a new product", tag: "Product [identifier]" },
  { method: "PATCH", path: "/api/rest/v1/products", operationId: "patch_products", summary: "Update/create several products", tag: "Product [identifier]" },
  { method: "GET", path: "/api/rest/v1/products-uuid", operationId: "get_products_uuid", summary: "Get list of products", tag: "Product [uuid]" },
  { method: "POST", path: "/api/rest/v1/products-uuid", operationId: "post_products_uuid", summary: "Create a new product", tag: "Product [uuid]" },
  { method: "PATCH", path: "/api/rest/v1/products-uuid", operationId: "patch_products_uuid", summary: "Update/create several products", tag: "Product [uuid]" },
  { method: "GET", path: "/api/rest/v1/products-uuid/{uuid}", operationId: "get_products_uuid__uuid_", summary: "Get a product", tag: "Product [uuid]" },
  { method: "PATCH", path: "/api/rest/v1/products-uuid/{uuid}", operationId: "patch_products_uuid__uuid_", summary: "Update/create a product", tag: "Product [uuid]" },
  { method: "DELETE", path: "/api/rest/v1/products-uuid/{uuid}", operationId: "delete_products_uuid__uuid_", summary: "Delete a product", tag: "Product [uuid]" },
  { method: "GET", path: "/api/rest/v1/products-uuid/{uuid}/draft", operationId: "get_draft_uuid__uuid_", summary: "Get a draft", tag: "Product [uuid]" },
  { method: "POST", path: "/api/rest/v1/products-uuid/{uuid}/proposal", operationId: "post_proposal_uuid", summary: "Submit a draft for approval", tag: "Product [uuid]" },
  { method: "GET", path: "/api/rest/v1/products/{code}", operationId: "get_products__code_", summary: "Get a product", tag: "Product [identifier]" },
  { method: "PATCH", path: "/api/rest/v1/products/{code}", operationId: "patch_products__code_", summary: "Update/create a product", tag: "Product [identifier]" },
  { method: "DELETE", path: "/api/rest/v1/products/{code}", operationId: "delete_products__code_", summary: "Delete a product", tag: "Product [identifier]" },
  { method: "GET", path: "/api/rest/v1/products/{code}/draft", operationId: "get_draft__code_", summary: "Get a draft", tag: "Product [identifier]" },
  { method: "POST", path: "/api/rest/v1/products/{code}/proposal", operationId: "post_proposal", summary: "Submit a draft for approval", tag: "Product [identifier]" },
  { method: "GET", path: "/api/rest/v1/published-products", operationId: "get_published_products", summary: "Get list of published products", tag: "Published product" },
  { method: "GET", path: "/api/rest/v1/published-products/{code}", operationId: "get_published_products__code_", summary: "Get a published product", tag: "Published product" },
  { method: "GET", path: "/api/rest/v1/reference-entities", operationId: "get_reference_entities", summary: "Get list of reference entities", tag: "Reference entity" },
  { method: "POST", path: "/api/rest/v1/reference-entities-media-files", operationId: "post_reference_entity_media_files", summary: "Create a new media file for a reference entity or a record", tag: "Reference entity media file" },
  { method: "GET", path: "/api/rest/v1/reference-entities-media-files/{code}", operationId: "get_reference_entity_media_files__code", summary: "Download the media file associated to a reference entity or a record", tag: "Reference entity media file" },
  { method: "GET", path: "/api/rest/v1/reference-entities/{code}", operationId: "get_reference_entities__code_", summary: "Get a reference entity", tag: "Reference entity" },
  { method: "PATCH", path: "/api/rest/v1/reference-entities/{code}", operationId: "patch_reference_entity__code_", summary: "Update/create a reference entity", tag: "Reference entity" },
  { method: "GET", path: "/api/rest/v1/reference-entities/{reference_entity_code}/attributes", operationId: "get_reference_entities__code__attributes", summary: "Get the list of attributes of a given reference entity", tag: "Reference entity attribute" },
  { method: "GET", path: "/api/rest/v1/reference-entities/{reference_entity_code}/attributes/{attribute_code}/options", operationId: "get_reference_entity_attributes__attribute_code__options", summary: "Get a list of attribute options of a given attribute for a given reference entity", tag: "Reference entity attribute option" },
  { method: "GET", path: "/api/rest/v1/reference-entities/{reference_entity_code}/attributes/{attribute_code}/options/{code}", operationId: "get_reference_entity_attributes__attribute_code__options__code_", summary: "Get an attribute option for a given attribute of a given reference entity", tag: "Reference entity attribute option" },
  { method: "PATCH", path: "/api/rest/v1/reference-entities/{reference_entity_code}/attributes/{attribute_code}/options/{code}", operationId: "patch_reference_entity_attributes__attribute_code__options__code_", summary: "Update/create a reference entity attribute option", tag: "Reference entity attribute option" },
  { method: "GET", path: "/api/rest/v1/reference-entities/{reference_entity_code}/attributes/{code}", operationId: "get_reference_entity_attributes__code_", summary: "Get an attribute of a given reference entity", tag: "Reference entity attribute" },
  { method: "PATCH", path: "/api/rest/v1/reference-entities/{reference_entity_code}/attributes/{code}", operationId: "patch_reference_entity_attributes__code_", summary: "Update/create an attribute of a given reference entity", tag: "Reference entity attribute" },
  { method: "GET", path: "/api/rest/v1/reference-entities/{reference_entity_code}/records", operationId: "get_reference_entity_records", summary: "Get the list of the records of a reference entity", tag: "Reference entity record" },
  { method: "PATCH", path: "/api/rest/v1/reference-entities/{reference_entity_code}/records", operationId: "patch_reference_entity_records", summary: "Update/create several reference entity records", tag: "Reference entity record" },
  { method: "GET", path: "/api/rest/v1/reference-entities/{reference_entity_code}/records/{code}", operationId: "get_reference_entity_records__code_", summary: "Get a record of a given reference entity", tag: "Reference entity record" },
  { method: "PATCH", path: "/api/rest/v1/reference-entities/{reference_entity_code}/records/{code}", operationId: "patch_reference_entity_records__code_", summary: "Update/create a record of a given reference entity", tag: "Reference entity record" },
  { method: "GET", path: "/api/rest/v1/system-information", operationId: "get_system_information", summary: "Get system information", tag: "System" },
];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((op) => {
    const inputSchema = inputSchemaFor(op.path);
    return {
      name: toolName(op.operationId),
      description: `${op.summary} (${op.tag}) — ${op.method} ${op.path}`,
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
        }
        const value = parsed.data as { path?: Record<string, string | number>; query?: Record<string, string | number | boolean | null>; body?: unknown; headers?: Record<string, string> };
        const args: CallArgs = {
          path: value.path ?? {},
          query: value.query ?? {},
          body: value.body,
          headers: value.headers ?? {},
        };
        try {
          const response = await client.request(op.method, op.path, args);
          return textResult(response.status === 204 ? { status: response.status } : response.data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
