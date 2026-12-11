export interface EndpointRow {
  readonly method: "GET" | "POST";
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
}

export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  {
    method: "GET",
    path: "/rcra_rest_services.get_download",
    operationId: "getDownload",
    summary: "Download facility results as CSV or GeoJSON for a query id.",
  },
  {
    method: "POST",
    path: "/rcra_rest_services.get_download",
    operationId: "postDownload",
    summary: "Download facility results as CSV or GeoJSON for a query id (form body).",
  },
  {
    method: "GET",
    path: "/rcra_rest_services.get_facilities",
    operationId: "getFacilities",
    summary: "Validate search parameters and return summary statistics plus a query id.",
  },
  {
    method: "POST",
    path: "/rcra_rest_services.get_facilities",
    operationId: "postFacilities",
    summary: "Validate search parameters and return summary statistics plus a query id (form body).",
  },
  {
    method: "GET",
    path: "/rcra_rest_services.get_facility_info",
    operationId: "getFacilityInfo",
    summary: "Return an array of facilities or clusters matching the search criteria.",
  },
  {
    method: "POST",
    path: "/rcra_rest_services.get_facility_info",
    operationId: "postFacilityInfo",
    summary: "Return an array of facilities or clusters matching the search criteria (form body).",
  },
  {
    method: "GET",
    path: "/rcra_rest_services.get_geojson",
    operationId: "getGeojson",
    summary: "Return GeoJSON of the facilities found for a query id.",
  },
  {
    method: "POST",
    path: "/rcra_rest_services.get_geojson",
    operationId: "postGeojson",
    summary: "Return GeoJSON of the facilities found for a query id (form body).",
  },
  {
    method: "GET",
    path: "/rcra_rest_services.get_info_clusters",
    operationId: "getInfoClusters",
    summary: "Download cluster facility information as CSV or GeoJSON for a clustered query id.",
  },
  {
    method: "POST",
    path: "/rcra_rest_services.get_info_clusters",
    operationId: "postInfoClusters",
    summary: "Download cluster facility information as CSV or GeoJSON for a clustered query id (form body).",
  },
  {
    method: "GET",
    path: "/rcra_rest_services.get_map",
    operationId: "getMap",
    summary: "Return clustered and individual facility map coordinates for a query id.",
  },
  {
    method: "POST",
    path: "/rcra_rest_services.get_map",
    operationId: "postMap",
    summary: "Return clustered and individual facility map coordinates for a query id (form body).",
  },
  {
    method: "GET",
    path: "/rcra_rest_services.get_qid",
    operationId: "getQid",
    summary: "Paginate, sort and select columns of the facilities for a query id.",
  },
  {
    method: "POST",
    path: "/rcra_rest_services.get_qid",
    operationId: "postQid",
    summary: "Paginate, sort and select columns of the facilities for a query id (form body).",
  },
  {
    method: "GET",
    path: "/rcra_rest_services.metadata",
    operationId: "getMetadata",
    summary: "Return the JSON object names and column ids usable with the qcolumns parameter.",
  },
  {
    method: "POST",
    path: "/rcra_rest_services.metadata",
    operationId: "postMetadata",
    summary: "Return the JSON object names and column ids usable with the qcolumns parameter (form body).",
  },
];
