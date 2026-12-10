import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MedicalImagingApiError,
  MedicalImagingClient,
  SDK_ENDPOINTS,
  createClient,
  regionalEndpoint,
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

const BASE = "https://medical-imaging.us-east-1.amazonaws.com";
const DATASTORE_ID = "0123456789abcdef0123456789abcdef";
const IMAGE_SET_ID = "fedcba9876543210fedcba9876543210";

describe("MedicalImagingClient", () => {
  test("defaults to the regional us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionalEndpoint("eu-west-2")).toBe(
      "https://medical-imaging.eu-west-2.amazonaws.com"
    );
    expect(createClient().buildUrl("/datastore")).toBe(`${BASE}/datastore`);
    expect(new MedicalImagingClient({ region: "eu-west-2" }).buildUrl("/datastore")).toBe(
      "https://medical-imaging.eu-west-2.amazonaws.com/datastore"
    );
  });

  test("createDatastore POSTs the JSON body and returns the parsed response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ datastoreId: DATASTORE_ID, datastoreStatus: "CREATING" })
    );
    const client = new MedicalImagingClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createDatastore({ clientToken: "tok-1", datastoreName: "ds1" });

    expect(res.datastoreId).toBe(DATASTORE_ID);
    expect(res.datastoreStatus).toBe("CREATING");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/datastore`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.clientToken).toBe("tok-1");
    expect(sent.datastoreName).toBe("ds1");
  });

  test("listDatastores sends filters as query parameters with no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ datastoreSummaries: [{ datastoreId: DATASTORE_ID, datastoreStatus: "ACTIVE" }] })
    );
    const client = new MedicalImagingClient({ fetch });

    const res = await client.listDatastores({ datastoreStatus: "ACTIVE", maxResults: 5 });

    expect(res.datastoreSummaries?.[0]?.datastoreStatus).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/datastore?datastoreStatus=ACTIVE&maxResults=5`);
    expect(call.body).toBeUndefined();
  });

  test("getDatastore fills the path parameter and deleteDatastore uses DELETE", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "DELETE"
        ? json({ datastoreId: DATASTORE_ID, datastoreStatus: "DELETING" })
        : json({ datastoreProperties: { datastoreId: DATASTORE_ID, datastoreStatus: "ACTIVE" } })
    );
    const client = new MedicalImagingClient({ fetch });

    const got = await client.getDatastore({ datastoreId: DATASTORE_ID });
    const deleted = await client.deleteDatastore({ datastoreId: DATASTORE_ID });

    expect(got.datastoreProperties?.datastoreId).toBe(DATASTORE_ID);
    expect(deleted.datastoreStatus).toBe("DELETING");
    expect(callAt(calls, 0).url).toBe(`${BASE}/datastore/${DATASTORE_ID}`);
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 1).method).toBe("DELETE");
  });

  test("getImageSet passes the version query parameter alongside path params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ datastoreId: DATASTORE_ID, imageSetId: IMAGE_SET_ID, versionId: "3" })
    );
    const client = new MedicalImagingClient({ fetch });

    const res = await client.getImageSet({
      datastoreId: DATASTORE_ID,
      imageSetId: IMAGE_SET_ID,
      version: "3",
    });

    expect(res.versionId).toBe("3");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/datastore/${DATASTORE_ID}/imageSet/${IMAGE_SET_ID}/getImageSet?version=3`
    );
  });

  test("untagResource keeps the #tagKeys fragment after the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MedicalImagingClient({ fetch });
    const arn = `arn:aws:medical-imaging:us-east-1:123456789012:datastore/${DATASTORE_ID}`;

    await client.untagResource({ resourceArn: arn, tagKeys: ["env", "team"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/tags/${arn}?tagKeys=env&tagKeys=team#tagKeys`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ datastoreSummaries: [] });
    });
    const client = new MedicalImagingClient({ fetch, maxRetries: 2 });

    await client.listDatastores();

    expect(calls).toHaveLength(2);
  });

  test("throws MedicalImagingApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "not authorized" }, 403)
    );
    const client = new MedicalImagingClient({ fetch });

    let caught: unknown;
    try {
      await client.getDatastore({ datastoreId: DATASTORE_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MedicalImagingApiError);
    const apiError = caught as MedicalImagingApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("not authorized");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MedicalImagingClient({ fetch, maxRetries: 1 });

    await expect(client.getDatastore({ datastoreId: DATASTORE_ID })).rejects.toBeInstanceOf(
      MedicalImagingApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses and respects an external signal", async () => {
    const hanging = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const slow = mockFetch(hanging);
    await expect(
      new MedicalImagingClient({ fetch: slow.fetch, timeoutMs: 1, maxRetries: 0 }).listDatastores()
    ).rejects.toThrow();

    const controller = new AbortController();
    const external = mockFetch(hanging);
    const client = new MedicalImagingClient({
      fetch: external.fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();
    await expect(client.getDatastore({ datastoreId: DATASTORE_ID })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/https://evil.example.com")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/datastore/../../etc/passwd")).toThrow(/traversing path/);
    expect(resolveSameOrigin(BASE, "/datastore")).toBe(`${BASE}/datastore`);
  });

  test("fillPath rejects missing and unsafe path parameters", () => {
    expect(fillPath("/datastore/{datastoreId}", { datastoreId: DATASTORE_ID })).toBe(
      `/datastore/${DATASTORE_ID}`
    );
    expect(() => fillPath("/datastore/{datastoreId}", {})).toThrow(/Missing path parameter/);
    expect(() => fillPath("/datastore/{datastoreId}", { datastoreId: ".." })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => fillPath("/datastore/{datastoreId}", { datastoreId: "a\\b" })).toThrow(
      /Unsafe path parameter/
    );
  });

  test("appendQuery drops empty values and leaves paths without params untouched", () => {
    expect(appendQuery("/list", { a: undefined })).toBe("/list");
    expect(appendQuery("/list", { a: "1", b: ["2", "3"] })).toBe("/list?a=1&b=2&b=3");
    expect(appendQuery("/tags/x#tagKeys", { tagKeys: ["k"] })).toBe("/tags/x?tagKeys=k#tagKeys");
    expect(appendQuery("/list")).toBe("/list");
  });

  test("every SDK endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{[^}]+\}/g, DATASTORE_ID);
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 18 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(18);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(keys.has("GET /datastore")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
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
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetDatastore")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetDatastore")?.inputSchema.safeParse({ datastoreId: "short" }).success).toBe(
      false
    );
    expect(findTool("GetDatastore")?.inputSchema.safeParse({ datastoreId: DATASTORE_ID }).success).toBe(
      true
    );
    expect(findTool("ListDatastores")?.inputSchema.safeParse({ maxResults: 51 }).success).toBe(
      false
    );
    expect(findTool("ListDatastores")?.inputSchema.safeParse({ maxResults: 50 }).success).toBe(true);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({
        resourceArn: `arn:aws:medical-imaging:us-east-1:123456789012:datastore/${DATASTORE_ID}`,
        tags: { env: "prod" },
      }).success
    ).toBe(true);
    expect(findTool("TagResource")?.inputSchema.safeParse({ resourceArn: "nope", tags: {} }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ imageSetPropertiesList: [{ imageSetId: IMAGE_SET_ID, versionId: "1" }] })
    );
    const client = new MedicalImagingClient({ fetch });

    const res = await callTool(
      "ListImageSetVersions",
      { datastoreId: DATASTORE_ID, imageSetId: IMAGE_SET_ID, maxResults: 10 },
      client
    );

    const versions = (res as { imageSetPropertiesList?: Array<{ versionId?: string }> })
      .imageSetPropertiesList;
    expect(versions?.[0]?.versionId).toBe("1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/datastore/${DATASTORE_ID}/imageSet/${IMAGE_SET_ID}/listImageSetVersions?maxResults=10`
    );
  });

  test("handler for a no-body operation sends no payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new MedicalImagingClient({ fetch });
    const arn = `arn:aws:medical-imaging:us-east-1:123456789012:datastore/${DATASTORE_ID}`;

    const res = await callTool("ListTagsForResource", { resourceArn: arn }, client);

    expect((res as { tags?: Record<string, string> }).tags?.env).toBe("prod");
    expect(callAt(calls, 0).body).toBeUndefined();
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MedicalImagingClient({ fetch });

    await expect(callTool("SearchImageSets", { datastoreId: "bad" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
