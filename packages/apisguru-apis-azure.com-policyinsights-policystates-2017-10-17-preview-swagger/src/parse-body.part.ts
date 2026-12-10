/**
 * Response body decoding shared by the SDK transport.
 *
 * JSON payloads are decoded, empty bodies become `undefined` and non-JSON
 * payloads (e.g. the OData metadata XML document) are returned verbatim.
 */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
