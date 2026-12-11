/** Shared types of the Car Configurator SDK (zero runtime code). */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** Operation parameters: path parameters, query filters and an optional body. */
export type Params = Record<string, unknown>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `apiKey` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Product groups supported by the configurator. */
export type ProductGroupName = "PKW" | "VAN" | "SMART";

/** Component types accepted by the selectables endpoint. */
export type ComponentType =
  | "WHEELS"
  | "PAINTS"
  | "UPHOLSTERIES"
  | "TRIMS"
  | "PACKAGES"
  | "LINES"
  | "SPECIAL_EDITION"
  | "SPECIAL_EQUIPMENT";

/** The component type of a vehicle component. */
export type VehicleComponentType = "ANY" | ComponentType;

/** A hypermedia reference. */
export interface HRef {
  href?: string;
}

/** Market specific links to the referenced resources. */
export interface SelfReferencesLinks {
  self?: HRef;
  classes?: HRef;
  bodies?: HRef;
  models?: HRef;
  productgroups?: HRef;
}

/** Links to self and models resources. */
export interface SelfModelLinks {
  self?: HRef;
  models?: HRef;
}

/** Links to self and configuration resources. */
export interface SelfConfigurationLinks {
  self?: HRef;
  configuration?: HRef;
}

/** Links to self, selectables and vehicle image resources. */
export interface SelfSelectablesImageVehicleLinks {
  self?: HRef;
  selectables?: HRef;
  imageapi_vehicle?: HRef;
}

/** A market (country + language). */
export interface Market {
  marketId?: string;
  country?: string;
  language?: string;
  _links?: SelfReferencesLinks;
}

/** The body of a vehicle, e.g. `Limousine`. */
export interface VehicleBody {
  bodyId?: string;
  bodyName?: string;
  _links?: SelfModelLinks;
}

/** The class of a vehicle, e.g. `A-Class`. */
export interface VehicleClass {
  classId?: string;
  className?: string;
  _links?: SelfModelLinks;
}

/** A value with a unit. */
export interface Amount {
  value?: number;
  unit?: string;
}

/** A country specific tax entry. */
export interface Tax {
  id?: string;
  amount?: number;
  baseAmount?: number;
  charge?: number;
  rate?: number;
}

/** Price, instalment price, taxes and ISO currency of a vehicle. */
export interface PriceInformation {
  price?: number;
  netPrice?: number;
  instalmentPrice?: number;
  currency?: string;
  taxes?: readonly Tax[];
}

/** A product group entry. */
export interface ProductGroup {
  name?: string;
}

/** The transmission of a vehicle configuration. */
export interface Transmission {
  code?: string;
  codeType?: string;
  name?: string;
}

/** The engine of a vehicle. */
export interface Engine {
  fuelType?: string;
  alternativeFuelType?: string;
  driveConcept?: string;
  engineConcept?: string;
  emissionStandard?: string;
  cylinder?: string;
  capacity?: Amount;
  powerHp?: Amount;
  powerKw?: Amount;
  powerHybridExtensionHp?: Amount;
  powerHybridExtensionKw?: Amount;
  fuelEconomy?: Record<string, Amount>;
}

/** Technical information of a vehicle configuration. */
export interface TechnicalInformation {
  engine?: Engine;
  transmission?: Transmission;
  acceleration?: Amount;
  topSpeed?: Amount;
  doors?: number;
  seats?: number;
  energyEfficiencyClass?: string;
  nedc?: Record<string, unknown>;
  wltp?: Record<string, unknown>;
}

/** The model of a vehicle, e.g. `176042_002`. */
export interface VehicleModel {
  modelId?: string;
  shortName?: string;
  name?: string;
  baumuster?: string;
  nationalSalesType?: string;
  vehicleClass?: VehicleClass;
  vehicleBody?: VehicleBody;
  productGroup?: ProductGroup;
  priceInformation?: PriceInformation;
  _links?: SelfConfigurationLinks;
}

/** Link to the image API for a component. */
export interface ImageComponentLink {
  imageapi_component?: HRef;
}

