export type FacilityType = "hospital" | "ambulance" | "police";

export type SeverityLevel = "Low" | "Moderate" | "High" | "Critical";

export type DeliveryState = "Sent" | "Delivered" | "Ringing" | "Answered" | "Pending" | "Failed";

export type AgencyDispatch = {
  sms: DeliveryState;
  call: DeliveryState;
  facilityName: string;
  phone: string;
  updatedAt: string;
};

export type DispatchStatusSummary = {
  overall: "Dispatched" | "Pending" | "Acknowledged" | "Resolved";
  ambulance: AgencyDispatch;
  hospital: AgencyDispatch;
  police: AgencyDispatch;
};

export type ValidationChecks = {
  thresholdCheck: {
    passed: boolean;
    label: string;
    detail: string;
  };
  duplicateCheck: {
    passed: boolean;
    label: string;
    detail: string;
  };
  temporalVerification: {
    passed: boolean;
    label: string;
    detail: string;
  };
};

export type AccidentRecord = {
  id: string;
  cameraId: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  confidence: number; // 0..100 percentage
  severityInPercentage: number; // backward compat with backend
  severity: SeverityLevel | string;
  date: string;
  image_url?: string;
  video_url?: string;
  dispatchStatus: DispatchStatusSummary;
  validation: ValidationChecks;
  isDemo?: boolean;
};

export type CameraNode = {
  id: string;
  name: string;
  code: string;
  zone: string;
  address: string;
  latitude: number;
  longitude: number;
  status: "Online" | "Degraded" | "Offline";
  fps: number;
  streamUrl: string;
  lastHeartbeat: string;
};

export type EmergencyFacility = {
  id: string;
  name: string;
  type: FacilityType;
  phone: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  available: boolean;
  capacityNote: string;
};

export type DispatchLog = {
  id: string;
  accidentId: string;
  agency: FacilityType;
  facilityName: string;
  channel: "SMS" | "Automated Call";
  status: DeliveryState;
  recipient: string;
  timestamp: string;
  latencyMs: number;
  webhookId: string;
};

export type RouteResult = {
  facility: EmergencyFacility;
  coordinates: [number, number][]; // [lat, lon] pairs for Leaflet Polyline
  distanceKm: number;
  durationMin: number;
  isEstimated: boolean;
};

export type NearestFacilities = {
  ambulance: EmergencyFacility | null;
  hospital: EmergencyFacility | null;
  police: EmergencyFacility | null;
};
