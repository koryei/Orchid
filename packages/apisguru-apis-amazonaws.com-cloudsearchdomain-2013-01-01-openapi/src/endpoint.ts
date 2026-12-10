/** Splits an endpoint template such as `/p#a=1&b` into its path and parameter names. */
export function splitEndpointPath(path: string): { pathname: string; params: string[] } {
  const hashAt = path.indexOf("#");
  if (hashAt < 0) {
    return { pathname: path, params: [] };
  }
  return {
    pathname: path.slice(0, hashAt),
    params: path
      .slice(hashAt + 1)
      .split("&")
      .map((entry) => entry.split("=")[0] ?? "")
      .filter((entry) => entry.length > 0),
  };
}
