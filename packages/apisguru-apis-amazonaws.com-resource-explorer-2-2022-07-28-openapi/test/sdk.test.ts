import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ResourceExplorerApiError,
  ResourceExplorerClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  regionalBaseUrl,
  resolveSameOrigin,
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

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://resource-explorer-2.us-east-1.api.aws";
const VIEW_ARN = "arn:aws:resource-explorer-2:us-east-1:123456789012:view/example/1-abcdef";
const INDEX_ARN = "arn:aws:resource-explorer-2:us-east-1:123456789012:index/1-abcdef";

describe("ResourceExplorerClient", () => {
  test("defaults to the documented regional base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionalBaseUrl("eu-west-1")).toBe("https://resource-explorer-2.eu-west-1.api.aws");
    expect(createClient().buildUrl("/GetIndex")).toBe(`${BASE}/GetIndex`);
    expect(new ResourceExplorerClient({ region: "ap-south-1" }).buildUrl("/ListViews")).toBe(
      "https://resource-explorer-2.ap-south-1.api.aws/ListViews"
    );
    expect(
      new ResourceExplorerClient({ baseUrl: "https://resource-explorer-2.us-west-2.api.aws/" })
        .buildUrl("/GetDefaultView")
    ).toBe("https://resource-explorer-2.us-west-2.api.aws/GetDefaultView");
  });

  test("search POSTs JSON and returns resources plus count", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Count: { Complete: true, TotalResources: 1 },
        Resources: [
          {
            Arn: "arn:aws:s3:::example-bucket",
            Region: "us-east-1",
            ResourceType: "AWS::S3::Bucket",
            Service: "s3",
          },
        ],
        ViewArn: VIEW_ARN,
      })
    );
    const client = new ResourceExplorerClient({ fetch, headers: { Authorization: "sig" } });

    const res = await client.search({ QueryString: "service:s3", MaxResults: 10 });

    expect(res.Count?.TotalResources).toBe(1);
    expect(res.Resources?.[0]?.ResourceType).toBe("AWS::S3::Bucket");
    expect(res.ViewArn).toBe(VIEW_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/Search`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("sig");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.QueryString).toBe("service:s3");
    expect(sent.MaxResults).toBe(10);
  });

  test("createView and getView round-trip a view", async () => {
    const view = { ViewArn: VIEW_ARN, Owner: "123456789012", Scope: "123456789012" };
    const { fetch, calls } = mockFetch((call) =>
      call.url.endsWith("/CreateView") ? json({ View: view }) : json({ View: view, Tags: {} })
    );
    const client = new ResourceExplorerClient({ fetch });

    const created = await client.createView({ ViewName: "example" });
    expect(created.View?.ViewArn).toBe(VIEW_ARN);

    const fetched = await client.getView({ ViewArn: VIEW_ARN });
    expect(fetched.View?.Owner).toBe("123456789012");

    expect(callAt(calls, 0).url).toBe(`${BASE}/CreateView`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/GetView`);
  });

  test("listTagsForResource uses GET on the templated tag path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { env: "prod" } }));
    const client = new ResourceExplorerClient({ fetch });

    const res = await client.listTagsForResource(VIEW_ARN);

    expect(res.Tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(decodeURIComponent(new URL(call.url).pathname)).toBe(`/tags/${VIEW_ARN}`);
    expect(call.body).toBeUndefined();
  });

  test("untagResource DELETEs with repeated tagKeys query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ResourceExplorerClient({ fetch });

    await client.untagResource(VIEW_ARN, ["env", "team"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(decodeURIComponent(url.pathname)).toBe(`/tags/${VIEW_ARN}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("updateIndexType sends the index ARN and the new type", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Arn: INDEX_ARN, Type: "AGGREGATOR", State: "UPDATING" })
    );
    const client = new ResourceExplorerClient({ fetch });

    const res = await client.updateIndexType({ Arn: INDEX_ARN, Type: "AGGREGATOR" });

    expect(res.Type).toBe("AGGREGATOR");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.Arn).toBe(INDEX_ARN);
    expect(sent.Type).toBe("AGGREGATOR");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Arn: INDEX_ARN, State: "ACTIVE" });
    });
    const client = new ResourceExplorerClient({ fetch, maxRetries: 2 });

    const res = await client.getIndex();

    expect(res.State).toBe("ACTIVE");
    expect(calls).toHaveLength(2);
  });

  test("throws ResourceExplorerApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new ResourceExplorerClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteView({ ViewArn: VIEW_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ResourceExplorerApiError);
    const apiError = caught as ResourceExplorerApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ResourceExplorerClient({ fetch, maxRetries: 1 });

    await expect(client.getDefaultView()).rejects.toBeInstanceOf(ResourceExplorerApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ResourceExplorerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listViews({})).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/GetIndex")).toBe(`${BASE}/GetIndex`);
  });

  test("helper functions fill paths and append queries without clobbering fragments", () => {
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "a b" })).toBe("/tags/a%20b");
    expect(() => fillPath("/tags/{resourceArn}", {})).toThrow(/Missing path parameter/);
    expect(appendQuery("/ListViews", { MaxResults: undefined })).toBe("/ListViews");
    expect(appendQuery("/ListViews", { MaxResults: 5, NextToken: "t" })).toBe(
      "/ListViews?MaxResults=5&NextToken=t"
    );
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
    expect(keys.has("GET /tags/{resourceArn}")).toBe(true);
    expect(keys.has("POST /tags/{resourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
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
    expect(findTool("Search")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("Search")?.inputSchema.safeParse({ QueryString: "" }).success).toBe(true);
    expect(
      findTool("Search")?.inputSchema.safeParse({ QueryString: "a", MaxResults: 5000 }).success
    ).toBe(false);
    expect(findTool("CreateView")?.inputSchema.safeParse({ ViewName: "bad name" }).success).toBe(
      false
    );
    expect(findTool("CreateView")?.inputSchema.safeParse({ ViewName: "good-name" }).success).toBe(
      true
    );
    expect(findTool("DeleteIndex")?.inputSchema.safeParse({ Arn: "not-an-arn" }).success).toBe(
      false
    );
    expect(
      findTool("UpdateIndexType")?.inputSchema.safeParse({ Arn: INDEX_ARN, Type: "GLOBAL" })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Views: [VIEW_ARN], NextToken: "next" }));
    const client = new ResourceExplorerClient({ fetch });

    const res = await callTool("ListViews", { MaxResults: 5 }, client);

    const views = (res as { Views?: string[] }).Views;
    expect(views?.[0]).toBe(VIEW_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/ListViews`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ResourceExplorerClient({ fetch });

    await expect(callTool("Search", { MaxResults: 0 }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
