import { HttpbinClient } from "./client";
import { fillPath } from "./guards";
import type { Json, Query, RequestOptions, RedirectToBody } from "./types";

/** Endpoint methods installed on {@link HttpbinClient} (first half of the API). */
export interface HttpbinRedirectMethods {
  absoluteRedirect(n: number, options?: RequestOptions): Promise<Json>;
  deleteAnything(options?: RequestOptions): Promise<Json>;
  getAnything(options?: RequestOptions): Promise<Json>;
  patchAnything(options?: RequestOptions): Promise<Json>;
  postAnything(options?: RequestOptions): Promise<Json>;
  putAnything(options?: RequestOptions): Promise<Json>;
  traceAnything(options?: RequestOptions): Promise<Json>;
  deleteAnythingParam(anything: string, options?: RequestOptions): Promise<Json>;
  getAnythingParam(anything: string, options?: RequestOptions): Promise<Json>;
  patchAnythingParam(anything: string, options?: RequestOptions): Promise<Json>;
  postAnythingParam(anything: string, options?: RequestOptions): Promise<Json>;
  putAnythingParam(anything: string, options?: RequestOptions): Promise<Json>;
  traceAnythingParam(anything: string, options?: RequestOptions): Promise<Json>;
  base64(value: string, options?: RequestOptions): Promise<string>;
  basicAuth(user: string, passwd: string, options?: RequestOptions): Promise<Json>;
  bearer(options?: RequestOptions): Promise<Json>;
  brotli(options?: RequestOptions): Promise<ArrayBuffer>;
  bytes(n: number, options?: RequestOptions): Promise<ArrayBuffer>;
  cache(options?: RequestOptions): Promise<Json>;
  cacheControl(value: number, options?: RequestOptions): Promise<Json>;
  cookies(options?: RequestOptions): Promise<Json>;
  deleteCookies(query?: Query, options?: RequestOptions): Promise<Json>;
  setCookies(query?: Query, options?: RequestOptions): Promise<Json>;
  setNamedCookie(name: string, value: string, options?: RequestOptions): Promise<Json>;
  deflate(options?: RequestOptions): Promise<ArrayBuffer>;
  deleteDelay(delay: number, options?: RequestOptions): Promise<Json>;
  getDelay(delay: number, options?: RequestOptions): Promise<Json>;
  patchDelay(delay: number, options?: RequestOptions): Promise<Json>;
  postDelay(delay: number, options?: RequestOptions): Promise<Json>;
  putDelay(delay: number, options?: RequestOptions): Promise<Json>;
  traceDelay(delay: number, options?: RequestOptions): Promise<Json>;
  deleteRequest(options?: RequestOptions): Promise<Json>;
  deny(options?: RequestOptions): Promise<string>;
  digestAuth(qop: string, user: string, passwd: string, options?: RequestOptions): Promise<Json>;
  digestAuthAlgorithm(
    qop: string,
    user: string,
    passwd: string,
    algorithm: string,
    options?: RequestOptions
  ): Promise<Json>;
  digestAuthStaleAfter(
    qop: string,
    user: string,
    passwd: string,
    algorithm: string,
    staleAfter: string,
    options?: RequestOptions
  ): Promise<Json>;
  drip(
    params?: { duration?: number; numbytes?: number; code?: number; delay?: number },
    options?: RequestOptions
  ): Promise<ArrayBuffer>;
  encodingUtf8(options?: RequestOptions): Promise<string>;
  etag(etag: string, options?: RequestOptions): Promise<Json>;
}

declare module "./client" {
  interface HttpbinClient extends HttpbinRedirectMethods {}
}

/** Redirection cookie helper shared by the two form-body endpoints. */
export function formBody(body: RedirectToBody): string {
  const params = new URLSearchParams({ url: body.url });
  if (body.status_code !== undefined) {
    params.set("status_code", String(body.status_code));
  }
  return params.toString();
}

