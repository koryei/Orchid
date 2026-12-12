import { HttpbinClient } from "./client";
import { fillPath } from "./guards";
import { formBody } from "./methods-a";
import type { Json, Query, RedirectToBody, RequestOptions } from "./types";

/** Endpoint methods installed on {@link HttpbinClient} (second half of the API). */
export interface HttpbinRestMethods {
  getRequest(options?: RequestOptions): Promise<Json>;
  gzip(options?: RequestOptions): Promise<ArrayBuffer>;
  headers(options?: RequestOptions): Promise<Json>;
  hiddenBasicAuth(user: string, passwd: string, options?: RequestOptions): Promise<Json>;
  html(options?: RequestOptions): Promise<string>;
  image(options?: RequestOptions): Promise<ArrayBuffer>;
  imageJpeg(options?: RequestOptions): Promise<ArrayBuffer>;
  imagePng(options?: RequestOptions): Promise<ArrayBuffer>;
  imageSvg(options?: RequestOptions): Promise<string>;
  imageWebp(options?: RequestOptions): Promise<ArrayBuffer>;
  ip(options?: RequestOptions): Promise<Json>;
  json(options?: RequestOptions): Promise<Json>;
  links(n: number, offset: number, options?: RequestOptions): Promise<string>;
  patchRequest(options?: RequestOptions): Promise<Json>;
  postRequest(options?: RequestOptions): Promise<Json>;
  putRequest(options?: RequestOptions): Promise<Json>;
  range(numbytes: number, options?: RequestOptions): Promise<ArrayBuffer>;
  deleteRedirectTo(options?: RequestOptions): Promise<Json>;
  getRedirectTo(url: string, statusCode?: number, options?: RequestOptions): Promise<Json>;
  patchRedirectTo(options?: RequestOptions): Promise<Json>;
  postRedirectTo(body: RedirectToBody, options?: RequestOptions): Promise<Json>;
  putRedirectTo(body: RedirectToBody, options?: RequestOptions): Promise<Json>;
  traceRedirectTo(options?: RequestOptions): Promise<Json>;
  redirect(n: number, options?: RequestOptions): Promise<Json>;
  relativeRedirect(n: number, options?: RequestOptions): Promise<Json>;
  getResponseHeaders(query?: Query, options?: RequestOptions): Promise<Json>;
  postResponseHeaders(query?: Query, options?: RequestOptions): Promise<Json>;
  robotsTxt(options?: RequestOptions): Promise<string>;
  deleteStatus(codes: string, options?: RequestOptions): Promise<Json>;
  getStatus(codes: string, options?: RequestOptions): Promise<Json>;
  patchStatus(codes: string, options?: RequestOptions): Promise<Json>;
  postStatus(codes: string, options?: RequestOptions): Promise<Json>;
  putStatus(codes: string, options?: RequestOptions): Promise<Json>;
  traceStatus(codes: string, options?: RequestOptions): Promise<Json>;
  streamBytes(n: number, options?: RequestOptions): Promise<ArrayBuffer>;
  stream(n: number, options?: RequestOptions): Promise<string>;
  userAgent(options?: RequestOptions): Promise<Json>;
  uuid(options?: RequestOptions): Promise<Json>;
  xml(options?: RequestOptions): Promise<string>;
}

declare module "./client" {
  interface HttpbinClient extends HttpbinRestMethods {}
}

