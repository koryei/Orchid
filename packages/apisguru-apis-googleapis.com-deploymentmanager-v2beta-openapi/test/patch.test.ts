import { describe, expect, test } from "bun:test";
import { createClient, type FetchLike } from "../src/client.js";

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly body: string | undefined;
}

function recorder(): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetch: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ name: "operations/op-1", status: "PENDING" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetch, calls };
}

const BASE = "https://deploymentmanager.test";
const ROOT = "/deploymentmanager/v2beta/projects/p1/global";

describe("PATCH and PUT operations", () => {
  test("patches a type provider with a JSON body", async () => {
    const { fetch, calls } = recorder();
    const client = createClient({ baseUrl: BASE, fetch });
    const operation = await client.typeProvidersPatch("p1", "tp1", { name: "tp1", descriptorUrl: "https://x" });
    expect(operation).toEqual({ name: "operations/op-1", status: "PENDING" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROOT}/typeProviders/tp1`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "tp1", descriptorUrl: "https://x" });
  });

  test("updates a type provider with PUT and no body when omitted", async () => {
    const { fetch, calls } = recorder();
    const client = createClient({ baseUrl: BASE, fetch });
    await client.typeProvidersUpdate("p1", "tp1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROOT}/typeProviders/tp1`);
  });

  test("passes patch-specific policies as query parameters", async () => {
    const { fetch, calls } = recorder();
    const client = createClient({ baseUrl: BASE, fetch });
    await client.deploymentsPatch("p1", "d1", { name: "d1" }, {
      createPolicy: "ACQUIRE",
      deletePolicy: "ABANDON",
      preview: false,
      fields: "name",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ROOT}/deployments/d1`);
    expect(url.searchParams.get("createPolicy")).toBe("ACQUIRE");
    expect(url.searchParams.get("deletePolicy")).toBe("ABANDON");
    expect(url.searchParams.get("preview")).toBe("false");
    expect(url.searchParams.get("fields")).toBe("name");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("sends cancelPreview and stop request bodies as POST", async () => {
    const { fetch, calls } = recorder();
    const client = createClient({ baseUrl: BASE, fetch });
    await client.deploymentsCancelPreview("p1", "d1", { fingerprint: "abc" });
    await client.deploymentsStop("p1", "d1", { fingerprint: "abc" });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROOT}/deployments/d1/cancelPreview`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ROOT}/deployments/d1/stop`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ fingerprint: "abc" });
  });

  test("applies a partial-response field selector to a plain GET", async () => {
    const { fetch, calls } = recorder();
    const client = createClient({ baseUrl: BASE, fetch });
    await client.operationsList("p1", { fields: "operations(name,status)", prettyPrint: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("fields")).toBe("operations(name,status)");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });
});
