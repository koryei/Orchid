import { describe, expect, test } from "bun:test";
import { ROUTES } from "../src/routes";
import { SDK_ENDPOINTS } from "../src/client";

const SPEC_URL = new URL(
  "../../../specs/valid/apisguru-apis-github.com-ghes-3.5-1.1.4-openapi.json",
  import.meta.url
);
const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface OpenApiDocument {
  readonly paths?: Record<string, Record<string, unknown>>;
}

async function specOperations(): Promise<string[]> {
  const doc = JSON.parse(await Bun.file(SPEC_URL).text()) as OpenApiDocument;
  const operations: string[] = [];
  for (const [route, entry] of Object.entries(doc.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      const operation = entry[method];
      if (operation !== undefined && operation !== null && typeof operation === "object") {
        operations.push(`${method.toUpperCase()} ${route}`);
      }
    }
  }
  return operations;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS matches every (METHOD, path) in the spec", async () => {
    const expected = (await specOperations()).sort();
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(actual).toEqual(expected);
  });

  test("route table covers every spec path", async () => {
    const specPaths = new Set(
      (await specOperations()).map((operation) => operation.slice(operation.indexOf(" ") + 1))
    );
    const routePaths = new Set(ROUTES.map((route) => route.slice(route.indexOf(" ") + 1)));
    expect([...specPaths].filter((path) => !routePaths.has(path))).toEqual([]);
  });
});
