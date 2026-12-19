export type IssueCategorySlug =
  | "pothole"
  | "garbage"
  | "waterlogging"
  | "streetlight"
  | "traffic";

export type IssueStatus =
  | "submitted"
  | "under_review"
  | "verified"
  | "in_progress"
  | "resolved"
  | "rejected"
  | "duplicate";

export type IssueSeverity = "low" | "medium" | "high" | "critical";

export type UserRole = "citizen" | "ward_officer" | "city_admin" | "super_admin";

export interface IssueCategory {
  id: string;
  slug: IssueCategorySlug;
  nameEn: string;
  nameBn: string;
  description: string;
  defaultSlaHours: number;
  activeIssues: number;
  isActive: boolean;
  accentColor: string;
}

export interface BoundingBox {
  id: string;
  label: string;
  confidence: number;
  x: number; // percentage 0-100
  y: number;
  width: number;
  height: number;
}

export interface AIDetectionResult {
  id: string;
  issueId: string;
  trackingCode: string;
  modelVersion: string;
  predictedCategory: IssueCategorySlug;
  predictedLabel: string;
  confidence: number;
  suggestedSeverity: IssueSeverity;
  inferenceMs: number;
  status: "auto_verified" | "needs_review" | "confirmed" | "overridden";
  detectedAt: string;
  locationLabel: string;
  ward: string;
  coordinates: { lat: number; lng: number };
  boundingBoxes: BoundingBox[];
  notes: string;
  duplicateCandidateCode?: string;
  duplicateDistanceMeters?: number;
}

export interface IssueTimelineEvent {
  id: string;
  status: IssueStatus;
  title: string;
  note: string;
  actor: string;
  timestamp: string;
}

export interface CivicIssue {
  id: string;
  trackingCode: string;
  title: string;
  description: string;
  category: IssueCategorySlug;
  status: IssueStatus;
  severity: IssueSeverity;
  city: string;
  zone: string;
  ward: string;
  address: string;
  coordinates: { lat: number; lng: number };
  reporterName: string;
  reporterId: string;
  createdAt: string;
  updatedAt: string;
  upvotes: number;
  aiConfidence?: number;
  duplicateOf?: string;
  timeline: IssueTimelineEvent[];
  detectionId?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: "status_update" | "ai_flag" | "duplicate" | "system";
  issueId?: string;
  trackingCode?: string;
  timestamp: string;
  isRead: boolean;
}

export interface PlatformUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  assignedZone: string;
  status: "active" | "suspended";
  reportsCount: number;
  joinedAt: string;
  lastActive: string;
}
