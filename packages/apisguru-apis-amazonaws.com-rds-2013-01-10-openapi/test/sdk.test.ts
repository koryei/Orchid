import { describe, expect, test } from "bun:test";
import {
  RdsApiError,
  RdsClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  appendQuery,
  resolveSameOrigin,
  sanitizeHeaderValue,
  serializeParams,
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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://rds.us-east-1.amazonaws.com";

describe("helpers", () => {
  test("serializeParams flattens nested values into AWS Query member entries", () => {
    const entries = serializeParams({
      Tags: [{ Key: "env", Value: "prod" }],
      SubnetIds: ["subnet-1", "subnet-2"],
      Port: 5432,
      Skipped: undefined,
    });
    expect(entries).toEqual([
      ["Tags.member.1.Key", "env"],
      ["Tags.member.1.Value", "prod"],
      ["SubnetIds.member.1", "subnet-1"],
      ["SubnetIds.member.2", "subnet-2"],
      ["Port", "5432"],
    ]);
  });

  test("serializeParams drops prototype pollution keys", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true},"Ok":"yes"}') as { Ok: string };
    const entries = serializeParams(payload);
    expect(entries).toEqual([["Ok", "yes"]]);
  });

  test("appendQuery preserves the fragment and existing query", () => {
    expect(appendQuery("/#Action=X", [["Version", "2013-01-10"]])).toBe(
      "/?Version=2013-01-10#Action=X"
    );
    expect(appendQuery("/p?x=0#f", [["a", "1"]])).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", [])).toBe("/p");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/#Action=X")).toBe(`${BASE}/#Action=X`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("sanitizeHeaderValue rejects CRLF injection", () => {
    expect(sanitizeHeaderValue("ok")).toBe("ok");
    expect(() => sanitizeHeaderValue("a\r\nInjected: 1")).toThrow(/CRLF/);
  });
});

describe("RdsClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#Action=X")).toBe(`${BASE}/#Action=X`);
    expect(new RdsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://rds.eu-west-1.amazonaws.com/"
    );
  });

  test("GET keeps parameters in the query string", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeDBInstancesResponse/>"));
    const client = new RdsClient({ fetch });

    const body = await client.get("DescribeDBInstances", { MaxRecords: 20, Marker: "m1" });

    expect(body).toContain("DescribeDBInstancesResponse");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("Action")).toBe("DescribeDBInstances");
    expect(url.searchParams.get("Version")).toBe("2013-01-10");
    expect(url.searchParams.get("MaxRecords")).toBe("20");
    expect(url.searchParams.get("Marker")).toBe("m1");
  });

  test("POST sends an AWS Query form body", async () => {
    const { fetch, calls } = mockFetch(() => xml("<CreateDBInstanceResponse/>"));
    const client = new RdsClient({ fetch, headers: { "X-Amz-Security-Token": "tok" } });

    await client.post("CreateDBInstance", {
      DBInstanceIdentifier: "mydb",
      AllocatedStorage: 20,
      DBInstanceClass: "db.t3.micro",
      Engine: "postgres",
      MasterUsername: "admin",
      MasterUserPassword: "secret",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toContain("application/x-www-form-urlencoded");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("tok");
    const form = new URLSearchParams(call.body ?? "");
    expect(form.get("Action")).toBe("CreateDBInstance");
    expect(form.get("Version")).toBe("2013-01-10");
    expect(form.get("DBInstanceIdentifier")).toBe("mydb");
    expect(form.get("Engine")).toBe("postgres");
  });

  test("credentials provider headers are applied per request", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new RdsClient({
      fetch,
      credentials: () => ({ Authorization: "AWS4-HMAC-SHA256 Credential=abc" }),
    });

    await client.get("DescribeDBSnapshots");

    expect(callAt(calls, 0).headers.get("Authorization")).toContain("AWS4-HMAC-SHA256");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return xml("<DescribeDBInstancesResponse/>");
    });
    const client = new RdsClient({ fetch, maxRetries: 2 });

    const body = await client.get("DescribeDBInstances");

    expect(body).toContain("DescribeDBInstancesResponse");
    expect(calls).toHaveLength(2);
  });

  test("throws RdsApiError with the parsed error code on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<ErrorResponse><Error><Code>DBInstanceNotFoundFault</Code><Message>missing</Message></Error></ErrorResponse>",
        400
      )
    );
    const client = new RdsClient({ fetch });

    let caught: unknown;
    try {
      await client.get("DescribeDBInstances", { DBInstanceIdentifier: "nope" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RdsApiError);
    const apiError = caught as RdsApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("DBInstanceNotFoundFault");
    expect(apiError.body).toContain("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RdsClient({ fetch, maxRetries: 1 });

    await expect(client.get("DescribeDBInstances")).rejects.toBeInstanceOf(RdsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RdsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.get("DescribeDBInstances")).rejects.toThrow();
  });

  test("every SDK endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares both GET and POST for all 50 RDS actions", () => {
    expect(SDK_ENDPOINTS).toHaveLength(100);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(100);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/#Action=")).toBe(true);
      expect(endpoint.operationId).toBe(`${endpoint.method}_${endpoint.path.slice(9)}`);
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

  test("input schemas are strict and enforce required parameters", () => {
    expect(findTool("POST_DescribeDBInstances")?.inputSchema.safeParse({}).success).toBe(true);
    expect(
      findTool("POST_DescribeDBInstances")?.inputSchema.safeParse({ MaxRecords: 5 }).success
    ).toBe(true);
    expect(
      findTool("POST_DescribeDBInstances")?.inputSchema.safeParse({ MaxRecords: "5" }).success
    ).toBe(false);
    expect(
      findTool("POST_DescribeDBInstances")?.inputSchema.safeParse({ Bogus: true }).success
    ).toBe(false);
    expect(findTool("POST_CreateDBInstance")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("POST_CreateDBInstance")?.inputSchema.safeParse({
        DBInstanceIdentifier: "db1",
        AllocatedStorage: 20,
        DBInstanceClass: "db.t3.micro",
        Engine: "postgres",
        MasterUsername: "admin",
        MasterUserPassword: "pw",
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => xml("<TagListMessage/>"));
    const client = new RdsClient({ fetch });

    const res = await callTool(
      "GET_ListTagsForResource",
      { ResourceName: "arn:aws:rds:us-east-1:123456789012:db:mydb" },
      client
    );

    expect(res).toContain("TagListMessage");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.searchParams.get("Action")).toBe("ListTagsForResource");
    expect(url.searchParams.get("ResourceName")).toBe("arn:aws:rds:us-east-1:123456789012:db:mydb");
  });

  test("POST handler serializes structured tag parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new RdsClient({ fetch });

    await callTool(
      "POST_AddTagsToResource",
      { ResourceName: "db-1", Tags: [{ Key: "env", Value: "prod" }] },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    const form = new URLSearchParams(call.body ?? "");
    expect(form.get("Action")).toBe("AddTagsToResource");
    expect(form.get("Tags.member.1.Key")).toBe("env");
    expect(form.get("Tags.member.1.Value")).toBe("prod");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new RdsClient({ fetch });

    await expect(callTool("POST_CreateDBInstance", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
