/**
 * Typed entity shapes for the VTEX Catalog API (1.0).
 *
 * Every entity is modelled with the fields documented in
 * `specs/valid/apisguru-apis-vtex.local-catalog-api-1.0-openapi.json`.
 * VTEX payloads are open-ended objects, so each entity keeps an index
 * signature while still exposing the strongly typed documented fields.
 */

/** Base of every VTEX entity: documented fields plus forward-compatible extras. */
export interface VtexEntity {
  readonly [extraField: string]: unknown;
}

/** Unique SKU identifier (numeric or string in the VTEX API). */
export type SkuId = number | string;

/** Unique product identifier. */
export type ProductId = number | string;

/** Unique category, brand, collection or specification identifier. */
export type NumericId = number | string;

/** Object containing the SKU dimensions used for shipping calculation. */
export interface Dimension extends VtexEntity {
  cubicweight?: number;
  height?: number;
  length?: number;
  weight?: number;
  width?: number;
}

/** Object containing the real SKU dimensions shown on the product page. */
export interface RealDimension extends VtexEntity {
  realCubicWeight?: number;
  realHeight?: number;
  realLength?: number;
  realWeight?: number;
  realWidth?: number;
}

/** Product registered in the VTEX Catalog. */
export interface Product extends VtexEntity {
  Id?: number;
  Name?: string;
  DepartmentId?: number;
  CategoryId?: number;
  BrandId?: number;
  LinkId?: string;
  RefId?: string;
  IsVisible?: boolean;
  Description?: string;
  DescriptionShort?: string;
  ReleaseDate?: string;
  KeyWords?: string;
  Title?: string;
  IsActive?: boolean;
  TaxCode?: string;
  MetaTagDescription?: string;
  SupplierId?: number | null;
  ShowWithoutStock?: boolean;
  AdWordsRemarketingCode?: string | null;
  LomadeeCampaignCode?: string | null;
  Score?: number;
  ListStoreId?: number[];
}

/** Request body accepted when creating a product. */
export interface ProductRequest extends VtexEntity {
  Name: string;
  CategoryId?: number;
  CategoryPath?: string;
  BrandId?: number;
  BrandName?: string;
  DepartmentId?: number;
  LinkId?: string;
  RefId?: string;
  IsVisible?: boolean;
  Description?: string;
  DescriptionShort?: string;
  ReleaseDate?: string;
  KeyWords?: string;
  Title?: string;
  IsActive?: boolean;
  TaxCode?: string;
  MetaTagDescription?: string;
  SupplierId?: number | null;
  ShowWithoutStock?: boolean;
  AdWordsRemarketingCode?: string | null;
  LomadeeCampaignCode?: string | null;
  Score?: number;
  Id?: number;
}

/** SKU registered in the VTEX Catalog. */
export interface Sku extends VtexEntity {
  Id?: number;
  ProductId?: number;
  IsActive?: boolean;
  ActivateIfPossible?: boolean;
  Name?: string;
  RefId?: string;
  Ean?: string;
  PackagedHeight?: number;
  PackagedLength?: number;
  PackagedWidth?: number;
  PackagedWeightKg?: number;
  Height?: number | null;
  Length?: number | null;
  Width?: number | null;
  WeightKg?: number | null;
  CubicWeight?: number;
  IsKit?: boolean;
  CreationDate?: string | null;
  RewardValue?: number | null;
  EstimatedDateArrival?: string | null;
  ManufacturerCode?: string;
  CommercialConditionId?: number;
  MeasurementUnit?: string;
  UnitMultiplier?: number;
  ModalType?: string | null;
  KitItensSellApart?: boolean;
  Videos?: string[] | null;
}

/** Request body accepted when creating or updating an SKU. */
export interface SkuRequest extends VtexEntity {
  ProductId: number;
  Name: string;
  PackagedHeight: number;
  PackagedLength: number;
  PackagedWidth: number;
  PackagedWeightKg: number;
  Id?: number;
  IsActive?: boolean;
  ActivateIfPossible?: boolean;
  RefId?: string;
  Ean?: string;
  Height?: number | null;
  Length?: number | null;
  Width?: number | null;
  WeightKg?: number | null;
  CubicWeight?: number;
  IsKit?: boolean;
  CreationDate?: string | null;
  RewardValue?: number | null;
  EstimatedDateArrival?: string | null;
  ManufacturerCode?: string;
  CommercialConditionId?: number;
  MeasurementUnit?: string;
  UnitMultiplier?: number;
  ModalType?: string | null;
  KitItensSellApart?: boolean;
  Videos?: string[];
}