const methods = {
  absoluteRedirect(this: HttpbinClient, n: number, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/absolute-redirect/{n}", { n }), { ...options, redirect: "manual" });
  },
  deleteAnything(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("DELETE", "/anything", options);
  },
  getAnything(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/anything", options);
  },
  patchAnything(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("PATCH", "/anything", options);
  },
  postAnything(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("POST", "/anything", options);
  },
  putAnything(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("PUT", "/anything", options);
  },
  traceAnything(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("TRACE", "/anything", options);
  },
  deleteAnythingParam(this: HttpbinClient, anything: string, options: RequestOptions = {}) {
    return this.request("DELETE", fillPath("/anything/{anything}", { anything }), options);
  },
  getAnythingParam(this: HttpbinClient, anything: string, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/anything/{anything}", { anything }), options);
  },
  patchAnythingParam(this: HttpbinClient, anything: string, options: RequestOptions = {}) {
    return this.request("PATCH", fillPath("/anything/{anything}", { anything }), options);
  },
  postAnythingParam(this: HttpbinClient, anything: string, options: RequestOptions = {}) {
    return this.request("POST", fillPath("/anything/{anything}", { anything }), options);
  },
  putAnythingParam(this: HttpbinClient, anything: string, options: RequestOptions = {}) {
    return this.request("PUT", fillPath("/anything/{anything}", { anything }), options);
  },
  traceAnythingParam(this: HttpbinClient, anything: string, options: RequestOptions = {}) {
    return this.request("TRACE", fillPath("/anything/{anything}", { anything }), options);
  },
  base64(this: HttpbinClient, value: string, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/base64/{value}", { value }), { ...options, as: "text" });
  },
  basicAuth(this: HttpbinClient, user: string, passwd: string, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/basic-auth/{user}/{passwd}", { user, passwd }), options);
  },
  bearer(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/bearer", options);
  },
  brotli(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/brotli", { ...options, as: "arrayBuffer" });
  },
  bytes(this: HttpbinClient, n: number, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/bytes/{n}", { n }), { ...options, as: "arrayBuffer" });
  },
  cache(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/cache", options);
  },
  cacheControl(this: HttpbinClient, value: number, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/cache/{value}", { value }), options);
  },
  cookies(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/cookies", options);
  },
  deleteCookies(this: HttpbinClient, query: Query = {}, options: RequestOptions = {}) {
    return this.request("GET", "/cookies/delete", { ...options, query, redirect: "manual" });
  },
  setCookies(this: HttpbinClient, query: Query = {}, options: RequestOptions = {}) {
    return this.request("GET", "/cookies/set", { ...options, query, redirect: "manual" });
  },
  setNamedCookie(this: HttpbinClient, name: string, value: string, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/cookies/set/{name}/{value}", { name, value }), {
      ...options,
      redirect: "manual",
    });
  },
  deflate(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/deflate", { ...options, as: "arrayBuffer" });
  },
  deleteDelay(this: HttpbinClient, delay: number, options: RequestOptions = {}) {
    return this.request("DELETE", fillPath("/delay/{delay}", { delay }), options);
  },
  getDelay(this: HttpbinClient, delay: number, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/delay/{delay}", { delay }), options);
  },
  patchDelay(this: HttpbinClient, delay: number, options: RequestOptions = {}) {
    return this.request("PATCH", fillPath("/delay/{delay}", { delay }), options);
  },
  postDelay(this: HttpbinClient, delay: number, options: RequestOptions = {}) {
    return this.request("POST", fillPath("/delay/{delay}", { delay }), options);
  },
  putDelay(this: HttpbinClient, delay: number, options: RequestOptions = {}) {
    return this.request("PUT", fillPath("/delay/{delay}", { delay }), options);
  },
  traceDelay(this: HttpbinClient, delay: number, options: RequestOptions = {}) {
    return this.request("TRACE", fillPath("/delay/{delay}", { delay }), options);
  },
  deleteRequest(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("DELETE", "/delete", options);
  },
  deny(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/deny", { ...options, as: "text" });
  },
  digestAuth(this: HttpbinClient, qop: string, user: string, passwd: string, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/digest-auth/{qop}/{user}/{passwd}", { qop, user, passwd }), options);
  },
  digestAuthAlgorithm(
    this: HttpbinClient,
    qop: string,
    user: string,
    passwd: string,
    algorithm: string,
    options: RequestOptions = {}
  ) {
    return this.request(
      "GET",
      fillPath("/digest-auth/{qop}/{user}/{passwd}/{algorithm}", { qop, user, passwd, algorithm }),
      options
    );
  },
  digestAuthStaleAfter(
    this: HttpbinClient,
    qop: string,
    user: string,
    passwd: string,
    algorithm: string,
    staleAfter: string,
    options: RequestOptions = {}
  ) {
    return this.request(
      "GET",
      fillPath("/digest-auth/{qop}/{user}/{passwd}/{algorithm}/{stale_after}", {
        qop,
        user,
        passwd,
        algorithm,
        stale_after: staleAfter,
      }),
      options
    );
  },
  drip(
    this: HttpbinClient,
    params: { duration?: number; numbytes?: number; code?: number; delay?: number } = {},
    options: RequestOptions = {}
  ) {
    return this.request("GET", "/drip", {
      ...options,
      query: { ...params, ...options.query },
      as: "arrayBuffer",
    });
  },
  encodingUtf8(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/encoding/utf8", { ...options, as: "text" });
  },
  etag(this: HttpbinClient, etag: string, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/etag/{etag}", { etag }), options);
  },
};

/** Install the first half of the endpoint methods on the client prototype. */
export function installRedirectMethods(): void {
  Object.assign(HttpbinClient.prototype, methods);
}
