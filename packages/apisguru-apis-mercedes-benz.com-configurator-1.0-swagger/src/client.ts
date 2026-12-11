/**
 * Zero-dependency TypeScript SDK for the Mercedes-Benz Car Configurator API
 * (`apisguru-apis-mercedes-benz.com-configurator-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  assertSafeHeader,
  assertSafeKey,
  assertSafeRequestPath,
  encodePathParam,
  sanitizeJsonValue,
  scrubSecrets,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_PATH = "/configurator_tryout/v1";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/markets", operationId: "marketsGET" },
  { method: "GET", path: "/markets/{marketId}", operationId: "marketGET" },
  { method: "GET", path: "/markets/{marketId}/bodies", operationId: "bodiesGET" },
  { method: "GET", path: "/markets/{marketId}/bodies/{bodyId}", operationId: "bodyGET" },
  { method: "GET", path: "/markets/{marketId}/classes", operationId: "classesGET" },
  { method: "GET", path: "/markets/{marketId}/classes/{classId}", operationId: "classGET" },
  { method: "GET", path: "/markets/{marketId}/models", operationId: "modelsGET" },
  { method: "GET", path: "/markets/{marketId}/models/{modelId}", operationId: "modelGET" },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/initial",
    operationId: "modelConfigurationsGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}",
    operationId: "modelConfigurationGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/alternatives/{componentList}",
    operationId: "modelConfigurationAlternativesGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components",
    operationId: "imageComponentsGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/engine",
    operationId: "imageComponentsEngineGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/equipments",
    operationId: "imageComponentsEquipmentsGET",
  },
  {
    method: "GET",
    path:
      "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/equipments/{componentCode}",
    operationId: "imageComponentsEquipmentsByCodeGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/paint",
    operationId: "imageComponentsPaintGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/rim",
    operationId: "imageComponentsRimGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/trim",
    operationId: "imageComponentsTrimGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/upholstery",
    operationId: "imageComponentsUpholsteryGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/vehicle",
    operationId: "imageVehicleGET",
  },
  {
    method: "GET",
    path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/selectables",
    operationId: "modelConfigurationSelectablesGET",
  },
  { method: "POST", path: "/markets/{marketId}/onlinecode", operationId: "onlineCodePOST" },
  { method: "GET", path: "/markets/{marketId}/onlinecode/{onlineCode}", operationId: "onlineCodeGET" },
  { method: "GET", path: "/markets/{marketId}/productgroups", operationId: "productGroupsGET" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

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

/** Price, instalment price, taxes and ISO currency of a vehicle. */
export interface PriceInformation {
  price?: number;
  netPrice?: number;
  instalmentPrice?: number;
  currency?: string;
  taxes?: readonly Tax[];
}

/** A country specific tax entry. */
export interface Tax {
  id?: string;
  amount?: number;
  baseAmount?: number;
  charge?: number;
  rate?: number;
}

