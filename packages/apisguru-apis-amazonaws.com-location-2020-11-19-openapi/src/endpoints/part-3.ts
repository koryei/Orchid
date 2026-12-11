import type { EndpointRow } from "./types.js";

export const PART_3: readonly EndpointRow[] = [
  ["GET", "/maps/v0/maps/{MapName}/style-descriptor", "GetMapStyleDescriptor"],
  ["GET", "/maps/v0/maps/{MapName}/tiles/{Z}/{X}/{Y}", "GetMapTile"],
  ["GET", "/places/v0/indexes/{IndexName}/places/{PlaceId}", "GetPlace"],
  ["POST", "/tracking/v0/trackers/{TrackerName}/list-positions", "ListDevicePositions"],
  ["POST", "/geofencing/v0/list-collections", "ListGeofenceCollections"],
  ["POST", "/geofencing/v0/collections/{CollectionName}/list-geofences", "ListGeofences"],
  ["POST", "/metadata/v0/list-keys", "ListKeys"],
  ["POST", "/maps/v0/list-maps", "ListMaps"],
  ["POST", "/places/v0/list-indexes", "ListPlaceIndexes"],
  ["POST", "/routes/v0/list-calculators", "ListRouteCalculators"],
  ["GET", "/tags/{ResourceArn}", "ListTagsForResource"],
  ["POST", "/tags/{ResourceArn}", "TagResource"],
  ["POST", "/tracking/v0/trackers/{TrackerName}/list-consumers", "ListTrackerConsumers"],
  ["POST", "/tracking/v0/list-trackers", "ListTrackers"],
  ["POST", "/places/v0/indexes/{IndexName}/search/position", "SearchPlaceIndexForPosition"],
  ["POST", "/places/v0/indexes/{IndexName}/search/suggestions", "SearchPlaceIndexForSuggestions"],
  ["POST", "/places/v0/indexes/{IndexName}/search/text", "SearchPlaceIndexForText"],
  ["DELETE", "/tags/{ResourceArn}#tagKeys", "UntagResource"],
];
