/** Caller-facing query names and the OData wire names the API expects. */
export const AZURE_QUERY_WIRE: Readonly<Record<string, string>> = {
  filter: "$filter",
  top: "$top",
  expand: "$expand",
};