/** Category of products. */
export interface Category extends VtexEntity {
  Id?: number;
  Name?: string;
  FatherCategoryId?: number | null;
  Title?: string;
  Description?: string;
  Keywords?: string;
  IsActive?: boolean;
  LomadeeCampaignCode?: string | null;
  AdWordsRemarketingCode?: string | null;
  ShowInStoreFront?: boolean;
  ShowBrandFilter?: boolean;
  ActiveStoreFrontLink?: boolean;
  GlobalCategoryId?: number;
  StockKeepingUnitSelectionMode?: string;
  Score?: number | null;
  LinkId?: string | null;
  HasChildren?: boolean;
}

/** Request body accepted when creating or updating a category. */
export interface CategoryRequest extends VtexEntity {
  Name: string;
  Keywords: string;
  Title: string;
  Description: string;
  AdWordsRemarketingCode: string | null;
  LomadeeCampaignCode: string | null;
  FatherCategoryId: number | null;
  GlobalCategoryId: number;
  ShowInStoreFront: boolean;
  IsActive: boolean;
  ActiveStoreFrontLink: boolean;
  ShowBrandFilter: boolean;
  Score: number | null;
  StockKeepingUnitSelectionMode: string;
  Id?: number;
}

/** Brand of products. */
export interface Brand extends VtexEntity {
  id?: number;
  name?: string;
  isActive?: boolean;
  title?: string;
  metaTagDescription?: string;
  imageUrl?: string | null;
}

/** Request body accepted when creating or updating a brand. */
export interface BrandRequest extends VtexEntity {
  Id?: number;
  Name: string;
  Text?: string;
  Keywords?: string;
  SiteTitle?: string;
  Active?: boolean;
  MenuHome?: boolean;
  AdWordsRemarketingCode?: string | null;
  LomadeeCampaignCode?: string | null;
  Score?: number | null;
  LinkId?: string | null;
}

/** Specification (product or SKU field). */
export interface Specification extends VtexEntity {
  Id?: number;
  FieldTypeId?: number;
  CategoryId?: number;
  FieldGroupId?: number;
  Name?: string;
  Description?: string;
  Position?: number;
  IsFilter?: boolean;
  IsRequired?: boolean;
  IsOnProductDetails?: boolean;
  IsStockKeepingUnit?: boolean;
  IsWizard?: boolean;
  IsActive?: boolean;
  IsTopMenuLinkActive?: boolean;
  IsSideMenuLinkActive?: boolean;
  DefaultValue?: string | null;
}

/** Specification group. */
export interface SpecificationGroup extends VtexEntity {
  Id?: number;
  CategoryId?: number | null;
  Name?: string;
  Position?: number | null;
}

/** Specification value. */
export interface SpecificationValue extends VtexEntity {
  FieldValueId?: number;
  FieldId?: number;
  Name?: string;
  Text?: string | null;
  IsActive?: boolean;
  Position?: number;
}

/** Legacy collection. */
export interface Collection extends VtexEntity {
  Id?: number;
  Name?: string;
  Description?: string | null;
  Searchable?: boolean;
  Highlight?: boolean;
  DateFrom?: string;
  DateTo?: string;
  TotalProducts?: number;
  Type?: string;
}

/** Subcollection (group inside a collection). */
export interface Subcollection extends VtexEntity {
  Id?: number;
  CollectionId?: number;
  Name?: string;
  Type?: string;
  PreSale?: boolean;
  Release?: boolean;
}

/** SKU attachment definition. */
export interface Attachment extends VtexEntity {
  Id?: number;
  Name?: string;
  IsRequired?: boolean;
  IsActive?: boolean;
  Domains?: Array<{ FieldName?: string; MaxCaracters?: string; DomainValues?: string }>;
}

