/** Per-call options accepted by every SDK operation. */
export interface RequestOptions {
  /** Caller supplied abort signal, forwarded to the in-flight request. */
  signal?: AbortSignal;
}
