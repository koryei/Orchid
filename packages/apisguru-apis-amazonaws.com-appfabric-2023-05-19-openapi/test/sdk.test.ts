import { describe, expect, test } from "bun:test";
import {
  AppFabricApiError,
  AppFabricClient,
  SDK_ENDPOINTS,
  type JsonObject,
} from "../src/client";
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
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

const BASE = "https://appfabric.us-east-1.amazonaws.com";
const BUNDLE = "arn:aws:appfabric:us-east-1:123456789012:app-bundle/abc";
const INGESTION = "arn:aws:appfabric:us-east-1:123456789012:ingestion/def";
const DESTINATION = "arn:aws:appfabric:us-east-1:123456789012:ingestion-destination/ghi";
const AUTH = "arn:aws:appfabric:us-east-1:123456789012:app-authorization/jkl";

describe("AppFabricClient", () => {
  test("createAppBundle POSTs JSON to /appbundles", async () => {
    const { fetch, calls } = mockFetch(() => json({ appBundle: { arn: BUNDLE } }));
    const client = new AppFabricClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 test" } });

    const res = await client.createAppBundle({ tags: [{ key: "env", value: "test" }] });

    expect((res.appBundle as JsonObject).arn).toBe(BUNDLE);
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/appbundles`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).tags).toEqual([{ key: "env", value: "test" }]);
  });

  test("getAppBundle interpolates path parameters and URL-encodes them", async () => {
    const { fetch, calls } = mockFetch(() => json({ appBundle: { arn: BUNDLE } }));
    const client = new AppFabricClient({ fetch });

    const res = await client.getAppBundle(BUNDLE);

    expect((res.appBundle as JsonObject).arn).toBe(BUNDLE);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/appbundles/${encodeURIComponent(BUNDLE)}`);
  });

  test("listAppBundles forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ appBundleSummaryList: [], nextToken: "t2" }));
    const client = new AppFabricClient({ fetch });

    const res = await client.listAppBundles({ maxResults: 10, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.pathname).toBe("/appbundles");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("t1");
  });

  test("untagResource sends tagKeys as repeated query values and drops the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppFabricClient({ fetch });

    await client.untagResource("arn:aws:appfabric:us-east-1:1:app-bundle/abc", ["k1", "k2"]);

    const call = calls[0] as RecordedCall;
    const url = new URL(call.url);
    expect(call.method).toBe("DELETE");
    expect(url.hash).toBe("");
    expect(url.pathname).toBe("/tags/arn%3Aaws%3Aappfabric%3Aus-east-1%3A1%3Aapp-bundle%2Fabc");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("deleteAppBundle tolerates an empty 204 response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new AppFabricClient({ fetch });

    const res = await client.deleteAppBundle(BUNDLE);

    expect(res).toBeUndefined();
    expect((calls[0] as RecordedCall).method).toBe("DELETE");
  });

  test("retries a 503 response and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ ingestion: { arn: INGESTION } });
    });
    const client = new AppFabricClient({ fetch, maxRetries: 2 });

    const res = await client.startIngestion(BUNDLE, INGESTION);

    expect((res.ingestion as JsonObject).arn).toBe(INGESTION);
    expect(calls).toHaveLength(2);
    expect((calls[1] as RecordedCall).url).toBe(
      `${BASE}/appbundles/${encodeURIComponent(BUNDLE)}/ingestions/${encodeURIComponent(INGESTION)}/start`
    );
  });

  test("throws AppFabricApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "Invalid app bundle identifier", __type: "ValidationException" }, 400)
    );
    const client = new AppFabricClient({ fetch });

    let caught: unknown;
    try {
      await client.getAppBundle("bad");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppFabricApiError);
    const apiError = caught as AppFabricApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).__type).toBe("ValidationException");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new AppFabricClient({ fetch, maxRetries: 1 });

    await expect(client.getIngestion(BUNDLE, INGESTION)).rejects.toBeInstanceOf(AppFabricApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (_call: RecordedCall): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new AppFabricClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getIngestionDestination(BUNDLE, INGESTION, DESTINATION)).rejects.toThrow();
  });

  test("buildUrl rejects a missing path parameter and a foreign protocol", () => {
    const client = new AppFabricClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/appbundles/{appBundleIdentifier}", { appBundleIdentifier: "x" })).toBe(
      "https://example.test/api/appbundles/x"
    );
    expect(() => client.buildUrl("/appbundles/{appBundleIdentifier}")).toThrow(/Missing required path parameter/);
    const fileClient = new AppFabricClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/appbundles")).toThrow(/Unsupported protocol/);
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppFabricClient({ fetch });

    await expect(
      client.getAppBundle(BUNDLE, { headers: { "X-Evil": "a\r\nInjected: 1" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 26 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(26);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(keys.has("POST /useraccess/batchget")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
  });

  test("every declared endpoint has a corresponding client method", () => {
    const client = new AppFabricClient();
    const methodNames = new Set(
      Object.getOwnPropertyNames(Object.getPrototypeOf(client)).filter(
        (name) => name !== "constructor" && !name.startsWith("_")
      )
    );
    for (const endpoint of SDK_ENDPOINTS) {
      const camel = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
      expect(methodNames.has(camel)).toBe(true);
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
    const createBundle = findTool("createAppBundle");
    expect(createBundle).toBeDefined();
    expect(createBundle?.inputSchema.safeParse({ tags: [{ key: "", value: "v" }] }).success).toBe(false);
    expect(createBundle?.inputSchema.safeParse({ tags: [{ key: "k", value: "v" }] }).success).toBe(true);
    expect(findTool("getAppBundle")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("getAppBundle")?.inputSchema.safeParse({ appBundleIdentifier: BUNDLE }).success).toBe(
      true
    );
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ appBundle: { arn: BUNDLE } }));
    const client = new AppFabricClient({ fetch });

    const res = await callTool("getAppBundle", { appBundleIdentifier: BUNDLE }, client);

    expect((res as JsonObject).appBundle).toEqual({ arn: BUNDLE });
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/appbundles/${encodeURIComponent(BUNDLE)}`);
    expect(call.method).toBe("GET");
  });

  test("handler posts the validated body for a mutating tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ ingestion: { arn: INGESTION } }));
    const client = new AppFabricClient({ fetch });

    await callTool(
      "createIngestion",
      {
        appBundleIdentifier: BUNDLE,
        app: "SLACK",
        tenantId: "tenant-1",
        ingestionType: "auditLog",
      },
      client
    );

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/appbundles/${encodeURIComponent(BUNDLE)}/ingestions`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.app).toBe("SLACK");
    expect(sent.tenantId).toBe("tenant-1");
    expect(sent.ingestionType).toBe("auditLog");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppFabricClient({ fetch });

    await expect(callTool("getAppBundle", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
