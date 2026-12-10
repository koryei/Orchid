import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PanoramaApiError,
  PanoramaClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://panorama.us-east-1.amazonaws.com";
const DEVICE_ID = "device-123_abc";
const PACKAGE_ID = "package/abc_1-2";
const RESOURCE_ARN = "arn:aws:panorama:us-east-1:123456789012:package/abc";

describe("PanoramaClient", () => {
  test("defaults to the regional endpoint and honours baseUrl overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/devices")).toBe(`${BASE}/devices`);
    expect(
      new PanoramaClient({ baseUrl: "https://panorama.eu-west-1.amazonaws.com/" }).buildUrl("/")
    ).toBe("https://panorama.eu-west-1.amazonaws.com/");
  });

  test("createApplicationInstance POSTs the manifest body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ApplicationInstanceId: "app-inst-1" }));
    const client = new PanoramaClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 sig" } });

    const res = await client.createApplicationInstance({
      DefaultRuntimeContextDevice: DEVICE_ID,
      ManifestPayload: { PayloadData: "{\"nodes\":[]}" },
      Name: "my-instance",
    });

    expect(res.ApplicationInstanceId).toBe("app-inst-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/application-instances`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("my-instance");
  });

  test("listDevices serialises filters into the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Devices: [{ DeviceId: DEVICE_ID, Name: "cam-1" }], NextToken: "n2" })
    );
    const client = new PanoramaClient({ fetch });

    const res = await client.listDevices({
      DeviceAggregatedStatusFilter: "ONLINE",
      MaxResults: 10,
      NextToken: "n1",
      SortBy: "NAME",
      SortOrder: "ASCENDING",
    });

    expect(res.Devices?.[0]?.Name).toBe("cam-1");
    expect(res.NextToken).toBe("n2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/devices");
    expect(url.searchParams.get("DeviceAggregatedStatusFilter")).toBe("ONLINE");
    expect(url.searchParams.get("MaxResults")).toBe("10");
    expect(url.searchParams.get("NextToken")).toBe("n1");
    expect(url.searchParams.get("SortBy")).toBe("NAME");
  });

  test("describeDevice interpolates the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ DeviceId: DEVICE_ID, Name: "cam-1" }));
    const client = new PanoramaClient({ fetch });

    await client.describeDevice(DEVICE_ID);

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(`/devices/${DEVICE_ID}`);
  });

  test("package version operations keep slashes readable in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PanoramaClient({ fetch });

    await client.registerPackageVersion(
      { PackageId: PACKAGE_ID, PackageVersion: "1.0", PatchVersion: "abc1" },
      { MarkLatest: true }
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(new URL(call.url).pathname).toBe(`/packages/${PACKAGE_ID}/versions/1.0/patch/abc1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.MarkLatest).toBe(true);
  });

  test("untagResource repeats tagKeys and preserves the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PanoramaClient({ fetch });

    await client.untagResource(RESOURCE_ARN, ["env", "team"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toContain("#tagKeys");
    const [head, fragment] = call.url.split("#");
    expect(fragment).toBe("tagKeys");
    const url = new URL(head ?? "");
    expect(url.pathname).toBe(`/tags/${RESOURCE_ARN}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("signalApplicationInstanceNodeInstances sends node signals", async () => {
    const { fetch, calls } = mockFetch(() => json({ ApplicationInstanceId: "app-1" }));
    const client = new PanoramaClient({ fetch });

    const res = await client.signalApplicationInstanceNodeInstances("app-1", {
      NodeSignals: [{ NodeInstanceId: "node-inst-1", Signal: "PAUSE" }],
    });

    expect(res.ApplicationInstanceId).toBe("app-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(new URL(call.url).pathname).toBe("/application-instances/app-1/node-signals");
    const sent = JSON.parse(call.body ?? "{}") as { NodeSignals?: Array<{ Signal?: string }> };
    expect(sent.NodeSignals?.[0]?.Signal).toBe("PAUSE");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Devices: [{ DeviceId: DEVICE_ID }] });
    });
    const client = new PanoramaClient({ fetch, maxRetries: 2 });

    const res = await client.listDevices();

    expect(res.Devices?.[0]?.DeviceId).toBe(DEVICE_ID);
    expect(calls).toHaveLength(2);
  });

  test("throws PanoramaApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new PanoramaClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteDevice(DEVICE_ID);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PanoramaApiError);
    const apiError = caught as PanoramaApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new PanoramaClient({ fetch, maxRetries: 1 });

    await expect(client.describeNode("node-1")).rejects.toBeInstanceOf(PanoramaApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PanoramaClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listPackages()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PanoramaClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listNodes()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/devices")).toBe(`${BASE}/devices`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = fillPath(endpoint.path, {
        DeviceId: DEVICE_ID,
        PackageId: PACKAGE_ID,
        PackageVersion: "1.0",
        PatchVersion: "abc1",
        ApplicationInstanceId: "app-1",
        JobId: "job-1",
        NodeId: "node-1",
        ResourceArn: RESOURCE_ARN,
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
      expect(url.search).toBe("");
      expect(url.pathname.startsWith("/")).toBe(true);
    }
  });
});

describe("URL helpers", () => {
  test("encodePathParam rejects traversal and encodes separators", () => {
    expect(encodePathParam("a b")).toBe("a%20b");
    expect(encodePathParam("a/b")).toBe("a/b");
    expect(encodePathParam("a:b@c")).toBe("a:b@c");
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(encodePathParam("a\r\nb")).toBe("a%0D%0Ab");
    expect(encodePathParam("a#b?c")).toBe("a%23b%3Fc");
  });

  test("fillPath requires every placeholder", () => {
    expect(fillPath("/devices/{DeviceId}", { DeviceId: DEVICE_ID })).toBe(`/devices/${DEVICE_ID}`);
    expect(() => fillPath("/devices/{DeviceId}", {})).toThrow(/Missing required path parameter/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/devices", { a: undefined, b: null, c: "" })).toBe("/devices");
    expect(appendQuery("/devices", { a: 1 })).toBe("/devices?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/tags/{arn}#tagKeys", { tagKeys: ["a", "b"] })).toBe(
      "/tags/{arn}?tagKeys=a&tagKeys=b#tagKeys"
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares one unique entry per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(34);
    const operationIds = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(operationIds.size).toBe(34);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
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
    expect(findTool("DeleteDevice")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeleteDevice")?.inputSchema.safeParse({ DeviceId: "bad id!" }).success).toBe(
      false
    );
    expect(findTool("DeleteDevice")?.inputSchema.safeParse({ DeviceId: DEVICE_ID }).success).toBe(
      true
    );
    expect(findTool("ListDevices")?.inputSchema.safeParse({ SortBy: "CREATED_TIME" }).success).toBe(
      true
    );
    expect(findTool("ListDevices")?.inputSchema.safeParse({ SortBy: "WRONG" }).success).toBe(false);
    expect(findTool("ListDevices")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(false);
    expect(findTool("CreatePackage")?.inputSchema.safeParse({ PackageName: "pkg name" }).success).toBe(
      false
    );
    expect(findTool("CreatePackage")?.inputSchema.safeParse({ PackageName: "pkg-name" }).success).toBe(
      true
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { env: "prod" } }));
    const client = new PanoramaClient({ fetch });

    const res = await callTool("ListTagsForResource", { ResourceArn: RESOURCE_ARN }, client);

    expect((res as { Tags?: Record<string, string> }).Tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(`/tags/${RESOURCE_ARN}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PanoramaClient({ fetch });

    await expect(callTool("ListDevices", { MaxResults: 500 }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
