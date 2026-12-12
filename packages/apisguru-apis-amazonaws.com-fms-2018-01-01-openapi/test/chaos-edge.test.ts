import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { FmsApiError, FmsClient, createClient } from "../src/client";
import { resolveSameOrigin } from "../src/url";
import { callTool, findTool } from "../src/mcp";
import {
  jsonResponse,
  startMockServer,
  statusResponse,
  type MockServer,
} from "./mock-server";

const POLICY_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

let server: MockServer;

beforeAll(() => {
  server = startMockServer();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(config: { maxRetries?: number; baseUrl?: string } = {}): FmsClient {
  return new FmsClient({
    baseUrl: config.baseUrl ?? server.url,
    maxRetries: config.maxRetries,
  });
}

describe("chaos edge: query and header handling", () => {
  test("omits the query string when pagination parameters are absent", async () => {
    let seenUrl = "";
    let seenTarget = "";
    server.enqueue((request) => {
      seenUrl = request.url;
      seenTarget = request.headers.get("X-Amz-Target") ?? "";
      return jsonResponse({ PolicyList: [] });
    });
    await client({ maxRetries: 0 }).listPolicies();
    expect(seenUrl).not.toContain("?");
    expect(seenTarget).toBe("AWSFMS_20180101.ListPolicies");
  });

  test("drops an empty NextToken from the query string", async () => {
    let seenUrl = "";
    server.enqueue((request) => {
      seenUrl = request.url;
      return jsonResponse({});
    });
    await client({ maxRetries: 0 }).listPolicies({ NextToken: "" });
    expect(seenUrl).not.toContain("NextToken");
  });

  test("keeps both pagination parameters in order", async () => {
    let seenUrl = "";
    server.enqueue((request) => {
      seenUrl = request.url;
      return jsonResponse({});
    });
    await client({ maxRetries: 0 }).listMemberAccounts({ MaxResults: 100, NextToken: "abc" });
    expect(seenUrl).toContain("MaxResults=100&NextToken=abc");
  });

  test("per-request headers override the client defaults", async () => {
    let seen = new Headers();
    server.enqueue((request) => {
      seen = request.headers;
      return jsonResponse({});
    });
    const shared = new FmsClient({
      baseUrl: server.url,
      maxRetries: 0,
      headers: { "X-Trace": "client", "X-Keep": "yes" },
    });
    await shared.getAdminAccount({}, { headers: { "X-Trace": "request" } });
    expect(seen.get("X-Trace")).toBe("request");
    expect(seen.get("X-Keep")).toBe("yes");
    expect(seen.get("X-Amz-Target")).toBe("AWSFMS_20180101.GetAdminAccount");
  });

  test("strips trailing slashes from the configured base URL", async () => {
    server.enqueue(() => jsonResponse({ AdminAccount: "1" }));
    const res = await client({ baseUrl: `${server.url}///`, maxRetries: 0 }).getAdminAccount();
    expect(res.AdminAccount).toBe("1");
  });
});

describe("chaos edge: retry details", () => {
  test("falls back to linear backoff when Retry-After is not a number", async () => {
    server.enqueue(
      () => statusResponse(429, { "Retry-After": "later" }),
      () => jsonResponse({ AdminAccount: "1" })
    );
    const started = performance.now();
    const res = await client({ maxRetries: 1 }).getAdminAccount();
    expect(res.AdminAccount).toBe("1");
    expect(performance.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("does not retry a 401", async () => {
    server.enqueue(() => statusResponse(401));
    await expect(client({ maxRetries: 3 }).getAdminAccount()).rejects.toBeInstanceOf(FmsApiError);
    expect(server.hits()).toBe(1);
  });

  test("caps Retry-After so a hostile header cannot stall the client", async () => {
    server.enqueue(
      () => statusResponse(429, { "Retry-After": "3600" }),
      () => jsonResponse({ AdminAccount: "1" })
    );
    const started = performance.now();
    const res = await client({ maxRetries: 1 }).getAdminAccount();
    expect(res.AdminAccount).toBe("1");
    expect(performance.now() - started).toBeLessThan(5000);
  });

  test("keeps the error status when a retry returns a different failure", async () => {
    server.enqueue(() => statusResponse(502), () => statusResponse(429));
    const err = await client({ maxRetries: 1 })
      .getAdminAccount()
      .then(() => null)
      .catch((e: unknown) => e);
    expect((err as FmsApiError).status).toBe(429);
  });
});

describe("chaos edge: payload shapes", () => {
  test("parses a JSON array body", async () => {
    server.enqueue(() => jsonResponse([1, 2, 3]));
    const res = await client({ maxRetries: 0 }).getAdminAccount();
    expect(res as unknown).toEqual([1, 2, 3]);
  });

  test("parses a very large JSON body", async () => {
    const items = Array.from({ length: 20_000 }, (_, i) => ({ PolicyName: `p${i}` }));
    server.enqueue(() => jsonResponse({ PolicyList: items }));
    const res = await client({ maxRetries: 0 }).listPolicies();
    expect(res.PolicyList).toHaveLength(20_000);
  });

  test("keeps a JSON null body as null", async () => {
    server.enqueue(() => new Response("null", { status: 200 }));
    const res = await client({ maxRetries: 0 }).getAdminAccount();
    expect(res as unknown).toBeNull();
  });

  test("keeps the error body for a JSON array error payload", async () => {
    server.enqueue(() => jsonResponse([{ message: "bad" }], 400));
    const err = await client({ maxRetries: 0 })
      .getAdminAccount()
      .then(() => null)
      .catch((e: unknown) => e);
    expect((err as FmsApiError).body).toEqual([{ message: "bad" }]);
  });
});

describe("chaos edge: origin guard", () => {
  test("rejects non-http base URLs and control characters in paths", () => {
    expect(() => resolveSameOrigin("ftp://files.example.com", "/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(server.url, "/a\nb")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(server.url, "//evil.example.com")).toThrow(/foreign origin/);
  });
});

describe("chaos edge: MCP dispatch", () => {
  test("tool handler forwards pagination to the SDK", async () => {
    let seenUrl = "";
    let seenTarget = "";
    server.enqueue((request) => {
      seenUrl = request.url;
      seenTarget = request.headers.get("X-Amz-Target") ?? "";
      return jsonResponse({ PolicyList: [] });
    });
    await callTool("ListPolicies", { MaxResults: 3, NextToken: "n1" }, client({ maxRetries: 0 }));
    expect(seenUrl).toContain("MaxResults=3");
    expect(seenUrl).toContain("NextToken=n1");
    expect(seenTarget).toBe("AWSFMS_20180101.ListPolicies");
  });

  test("tool schemas reject oversized and out-of-range input", () => {
    const listTool = findTool("ListAppsLists");
    expect(listTool?.inputSchema.safeParse({ MaxResults: 0 }).success).toBe(false);
    expect(listTool?.inputSchema.safeParse({ MaxResults: 101 }).success).toBe(false);
    expect(listTool?.inputSchema.safeParse({ MaxResults: 1.5 }).success).toBe(false);
    const policyTool = findTool("GetPolicy");
    expect(policyTool?.inputSchema.safeParse({ PolicyId: "x".repeat(35) }).success).toBe(false);
    expect(policyTool?.inputSchema.safeParse({ PolicyId: `${"x".repeat(35)}_` }).success).toBe(
      false
    );
    expect(policyTool?.inputSchema.safeParse({ PolicyId: "x".repeat(36) }).success).toBe(true);
  });

  test("callTool surfaces the SDK error", async () => {
    server.enqueue(() => statusResponse(500), () => statusResponse(500));
    const shared = client({ maxRetries: 1 });
    await expect(
      callTool("GetPolicy", { PolicyId: POLICY_ID }, shared)
    ).rejects.toBeInstanceOf(FmsApiError);
  });

  test("createClient defaults to the public service origin", () => {
    expect(createClient().buildUrl("/GetAdminAccount")).toBe(
      "https://fms.us-east-1.amazonaws.com/GetAdminAccount"
    );
  });
});
