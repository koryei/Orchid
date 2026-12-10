import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RefactorSpacesApiError,
  RefactorSpacesClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://refactor-spaces.us-east-1.amazonaws.com";
const ENV_ARN = "arn:aws:refactor-spaces:us-east-1:123456789012:environment/env-1234567890";

describe("RefactorSpacesClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/environments")).toBe(`${BASE}/environments`);
    expect(new RefactorSpacesClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://refactor-spaces.eu-west-1.amazonaws.com"
    );
  });

  test("createApplication POSTs JSON to the nested environment path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ApplicationId: "app-1234567890", Name: "orders", State: "ACTIVE" })
    );
    const client = new RefactorSpacesClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.createApplication("env-1234567890", {
      Name: "orders",
      ProxyType: "API_GATEWAY",
      VpcId: "vpc-0123456789abcdef0",
    });

    expect(res.ApplicationId).toBe("app-1234567890");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/environments/env-1234567890/applications`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("orders");
    expect(sent.ProxyType).toBe("API_GATEWAY");
  });

  test("listEnvironments keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ EnvironmentSummaryList: [{ EnvironmentId: "env-1234567890" }], NextToken: "t2" })
    );
    const client = new RefactorSpacesClient({ fetch });

    const res = await client.listEnvironments({ maxResults: 5, nextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(Array.isArray(res.EnvironmentSummaryList)).toBe(true);
    expect(callAt(calls, 0).url).toBe(`${BASE}/environments?maxResults=5&nextToken=t1`);
    expect(callAt(calls, 0).method).toBe("GET");
  });

  test("untagResource sends repeated tagKeys query params and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RefactorSpacesClient({ fetch });

    await client.untagResource({ ResourceArn: ENV_ARN, tagKeys: ["team", "stage"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(decodeURIComponent(url.pathname)).toBe(`/tags/${ENV_ARN}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["team", "stage"]);
  });

  test("getResourcePolicy reads the ARN-scoped policy path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Policy: "{\"a\":1}" }));
    const client = new RefactorSpacesClient({ fetch });

    const res = await client.getResourcePolicy(ENV_ARN);

    expect(res.Policy).toBe("{\"a\":1}");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(decodeURIComponent(new URL(call.url).pathname)).toBe(`/resourcepolicy/${ENV_ARN}`);
  });

  test("updateRoute PATCHes the activation state", async () => {
    const { fetch, calls } = mockFetch(() => json({ RouteId: "rte-1234567890", State: "ACTIVE" }));
    const client = new RefactorSpacesClient({ fetch });

    const res = await client.updateRoute("env-1234567890", "app-1234567890", "rte-1234567890", {
      ActivationState: "ACTIVE",
    });

    expect(res.State).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(
      `${BASE}/environments/env-1234567890/applications/app-1234567890/routes/rte-1234567890`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ActivationState: "ACTIVE" });
  });

  test("putResourcePolicy PUTs to the top-level resource policy path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RefactorSpacesClient({ fetch });

    await client.putResourcePolicy({ Policy: "{}", ResourceArn: ENV_ARN });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/resourcepolicy`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ EnvironmentId: "env-1234567890", State: "ACTIVE" });
    });
    const client = new RefactorSpacesClient({ fetch, maxRetries: 2 });

    const res = await client.getEnvironment("env-1234567890");

    expect(res.State).toBe("ACTIVE");
    expect(calls).toHaveLength(2);
  });

  test("throws RefactorSpacesApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new RefactorSpacesClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteEnvironment("env-1234567890");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RefactorSpacesApiError);
    const apiError = caught as RefactorSpacesApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RefactorSpacesClient({ fetch, maxRetries: 1, baseDelayMs: 1 });

    await expect(
      client.getService("env-1234567890", "app-1234567890", "svc-1234567890")
    ).rejects.toBeInstanceOf(RefactorSpacesApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RefactorSpacesClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getApplication("env-1234567890", "app-1234567890")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RefactorSpacesClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.listRoutes({
        EnvironmentIdentifier: "env-1234567890",
        ApplicationIdentifier: "app-1234567890",
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/environments")).toBe(`${BASE}/environments`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const staticPath = endpoint.path.replace(/\{[^}]+\}/g, "placeholder");
      const hashAt = staticPath.indexOf("#");
      const pathOnly = hashAt < 0 ? staticPath : staticPath.slice(0, hashAt);
      const hash = hashAt < 0 ? "" : staticPath.slice(hashAt);
      const url = new URL(client.buildUrl(staticPath));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(pathOnly);
      expect(url.hash).toBe(hash);
    }
  });
});

describe("url helpers", () => {
  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/p", { a: undefined, b: null, c: "" })).toBe("/p");
    expect(appendQuery("/p", { a: 1 })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: ["1", "2"] })).toBe("/p?x=0&a=1&a=2#f");
  });

  test("fillPath substitutes and encodes placeholders", () => {
    expect(fillPath("/a/{B}/c", { B: "x y" })).toBe("/a/x%20y/c");
    expect(() => fillPath("/a/{B}", {})).toThrow(/Missing required path parameter/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 24 unique operations covering the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(24);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetEnvironment")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetEnvironment")?.inputSchema.safeParse({ EnvironmentIdentifier: "env-1234567890" })
        .success
    ).toBe(true);
    expect(
      findTool("GetEnvironment")?.inputSchema.safeParse({ EnvironmentIdentifier: "bad" }).success
    ).toBe(false);
    expect(findTool("ListEnvironments")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(
      findTool("CreateEnvironment")?.inputSchema.safeParse({
        Name: "shop",
        NetworkFabricType: "TRANSIT_GATEWAY",
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ EnvironmentId: "env-1234567890", Name: "shop", State: "ACTIVE" })
    );
    const client = new RefactorSpacesClient({ fetch });

    const res = await callTool(
      "GetEnvironment",
      { EnvironmentIdentifier: "env-1234567890" },
      client
    );

    expect((res as JsonObject).Name).toBe("shop");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/environments/env-1234567890`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RefactorSpacesClient({ fetch });

    await expect(
      callTool("CreateRoute", { EnvironmentIdentifier: "env-1234567890" }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
