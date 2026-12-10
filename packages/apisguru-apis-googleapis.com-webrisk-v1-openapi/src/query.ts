/** Query-string helpers shared by every SDK operation. */
import type { CommonParams, QueryValue } from "./client";

/** Drop `undefined`, `null` and empty-string entries. */
export function toQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/** Map the SDK's ergonomic parameter names onto the wire query names. */
export function commonQuery(params: CommonParams, apiKey?: string): Record<string, QueryValue> {
  return toQuery({
    key: params.apiKey ?? apiKey,
    access_token: params.accessToken,
    oauth_token: params.oauthToken,
    fields: params.fields,
    quotaUser: params.quotaUser,
    prettyPrint: params.prettyPrint,
    alt: params.alt,
    callback: params.callback,
    uploadType: params.uploadType,
    upload_protocol: params.uploadProtocol,
    "$.xgafv": params.xgafv,
  });
}
