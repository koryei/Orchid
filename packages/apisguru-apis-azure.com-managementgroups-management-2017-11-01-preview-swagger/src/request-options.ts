/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Value for the `Cache-Control` request header (the spec default is `no-cache`). */
  cacheControl?: string;
}
