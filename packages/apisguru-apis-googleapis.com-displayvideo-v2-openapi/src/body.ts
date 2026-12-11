import type { BodyValue } from "./client";
import { stringifySafely } from "./security";

/** Encoded request payload plus the content type it should be sent with. */
export interface EncodedBody {
  readonly payload: BodyInit;
  readonly contentType?: string;
}

/**
 * Encode a request body into a Web-Standard `BodyInit`.
 * Binary views are copied and wrapped in a `Blob` so `fetch` streams them unchanged.
 * JSON payloads are neutralised (prototype-pollution keys removed, depth bounded).
 */
export function encodeBody(body: BodyValue): EncodedBody {
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    return { payload: body };
  }
  if (typeof Blob !== "undefined" && body instanceof Blob) {
    return { payload: body, contentType: body.type || "application/octet-stream" };
  }
  if (body instanceof ArrayBuffer) {
    return { payload: body, contentType: "application/octet-stream" };
  }
  if (ArrayBuffer.isView(body)) {
    const copy = new Uint8Array(body);
    return {
      payload: new Blob([copy]),
      contentType: "application/octet-stream",
    };
  }
  return { payload: stringifySafely(body), contentType: "application/json" };
}