/** One configurable vehicle component. */
export interface VehicleComponent {
  id?: string;
  name?: string;
  description?: string;
  code?: string;
  codeType?: string;
  componentSortId?: number;
  componentType?: VehicleComponentType;
  priceInformation?: PriceInformation;
  standard?: boolean;
  selected?: boolean;
  fixed?: boolean;
  hidden?: boolean;
  pseudoCode?: boolean;
  _links?: ImageComponentLink;
}

/** A component category of the selectable tree. */
export interface VehicleComponentCategory {
  categoryId?: string;
  categoryName?: string;
  categorySortId?: number;
  cardinality?: string;
  componentIds?: readonly { componentId?: string }[];
  subcategories?: readonly VehicleComponentCategory[];
}

/** The selectable components and categories of a configuration. */
export interface VehicleComponentTree {
  vehicleComponents?: Record<string, VehicleComponent>;
  componentCategories?: readonly VehicleComponentCategory[];
  _links?: { self?: HRef };
}

/** A vehicle configuration. */
export interface VehicleConfiguration {
  marketId?: string;
  modelId?: string;
  configurationId?: string;
  modelYear?: string;
  changeYear?: string;
  wltpConfiguration?: boolean;
  initialPrice?: PriceInformation;
  configurationPrice?: PriceInformation;
  vehicleComponents?: readonly VehicleComponent[];
  technicalInformation?: TechnicalInformation;
  _links?: SelfSelectablesImageVehicleLinks;
}

/** A vehicle alternative with the changed components. */
export interface VehicleAlternative {
  marketId?: string;
  modelId?: string;
  configurationId?: string;
  addedComponents?: readonly VehicleComponent[];
  removedComponents?: readonly VehicleComponent[];
  updatedComponents?: readonly VehicleComponent[];
  priceInformation?: Record<string, PriceInformation>;
  _links?: SelfSelectablesImageVehicleLinks;
}

/** Active product groups of a market. */
export interface ProductGroupsPerMarket {
  market?: Market;
  productGroups?: readonly ProductGroup[];
  _links?: SelfModelLinks;
}

/** Body for `POST /markets/{marketId}/onlinecode`. */
export interface OnlineCodeRequestBody {
  modelId: string;
  configurationId: string;
}

/** Response of `POST /markets/{marketId}/onlinecode`. */
export interface OnlineCodeResponseBody {
  onlineCode?: string;
}

/** An image URL. */
export interface ImageUrl {
  url?: string;
}

/** Detailed image error information. */
export interface ImageError {
  code?: string;
  message?: string;
  uuid?: string;
}

/** An image URL that may carry an error object. */
export interface ImageUrlWithError {
  url?: string;
  error?: ImageError;
}

/** An image URL plus the equipment code it belongs to. */
export interface CodeImage {
  code?: string;
  url?: string;
}

/** Upper and lower paint of the vehicle. */
export interface PaintsImages {
  paint1?: CodeImage;
  paint2?: CodeImage;
}

/** All component images of a configuration. */
export interface ComponentsImages {
  engine?: ImageUrl;
  equipments?: Record<string, ImageUrl>;
  paint?: PaintsImages;
  rim?: CodeImage;
  trim?: CodeImage;
  upholstery?: CodeImage;
}

/** Response of the components images endpoint. */
export interface ComponentsImagesResponse {
  components?: ComponentsImages;
}

/** Response of the engine image endpoint. */
export interface EngineImageResponse {
  engine?: ImageUrl;
}

/** Response of the equipment images endpoint. */
export interface AllEquipmentImagesResponse {
  equipments?: Record<string, ImageUrl>;
}

/** Response of the equipment image endpoint for a single code. */
export interface EquipmentImageResponse {
  equipment?: ImageUrl;
}

/** Response of the paint image endpoint. */
export interface PaintImageResponse {
  paint?: PaintsImages;
}

/** Response of the rim image endpoint. */
export interface RimImageResponse {
  rim?: CodeImage;
}

/** Response of the trim image endpoint. */
export interface TrimImageResponse {
  trim?: CodeImage;
}

/** Response of the upholstery image endpoint. */
export interface UpholsteryImageResponse {
  upholstery?: CodeImage;
}

/** Response of the vehicle image endpoint. */
export interface VehicleImageResponse {
  vehicle?: Record<string, ImageUrlWithError>;
}
