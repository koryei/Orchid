/**
 * Origin-locked URL helpers, kept as a thin re-export of the client's
 * primitives so consumers can build and validate request URLs themselves.
 */
import { FinSpaceDataClient, DEFAULT_BASE_URL } from "./client";

/** Resolves `path` against `baseUrl`, refusing foreign origins. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  return new FinSpaceDataClient({ baseUrl }).buildUrl(path);
}

/** Resolves `path` against the default service endpoint. */
export function resolvePath(path: string): string {
  return resolveSameOrigin(DEFAULT_BASE_URL, path);
}