const methods = {
  getRequest(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/get", options);
  },
  gzip(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/gzip", { ...options, as: "arrayBuffer" });
  },
  headers(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/headers", options);
  },
  hiddenBasicAuth(this: HttpbinClient, user: string, passwd: string, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/hidden-basic-auth/{user}/{passwd}", { user, passwd }), options);
  },
  html(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/html", { ...options, as: "text" });
  },
  image(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/image", { ...options, as: "arrayBuffer" });
  },
  imageJpeg(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/image/jpeg", { ...options, as: "arrayBuffer" });
  },
  imagePng(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/image/png", { ...options, as: "arrayBuffer" });
  },
  imageSvg(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/image/svg", { ...options, as: "text" });
  },
  imageWebp(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/image/webp", { ...options, as: "arrayBuffer" });
  },
  ip(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/ip", options);
  },
  json(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/json", options);
  },
  links(this: HttpbinClient, n: number, offset: number, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/links/{n}/{offset}", { n, offset }), { ...options, as: "text" });
  },
  patchRequest(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("PATCH", "/patch", options);
  },
  postRequest(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("POST", "/post", options);
  },
  putRequest(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("PUT", "/put", options);
  },
  range(this: HttpbinClient, numbytes: number, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/range/{numbytes}", { numbytes }), { ...options, as: "arrayBuffer" });
  },
  deleteRedirectTo(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("DELETE", "/redirect-to", { ...options, redirect: "manual" });
  },
  getRedirectTo(this: HttpbinClient, url: string, statusCode?: number, options: RequestOptions = {}) {
    return this.request("GET", "/redirect-to", {
      ...options,
      query: { url, status_code: statusCode, ...options.query },
      redirect: "manual",
    });
  },
  patchRedirectTo(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("PATCH", "/redirect-to", { ...options, redirect: "manual" });
  },
  postRedirectTo(this: HttpbinClient, body: RedirectToBody, options: RequestOptions = {}) {
    return this.request("POST", "/redirect-to", {
      ...options,
      headers: { "Content-Type": "application/x-www-form-urlencoded", ...options.headers },
      body: formBody(body),
      redirect: "manual",
    });
  },
  putRedirectTo(this: HttpbinClient, body: RedirectToBody, options: RequestOptions = {}) {
    return this.request("PUT", "/redirect-to", {
      ...options,
      headers: { "Content-Type": "application/x-www-form-urlencoded", ...options.headers },
      body: formBody(body),
      redirect: "manual",
    });
  },
  traceRedirectTo(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("TRACE", "/redirect-to", { ...options, redirect: "manual" });
  },
  redirect(this: HttpbinClient, n: number, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/redirect/{n}", { n }), { ...options, redirect: "manual" });
  },
  relativeRedirect(this: HttpbinClient, n: number, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/relative-redirect/{n}", { n }), { ...options, redirect: "manual" });
  },
  getResponseHeaders(this: HttpbinClient, query: Query = {}, options: RequestOptions = {}) {
    return this.request("GET", "/response-headers", { ...options, query });
  },
  postResponseHeaders(this: HttpbinClient, query: Query = {}, options: RequestOptions = {}) {
    return this.request("POST", "/response-headers", { ...options, query });
  },
  robotsTxt(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/robots.txt", { ...options, as: "text" });
  },
  deleteStatus(this: HttpbinClient, codes: string, options: RequestOptions = {}) {
    return this.request("DELETE", fillPath("/status/{codes}", { codes }), options);
  },
  getStatus(this: HttpbinClient, codes: string, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/status/{codes}", { codes }), options);
  },
  patchStatus(this: HttpbinClient, codes: string, options: RequestOptions = {}) {
    return this.request("PATCH", fillPath("/status/{codes}", { codes }), options);
  },
  postStatus(this: HttpbinClient, codes: string, options: RequestOptions = {}) {
    return this.request("POST", fillPath("/status/{codes}", { codes }), options);
  },
  putStatus(this: HttpbinClient, codes: string, options: RequestOptions = {}) {
    return this.request("PUT", fillPath("/status/{codes}", { codes }), options);
  },
  traceStatus(this: HttpbinClient, codes: string, options: RequestOptions = {}) {
    return this.request("TRACE", fillPath("/status/{codes}", { codes }), options);
  },
  streamBytes(this: HttpbinClient, n: number, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/stream-bytes/{n}", { n }), { ...options, as: "arrayBuffer" });
  },
  stream(this: HttpbinClient, n: number, options: RequestOptions = {}) {
    return this.request("GET", fillPath("/stream/{n}", { n }), { ...options, as: "text" });
  },
  userAgent(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/user-agent", options);
  },
  uuid(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/uuid", options);
  },
  xml(this: HttpbinClient, options: RequestOptions = {}) {
    return this.request("GET", "/xml", { ...options, as: "text" });
  },
};

/** Install the second half of the endpoint methods on the client prototype. */
export function installRestMethods(): void {
  Object.assign(HttpbinClient.prototype, methods);
}
