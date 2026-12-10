import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const ARN = "arn:aws:aws-marketplace:us-east-1:123456789012:entity/abc-123";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** The `#` in a spec path is percent-encoded, so compare on the path segment before it. */
function basePath(rawUrl: string): string {
  return new URL(rawUrl).pathname.split("%23")[0] ?? "";
}

describe("SDK endpoint manifest", () => {
  test("covers all 12 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain("PATCH /CancelChangeSet#catalog&changeSetId");
    expect(keys).toContain("DELETE /DeleteResourcePolicy#resourceArn");
    expect(keys).toContain("GET /DescribeChangeSet#catalog&changeSetId");
    expect(keys).toContain("GET /DescribeEntity#catalog&entityId");
    expect(keys).toContain("GET /GetResourcePolicy#resourceArn");
    expect(keys).toContain("POST /ListChangeSets");
    expect(keys).toContain("POST /ListEntities");
    expect(keys).toContain("POST /ListTagsForResource");
    expect(keys).toContain("POST /PutResourcePolicy");
    expect(keys).toContain("POST /StartChangeSet");
    expect(keys).toContain("POST /TagResource");
    expect(keys).toContain("POST /UntagResource");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient query-style operations", () => {
  test("describeChangeSet sends catalog and changeSetId as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChangeSetId: "cs-1", ChangeSetArn: "arn:cs" }));
    const client = new OrchidClient({ fetch });
    const result = await client.describeChangeSet({ catalog: "AWSMarketplace", changeSetId: "cs-1" });
    expect(result.ChangeSetId).toBe("cs-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.searchParams.get("catalog")).toBe("AWSMarketplace");
    expect(url.searchParams.get("changeSetId")).toBe("cs-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("cancelChangeSet uses PATCH and forwards both query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChangeSetId: "cs-2" }));
    const client = createClient({ fetch });
    await client.cancelChangeSet({ catalog: "AWSMarketplace", changeSetId: "cs-2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("changeSetId")).toBe("cs-2");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("deleteResourcePolicy uses DELETE with the ARN query param", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteResourcePolicy({ resourceArn: ARN });
    expect(result).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("resourceArn")).toBe(ARN);
  });

  test("describeEntity and getResourcePolicy hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/DescribeEntity")
        ? json({ EntityType: "AmiProduct@1.0", EntityIdentifier: "e-1@1" })
        : json({ Policy: "{}" })
    );
    const client = new OrchidClient({ fetch });
    const entity = await client.describeEntity({ catalog: "AWSMarketplace", entityId: "e-1" });
    expect(entity.EntityType).toBe("AmiProduct@1.0");
    const policy = await client.getResourcePolicy({ resourceArn: ARN });
    expect(policy.Policy).toBe("{}");
    expect(calls.map((call) => basePath(call.url))).toEqual(["/DescribeEntity", "/GetResourcePolicy"]);
  });
});

describe("OrchidClient body-style operations", () => {
  test("listEntities posts JSON body plus pagination query params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ EntitySummaryList: [{ EntityId: "e-1" }], NextToken: "n-2" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.listEntities(
      { Catalog: "AWSMarketplace", EntityType: "AmiProduct" },
      { MaxResults: "20", NextToken: "n-1" }
    );
    expect(result.NextToken).toBe("n-2");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(url.searchParams.get("MaxResults")).toBe("20");
    expect(url.searchParams.get("NextToken")).toBe("n-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Catalog: "AWSMarketplace",
      EntityType: "AmiProduct",
    });
  });

  test("startChangeSet, tagResource and untagResource send their bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChangeSetId: "cs-9" }));
    const client = new OrchidClient({ fetch });
    await client.startChangeSet({
      Catalog: "AWSMarketplace",
      ChangeSet: [
        {
          ChangeType: "AddRevisions",
          Entity: { Type: "AmiProduct@1.0", Identifier: "e-1@1" },
          Details: "{}",
        },
      ],
    });
    await client.tagResource({ ResourceArn: ARN, Tags: [{ Key: "env", Value: "prod" }] });
    await client.untagResource({ ResourceArn: ARN, TagKeys: ["env"] });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/StartChangeSet",
      "/TagResource",
      "/UntagResource",
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      ResourceArn: ARN,
      Tags: [{ Key: "env", Value: "prod" }],
    });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ ResourceArn: ARN, TagKeys: ["env"] });
  });

  test("putResourcePolicy and listTagsForResource round-trip JSON payloads", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ResourceArn: ARN, Tags: [{ Key: "a", Value: "b" }] })
    );
    const client = new OrchidClient({ fetch });
    await client.putResourcePolicy({ ResourceArn: ARN, Policy: "{}" });
    const tags = await client.listTagsForResource({ ResourceArn: ARN });
    expect(tags.Tags).toEqual([{ Key: "a", Value: "b" }]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ResourceArn: ARN, Policy: "{}" });
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ChangeSetId: "cs" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.describeChangeSet({ catalog: "AWSMarketplace", changeSetId: "cs" })).resolves.toEqual({
      ChangeSetId: "cs",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listChangeSets({ Catalog: "AWSMarketplace" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 AccessDenied", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getResourcePolicy({ resourceArn: ARN })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.describeEntity({ catalog: "AWSMarketplace", entityId: "e" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection and non-http protocols", async () => {
    const client = new OrchidClient({ headers: { "X-Test": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(client.listChangeSets({ Catalog: "AWSMarketplace" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/ListEntities")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("describe_change_set handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ ChangeSetId: "cs-7", Status: "SUCCEEDED" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "describe_change_set");
    if (!tool) {
      throw new Error("describe_change_set tool missing");
    }
    const result = await tool.handler({ catalog: "AWSMarketplace", changeSetId: "cs-7" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"ChangeSetId":"cs-7","Status":"SUCCEEDED"}');
  });

  test("list_entities handler forwards filters and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ EntitySummaryList: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_entities", {
      Catalog: "AWSMarketplace",
      EntityType: "AmiProduct",
      FilterList: [{ Name: "EntityId", ValueList: ["e-1"] }],
      MaxResults: 5,
      OwnershipType: "SELF",
      NextTokenQuery: "n-1",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("NextToken")).toBe("n-1");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.OwnershipType).toBe("SELF");
    expect(body.FilterList).toEqual([{ Name: "EntityId", ValueList: ["e-1"] }]);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_resource_policy", { resourceArn: "not-an-arn" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_resource_policy", { resourceArn: ARN });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result while all 12 are listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
