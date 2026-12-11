/**
 * Data-transfer types of the Zettle Product Library API.
 *
 * Pure type declarations: they are erased at build time and therefore add
 * nothing to the shipped bundle.
 */

/** Monetary amount in the smallest currency unit. */
export interface Price {
  amount: number;
  currencyId: string;
}

/** A product category. */
export interface CategoryDTO {
  name: string;
  uuid: string;
}

/** Response of `GET /organizations/{organizationUuid}/categories/v2`. */
export interface CategoryResponse {
  categories: CategoryDTO[];
}

/** Body of `POST /organizations/{organizationUuid}/categories/v2`. */
export interface CreateCategoriesRequest {
  categories: CategoryDTO[];
}

/** Body of `PATCH /organizations/{organizationUuid}/categories/v2/{categoryUuid}`. */
export interface RenameCategoryRequest {
  name: string;
}

/** A single constraint violation reported by the API. */
export interface ConstraintViolation {
  constraintType?: string;
  developerMessage?: string;
  expected?: string;
  propertyName?: string;
  value?: string;
}

/** Error payload returned by the API. */
export interface ErrorResponse {
  developerMessage?: string;
  errorType?: string;
  violations?: ConstraintViolation[];
}

/** Body of discount create/update operations. */
export interface DiscountRequest {
  uuid: string;
  amount?: Price;
  description?: string;
  externalReference?: string;
  imageLookupKeys?: string[];
  name?: string;
  percentage?: number;
}

/** A discount as stored by the API. */
export interface DiscountResponse {
  uuid: string;
  created: string;
  etag: string;
  name: string;
  updated: string;
  amount?: Price;
  description?: string;
  externalReference?: string;
  imageLookupKeys?: string[];
  percentage?: number;
  updatedBy?: string;
}

/** Origin of a product. */
export interface SourceDTO {
  external?: boolean;
  name?: string;
}

/** Product metadata. */
export interface MetadataDTO {
  inPos: boolean;
  source?: SourceDTO;
}

/** Presentation properties stored with a product. */
export interface PresentationDTO {
  backgroundColor?: string;
  imageUrl?: string;
  textColor?: string;
}

/** Online presentation of a product. */
export interface OnlinePresentation {
  additionalImageUrls?: string[];
  displayImageUrl?: string;
  mediaUrls?: string[];
}

/** Search engine optimization of a product. */
export interface SearchEngineOptimization {
  metaDescription?: string;
  slug?: string;
  title?: string;
}

/** Shipping weight. */
export interface Weight {
  unit: "kg" | "g" | "oz" | "lb";
  weight: number;
}

/** Shipping properties of an online product. */
export interface Shipping {
  shippingPricingModel?: "FREE" | "STANDARD";
  weight?: Weight;
  weightInGrams?: number;
}

/** Online channel properties of a product. */
export interface OnlineProperties {
  status: "ACTIVE" | "HIDDEN";
  description?: string;
  presentation?: OnlinePresentation;
  seo?: SearchEngineOptimization;
  shipping?: Shipping;
  title?: string;
}

/** A variant option applied to a variant. */
export interface VariantOption {
  name: string;
  value: string;
}

/** A property of a variant option definition. */
export interface VariantOptionProperties {
  value: string;
  imageUrl?: string;
}

/** One option definition of a product. */
export interface VariantOptionDefinition {
  name: string;
  properties: VariantOptionProperties[];
}

/** All option definitions of a product. */
export interface VariantOptionDefinitions {
  definitions: VariantOptionDefinition[];
}

/** A product variant. */
export interface VariantDTO {
  uuid: string;
  barcode?: string;
  costPrice?: Price;
  description?: string;
  name?: string;
  options?: VariantOption[];
  presentation?: PresentationDTO;
  price?: Price;
  sku?: string;
  vatPercentage?: number;
}

/** An aggregate option value of the library. */
export interface Option {
  name?: string;
  values?: string[];
}

