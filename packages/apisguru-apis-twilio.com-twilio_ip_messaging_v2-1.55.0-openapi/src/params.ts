/** Request-shaping types shared by the SDK methods. */
import type { RequestOptions } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/engine";

/** Form body values (the same shape as query values). */
export type FormValues =
  | Record<string, string | number | boolean | readonly string[] | undefined | null>
  | object;

/** Per-call options accepted by every SDK method. */
export type RequestParams = RequestOptions;
