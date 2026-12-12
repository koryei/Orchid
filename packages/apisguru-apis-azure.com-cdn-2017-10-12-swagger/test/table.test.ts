import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type ApiMethod, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function recordingFetch(status = 200): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const payload = status === 200 ? JSON.stringify({ value: [] }) : JSON.stringify({ code: "Failure" });
    return new Response(payload, { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

const PLACEHOLDER = /\{(\w+)\}/g;

/** One valid value per `{placeholder}` of a route template. */
function paramsFor(template: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of template.matchAll(PLACEHOLDER)) {
    const name = match[1] ?? "";
    params[name] = `${name}-value`;
  }
  return params;
}

/** The template with every placeholder filled the way the SDK fills it. */
function expectedPath(template: string): string {
  return template.replace(PLACEHOLDER, (_match, name: string) => encodeURIComponent(`${name}-value`));
}

/** camelCase SDK method name of an operation id. */
function methodFor(operationId: string): string {
  const pascal = operationId.replace(/_(\w)/g, (_match: string, next: string) => next.toUpperCase());
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

describe("every OpenAPI operation is bound and routable", () => {
  for (const endpoint of SDK_ENDPOINTS) {
    test(`${endpoint.method} ${endpoint.operationId}`, async () => {
      const { fetch, calls } = recordingFetch();
      const client = new OrchidClient({ fetch });
      const methods = client as unknown as Record<string, ApiMethod | undefined>;
      const method = methods[methodFor(endpoint.operationId)];
      expect(typeof method).toBe("function");
      if (method === undefined) {
        throw new Error(`missing method for ${endpoint.operationId}`);
      }
      await method(paramsFor(endpoint.path), {});
      expect(calls).toHaveLength(1);
      expect(calls[0]?.method).toBe(endpoint.method);
      const url = new URL(calls[0]?.url ?? "");
      expect(url.pathname).toBe(expectedPath(endpoint.path));
      expect(url.searchParams.get("api-version")).toBe("2017-10-12");
      if (endpoint.method === "POST" || endpoint.method === "PUT" || endpoint.method === "PATCH") {
        expect(calls[0]?.body).toBe("{}");
      }
    });
  }
});

describe("every MCP tool executes its SDK method", () => {
  const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch().fetch }));

  for (const tool of tools) {
    test(tool.name, async () => {
      const input: Record<string, unknown> = { ...paramsFor(tool.path) };
      if (tool.method === "POST" || tool.method === "PUT" || tool.method === "PATCH") {
        input.body = { tags: { env: "test" } };
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse(input).success).toBe(true);
    });
  }
});

describe("operation-level behaviour", () => {
  test("apiVersion overrides the default query parameter", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.operationsList({ apiVersion: "2019-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("GET operations ignore a body argument", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.profilesGet(
      { subscriptionId: "sub", resourceGroupName: "RG", profileName: "profile1" },
      { ignored: true }
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("error responses surface as ApiError with the status and body", async () => {
    const { fetch } = recordingFetch(400);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client
      .profilesDelete({ subscriptionId: "sub", resourceGroupName: "RG", profileName: "profile1" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as { status?: number }).status).toBe(400);
    expect((error as { body?: unknown }).body).toEqual({ code: "Failure" });
  });

  test("empty path parameters are rejected before any request", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.customDomainsGet({ subscriptionId: "sub" })).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("the operations table has one unique row per operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});
