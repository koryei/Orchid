/**
 * Path-expansion fixtures for the Cloud Run Admin API test suites.
 *
 * Google API resource names are slash-separated, so these cases pin down both
 * the preserved separators and the rejected inputs that would otherwise let a
 * caller escape or reshape the request path.
 */

/** A successful expansion case: template, values and the expected path. */
export interface ExpandCase {
  readonly title: string;
  readonly template: string;
  readonly values: Record<string, string>;
  readonly expected: string;
}

/** Expansions that must succeed. */
export const EXPAND_PATH_CASES: readonly ExpandCase[] = [
  {
    title: "keeps the slash-separated job resource name",
    template: "/apis/run.googleapis.com/v1alpha1/{name}",
    values: { name: "namespaces/p/jobs/n" },
    expected: "/apis/run.googleapis.com/v1alpha1/namespaces/p/jobs/n",
  },
  {
    title: "encodes each segment but not the separators",
    template: "/apis/run.googleapis.com/v1alpha1/{parent}/jobs",
    values: { parent: "namespaces/a b" },
    expected: "/apis/run.googleapis.com/v1alpha1/namespaces/a%20b/jobs",
  },
];

/** Values that must be rejected, with the message they must produce. */
export const UNSAFE_PATH_VALUES: ReadonlyArray<readonly [string, RegExp]> = [
  ["a/../b", /Unsafe path parameter/],
  ["a//b", /Unsafe path parameter/],
  ["a\r\nHost: evil", /Unsafe path parameter/],
  ["a\\b", /Unsafe path parameter/],
];