/** Response item of `GET /organizations/{organizationUuid}/products/options`. */
export interface VariantOptionsResponse {
  options?: Option[];
}

/** Fields shared by product create and update bodies. */
export interface ProductBase {
  name: string;
  category?: CategoryDTO;
  categories?: string[];
  description?: string;
  externalReference?: string;
  imageLookupKeys?: string[];
  metadata?: MetadataDTO;
  online?: OnlineProperties;
  presentation?: PresentationDTO;
  taxCode?: string;
  taxExempt?: boolean;
  taxRates?: string[];
  unitName?: string;
  variantOptionDefinitions?: VariantOptionDefinitions;
  variants?: VariantDTO[];
  vatPercentage?: number;
}

/** Body of `POST /organizations/{organizationUuid}/products`. */
export interface ProductCreateRequest extends ProductBase {
  uuid: string;
  createWithDefaultTax?: boolean;
}

/** Body of `PUT /organizations/{organizationUuid}/products/v2/{productUuid}`. */
export interface FullProductUpdateRequest extends ProductBase {
  uuid: string;
}

/** A product as stored by the API. */
export interface ProductResponse extends ProductBase {
  uuid: string;
  created: string;
  etag: string;
  updated: string;
  variants: VariantDTO[];
  updatedBy?: string;
}

/** Product count per tax rate. */
export interface ProductCountResponse {
  productCount?: number;
}

/** Body of `POST /organizations/{organizationUuid}/products/online/slug`. */
export interface CreateSlugRequest {
  productName: string;
}

/** Response of `POST /organizations/{organizationUuid}/products/online/slug`. */
export interface SlugResponse {
  productName?: string;
  slug?: string;
}

/** Body of `POST /organizations/{organizationUuid}/import/v2`. */
export interface BulkImportRequest {
  products: FullProductUpdateRequest[];
}

/** State of a library import. */
export interface ImportResponse {
  created?: string;
  errorMessage?: string;
  finished?: string;
  items?: number;
  state?: "IMPORTING" | "FINISHED_SUCCESS" | "FINISHED_FAILED";
  uuid?: string;
}

/** Image URLs of the library. */
export interface LibraryImagesResponse {
  imageUrls?: string[];
}

/** Incremental library payload. */
export interface LibraryResponse {
  deletedDiscounts?: string[];
  deletedProducts?: string[];
  discounts?: DiscountResponse[];
  fromEventLogUuid?: string;
  products?: ProductResponse[];
  untilEventLogUuid?: string;
}

/** Query parameters of `GET /organizations/{organizationUuid}/library`. */
export interface LibraryQuery {
  eventLogUuid?: string;
  limit?: number;
  offset?: string;
  all?: boolean;
}

/** A tax rate. */
export interface TaxRate {
  uuid: string;
  label: string;
  default?: boolean;
  percentage?: number;
}

/** Response of `GET /v1/taxes` and `POST /v1/taxes`. */
export interface TaxRatesResponse {
  taxRates?: TaxRate[];
}

/** Body of `POST /v1/taxes`. */
export interface TaxRatesCreateRequest {
  taxRates: TaxRate[];
}

/** Body of `PUT /v1/taxes/{taxRateUuid}`. */
export interface TaxRateUpdateRequest {
  default?: boolean;
  label?: string;
  percentage?: number;
}

/** Tax settings of an organization. */
export interface TaxSettingsResponse {
  organizationUuid?: string;
  taxationMode?: "EXCLUSIVE" | "INCLUSIVE";
  taxationType?: "NONE" | "SALES_TAX" | "VAT";
}

/** Body of `PUT /v1/taxes/settings`. */
export interface TaxSettingsUpdateRequest {
  taxationMode: "EXCLUSIVE" | "INCLUSIVE";
}

/** Product count associated with one tax rate. */
export interface TaxRateProductCount {
  count?: number;
  taxRateUuid?: string;
}

/** Response of `GET /v1/taxes/count`. */
export interface TaxRateProductCountResponse {
  counts?: TaxRateProductCount[];
}
