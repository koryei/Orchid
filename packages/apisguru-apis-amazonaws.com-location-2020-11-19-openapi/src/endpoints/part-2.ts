import type { EndpointRow } from "./types.js";

export const PART_2: readonly EndpointRow[] = [
  ["PATCH", "/metadata/v0/keys/{KeyName}", "UpdateKey"],
  ["DELETE", "/maps/v0/maps/{MapName}", "DeleteMap"],
  ["GET", "/maps/v0/maps/{MapName}", "DescribeMap"],
  ["PATCH", "/maps/v0/maps/{MapName}", "UpdateMap"],
  ["DELETE", "/places/v0/indexes/{IndexName}", "DeletePlaceIndex"],
  ["GET", "/places/v0/indexes/{IndexName}", "DescribePlaceIndex"],
  ["PATCH", "/places/v0/indexes/{IndexName}", "UpdatePlaceIndex"],
  ["DELETE", "/routes/v0/calculators/{CalculatorName}", "DeleteRouteCalculator"],
  ["GET", "/routes/v0/calculators/{CalculatorName}", "DescribeRouteCalculator"],
  ["PATCH", "/routes/v0/calculators/{CalculatorName}", "UpdateRouteCalculator"],
  ["DELETE", "/tracking/v0/trackers/{TrackerName}", "DeleteTracker"],
  ["GET", "/tracking/v0/trackers/{TrackerName}", "DescribeTracker"],
  ["PATCH", "/tracking/v0/trackers/{TrackerName}", "UpdateTracker"],
  ["DELETE", "/tracking/v0/trackers/{TrackerName}/consumers/{ConsumerArn}", "DisassociateTrackerConsumer"],
  ["GET", "/tracking/v0/trackers/{TrackerName}/devices/{DeviceId}/positions/latest", "GetDevicePosition"],
  ["POST", "/tracking/v0/trackers/{TrackerName}/devices/{DeviceId}/list-positions", "GetDevicePositionHistory"],
  ["GET", "/geofencing/v0/collections/{CollectionName}/geofences/{GeofenceId}", "GetGeofence"],
  ["PUT", "/geofencing/v0/collections/{CollectionName}/geofences/{GeofenceId}", "PutGeofence"],
  ["GET", "/maps/v0/maps/{MapName}/glyphs/{FontStack}/{FontUnicodeRange}", "GetMapGlyphs"],
  ["GET", "/maps/v0/maps/{MapName}/sprites/{FileName}", "GetMapSprites"],
];
