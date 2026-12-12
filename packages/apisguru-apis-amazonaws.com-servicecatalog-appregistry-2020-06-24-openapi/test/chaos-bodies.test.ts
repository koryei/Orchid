import { describe, expect, test } from "bun:test";
import { AppRegistryClient } from "../src/client";
import { empty, mockFetch, raw } from "./chaos-helpers";

describe("chaos: response shapes that are not objects", () => {
  test("a truncated JSON body comes back verbatim as text", async () => {
    const { fetch } = mockFetch(() => raw('{"applications": [', 200));
    const client = new AppRegistryClient({ fetch });

    const result: unknown = await client.listApplications();

    expect(typeof result).toBe("string");
    expect(result).toBe('{"applications": [');
  });

  test("a whitespace-only body comes back verbatim as text", async () => {
    const { fetch } = mockFetch(() => raw("   ", 200));
    const client = new AppRegistryClient({ fetch });

    const result: unknown = await client.getConfiguration();

    expect(result).toBe("   ");
  });

  test("a JSON null body is preserved as null", async () => {
    const { fetch } = mockFetch(() => raw("null", 200));
    const client = new AppRegistryClient({ fetch });

    expect(await client.getConfiguration()).toBeNull();
  });

  test("a 204 empty body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const client = new AppRegistryClient({ fetch });

    expect(await client.deleteApplication({ application: "app" })).toBeUndefined();
  });

  test("a 200 with an empty body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => empty(200));
    const client = new AppRegistryClient({ fetch });

    expect(await client.getConfiguration()).toBeUndefined();
  });
});
