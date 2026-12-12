import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ApiError,
  AvazaClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
  type JsonObject,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SPEC_PATH = join(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-avaza.com-v1-swagger.json"
);

interface SpecOperation {
  readonly method: string;
  readonly path: string;
}

function specOperations(): SpecOperation[] {
  const doc = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as {
    paths: { [path: string]: { [method: string]: unknown } };
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const operations: SpecOperation[] = [];
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (item[method] && typeof item[method] === "object") {
        operations.push({ method: method.toUpperCase(), path });
      }
    }
  }
  return operations;
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI spec operations exactly once", () => {
    const expected = specOperations();
    expect(expected.length).toBeGreaterThan(80);
    const declared = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(declared.size).toBe(SDK_ENDPOINTS.length);
    for (const operation of expected) {
      expect(declared.has(`${operation.method} ${operation.path}`)).toBe(true);
    }
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("AvazaClient", () => {
  test("lists projects with query parameters and parses JSON", async () => {
    const { fetch, calls } = mockFetch([
      {
        body: JSON.stringify({
          Projects: [{ ProjectID: 1 }],
          PageSize: 10,
          PageNumber: 1,
          TotalCount: 1,
        }),
      },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.avaza.test", fetch });
    const result = (await client.projectGet({ pageSize: 10, includeArchived: true })) as JsonObject;
    expect(result.TotalCount).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Project");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("includeArchived")).toBe("true");
  });

  test("creates a timesheet with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ TimesheetEntryID: 42 }) }]);
    const client = new AvazaClient({ baseUrl: "https://sandbox.avaza.test", fetch });
    const result = (await client.timesheetPost({ ProjectIDFK: 7, Duration: 1.5 })) as JsonObject;
    expect(result.TimesheetEntryID).toBe(42);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ProjectIDFK: 7, Duration: 1.5 });
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ ProjectID: 9 }) }]);
    const client = createClient({ baseUrl: "https://sandbox.avaza.test", fetch });
    await client.projectGetById(9);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Project/9");
    expect(() =>
      buildUrl("https://sandbox.avaza.test", "/api/Project/{id}", { id: "../Account" })
    ).toThrow();
    expect(() => buildUrl("https://sandbox.avaza.test", "/api/Project/{id}", {})).toThrow();
  });

  test("serializes repeated query values for array parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ TotalHours: 3 }) }]);
    const client = createClient({ baseUrl: "https://sandbox.avaza.test", fetch });
    await client.timesheetSummaryGet({
      "model.groupBy": ["Project", "User"],
      "model.userID": [1, 2],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("model.groupBy")).toEqual(["Project", "User"]);
    expect(url.searchParams.getAll("model.userID")).toEqual(["1", "2"]);
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable" },
      { body: JSON.stringify({ CompanyName: "Acme" }) },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.avaza.test", fetch, baseDelayMs: 1 });
    const account = (await client.accountGet()) as JsonObject;
    expect(account.CompanyName).toBe("Acme");
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429 responses", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ Currencies: [] }) },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.avaza.test", fetch, baseDelayMs: 1 });
    await client.currencyGet();
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([
      { status: 401, body: JSON.stringify({ message: "unauthorized" }) },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.avaza.test", fetch, baseDelayMs: 1 });
    await expect(client.accountGet()).rejects.toBeInstanceOf(ApiError);
    try {
      await client.accountGet();
    } catch (error) {
      expect((error as ApiError).status).toBe(401);
    }
  });

  test("sends the bearer token and custom headers", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ AccountID: 1 }) }]);
    const client = createClient({
      baseUrl: "https://sandbox.avaza.test",
      fetch,
      accessToken: "secret-token",
      headers: { "X-Client": "orchid" },
    });
    await client.accountGet();
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("x-client")).toBe("orchid");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("invokes operations by operationId", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ Webhooks: [] }) }]);
    const client = createClient({ baseUrl: "https://sandbox.avaza.test", fetch });
    await client.invoke("Webhook_Get");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Webhook");
    await expect(client.invoke("Nope_Missing")).rejects.toThrow("Unknown operation");
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://sandbox.avaza.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.accountGet()).rejects.toThrow();
  });

  test("uploads the expense attachment as multipart form data", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ FileAttachments: [] }) }]);
    const client = createClient({ baseUrl: "https://sandbox.avaza.test", fetch });
    const form = new FormData();
    form.append("File", new Blob(["receipt"]), "receipt.txt");
    await client.expenseAttachment(form);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Expense/Attachment");
  });

  test("deletes expenses with a numeric array body", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ Results: [{ ExpenseID: 5, Success: true }] }) },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.avaza.test", fetch });
    const result = (await client.expenseDelete([5, 6])) as JsonObject;
    expect(Array.isArray(result.Results)).toBe(true);
    expect(calls[0]?.method).toBe("DELETE");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual([5, 6]);
  });
});

describe("MCP server tools", () => {
  test("exposes one strict tool per OpenAPI operation with a handler", () => {
    const expected = specOperations();
    expect(MCP_TOOLS.length).toBe(expected.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const operation of expected) {
      expect(covered.has(`${operation.method} ${operation.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ ProjectID: 3, Title: "Apollo" }) },
    ]);
    const context = createToolContext({ baseUrl: "https://sandbox.avaza.test", fetch });
    const result = await callTool("avaza_Project_GetByID", { id: 3 }, context);
    expect((result as JsonObject).Title).toBe("Apollo");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Project/3");
  });

  test("passes query parameters through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ Tasks: [] }) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.avaza.test", fetch });
    await callTool("avaza_Task_Get", { ProjectID: 5, isComplete: false, pageSize: 25 }, context);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("ProjectID")).toBe("5");
    expect(url.searchParams.get("isComplete")).toBe("false");
    expect(url.searchParams.get("pageSize")).toBe("25");
  });

  test("posts a body through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ ID: 11 }) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.avaza.test", fetch });
    const result = await callTool(
      "avaza_Webhook_Post",
      { body: { target_url: "https://example.test/hook", event: "project_created" } },
      context
    );
    expect((result as JsonObject).ID).toBe(11);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").event).toBe("project_created");
  });

  test("uploads an attachment through the form tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ FileAttachments: [] }) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.avaza.test", fetch });
    await callTool(
      "avaza_ExpenseAttachment",
      { form: { file: "receipt-bytes", fileName: "receipt.txt" } },
      context
    );
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Expense/Attachment");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://sandbox.avaza.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("avaza_Missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("avaza_Project_GetByID", { id: -1 }, context)).rejects.toThrow();
    await expect(callTool("avaza_Account_Get", { extra: 1 }, context)).rejects.toThrow();
    await expect(
      callTool("avaza_Webhook_Post", { body: { target_url: "x" } }, context)
    ).rejects.toThrow();
  });

  test("every tool schema accepts an empty object or rejects it deterministically", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({});
      expect(typeof parsed.success).toBe("boolean");
    }
    const account = MCP_TOOLS.find((tool) => tool.operationId === "Account_Get");
    expect(account?.inputSchema.safeParse({}).success).toBe(true);
    const webhook = MCP_TOOLS.find((tool) => tool.operationId === "Webhook_Post");
    expect(webhook?.inputSchema.safeParse({}).success).toBe(false);
  });
});
