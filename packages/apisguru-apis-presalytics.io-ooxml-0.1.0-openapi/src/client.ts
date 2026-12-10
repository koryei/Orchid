/**
 * Zero-dependency TypeScript SDK for the Presalytics OOXML Automation API
 * (`apisguru-apis-presalytics.io-ooxml-0.1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController` and
 * `TextDecoder`. No runtime npm dependencies.
 */

/** HTTP verb supported by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface CallOptions {
  /** Values substituted into `{name}` placeholders of the path template. */
  pathParams?: Record<string, PathValue>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body (also supports FormData and Blob). */
  body?: unknown;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Normalised successful response. */
export interface ApiResult {
  /** HTTP status code. */
  readonly status: number;
  /** Parsed JSON payload, text payload, or `undefined` for empty bodies. */
  readonly data: unknown;
  /** Response headers. */
  readonly headers: Headers;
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

const DEFAULT_BASE_URL = "https://api.presalytics.io/ooxml-automation";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH_VALUE = /[/\\?#]|^\.\.?$/;

/**
 * 100% of the `(METHOD, path)` operations defined in the OpenAPI document,
 * in document order.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  // Charts / Axes
  { method: "GET", path: "/Charts/Axes/{id}", operationId: "chart_axes_get_id" },
  { method: "GET", path: "/Charts/AxisDataTypes", operationId: "chart_axisdatatypes_get" },
  { method: "GET", path: "/Charts/AxisDataTypes/TypeId/{type_id}", operationId: "chart_axisdatatypes_typeid_get_type_id" },
  { method: "GET", path: "/Charts/AxisDataTypes/{id}", operationId: "chart_axisdatatypes_get_id" },
  // Charts / ChartData
  { method: "GET", path: "/Charts/ChartData/{id}", operationId: "chart_chartdata_get_id" },
  { method: "GET", path: "/Charts/ChartUpdate/{id}", operationId: "charts_charts_chartupdate_get_id" },
  { method: "PUT", path: "/Charts/ChartUpdate/{id}", operationId: "charts_charts_chartupdate_put_id" },
  { method: "GET", path: "/Charts/ChildObjects/{id}", operationId: "charts_charts_childobjects_get_id" },
  { method: "GET", path: "/Charts/ColumnCollections/{id}", operationId: "chart_columncollections_get_id" },
  { method: "GET", path: "/Charts/Columns/{id}", operationId: "chart_columns_get_id" },
  { method: "GET", path: "/Charts/DataPoints/{id}", operationId: "chart_datapoints_get_id" },
  { method: "GET", path: "/Charts/Details/{id}", operationId: "charts_charts_details_get_id" },
  { method: "GET", path: "/Charts/OpenOfficeXml/{id}", operationId: "charts_charts_openofficexml_get_id_updated" },
  { method: "PUT", path: "/Charts/OpenOfficeXml/{id}", operationId: "charts_charts_openofficexml_put_id" },
  // Charts / PlotType
  { method: "GET", path: "/Charts/PlotType", operationId: "chart_plottype_get" },
  { method: "GET", path: "/Charts/PlotType/TypeId/{type_id}", operationId: "chart_plottype_typeid_get_type_id" },
  { method: "GET", path: "/Charts/PlotType/{id}", operationId: "chart_plottype_get_id" },
  // Charts / RowCol
  { method: "GET", path: "/Charts/RowCol", operationId: "chart_rowcol_get" },
  { method: "GET", path: "/Charts/RowCol/TypeId/{type_id}", operationId: "chart_rowcol_typeid_get_type_id" },
  { method: "GET", path: "/Charts/RowCol/{id}", operationId: "chart_rowcol_get_id" },
  { method: "GET", path: "/Charts/RowCollections/{id}", operationId: "chart_rowcollections_get_id" },
  // Charts / RowNameFormatTypes
  { method: "GET", path: "/Charts/RowNameFormatTypes", operationId: "chart_rownameformattypes_get" },
  { method: "GET", path: "/Charts/RowNameFormatTypes/TypeId/{type_id}", operationId: "chart_rownameformattypes_typeid_get_type_id" },
  { method: "GET", path: "/Charts/RowNameFormatTypes/{id}", operationId: "chart_rownameformattypes_get_id" },
  { method: "GET", path: "/Charts/Rows/{id}", operationId: "chart_rows_get_id" },
  { method: "GET", path: "/Charts/Svg/{id}", operationId: "charts_charts_svg_get_id_use_cache" },
  { method: "GET", path: "/Charts/{id}", operationId: "charts_charts_get_id" },
  // ConnectionShapes
  { method: "GET", path: "/ConnectionShapes/ChildObjects/{id}", operationId: "slides_connectionshapes_childobjects_get_id" },
  { method: "GET", path: "/ConnectionShapes/Details/{id}", operationId: "slides_connectionshapes_details_get_id" },
  { method: "GET", path: "/ConnectionShapes/OpenOfficeXml/{id}", operationId: "slides_connectionshapes_openofficexml_get_id_updated" },
  { method: "PUT", path: "/ConnectionShapes/OpenOfficeXml/{id}", operationId: "slides_connectionshapes_openofficexml_put_id" },
  { method: "GET", path: "/ConnectionShapes/Svg/{id}", operationId: "slides_connectionshapes_svg_get_id_use_cache" },
  { method: "GET", path: "/ConnectionShapes/{id}", operationId: "slides_connectionshapes_get_id" },
  // Documents
  { method: "POST", path: "/Documents", operationId: "documents_post" },
  { method: "GET", path: "/Documents/ChildObjects/{id}", operationId: "documents_childobjects_get_id" },
  { method: "POST", path: "/Documents/Clone/{id}", operationId: "documents_clone_post_id" },
  { method: "GET", path: "/Documents/DocumentType", operationId: "documents_documenttype_get" },
  { method: "GET", path: "/Documents/DocumentType/TypeId/{type_id}", operationId: "documents_documenttype_typeid_get_type_id" },
  { method: "GET", path: "/Documents/DocumentType/{id}", operationId: "documents_documenttype_get_id" },
  { method: "GET", path: "/Documents/Download/{id}", operationId: "documents_download_get_id_orginal" },
  { method: "DELETE", path: "/Documents/{id}", operationId: "documents_delete_id" },
  { method: "GET", path: "/Documents/{id}", operationId: "documents_get_id" },
  // Groups
  { method: "GET", path: "/Groups/ChildObjects/{id}", operationId: "slides_groups_childobjects_get_id" },
  { method: "GET", path: "/Groups/Details/{id}", operationId: "slides_groups_details_get_id" },
  { method: "GET", path: "/Groups/OpenOfficeXml/{id}", operationId: "slides_groups_openofficexml_get_id_updated" },
  { method: "PUT", path: "/Groups/OpenOfficeXml/{id}", operationId: "slides_groups_openofficexml_put_id" },
  { method: "GET", path: "/Groups/Svg/{id}", operationId: "slides_groups_svg_get_id_use_cache" },
  { method: "GET", path: "/Groups/{id}", operationId: "slides_groups_get_id" },
  // Images
  { method: "GET", path: "/Images/ChildObjects/{id}", operationId: "shared_images_childobjects_get_id" },
  { method: "GET", path: "/Images/Details/{id}", operationId: "shared_images_details_get_id" },
  { method: "PUT", path: "/Images/GetImage/{Id}", operationId: "shared_images_getimage_put_id" },
  { method: "GET", path: "/Images/OpenOfficeXml/{id}", operationId: "shared_images_openofficexml_get_id_updated" },
  { method: "PUT", path: "/Images/OpenOfficeXml/{id}", operationId: "shared_images_openofficexml_put_id" },
  { method: "GET", path: "/Images/Svg/{id}", operationId: "shared_images_svg_get_id_use_cache" },
  { method: "GET", path: "/Images/{id}", operationId: "shared_images_get_id" },
  // ShapeTrees
  { method: "GET", path: "/ShapeTrees/ChildObjects/{id}", operationId: "slides_shapetrees_childobjects_get_id" },
  { method: "GET", path: "/ShapeTrees/Details/{id}", operationId: "slides_shapetrees_details_get_id" },
  { method: "GET", path: "/ShapeTrees/OpenOfficeXml/{id}", operationId: "slides_shapetrees_openofficexml_get_id_updated" },
  { method: "PUT", path: "/ShapeTrees/OpenOfficeXml/{id}", operationId: "slides_shapetrees_openofficexml_put_id" },
  { method: "GET", path: "/ShapeTrees/Svg/{id}", operationId: "slides_shapetrees_svg_get_id_use_cache" },
  { method: "GET", path: "/ShapeTrees/{id}", operationId: "slides_shapetrees_get_id" },
  // Shapes
  { method: "GET", path: "/Shapes/ChildObjects/{id}", operationId: "slides_shapes_childobjects_get_id" },
  { method: "GET", path: "/Shapes/Details/{id}", operationId: "slides_shapes_details_get_id" },
  { method: "GET", path: "/Shapes/OpenOfficeXml/{id}", operationId: "slides_shapes_openofficexml_get_id_updated" },
  { method: "PUT", path: "/Shapes/OpenOfficeXml/{id}", operationId: "slides_shapes_openofficexml_put_id" },
  { method: "GET", path: "/Shapes/Svg/{id}", operationId: "slides_shapes_svg_get_id_use_cache" },
  { method: "GET", path: "/Shapes/{id}", operationId: "slides_shapes_get_id" },
  // Shared / ColorTransformationAttributes
  { method: "GET", path: "/Shared/ColorTransformationAttributes/{id}", operationId: "shared_colortransformationattributes_get_id" },
  { method: "GET", path: "/Shared/ColorTransformations/{id}", operationId: "shared_colortransformations_get_id" },
  // Shared / ColorTypes
  { method: "GET", path: "/Shared/ColorTypes", operationId: "shared_colortypes_get" },
  { method: "GET", path: "/Shared/ColorTypes/TypeId/{type_id}", operationId: "shared_colortypes_typeid_get_type_id" },
  { method: "GET", path: "/Shared/ColorTypes/{id}", operationId: "shared_colortypes_get_id" },
  // Shared / DashTypes
  { method: "GET", path: "/Shared/DashTypes", operationId: "shared_dashtypes_get" },
  { method: "GET", path: "/Shared/DashTypes/TypeId/{type_id}", operationId: "shared_dashtypes_typeid_get_type_id" },
  { method: "GET", path: "/Shared/DashTypes/{id}", operationId: "shared_dashtypes_get_id" },
  { method: "GET", path: "/Shared/EffectAttributes/{id}", operationId: "shared_effectattributes_get_id" },
  // Shared / EffectTypes
  { method: "GET", path: "/Shared/EffectTypes", operationId: "shared_effecttypes_get" },
  { method: "GET", path: "/Shared/EffectTypes/TypeId/{type_id}", operationId: "shared_effecttypes_typeid_get_type_id" },
  { method: "GET", path: "/Shared/EffectTypes/{id}", operationId: "shared_effecttypes_get_id" },
  { method: "GET", path: "/Shared/Effects/{id}", operationId: "shared_effects_get_id" },
  { method: "GET", path: "/Shared/FillMap/{id}", operationId: "shared_fillmap_get_id" },
  // Shared / FillTypes
  { method: "GET", path: "/Shared/FillTypes", operationId: "shared_filltypes_get" },
  { method: "GET", path: "/Shared/FillTypes/TypeId/{type_id}", operationId: "shared_filltypes_typeid_get_type_id" },
  { method: "GET", path: "/Shared/FillTypes/{id}", operationId: "shared_filltypes_get_id" },
  { method: "GET", path: "/Shared/GradientFills/{id}", operationId: "shared_gradientfills_get_id" },
  { method: "GET", path: "/Shared/GradientStops/{id}", operationId: "shared_gradientstops_get_id" },
  { method: "GET", path: "/Shared/ImageFills/{id}", operationId: "shared_imagefills_get_id" },
  // Shared / LineEndSizes
  { method: "GET", path: "/Shared/LineEndSizes", operationId: "shared_lineendsizes_get" },
  { method: "GET", path: "/Shared/LineEndSizes/TypeId/{type_id}", operationId: "shared_lineendsizes_typeid_get_type_id" },
  { method: "GET", path: "/Shared/LineEndSizes/{id}", operationId: "shared_lineendsizes_get_id" },
  // Shared / LineEndTypes
  { method: "GET", path: "/Shared/LineEndTypes", operationId: "shared_lineendtypes_get" },
  { method: "GET", path: "/Shared/LineEndTypes/TypeId/{type_id}", operationId: "shared_lineendtypes_typeid_get_type_id" },
  { method: "GET", path: "/Shared/LineEndTypes/{id}", operationId: "shared_lineendtypes_get_id" },
  { method: "GET", path: "/Shared/Lines/{id}", operationId: "shared_lines_get_id" },
  { method: "GET", path: "/Shared/Paragraph/{id}", operationId: "shared_paragraph_get_id" },
  { method: "GET", path: "/Shared/SolidFills/{id}", operationId: "shared_solidfills_get_id" },
  { method: "GET", path: "/Shared/Text/{id}", operationId: "shared_text_get_id" },
  { method: "GET", path: "/Shared/TextContainer/{id}", operationId: "shared_textcontainer_get_id" },
  // Slides
  { method: "GET", path: "/Slides/ChildObjects/{id}", operationId: "slides_slides_childobjects_get_id" },
  { method: "GET", path: "/Slides/ColorMaps/{id}", operationId: "slides_colormaps_get_id" },
  { method: "GET", path: "/Slides/Details/{id}", operationId: "slides_slides_details_get_id" },
  // Slides / GraphicTypes
  { method: "GET", path: "/Slides/GraphicTypes", operationId: "slides_graphictypes_get" },
  { method: "GET", path: "/Slides/GraphicTypes/TypeId/{type_id}", operationId: "slides_graphictypes_typeid_get_type_id" },
  { method: "GET", path: "/Slides/GraphicTypes/{id}", operationId: "slides_graphictypes_get_id" },
  { method: "GET", path: "/Slides/Graphics/{id}", operationId: "slides_graphics_get_id" },
  // Slides / GroupElementTypes
  { method: "GET", path: "/Slides/GroupElementTypes", operationId: "slides_groupelementtypes_get" },
  { method: "GET", path: "/Slides/GroupElementTypes/TypeId/{type_id}", operationId: "slides_groupelementtypes_typeid_get_type_id" },
  { method: "GET", path: "/Slides/GroupElementTypes/{id}", operationId: "slides_groupelementtypes_get_id" },
  { method: "GET", path: "/Slides/GroupElements/{id}", operationId: "slides_groupelements_get_id" },
  { method: "GET", path: "/Slides/OpenOfficeXml/{id}", operationId: "slides_slides_openofficexml_get_id_updated" },
  { method: "PUT", path: "/Slides/OpenOfficeXml/{id}", operationId: "slides_slides_openofficexml_put_id" },
  { method: "GET", path: "/Slides/SlideMasters/{id}", operationId: "slides_slidemasters_get_id" },
  { method: "GET", path: "/Slides/Svg/{id}", operationId: "slides_slides_svg_get_id_use_cache" },
  { method: "GET", path: "/Slides/{id}", operationId: "slides_slides_get_id" },
  // SmartArts
  { method: "GET", path: "/SmartArts/ChildObjects/{id}", operationId: "slides_smartarts_childobjects_get_id" },
  { method: "GET", path: "/SmartArts/Details/{id}", operationId: "slides_smartarts_details_get_id" },
  { method: "GET", path: "/SmartArts/OpenOfficeXml/{id}", operationId: "slides_smartarts_openofficexml_get_id_updated" },
  { method: "PUT", path: "/SmartArts/OpenOfficeXml/{id}", operationId: "slides_smartarts_openofficexml_put_id" },
  { method: "GET", path: "/SmartArts/Svg/{id}", operationId: "slides_smartarts_svg_get_id_use_cache" },
  { method: "GET", path: "/SmartArts/{id}", operationId: "slides_smartarts_get_id" },
  // Tables
  { method: "GET", path: "/Tables/Borders/{id}", operationId: "tables_borders_get_id" },
  { method: "GET", path: "/Tables/Cells/{id}", operationId: "tables_cells_get_id" },
  { method: "GET", path: "/Tables/ChildObjects/{id}", operationId: "tables_tables_childobjects_get_id" },
  { method: "GET", path: "/Tables/Columns/{id}", operationId: "tables_columns_get_id" },
  { method: "GET", path: "/Tables/Details/{id}", operationId: "tables_tables_details_get_id" },
  { method: "GET", path: "/Tables/OpenOfficeXml/{id}", operationId: "tables_tables_openofficexml_get_id_updated" },
  { method: "PUT", path: "/Tables/OpenOfficeXml/{id}", operationId: "tables_tables_openofficexml_put_id" },
  { method: "GET", path: "/Tables/Rows/{id}", operationId: "tables_rows_get_id" },
  { method: "GET", path: "/Tables/Svg/{id}", operationId: "tables_tables_svg_get_id_use_cache" },
  { method: "GET", path: "/Tables/TableUpdate/{id}", operationId: "tables_tables_tableupdate_get_id" },
  { method: "PUT", path: "/Tables/TableUpdate/{id}", operationId: "tables_tables_tableupdate_put_id" },
  { method: "GET", path: "/Tables/{id}", operationId: "tables_tables_get_id" },
  // Themes
  { method: "GET", path: "/Themes/BackgroundFills/{id}", operationId: "themes_backgroundfills_get_id" },
  { method: "GET", path: "/Themes/ChildObjects/{id}", operationId: "theme_themes_childobjects_get_id" },
  { method: "GET", path: "/Themes/Colors/{id}", operationId: "themes_colors_get_id" },
  { method: "GET", path: "/Themes/CustomColors/{id}", operationId: "themes_customcolors_get_id" },
  { method: "GET", path: "/Themes/Details/{id}", operationId: "theme_themes_details_get_id" },
  { method: "GET", path: "/Themes/EffectMap/{id}", operationId: "themes_effectmap_get_id" },
  { method: "GET", path: "/Themes/Fills/{id}", operationId: "themes_fills_get_id" },
  { method: "GET", path: "/Themes/Fonts/{id}", operationId: "themes_fonts_get_id" },
  // Themes / Intensity
  { method: "GET", path: "/Themes/Intensity", operationId: "themes_intensity_get" },
  { method: "GET", path: "/Themes/Intensity/TypeId/{type_id}", operationId: "themes_intensity_typeid_get_type_id" },
  { method: "GET", path: "/Themes/Intensity/{id}", operationId: "themes_intensity_get_id" },
  { method: "GET", path: "/Themes/LineMap/{id}", operationId: "themes_linemap_get_id" },
  { method: "GET", path: "/Themes/OpenOfficeXml/{id}", operationId: "theme_themes_openofficexml_get_id_updated" },
  { method: "PUT", path: "/Themes/OpenOfficeXml/{id}", operationId: "theme_themes_openofficexml_put_id" },
  { method: "GET", path: "/Themes/Svg/{id}", operationId: "theme_themes_svg_get_id_use_cache" },
  { method: "GET", path: "/Themes/{id}", operationId: "theme_themes_get_id" },
];

/** Lookup key for an operation. */
export function endpointKey(method: HttpMethod, path: string): string {
  return `${method} ${path}`;
}

const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((entry) => [endpointKey(entry.method, entry.path), entry])
);

/** Resolve a declared operation, throwing when it is not part of the document. */
export function findEndpoint(method: HttpMethod, path: string): EndpointSpec {
  const found = ENDPOINT_INDEX.get(endpointKey(method, path));
  if (!found) {
    throw new Error(`Unknown endpoint: ${method} ${path}`);
  }
  return found;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

/**
 * Typed client for the Presalytics OOXML Automation API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.OOXML_TOKEN });
 * const axes = await client.call("GET", "/Charts/Axes/{id}", { pathParams: { id } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Every operation this client can call. */
  get endpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** Build a same-origin URL for a declared endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const resolved = relative.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      const raw = String(value);
      if (UNSAFE_PATH_VALUE.test(raw)) {
        throw new Error(`Unsafe path parameter: ${name}`);
      }
      return encodeURIComponent(raw);
    });
    if (/\{[^}]+\}/.test(resolved)) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one declared OpenAPI operation. */
  async call(method: HttpMethod, path: string, options: CallOptions = {}): Promise<ApiResult> {
    const endpoint = findEndpoint(method, path);
    const url = this.buildUrl(endpoint.path, options.pathParams, options.query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json, text/plain, */*");

        const init: RequestInit = { method: endpoint.method, headers, signal: controller.signal };
        if (options.body !== undefined && endpoint.method !== "GET") {
          const body = options.body;
          if (typeof body === "string" || body instanceof FormData || body instanceof Blob) {
            init.body = body;
          } else {
            headers.set("Content-Type", "application/json");
            init.body = JSON.stringify(body);
          }
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);

        if (response.ok) {
          return { status: response.status, data: parsed, headers: response.headers };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${endpoint.method} ${endpoint.path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${endpoint.method} ${endpoint.path}`);
  }

  /** `GET /Documents/Download/{id}` style byte download, returned as a Blob. */
  async download(path: string, options: CallOptions = {}): Promise<Blob> {
    const result = await this.call("GET", path, options);
    const text = typeof result.data === "string" ? result.data : JSON.stringify(result.data ?? "");
    return new Blob([text], { type: result.headers.get("Content-Type") ?? "application/octet-stream" });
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
