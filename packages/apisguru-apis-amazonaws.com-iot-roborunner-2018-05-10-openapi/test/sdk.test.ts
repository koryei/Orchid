import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RoboRunnerApiError,
  RoboRunnerClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://iotroborunner.us-east-1.amazonaws.com";
const SITE = "arn:aws:iotroborunner:us-east-1:123456789012:site/11111111-1111-1111-1111-111111111111";
const FLEET = `${SITE}/worker-fleet/22222222-2222-2222-2222-222222222222`;
const WORKER = `${FLEET}/worker/33333333-3333-3333-3333-333333333333`;
const DEST = `${SITE}/destination/44444444-4444-4444-4444-444444444444`;

describe("RoboRunnerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listSites")).toBe(`${BASE}/listSites`);
    expect(new RoboRunnerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://iotroborunner.eu-west-1.amazonaws.com/"
    );
  });

  test("createSite POSTs the JSON body to /createSite", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ arn: SITE, id: "s-1", createdAt: "2024-01-01T00:00:00Z", updatedAt: "2024-01-01T00:00:00Z" })
    );
    const client = new RoboRunnerClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createSite({ name: "hq", countryCode: "US", description: "main site" });

    expect(res.arn).toBe(SITE);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/createSite`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("IoTRoboRunner.CreateSite");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      name: "hq",
      countryCode: "US",
      description: "main site",
    });
  });

  test("createDestination sends state and fixed properties", async () => {
    const { fetch, calls } = mockFetch(() => json({ arn: DEST, id: "d-1", state: "ENABLED" }));
    const client = new RoboRunnerClient({ fetch });

    const res = await client.createDestination({
      name: "dock-1",
      site: SITE,
      state: "ENABLED",
      additionalFixedProperties: '{"bay":3}',
    });

    expect(res.state).toBe("ENABLED");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.site).toBe(SITE);
    expect(sent.state).toBe("ENABLED");
    expect(sent.additionalFixedProperties).toBe('{"bay":3}');
  });

  test("createWorker serialises nested vendor, position and orientation objects", async () => {
    const { fetch, calls } = mockFetch(() => json({ arn: WORKER, id: "w-1", site: SITE }));
    const client = new RoboRunnerClient({ fetch });

    await client.createWorker({
      name: "amr-1",
      fleet: FLEET,
      vendorProperties: { vendorWorkerId: "v-1", vendorWorkerIpAddress: "10.0.0.1" },
      position: { cartesianCoordinates: { x: 1.5, y: 2, z: 0 } },
      orientation: { degrees: 90 },
    });

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.fleet).toBe(FLEET);
    expect(sent.vendorProperties).toEqual({
      vendorWorkerId: "v-1",
      vendorWorkerIpAddress: "10.0.0.1",
    });
    expect(sent.position).toEqual({ cartesianCoordinates: { x: 1.5, y: 2, z: 0 } });
    expect(sent.orientation).toEqual({ degrees: 90 });
  });

  test("getSite passes the id as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ arn: SITE, id: "s-1", name: "hq", countryCode: "US" }));
    const client = new RoboRunnerClient({ fetch });

    const res = await client.getSite(SITE);

    expect(res.name).toBe("hq");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.url).toBe(`${BASE}/getSite?id=${encodeURIComponent(SITE)}`);
  });

  test("getWorker and getDestination target their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x", name: "n" }));
    const client = new RoboRunnerClient({ fetch });

    await client.getWorker(WORKER);
    await client.getDestination(DEST);

    expect(new URL(callAt(calls, 0).url).pathname).toBe("/getWorker");
    expect(new URL(callAt(calls, 0).url).searchParams.get("id")).toBe(WORKER);
    expect(new URL(callAt(calls, 1).url).pathname).toBe("/getDestination");
    expect(new URL(callAt(calls, 1).url).searchParams.get("id")).toBe(DEST);
  });

  test("listDestinations keeps every filter in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ destinations: [], nextToken: "t2" }));
    const client = new RoboRunnerClient({ fetch });

    const res = await client.listDestinations({
      site: SITE,
      maxResults: 10,
      nextToken: "t1",
      state: "DISABLED",
    });

    expect(res.nextToken).toBe("t2");
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/listDestinations");
    expect(url.searchParams.get("site")).toBe(SITE);
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("t1");
    expect(url.searchParams.get("state")).toBe("DISABLED");
  });

  test("listSites omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ sites: [] }));
    const client = new RoboRunnerClient({ fetch });

    await client.listSites();

    expect(callAt(calls, 0).url).toBe(`${BASE}/listSites`);
  });

  test("listWorkers forwards the optional fleet filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ workers: [] }));
    const client = new RoboRunnerClient({ fetch });

    await client.listWorkers({ site: SITE, fleet: FLEET, maxResults: 5 });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/listWorkers");
    expect(url.searchParams.get("fleet")).toBe(FLEET);
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("listWorkerFleets scopes the request to a site", async () => {
    const { fetch, calls } = mockFetch(() => json({ workerFleets: [] }));
    const client = new RoboRunnerClient({ fetch });

    await client.listWorkerFleets({ site: SITE, nextToken: "abc" });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/listWorkerFleets?site=${encodeURIComponent(SITE)}&nextToken=abc`
    );
  });

  test("delete operations POST the id body and tolerate an empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new RoboRunnerClient({ fetch });

    const res = await client.deleteWorkerFleet({ id: FLEET });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/deleteWorkerFleet`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ id: FLEET });
  });

  test("update operations send only the supplied fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ arn: SITE, id: "s-1", name: "renamed", updatedAt: "now" }));
    const client = new RoboRunnerClient({ fetch });

    await client.updateSite({ id: SITE, name: "renamed" });

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent).toEqual({ id: SITE, name: "renamed" });
  });

  test("updateWorker and updateDestination carry their optional payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x", name: "n" }));
    const client = new RoboRunnerClient({ fetch });

    await client.updateWorker({ id: WORKER, orientation: { degrees: 45 } });
    await client.updateDestination({ id: DEST, state: "DECOMMISSIONED" });

    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({
      id: WORKER,
      orientation: { degrees: 45 },
    });
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({
      id: DEST,
      state: "DECOMMISSIONED",
    });
  });

  test("updateWorkerFleet posts to its own path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "f-1" }));
    const client = new RoboRunnerClient({ fetch });

    await client.updateWorkerFleet({ id: FLEET, name: "fleet-a" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/updateWorkerFleet`);
  });

  test("appendQuery preserves fragments and repeats array values", () => {
    expect(appendQuery("/listSites", { a: undefined })).toBe("/listSites");
    expect(appendQuery("/listSites", { a: "1" })).toBe("/listSites?a=1");
    expect(appendQuery("/getSite#id", { id: "x" })).toBe("/getSite?id=x#id");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { keys: ["a", "b"] })).toBe("/p?keys=a&keys=b");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ id: "s-1", name: "hq" });
    });
    const client = new RoboRunnerClient({ fetch, maxRetries: 2 });

    const res = await client.getSite(SITE);

    expect(res.name).toBe("hq");
    expect(calls).toHaveLength(2);
  });

  test("throws RoboRunnerApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new RoboRunnerClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteSite({ id: SITE });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RoboRunnerApiError);
    const apiError = caught as RoboRunnerApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RoboRunnerClient({ fetch, maxRetries: 1 });

    await expect(client.listSites()).rejects.toBeInstanceOf(RoboRunnerApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RoboRunnerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getWorkerFleet(FLEET)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/listSites")).toBe(`${BASE}/listSites`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace(/\{[^}]+\}/g, "x").replace(/#.*$/, "");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(concrete);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 20 unique operations covering all OpenAPI methods", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(20);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["GET", "POST"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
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

  test("tool names are unique and match their operationId", () => {
    const names = MCP_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    const operationIds = new Set<string>(SDK_ENDPOINTS.map((e) => e.operationId));
    for (const name of names) {
      expect(operationIds.has(name)).toBe(true);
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
    expect(findTool("GetSite")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetSite")?.inputSchema.safeParse({ id: SITE }).success).toBe(true);
    expect(findTool("ListDestinations")?.inputSchema.safeParse({ maxResults: 5 }).success).toBe(
      false
    );
    expect(
      findTool("ListDestinations")?.inputSchema.safeParse({ site: SITE, maxResults: 5000 }).success
    ).toBe(false);
    expect(findTool("CreateSite")?.inputSchema.safeParse({ name: "hq", countryCode: "USA" }).success).toBe(
      false
    );
    expect(findTool("CreateSite")?.inputSchema.safeParse({ name: "hq", countryCode: "US" }).success).toBe(
      true
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "s-1", name: "hq", arn: SITE }));
    const client = new RoboRunnerClient({ fetch });

    const res = await callTool("GetSite", { id: SITE }, client);

    expect((res as { name?: string }).name).toBe("hq");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/getSite?id=${encodeURIComponent(SITE)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RoboRunnerClient({ fetch });

    await expect(callTool("ListSites", { maxResults: 0 }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
