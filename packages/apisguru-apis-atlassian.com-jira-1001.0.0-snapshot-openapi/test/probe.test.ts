import { expect, test } from "bun:test";
import { JiraClient } from "../src/client";

test("buildUrl rejects non-http(s) base URLs and keeps hostile paths on the configured origin", () => {
  const fileClient = new JiraClient({ baseUrl: "file:///tmp" });
  expect(() => fileClient.buildUrl("/rest/api/3/myself")).toThrow("Unsupported protocol");

  const client = new JiraClient({ baseUrl: "https://example.atlassian.net" });
  const hostile = client.buildUrl("https://evil.test/rest/api/3/myself");
  expect(hostile.origin).toBe("https://example.atlassian.net");
  expect(hostile.pathname).toBe("/https://evil.test/rest/api/3/myself");
});
