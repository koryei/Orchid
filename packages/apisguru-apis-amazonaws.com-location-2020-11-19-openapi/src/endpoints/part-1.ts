import type { EndpointRow } from "./types.js";

export const PART_1: readonly EndpointRow[] = [
  ["POST", "/tracking/v0/trackers/{TrackerName}/consumers", "AssociateTrackerConsumer"],
  ["POST", "/tracking/v0/trackers/{TrackerName}/delete-positions", "BatchDeleteDevicePositionHistory"],
  ["POST", "/geofencing/v0/collections/{CollectionName}/delete-geofences", "BatchDeleteGeofence"],
  ["POST", "/geofencing/v0/collections/{CollectionName}/positions", "BatchEvaluateGeofences"],
  ["POST", "/tracking/v0/trackers/{TrackerName}/get-positions", "BatchGetDevicePosition"],
  ["POST", "/geofencing/v0/collections/{CollectionName}/put-geofences", "BatchPutGeofence"],
  ["POST", "/tracking/v0/trackers/{TrackerName}/positions", "BatchUpdateDevicePosition"],
  ["POST", "/routes/v0/calculators/{CalculatorName}/calculate/route", "CalculateRoute"],
  ["POST", "/routes/v0/calculators/{CalculatorName}/calculate/route-matrix", "CalculateRouteMatrix"],
  ["POST", "/geofencing/v0/collections", "CreateGeofenceCollection"],
  ["POST", "/metadata/v0/keys", "CreateKey"],
  ["POST", "/maps/v0/maps", "CreateMap"],
  ["POST", "/places/v0/indexes", "CreatePlaceIndex"],
  ["POST", "/routes/v0/calculators", "CreateRouteCalculator"],
  ["POST", "/tracking/v0/trackers", "CreateTracker"],
  ["DELETE", "/geofencing/v0/collections/{CollectionName}", "DeleteGeofenceCollection"],
  ["GET", "/geofencing/v0/collections/{CollectionName}", "DescribeGeofenceCollection"],
  ["PATCH", "/geofencing/v0/collections/{CollectionName}", "UpdateGeofenceCollection"],
  ["DELETE", "/metadata/v0/keys/{KeyName}", "DeleteKey"],
  ["GET", "/metadata/v0/keys/{KeyName}", "DescribeKey"],
];
