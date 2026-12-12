/**
 * Base client: configuration, URL building and the generic request entry.
 */
import { buildClientUrl } from "./guards";
import { ApiKeyResolver, sendRequest, type TransportConfig } from "./transport";
import type { ApiResult, CallParams, ClientOptions, FetchLike, QueryValues, RequestOptions } from "./types";

/** API root taken from the first server of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://api.demo.frankiefinancial.io/compliance/v1.2";

/** Configuration, guarded URL building and one generic request method. */
export class OrchidClientBase {
  readonly baseUrl: string;
  private readonly config: TransportConfig;
  private readonly keys: ApiKeyResolver;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.keys = new ApiKeyResolver(options.apiKey, options.apiKeyProvider);
    this.config = {
      baseUrl: this.baseUrl,
      apiKey: options.apiKey,
      customerId: options.customerId,
      customerChildId: options.customerChildId,
      headers: options.headers ?? {},
      timeoutMs: options.timeoutMs ?? 15_000,
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 50,
      fetchFn: (options.fetch ?? globalThis.fetch) as FetchLike,
    };
  }

  /** Build a same-origin URL for a known endpoint path (SSRF/traversal guarded). */
  buildUrl(path: string, query?: QueryValues): URL {
    return buildClientUrl(this.baseUrl, path, query);
  }

  /** Generic escape hatch for any declared endpoint. */
  call<T = ApiResult>(
    method: string,
    pathTemplate: string,
    params: CallParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return sendRequest<T>(this.config, this.keys, method, pathTemplate, params, options);
  }
}
