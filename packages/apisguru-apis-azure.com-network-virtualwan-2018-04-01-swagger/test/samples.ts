/** A body accepted by every body-carrying operation. */
export function sampleBody(method: string): Record<string, unknown> {
  if (method === "PATCH") {
    return { tags: { env: "test" } };
  }
  return method === "POST" ? {} : { location: "westus" };
}
