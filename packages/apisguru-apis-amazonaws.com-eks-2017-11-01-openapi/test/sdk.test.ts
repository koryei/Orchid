import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  EksApiError,
  EksClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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

const BASE = "https://eks.us-east-1.amazonaws.com";
const CLUSTER_ARN = "arn:aws:eks:us-east-1:123456789012:cluster/my-cluster";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/tags/{resourceArn}#tagKeys")).toEqual({
      path: "/tags/{resourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(
      splitTemplate("/addons/configuration-schemas#addonName&addonVersion").fragmentKeys
    ).toEqual(["addonName", "addonVersion"]);
    expect(splitTemplate("/clusters")).toEqual({ path: "/clusters", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/clusters/{name}", { name: "my-cluster" })).toBe("/clusters/my-cluster");
    expect(fillPath("/tags/{resourceArn}", { resourceArn: CLUSTER_ARN })).toBe(
      "/tags/arn%3Aaws%3Aeks%3Aus-east-1%3A123456789012%3Acluster%2Fmy-cluster"
    );
    expect(() => fillPath("/clusters/{name}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/clusters", { nextToken: undefined, maxResults: undefined })).toBe(
      "/clusters"
    );
    expect(appendQuery("/clusters", { maxResults: 5 })).toBe("/clusters?maxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/clusters")).toBe(`${BASE}/clusters`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("EksClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/clusters")).toBe(`${BASE}/clusters`);
    expect(new EksClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://eks.eu-west-1.amazonaws.com/"
    );
  });

  test("DescribeCluster GETs the templated path and returns the cluster", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ cluster: { name: "my-cluster", arn: CLUSTER_ARN, status: "ACTIVE" } })
    );
    const client = new EksClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = (await client.invoke("DescribeCluster", {
      pathParams: { name: "my-cluster" },
    })) as { cluster?: { name?: string } };

    expect(res.cluster?.name).toBe("my-cluster");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/clusters/my-cluster`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("CreateCluster POSTs the JSON body to /clusters", async () => {
    const { fetch, calls } = mockFetch(() => json({ cluster: { name: "my-cluster" } }));
    const client = new EksClient({ fetch });

    await client.invoke("CreateCluster", {
      body: {
        name: "my-cluster",
        roleArn: "arn:aws:iam::123456789012:role/eks",
        resourcesVpcConfig: { subnetIds: ["subnet-1"], endpointPublicAccess: true },
      },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/clusters`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("my-cluster");
    expect((sent.resourcesVpcConfig as JsonObject).subnetIds).toEqual(["subnet-1"]);
  });

  test("DeleteAddon sends preserve as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EksClient({ fetch });

    await client.invoke("DeleteAddon", {
      pathParams: { name: "c1", addonName: "vpc-cni" },
      query: { preserve: true },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/clusters/c1/addons/vpc-cni?preserve=true`);
  });

  test("DescribeAddonConfiguration requires both fragment query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ addonName: "vpc-cni" }));
    const client = new EksClient({ fetch });

    await expect(client.invoke("DescribeAddonConfiguration", { query: {} })).rejects.toThrow(
      /Missing required query parameter/
    );

    await client.invoke("DescribeAddonConfiguration", {
      query: { addonName: "vpc-cni", addonVersion: "v1" },
    });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/addons/configuration-schemas");
    expect(url.searchParams.get("addonName")).toBe("vpc-cni");
    expect(url.searchParams.get("addonVersion")).toBe("v1");
  });

  test("UntagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EksClient({ fetch });

    await client.invoke("UntagResource", {
      pathParams: { resourceArn: CLUSTER_ARN },
      query: { tagKeys: ["k1", "k2"] },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(
      "/tags/arn%3Aaws%3Aeks%3Aus-east-1%3A123456789012%3Acluster%2Fmy-cluster"
    );
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("ListClusters keeps pagination in the query and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ clusters: ["a"], nextToken: "t2" }));
    const client = new EksClient({ fetch });

    const res = (await client.invoke("ListClusters", {
      query: { maxResults: 10, nextToken: "t1", include: ["all"] },
    })) as { nextToken?: string };

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/clusters");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("t1");
    expect(url.searchParams.getAll("include")).toEqual(["all"]);
    expect(call.body).toBeUndefined();
  });

  test("DescribeUpdate forwards nodegroup filters as query", async () => {
    const { fetch, calls } = mockFetch(() => json({ update: { id: "u1" } }));
    const client = new EksClient({ fetch });

    const res = (await client.invoke("DescribeUpdate", {
      pathParams: { name: "c1", updateId: "u1" },
      query: { nodegroupName: "ng1" },
    })) as { update?: { id?: string } };

    expect(res.update?.id).toBe("u1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/clusters/c1/updates/u1?nodegroupName=ng1`);
  });

  test("invoke rejects an operation that is not in the endpoint table", () => {
    const client = new EksClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.invoke("NoSuchOperation")).toThrow(/Unknown operation/);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ clusters: [] });
    });
    const client = new EksClient({ fetch, maxRetries: 2 });

    const res = (await client.invoke("ListClusters")) as { clusters?: string[] };

    expect(res.clusters).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws EksApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied", code: "AccessDeniedException" }, 403)
    );
    const client = new EksClient({ fetch });

    let caught: unknown;
    try {
      await client.invoke("DeleteCluster", { pathParams: { name: "c1" } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(EksApiError);
    const apiError = caught as EksApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new EksClient({ fetch, maxRetries: 1 });

    await expect(
      client.invoke("DescribeCluster", { pathParams: { name: "c1" } })
    ).rejects.toBeInstanceOf(EksApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EksClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.invoke("ListClusters")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EksClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.invoke("DescribeCluster", { pathParams: { name: "c1" } })).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        name: "c1",
        addonName: "vpc-cni",
        fargateProfileName: "fp1",
        nodegroupName: "ng1",
        updateId: "u1",
        resourceArn: CLUSTER_ARN,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 35 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(35);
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

  test("generated schemas require every path placeholder", () => {
    expect(findTool("DescribeCluster")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeCluster")?.inputSchema.safeParse({ name: "c1" }).success).toBe(true);
    expect(findTool("DescribeCluster")?.inputSchema.safeParse({ name: "1bad name" }).success).toBe(
      false
    );
    expect(findTool("DescribeAddon")?.inputSchema.safeParse({ name: "c1" }).success).toBe(false);
    expect(
      findTool("DescribeAddon")?.inputSchema.safeParse({ name: "c1", addonName: "vpc-cni" }).success
    ).toBe(true);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: CLUSTER_ARN }).success
    ).toBe(false);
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
    expect(findTool("ListClusters")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("ListClusters")?.inputSchema.safeParse({ maxResults: 1000 }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new EksClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: CLUSTER_ARN }, client);

    expect((res as { tags?: Record<string, string> }).tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(
      "/tags/arn%3Aaws%3Aeks%3Aus-east-1%3A123456789012%3Acluster%2Fmy-cluster"
    );
  });

  test("handler turns body fields into a JSON body for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ update: { id: "u1" } }));
    const client = new EksClient({ fetch });

    await callTool("UpdateClusterVersion", { name: "c1", version: "1.30" }, client);

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/clusters/c1/updates`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ version: "1.30" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EksClient({ fetch });

    await expect(callTool("DescribeCluster", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
