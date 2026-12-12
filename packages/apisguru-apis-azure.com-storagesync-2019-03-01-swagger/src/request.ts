/**
 * Small request-building helpers shared by the SDK client: path parameter
 * interpolation and header assembly, both hardened against hostile input.
 */
import * as G from "./guard";

/** Substitute `{name}` placeholders with URL-encoded values from `params`. */
export function fillPath(template: string, params: object): string {
  const bag = params as Record<string, unknown>;
  return template.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
    const value = bag[name];
    if (value == null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Build request headers from caller headers plus auth.
 *
 * Header names are validated, values are stripped of CR/LF/NUL, and the
 * defaults can never be overridden into a different origin or body framing.
 */
export function buildHeaders(
  extra: Readonly<Record<string, string>>,
  accessToken: string | undefined
): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(extra)) {
    const name = G.safeHeaderName(key);
    headers.set(name, G.cleanHeaderValue(String(value)));
  }
  headers.set("Accept", "application/json");
  if (accessToken) {
    headers.set("Authorization", `Bearer ${G.cleanHeaderValue(accessToken)}`);
  }
  return headers;
}
