import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, SsmSapApiError, SsmSapClient } from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

interface MockResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

function createMockFetch(queue: MockResponse[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url, method: init?.method ?? "GET", headers, body });
    const next = queue.shift();
    const response: MockResponse = next ?? { status: 200, body: {} };
    return new Response(JSON.stringify(response.body), {
      status: response.status,
      headers: { "Content-Type": "application/json", ...response.headers },
    });
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

function makeClient(
  queue: MockResponse[],
  maxRetries = 0
): { client: SsmSapClient; calls: RecordedCall[] } {
  const mock = createMockFetch(queue);
  const client = new SsmSapClient({
    region: "us-west-2",
    fetch: mock.fetch,
    maxRetries,
    timeoutMs: 1000,
  });
  return { client, calls: mock.calls };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(18);
    expect(SDK_ENDPOINTS.length).toBe(MCP_TOOLS.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /register-application")).toBe(true);
    expect(keys.has("GET /tags/{resourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
  });
});

describe("SsmSapClient", () => {
  test("sends RegisterApplication as a JSON POST to the regional endpoint", async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { Application: { Id: "app-1" }, OperationId: "op-1" } },
    ]);
    const body = {
      ApplicationId: "app-1",
      ApplicationType: "HANA" as const,
      Instances: ["i-0123456789abcdef0"],
      Credentials: [{ DatabaseName: "HDB", CredentialType: "ADMIN" as const, SecretId: "s-1" }],
    };
    const result = await client.registerApplication(body);
    expect(result).toEqual({ Application: { Id: "app-1" }, OperationId: "op-1" });
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://ssm-sap.us-west-2.amazonaws.com/register-application");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
  });

  test("forwards pagination parameters as query parameters for ListApplications", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { Applications: [] } }]);
    await client.listApplications({ MaxResults: 10, NextToken: "abcdefghijklmnop" });
    const url = calls[0]?.url ?? "";
    expect(url).toBe(
      "https://ssm-sap.us-west-2.amazonaws.com/list-applications?MaxResults=10&NextToken=abcdefghijklmnop"
    );
    expect(calls[0]?.method).toBe("POST");
  });

  test("fills and encodes path parameters for ListTagsForResource", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { tags: { env: "prod" } } }]);
    const arn = "arn:aws:ssm-sap:us-east-1:123456789012:HANA/APP-abcd";
    const result = await client.listTagsForResource(arn);
    expect(result).toEqual({ tags: { env: "prod" } });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://ssm-sap.us-west-2.amazonaws.com/tags/${encodeURIComponent(arn)}`
    );
    expect(calls[0]?.body).toBe("");
  });

  test("repeated tagKeys query values and fragment are preserved for UntagResource", async () => {
    const { client, calls } = makeClient([{ status: 200, body: {} }]);
    const arn = "arn:aws:ssm-sap:us-east-1:123456789012:HANA/DB-1";
    await client.untagResource(arn, ["env", "team"]);
    const url = calls[0]?.url ?? "";
    expect(calls[0]?.method).toBe("DELETE");
    expect(url).toContain("?tagKeys=env&tagKeys=team#tagKeys");
    expect(url).toContain(`/tags/${encodeURIComponent(arn)}`);
  });

  test("retries a throttled request and then succeeds", async () => {
    const { client, calls } = makeClient(
      [
        { status: 503, body: { __type: "InternalServerException" } },
        { status: 200, body: { Operations: [] } },
      ],
      2
    );
    const result = await client.listOperations({ ApplicationId: "app-1" });
    expect(result).toEqual({ Operations: [] });
    expect(calls.length).toBe(2);
  });

  test("honors Retry-After on a 429 response before retrying", async () => {
    const { client, calls } = makeClient(
      [
        { status: 429, body: {}, headers: { "Retry-After": "0" } },
        { status: 200, body: { Policy: "policy-doc" } },
      ],
      1
    );
    const result = await client.getResourcePermission({
      ResourceArn: "arn:aws:ssm-sap:us-east-1:123456789012:HANA/DB-1",
    });
    expect(result).toEqual({ Policy: "policy-doc" });
    expect(calls.length).toBe(2);
  });

  test("throws SsmSapApiError with the parsed error code", async () => {
    const { client } = makeClient([
      { status: 404, body: { __type: "com.amazonaws.ssm-sap#ResourceNotFoundException" } },
    ]);
    let caught: unknown;
    try {
      await client.getComponent({ ApplicationId: "app-1", ComponentId: "comp-1" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SsmSapApiError);
    const apiError = caught as SsmSapApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("ResourceNotFoundException");
  });

  test("rejects foreign-origin paths and missing path parameters", () => {
    const client = new SsmSapClient({ region: "us-east-1" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow();
    expect(() => client.buildUrl("/\\evil.example.com")).toThrow();
    expect(() => client.listTagsForResource("")).toThrow();
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per SDK endpoint with a strict schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("handlers validate input and call the SDK", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { Databases: [] } }]);
    const tool = findTool("ListDatabases");
    expect(tool).toBeDefined();
    const result = await callTool(
      "ListDatabases",
      { ApplicationId: "app-1", MaxResults: 5 },
      client
    );
    expect(result).toEqual({ Databases: [] });
    expect(calls[0]?.url).toContain("/list-databases?MaxResults=5");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ApplicationId: "app-1", MaxResults: 5 });
  });

  test("rejects input that does not satisfy the Zod schema", async () => {
    const { client } = makeClient([{ status: 200, body: {} }]);
    const tool = findTool("GetOperation");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ OperationId: "not-a-uuid" }).success).toBe(false);
    let threw = false;
    try {
      await callTool("GetOperation", { OperationId: "not-a-uuid" }, client);
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });

  test("forwards the exact tag map to the request body", async () => {
    const { client, calls } = makeClient([{ status: 200, body: {} }]);
    const input = {
      resourceArn: "arn:aws:ssm-sap:us-east-1:123456789012:HANA/APP-1",
      tags: { env: "prod", owner: "sap-team" },
    };
    await callTool("TagResource", input, client);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: input.tags });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain(`/tags/${encodeURIComponent(input.resourceArn)}`);
  });

  test("unknown tool names are rejected", async () => {
    let message = "";
    try {
      await callTool("NotARealOperation", {});
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Unknown MCP tool");
    expect(findTool("NotARealOperation")).toBeUndefined();
  });
});
