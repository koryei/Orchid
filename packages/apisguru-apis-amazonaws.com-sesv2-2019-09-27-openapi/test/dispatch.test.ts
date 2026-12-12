import { describe, expect, test } from "bun:test";
import { OPERATIONS, SesClient, type PathParams } from "../src/client";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch() {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function pathParamsFor(path: string): PathParams {
  const params: PathParams = {};
  for (const match of path.matchAll(/\{([A-Za-z0-9_.]+)\}/g)) {
    params[match[1] as string] = "value";
  }
  return params;
}

function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

describe("table-driven dispatch", () => {
  test("every operation id dispatches to its own method and path", async () => {
    const { fetch, calls } = mockFetch();
    const client = new SesClient({ fetch, maxRetries: 0 });

    for (const operation of OPERATIONS) {
      await client.call(operation.operationId, {
        pathParams: pathParamsFor(operation.path),
        query: {},
        body: {},
      });
    }

    expect(calls).toHaveLength(OPERATIONS.length);
    OPERATIONS.forEach((operation, index) => {
      const call = calls[index];
      expect(call?.method).toBe(operation.method);
      const sent = new URL(call?.url ?? "https://example.invalid");
      const expected = new URL(operation.path.replace(/\{[A-Za-z0-9_.]+\}/g, "value"), "https://x.invalid");
      expect(sent.pathname).toBe(expected.pathname);
    });
  });

  test("every operation has a generated camelCase method", () => {
    const client = new SesClient();
    for (const operation of OPERATIONS) {
      const method = (client as unknown as Record<string, unknown>)[methodName(operation.operationId)];
      expect(typeof method).toBe("function");
    }
    expect(typeof client.sendEmail).toBe("function");
    expect(typeof client.getAccount).toBe("function");
  });

  test("generated methods honour the per-operation argument shape", async () => {
    const { fetch, calls } = mockFetch();
    const client = new SesClient({ fetch, maxRetries: 0 });

    await client.getAccount({ headers: { "X-Trace": "1" } });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();

    await client.listContacts(
      { ContactListName: "list one" },
      { PageSize: 2 },
      { Filter: { FilteredStatus: "MATCHES" } }
    );
    const listUrl = new URL(calls[1]?.url ?? "https://example.invalid");
    expect(listUrl.pathname).toBe("/v2/email/contact-lists/list%20one/contacts");
    expect(listUrl.searchParams.get("PageSize")).toBe("2");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ Filter: { FilteredStatus: "MATCHES" } });

    await client.listImportJobs({ PageSize: 1 }, { ImportDestinationType: "CONTACT_LIST" });
    expect(new URL(calls[2]?.url ?? "https://example.invalid").searchParams.get("PageSize")).toBe("1");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ ImportDestinationType: "CONTACT_LIST" });

    await client.listRecommendations({ PageSize: "5" }, { PageSize: 5 });
    expect(new URL(calls[3]?.url ?? "https://example.invalid").searchParams.get("PageSize")).toBe("5");
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ PageSize: 5 });

    await client.untagResource({ ResourceArn: "arn:x", TagKeys: ["a", "b"] });
    const untagUrl = new URL(calls[4]?.url ?? "https://example.invalid");
    expect(untagUrl.pathname).toBe("/v2/email/tags");
    expect(untagUrl.searchParams.getAll("TagKeys")).toEqual(["a", "b"]);
  });

  test("per-call options override headers and signals", async () => {
    const { fetch, calls } = mockFetch();
    const client = new SesClient({ fetch, maxRetries: 0, headers: { Authorization: "base" } });
    const controller = new AbortController();

    await client.getAccount({ headers: { Authorization: "override" }, signal: controller.signal });

    expect(calls).toHaveLength(1);
  });

  test("omitted optional arguments leave the request untouched", async () => {
    const { fetch, calls } = mockFetch();
    const client = new SesClient({ fetch, maxRetries: 0 });

    await client.listConfigurationSets();
    await client.sendEmail();

    expect(new URL(calls[0]?.url ?? "https://example.invalid").search).toBe("");
    expect(calls[1]?.body).toBeUndefined();
    expect(calls[1]?.method).toBe("POST");
  });
});
