import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TnbApiError,
  TnbClient,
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

const BASE = "https://tnb.us-east-1.amazonaws.com";
const FP = "fp-0123456789abcdef0";
const NP = "np-0123456789abcdef0";
const NI = "ni-0123456789abcdef0";
const NO = "no-0123456789abcdef0";
const FI = "fi-0123456789abcdef0";

describe("TnbClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/sol/vnfpkgm/v1/vnf_packages")).toBe(
      `${BASE}/sol/vnfpkgm/v1/vnf_packages`
    );
    expect(new TnbClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://tnb.eu-west-1.amazonaws.com/"
    );
  });

  test("createSolFunctionPackage POSTs tags and returns the package", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        arn: `arn:aws:tnb:us-east-1:123456789012:function-package/${FP}`,
        id: FP,
        onboardingState: "CREATED",
        operationalState: "DISABLED",
        usageState: "NOT_IN_USE",
      })
    );
    const client = new TnbClient({ fetch });

    const res = await client.createSolFunctionPackage({ tags: { env: "prod" } });

    expect(res.id).toBe(FP);
    expect(res.onboardingState).toBe("CREATED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/sol/vnfpkgm/v1/vnf_packages`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.tags).toEqual({ env: "prod" });
  });

  test("getSolNetworkInstance interpolates the path id and encodes it", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        arn: `arn:aws:tnb:us-east-1:123456789012:network-instance/${NI}`,
        id: NI,
        nsInstanceName: "site-a",
        nsInstanceDescription: "Site A",
        nsdId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        nsdInfoId: NP,
        nsState: "INSTANTIATED",
      })
    );
    const client = new TnbClient({ fetch });

    const res = await client.getSolNetworkInstance({ nsInstanceId: NI });

    expect(res.id).toBe(NI);
    expect(res.nsState).toBe("INSTANTIATED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/sol/nslcm/v1/ns_instances/${NI}`);
    expect(call.method).toBe("GET");
  });

  test("listSolFunctionPackages keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ functionPackages: [{ id: FP }], nextToken: "t2" })
    );
    const client = new TnbClient({ fetch });

    const res = await client.listSolFunctionPackages({ max_results: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.functionPackages).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/sol/vnfpkgm/v1/vnf_packages?max_results=5&nextToken=t1`);
  });

  test("untagResource expands repeated query params and drops the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TnbClient({ fetch });
    const arn = `arn:aws:tnb:us-east-1:123456789012:function-package/${FP}`;

    await client.untagResource({ resourceArn: arn, tagKeys: ["env", "team"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toContain(`/tags/${encodeURIComponent(arn)}?`);
    expect(call.url).toContain("tagKeys=env");
    expect(call.url).toContain("tagKeys=team");
    expect(call.url).not.toContain("#");
  });

  test("getSolFunctionPackageContent sends the Accept header from the input", async () => {
    const { fetch, calls } = mockFetch(() => json({ packageContent: "UEsDBBQ=" }));
    const client = new TnbClient({ fetch });

    const res = await client.getSolFunctionPackageContent({
      vnfPkgId: FP,
      Accept: "application/zip",
    });

    expect(res.packageContent).toBe("UEsDBBQ=");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/sol/vnfpkgm/v1/vnf_packages/${FP}/package_content`);
    expect(call.headers.get("Accept")).toBe("application/zip");
  });

  test("putSolNetworkPackageContent sends the package file body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        arn: `arn:aws:tnb:us-east-1:123456789012:network-package/${NP}`,
        id: NP,
        nsdId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        nsdName: "site-a-nsd",
        nsdVersion: "1.0",
        vnfPkgIds: [FP],
      })
    );
    const client = new TnbClient({ fetch });

    const res = await client.putSolNetworkPackageContent({ nsdInfoId: NP, file: "UEsDBBQ=" });

    expect(res.id).toBe(NP);
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/sol/nsd/v1/ns_descriptors/${NP}/nsd_content`);
    expect(call.headers.get("Content-Type")).toBe("application/zip");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).file).toBe("UEsDBBQ=");
  });

  test("deleteSolFunctionPackage resolves to undefined on a 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new TnbClient({ fetch });

    const res = await client.deleteSolFunctionPackage({ vnfPkgId: FP });

    expect(res).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ operationalState: "ENABLED" });
    });
    const client = new TnbClient({ fetch, maxRetries: 2 });

    const res = await client.updateSolFunctionPackage({
      vnfPkgId: FP,
      operationalState: "ENABLED",
    });

    expect(res.operationalState).toBe("ENABLED");
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 0).method).toBe("PATCH");
  });

  test("throws TnbApiError with the parsed body on a non-retryable 484", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "Access denied", __type: "AccessDeniedException" }, 484)
    );
    const client = new TnbClient({ fetch });

    let caught: unknown;
    try {
      await client.getSolNetworkOperation({ nsLcmOpOccId: NO });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TnbApiError);
    const apiError = caught as TnbApiError;
    expect(apiError.status).toBe(484);
    expect((apiError.body as JsonObject).message).toBe("Access denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new TnbClient({ fetch, maxRetries: 1 });

    await expect(client.cancelSolNetworkOperation({ nsLcmOpOccId: NO })).rejects.toBeInstanceOf(
      TnbApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TnbClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getSolFunctionInstance({ vnfInstanceId: FI })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TnbClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getSolNetworkPackage({ nsdInfoId: NP })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/sol/nslcm/v1/ns_instances")).toBe(
      `${BASE}/sol/nslcm/v1/ns_instances`
    );
  });

  test("fillPath rejects missing parameters and encodes traversal attempts", () => {
    expect(() => fillPath("/tags/{resourceArn}", {})).toThrow(/Missing path parameter/);
    expect(fillPath("/x/{id}", { id: "../../etc/passwd" })).toBe("/x/..%2F..%2Fetc%2Fpasswd");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/list", { a: undefined })).toBe("/list");
    expect(appendQuery("/list", { a: "1" })).toBe("/list?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { a: ["1", "2"] })).toBe("/p?a=1&a=2");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = (endpoint.path.split("#")[0] ?? endpoint.path).replace(
        /\{[A-Za-z0-9_]+\}/g,
        "value"
      );
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 33 unique operations covering all HTTP verbs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(33);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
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
    expect(findTool("GetSolFunctionPackage")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetSolFunctionPackage")?.inputSchema.safeParse({ vnfPkgId: "fp-xyz" }).success
    ).toBe(false);
    expect(
      findTool("GetSolFunctionPackage")?.inputSchema.safeParse({ vnfPkgId: FP }).success
    ).toBe(true);
    expect(
      findTool("ListSolNetworkInstances")?.inputSchema.safeParse({ max_results: 500 }).success
    ).toBe(false);
    expect(
      findTool("UpdateSolFunctionPackage")?.inputSchema.safeParse({
        vnfPkgId: FP,
        operationalState: "BROKEN",
      }).success
    ).toBe(false);
    expect(
      findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "not-an-arn" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new TnbClient({ fetch });
    const arn = `arn:aws:tnb:us-east-1:123456789012:function-package/${FP}`;

    const res = await callTool("ListTagsForResource", { resourceArn: arn }, client);

    expect((res as { tags: Record<string, string> }).tags.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(arn)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TnbClient({ fetch });

    await expect(callTool("GetSolNetworkOperation", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