/** SKU image file association. */
export interface SkuFile extends VtexEntity {
  Id?: number;
  ArchiveId?: number;
  SkuId?: number;
  Name?: string;
  IsMain?: boolean;
  Label?: string | null;
  Url?: string | null;
  Text?: string | null;
}

/** SKU service association. */
export interface SkuService extends VtexEntity {
  Id?: number;
  SkuServiceTypeId?: number;
  SkuServiceValueId?: number;
  SkuId?: number;
  Name?: string;
  Text?: string;
  IsActive?: boolean;
}

/** SKU service type. */
export interface SkuServiceType extends VtexEntity {
  Id?: number;
  Name?: string;
  IsActive?: boolean;
  ShowOnProductFront?: boolean;
  ShowOnCartFront?: boolean;
  ShowOnAttachmentFront?: boolean;
  ShowOnFileUpload?: boolean;
  IsGiftCard?: boolean;
  IsRequired?: boolean;
}

/** SKU service value. */
export interface SkuServiceValue extends VtexEntity {
  Id?: number;
  SkuServiceTypeId?: number;
  Name?: string;
  Value?: number;
  Cost?: number;
}

/** Kit component of a parent SKU. */
export interface SkuKit extends VtexEntity {
  Id?: number;
  StockKeepingUnitParent?: number;
  StockKeepingUnitId?: number;
  Quantity?: number;
  UnitPrice?: number;
}

/** SKU complement (accessory, suggestion, similar product, show together). */
export interface SkuComplement extends VtexEntity {
  Id?: number;
  SkuId?: number;
  ParentSkuId?: number;
  ComplementTypeId?: number;
}

/** Supplier registered in the catalog. */
export interface Supplier extends VtexEntity {
  Id?: number;
  Name?: string;
  CorporateName?: string;
  StateInscription?: string;
  Cnpj?: string;
  Phone?: string;
  CellPhone?: string;
  CorportePhone?: string;
  Email?: string;
  IsActive?: boolean;
}

/** Sales channel (trade policy). */
export interface SalesChannel extends VtexEntity {
  Id?: number;
  Name?: string;
  IsActive?: boolean;
  ProductClusterId?: number | null;
  CountryCode?: string;
  CultureInfo?: string;
  TimeZone?: string;
  CurrencyCode?: string;
  CurrencySymbol?: string;
  CurrencyLocale?: number;
  Origin?: string | null;
  Position?: number | null;
  ConditionRule?: string | null;
  CurrencyDecimalDigits?: number;
}

/** Seller registered in the marketplace. */
export interface Seller extends VtexEntity {
  SellerId?: string;
  Name?: string;
  Email?: string;
  Description?: string;
  ExchangeReturnPolicy?: string;
  DeliveryPolicy?: string;
  UseHybridPaymentOptions?: boolean;
  UserName?: string | null;
  Password?: string | null;
  SecutityPrivacyPolicy?: string;
  CNPJ?: string;
  CSCIdentification?: string;
  ArchiveId?: number | null;
  UrlLogo?: string | null;
  ProductCommissionPercentage?: number;
  FreightCommissionPercentage?: number;
  FulfillmentEndpoint?: string | null;
  CatalogSystemEndpoint?: string;
  IsActive?: boolean;
  FulfillmentSellerId?: number | null;
  SellerType?: number;
  IsBetterScope?: boolean;
  MerchantName?: string;
  TrustPolicy?: string;
  CategoryCommissionSummary?: string;
}

/** Commercial condition. */
export interface CommercialCondition extends VtexEntity {
  Id?: number;
  Name?: string;
  IsDefault?: boolean;
}

/** Gift list returned by the addon endpoint. */
export interface GiftList extends VtexEntity {
  giftListId?: number;
  name?: string;
  giftListTypeId?: number;
  giftListTypeName?: string;
  memberNames?: string;
  message?: string;
  isActive?: boolean;
  urlFolder?: string;
  userId?: string;
}

/** Paginated brand list envelope. */
export interface BrandListPage extends VtexEntity {
  items?: Brand[];
  paging?: { page?: number; perPage?: number; total?: number; pages?: number };
}