/** A product group entry. */
export interface ProductGroup {
  name?: string;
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

/** The component type of a vehicle component. */
export type VehicleComponentType =
  | "ANY"
  | "WHEELS"
  | "PAINTS"
  | "UPHOLSTERIES"
  | "TRIMS"
  | "PACKAGES"
  | "LINES"
  | "SPECIAL_EDITION"
  | "SPECIAL_EQUIPMENT";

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

/** Constructor options for {@link OrchidClient}. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Fields filter shared by every operation of the API. */
export interface FieldsFilter {
  fields?: readonly string[];
}

/** Parameters of `GET /markets`. */
export interface MarketsParams extends FieldsFilter {
  language?: string;
  country?: string;
}

/** Parameters of `GET /markets/{marketId}` and friends. */
export interface MarketParams extends FieldsFilter {
  marketId: string;
}

/** Parameters of `GET /markets/{marketId}/bodies`. */
export interface BodiesParams extends FieldsFilter {
  marketId: string;
  classId?: string;
  bodyId?: string;
  productGroups?: readonly ProductGroupName[];
}

/** Parameters of `GET /markets/{marketId}/bodies/{bodyId}`. */
export interface BodyParams extends FieldsFilter {
  marketId: string;
  bodyId: string;
}

/** Parameters of `GET /markets/{marketId}/classes`. */
export interface ClassesParams extends FieldsFilter {
  marketId: string;
  classId?: string;
  bodyId?: string;
  productGroups?: readonly ProductGroupName[];
}

/** Parameters of `GET /markets/{marketId}/classes/{classId}`. */
export interface ClassParams extends FieldsFilter {
  marketId: string;
  classId: string;
}

/** Parameters of `GET /markets/{marketId}/models`. */
export interface ModelsParams extends FieldsFilter {
  marketId: string;
  classId?: string;
  bodyId?: string;
  baumuster4prefix?: string;
  baumuster?: string;
  nationalSalesType?: string;
  productGroups?: readonly ProductGroupName[];
}

/** Parameters of `GET /markets/{marketId}/models/{modelId}`. */
export interface ModelParams extends FieldsFilter {
  marketId: string;
  modelId: string;
}

/** Parameters of the configuration endpoints. */
export interface ConfigurationParams extends FieldsFilter {
  marketId: string;
  modelId: string;
  configurationId: string;
}

/** Parameters of the model initial configuration endpoint. */
export interface InitialConfigurationParams extends FieldsFilter {
  marketId: string;
  modelId: string;
}

/** Parameters of the alternatives endpoint. */
export interface AlternativesParams extends ConfigurationParams {
  componentList: string;
}

/** Parameters of the selectables endpoint. */
export interface SelectablesParams extends ConfigurationParams {
  componentTypes?: readonly ComponentType[];
}

/** Parameters of the vehicle image endpoint. */
export interface VehicleImageParams extends ConfigurationParams {
  perspectives?: string;
  roofOpen?: boolean;
  night?: boolean;
}

/** Parameters of `POST /markets/{marketId}/onlinecode`. */
export interface OnlineCodePostParams {
  marketId: string;
  body: OnlineCodeRequestBody;
}

/** Parameters of `GET /markets/{marketId}/onlinecode/{onlineCode}`. */
export interface OnlineCodeParams extends FieldsFilter {
  marketId: string;
  onlineCode: string;
}

/** Parameters of `GET /markets/{marketId}/productgroups`. */
export interface ProductGroupsParams extends FieldsFilter {
  marketId: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = `https://api.mercedes-benz.com${BASE_PATH}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(path: string, params: Record<string, string | undefined>): string {
  return path.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(key, value);
  });
}

/**
 * Typed client for the Mercedes-Benz Car Configurator API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const markets = await client.marketsGet({ language: "de" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafeRequestPath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    this.applyQuery(url, query ?? {});
    return url;
  }

  /** `GET /markets` — all available markets. */
  async marketsGet(params: MarketsParams = {}, options: RequestOptions = {}): Promise<Market[]> {
    return this.request<Market[]>("GET", "/markets", this.withKey(this.fieldsQuery(params)), options);
  }

  /** `GET /markets/{marketId}` — the market for the given marketId. */
  async marketGet(params: MarketParams, options: RequestOptions = {}): Promise<Market> {
    return this.request<Market>(
      "GET",
      fillPath("/markets/{marketId}", { marketId: params.marketId }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  /** `GET /markets/{marketId}/bodies` — bodies for the given marketId. */
  async bodiesGet(params: BodiesParams, options: RequestOptions = {}): Promise<VehicleBody[]> {
    return this.request<VehicleBody[]>(
      "GET",
      fillPath("/markets/{marketId}/bodies", { marketId: params.marketId }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  /** `GET /markets/{marketId}/bodies/{bodyId}` — one body. */
  async bodyGet(params: BodyParams, options: RequestOptions = {}): Promise<VehicleBody> {
    return this.request<VehicleBody>(
      "GET",
      fillPath("/markets/{marketId}/bodies/{bodyId}", { marketId: params.marketId, bodyId: params.bodyId }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  /** `GET /markets/{marketId}/classes` — classes for the given marketId. */
  async classesGet(params: ClassesParams, options: RequestOptions = {}): Promise<VehicleClass[]> {
    return this.request<VehicleClass[]>(
      "GET",
      fillPath("/markets/{marketId}/classes", { marketId: params.marketId }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  /** `GET /markets/{marketId}/classes/{classId}` — one class. */
  async classGet(params: ClassParams, options: RequestOptions = {}): Promise<VehicleClass> {
    return this.request<VehicleClass>(
      "GET",
      fillPath("/markets/{marketId}/classes/{classId}", { marketId: params.marketId, classId: params.classId }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  /** `GET /markets/{marketId}/models` — models for the given marketId. */
  async modelsGet(params: ModelsParams, options: RequestOptions = {}): Promise<VehicleModel[]> {
    return this.request<VehicleModel[]>(
      "GET",
      fillPath("/markets/{marketId}/models", { marketId: params.marketId }),
      this.withKey(this.fieldsQuery({ ...params, marketId: undefined })),
      options
    );
  }

  /** `GET /markets/{marketId}/models/{modelId}` — one model. */
  async modelGet(params: ModelParams, options: RequestOptions = {}): Promise<VehicleModel> {
    return this.request<VehicleModel>(
      "GET",
      fillPath("/markets/{marketId}/models/{modelId}", { marketId: params.marketId, modelId: params.modelId }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  /** `GET /markets/{marketId}/models/{modelId}/configurations/initial` — initial configuration. */
  async modelConfigurationsGet(
    params: InitialConfigurationParams,
    options: RequestOptions = {}
  ): Promise<VehicleConfiguration> {
    return this.request<VehicleConfiguration>(
      "GET",
      fillPath("/markets/{marketId}/models/{modelId}/configurations/initial", {
        marketId: params.marketId,
        modelId: params.modelId,
      }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  /** `GET .../configurations/{configurationId}` — one configuration. */
  async modelConfigurationGet(
    params: ConfigurationParams,
    options: RequestOptions = {}
  ): Promise<VehicleConfiguration> {
    return this.request<VehicleConfiguration>(
      "GET",
      fillPath("/markets/{marketId}/models/{modelId}/configurations/{configurationId}", {
        marketId: params.marketId,
        modelId: params.modelId,
        configurationId: params.configurationId,
      }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  /** `GET .../configurations/{configurationId}/alternatives/{componentList}` — alternatives. */
  async modelConfigurationAlternativesGet(
    params: AlternativesParams,
    options: RequestOptions = {}
  ): Promise<VehicleAlternative[]> {
    return this.request<VehicleAlternative[]>(
      "GET",
      fillPath("/markets/{marketId}/models/{modelId}/configurations/{configurationId}/alternatives/{componentList}", {
        marketId: params.marketId,
        modelId: params.modelId,
        configurationId: params.configurationId,
        componentList: params.componentList,
      }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  /** `GET .../images/components` — component images of a configuration. */
  async imageComponentsGet(
    params: ConfigurationParams,
    options: RequestOptions = {}
  ): Promise<ComponentsImagesResponse> {
    return this.imageRequest<ComponentsImagesResponse>("images/components", params, options);
  }

  /** `GET .../images/components/engine` — engine image. */
  async imageComponentsEngineGet(
    params: ConfigurationParams,
    options: RequestOptions = {}
  ): Promise<EngineImageResponse> {
    return this.imageRequest<EngineImageResponse>("images/components/engine", params, options);
  }

  /** `GET .../images/components/equipments` — all equipment images. */
  async imageComponentsEquipmentsGet(
    params: ConfigurationParams,
    options: RequestOptions = {}
  ): Promise<AllEquipmentImagesResponse> {
    return this.imageRequest<AllEquipmentImagesResponse>("images/components/equipments", params, options);
  }

  /** `GET .../images/components/equipments/{componentCode}` — one equipment image. */
  async imageComponentsEquipmentsByCodeGet(
    params: ConfigurationParams & { componentCode: string },
    options: RequestOptions = {}
  ): Promise<EquipmentImageResponse> {
    return this.request<EquipmentImageResponse>(
      "GET",
      fillPath(
        "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/equipments/{componentCode}",
        {
          marketId: params.marketId,
          modelId: params.modelId,
          configurationId: params.configurationId,
          componentCode: params.componentCode,
        }
      ),
      {},
      options
    );
  }

  /** `GET .../images/components/paint` — paint images. */
  async imageComponentsPaintGet(
    params: ConfigurationParams,
    options: RequestOptions = {}
  ): Promise<PaintImageResponse> {
    return this.imageRequest<PaintImageResponse>("images/components/paint", params, options);
  }

  /** `GET .../images/components/rim` — rim image. */
  async imageComponentsRimGet(params: ConfigurationParams, options: RequestOptions = {}): Promise<RimImageResponse> {
    return this.imageRequest<RimImageResponse>("images/components/rim", params, options);
  }

  /** `GET .../images/components/trim` — trim image. */
  async imageComponentsTrimGet(
    params: ConfigurationParams,
    options: RequestOptions = {}
  ): Promise<TrimImageResponse> {
    return this.imageRequest<TrimImageResponse>("images/components/trim", params, options);
  }

  /** `GET .../images/components/upholstery` — upholstery images. */
  async imageComponentsUpholsteryGet(
    params: ConfigurationParams,
    options: RequestOptions = {}
  ): Promise<UpholsteryImageResponse> {
    return this.imageRequest<UpholsteryImageResponse>("images/components/upholstery", params, options);
  }

  /** `GET .../images/vehicle` — vehicle images for the requested perspectives. */
  async imageVehicleGet(params: VehicleImageParams, options: RequestOptions = {}): Promise<VehicleImageResponse> {
    return this.request<VehicleImageResponse>(
      "GET",
      fillPath("/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/vehicle", {
        marketId: params.marketId,
        modelId: params.modelId,
        configurationId: params.configurationId,
      }),
      {
        perspectives: params.perspectives,
        roofOpen: params.roofOpen,
        night: params.night,
      },
      options
    );
  }

  /** `GET .../selectables` — selectable components of a configuration. */
  async modelConfigurationSelectablesGet(
    params: SelectablesParams,
    options: RequestOptions = {}
  ): Promise<VehicleComponentTree> {
    return this.request<VehicleComponentTree>(
      "GET",
      fillPath("/markets/{marketId}/models/{modelId}/configurations/{configurationId}/selectables", {
        marketId: params.marketId,
        modelId: params.modelId,
        configurationId: params.configurationId,
      }),
      this.withKey(this.fieldsQuery({ componentTypes: params.componentTypes, fields: params.fields })),
      options
    );
  }

  /** `POST /markets/{marketId}/onlinecode` — store a configuration and get its online code. */
  async onlineCodePost(
    params: OnlineCodePostParams,
    options: RequestOptions = {}
  ): Promise<OnlineCodeResponseBody> {
    return this.request<OnlineCodeResponseBody>(
      "POST",
      fillPath("/markets/{marketId}/onlinecode", { marketId: params.marketId }),
      {},
      options,
      params.body
    );
  }

  /** `GET /markets/{marketId}/onlinecode/{onlineCode}` — load a stored configuration. */
  async onlineCodeGet(params: OnlineCodeParams, options: RequestOptions = {}): Promise<VehicleConfiguration> {
    return this.request<VehicleConfiguration>(
      "GET",
      fillPath("/markets/{marketId}/onlinecode/{onlineCode}", {
        marketId: params.marketId,
        onlineCode: params.onlineCode,
      }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  /** `GET /markets/{marketId}/productgroups` — active product groups of a market. */
  async productGroupsGet(
    params: ProductGroupsParams,
    options: RequestOptions = {}
  ): Promise<ProductGroupsPerMarket> {
    return this.request<ProductGroupsPerMarket>(
      "GET",
      fillPath("/markets/{marketId}/productgroups", { marketId: params.marketId }),
      this.withKey(this.fieldsQuery(params)),
      options
    );
  }

  private imageRequest<T>(suffix: string, params: ConfigurationParams, options: RequestOptions): Promise<T> {
    return this.request<T>(
      "GET",
      fillPath(`/markets/{marketId}/models/{modelId}/configurations/{configurationId}/${suffix}`, {
        marketId: params.marketId,
        modelId: params.modelId,
        configurationId: params.configurationId,
      }),
      {},
      options
    );
  }

  private fieldsQuery(params: object): Record<string, QueryValue> {
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(params)) {
      assertSafeKey(key);
      if (value === undefined || value === null) {
        continue;
      }
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      } else if (Array.isArray(value)) {
        query[key] = value.map((entry) => String(entry));
      }
    }
    return query;
  }

  private withKey(query: Record<string, QueryValue>): Record<string, QueryValue> {
    if (this.apiKey !== undefined && this.apiKey !== "") {
      query.apiKey = this.apiKey;
    }
    return query;
  }

  private applyQuery(url: URL, query: Record<string, QueryValue>): void {
    for (const [key, value] of Object.entries(query)) {
      assertSafeKey(key);
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
  }

  private secrets(): readonly string[] {
    const secrets: string[] = [];
    if (this.apiKey !== undefined && this.apiKey !== "") {
      secrets.push(this.apiKey);
    }
    for (const [name, value] of Object.entries(this.headers)) {
      if (/authorization|api[-_]?key|token|secret|cookie/i.test(name) && value.length > 0) {
        secrets.push(value);
      }
    }
    return secrets;
  }

  private protectedMessage(message: string): string {
    return scrubSecrets(message, this.secrets());
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(sanitizeJsonValue(body));
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.protectedMessage(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(this.protectedMessage(`${method} ${path} failed: ${message}`));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.protectedMessage(lastError.message));
    }
    throw new Error(this.protectedMessage(`Request failed: ${method} ${path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
