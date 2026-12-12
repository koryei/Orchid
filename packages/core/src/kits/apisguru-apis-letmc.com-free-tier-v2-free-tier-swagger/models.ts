/**
 * Response models of the LetMC API v2 free tier OpenAPI document.
 */

/** Information about a company. */
export interface CompanyModel {
  CompanyName?: string;
  CompanyRegistration?: string;
  ETag?: string;
  MarketingCompanyName?: string;
  OID?: string;
  ShortName?: string;
}

/** A property area. */
export interface AreaModel {
  Branch?: string;
  ETag?: string;
  Name?: string;
  OID?: string;
  ShowOnSites?: boolean;
}

/** A single branch of a client. */
export interface BranchModel {
  Address1?: string;
  Address2?: string;
  Address3?: string;
  Address4?: string;
  CompanyName?: string;
  County?: string;
  EMailAddress?: string;
  ETag?: string;
  FaxPhone?: string;
  LandPhone?: string;
  Name?: string;
  OID?: string;
  Postcode?: string;
  WebAddress?: string;
}

/** A single property county. */
export interface CountyModel {
  ETag?: string;
  Name?: string;
  OID?: string;
}

/** A diary allocation. */
export interface DiaryAllocationModel {
  AppointmentType?: string;
  ETag?: string;
  End?: string;
  OID?: string;
  Staff?: string;
  Start?: string;
}

/** A single diary appointment. */
export interface DiaryAppointmentModel {
  AppointmentType?: string;
  Cancelled?: boolean;
  Comment?: string;
  CreatedAt?: string;
  CreatedBy?: string;
  ETag?: string;
  End?: string;
  OID?: string;
  RemindAt?: string;
  RemindBefore?: string;
  Staff?: string;
  Start?: string;
  Subject?: string;
}

/** A diary appointment type. */
export interface DiaryAppointmentTypeModel {
  ETag?: string;
  Name?: string;
  OID?: string;
  SystemType?: string;
}

/** A photo linked to a property structure. */
export interface PhotoModel {
  ETag?: string;
  FileName?: string;
  InspectionItem?: string;
  InterimInspection?: string;
  InventoryItem?: string;
  Name?: string;
  OID?: string;
  PhotoNumber?: number;
  PhotoType?: string;
  Property?: string;
  Room?: string;
}

/** A single tenancy on a property structure. */
export interface TenancyModel {
  AdvertiseFrom?: string;
  Area?: string;
  BondRequired?: number;
  Branch?: string;
  ETag?: string;
  Furnished?: string;
  GlobalReference?: string;
  IsShareProperty?: boolean;
  IsStudentProperty?: boolean;
  IsTenancyAdvertised?: boolean;
  IsTenancyProposed?: boolean;
  MaximumTenants?: number;
  MinimumTenants?: number;
  OID?: string;
  RentAdvertised?: number;
  RentRecurrence?: number;
  RentSchedule?: string;
  TenancyProperty?: string;
  TenantSystemTypes?: string[];
  TermMaximum?: number;
  TermMinimum?: number;
  TermStart?: string;
  UtilityCouncilTax?: string;
  UtilityElectricity?: string;
  UtilityGas?: string;
  UtilityTelephone?: string;
  UtilityWater?: string;
}

/** A block, property or room. */
export interface PropertyModel {
  Area?: string;
  Branch?: string;
  Description?: string;
  ETag?: string;
  FullAddress?: string;
  GlobalReference?: string;
  MainPhoto?: string;
  ManagedByStaff?: string;
  OID?: string;
  PropertySource?: string;
  PropertyType?: string;
  RoomName?: string;
  VideoURL?: string;
}

/** A single room property structure. */
export interface PropertyRoomModel {
  Area?: string;
  Branch?: string;
  Description?: string;
  ETag?: string;
  FullAddress?: string;
  GlobalReference?: string;
  HeightCentimeters?: number;
  HeightMeters?: number;
  LengthCentimeters?: number;
  LengthMeters?: number;
  MainPhoto?: string;
  ManagedByStaff?: string;
  OID?: string;
  PropertySource?: string;
  RoomFloor?: string;
  RoomName?: string;
  WidthCentiMeters?: number;
  WidthMeters?: number;
}

/** A property facility. */
export interface PropertyFacilityModel {
  ETag?: string;
  Name?: string;
  OID?: string;
}

/** A sales feature. */
export interface SalesFeatureModel {
  Comment?: string;
  ETag?: string;
  OID?: string;
  Type?: string;
}

/** A sales feature type. */
export interface SalesFeatureTypeModel {
  ETag?: string;
  Name?: string;
  OID?: string;
}

/** A sales instruction. */
export interface SalesInstructionModel {
  Address1?: string;
  Address2?: string;
  Address3?: string;
  Address4?: string;
  AddressNumber?: string;
  Area?: string;
  Bathrooms?: number;
  BathroomsEnsuite?: number;
  Bedrooms?: number;
  ContractType?: string;
  Country?: string;
  Description?: string;
  DevelopmentOpp?: boolean;
  Directions?: string;
  EPCCurrentEER?: number;
  EPCCurrentEI?: number;
  EPCPotentialEER?: number;
  EPCPotentialEI?: number;
  ETag?: string;
  HasElectricitySupply?: boolean;
  HasGasSupply?: boolean;
  HasWaterMeter?: boolean;
  InvestmentOpp?: boolean;
  Kitchens?: number;
  OID?: string;
  OutsideSpaceBalcony?: boolean;
  OutsideSpaceCommunalGarden?: boolean;
  OutsideSpaceConservatory?: boolean;
  OutsideSpaceGarden?: boolean;
  OutsideSpaceLargeGarden?: boolean;
  OutsideSpacePatio?: boolean;
  OutsideSpaceRoofTerrace?: boolean;
  OutsideSpaceSouthFacingGarden?: boolean;
  ParkingAllocated?: boolean;
  ParkingCarport?: boolean;
  ParkingDoubleGarage?: boolean;
  ParkingGarage?: boolean;
  ParkingOffRoad?: boolean;
  ParkingOnRoad?: boolean;
  ParkingPermit?: boolean;
  ParkingSecureGated?: boolean;
  ParkingTripleGarage?: boolean;
  Postcode?: string;
  Price?: number;
  PropertyOwnableType?: string;
  ReceptionRooms?: number;
  State?: string;
  Tenure?: string;
  VideoURL?: string;
}

/** A member of staff. */
export interface ApplicationStaffModel {
  ETag?: string;
  Forename?: string;
  GlobalReference?: string;
  IsEnabled?: boolean;
  ManagedBy?: string;
  Middlename?: string;
  OID?: string;
  Surname?: string;
  Title?: string;
}
