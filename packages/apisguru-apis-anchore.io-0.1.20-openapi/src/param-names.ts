/**
 * `{name}` placeholder scanning shared by the client, the MCP server and the
 * route table.
 *
 * A single left-to-right scan instead of a backtracking regex, so a hostile
 * path template full of unbalanced braces stays O(n).
 */

/** `{name}` placeholders of a path template, in order of appearance. */
export function pathParamsOf(path: string): string[] {
  const names: string[] = [];
  let index = 0;
  while (index < path.length) {
    const open = path.indexOf("{", index);
    if (open < 0) break;
    const close = path.indexOf("}", open + 1);
    if (close < 0) break;
    names.push(path.slice(open + 1, close));
    index = close + 1;
  }
  return names;
}
