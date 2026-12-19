export interface ApiUser {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: "citizen" | "administrator" | string;
  permissions: string[];
  city_code: string;
  assigned_zone: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ApiTokenResponse {
  access_token: string;
  token_type: string;
  expires_in_minutes: number;
  user: ApiUser;
}

export interface ApiCategory {
  id: string;
  slug: string;
  name_en: string;
  name_bn: string | null;
  description: string | null;
  default_sla_hours: number;
  is_active: boolean;
  created_at: string;
}

export interface ApiUploadedImage {
  id: string;
  original_filename: string;
  storage_key: string;
  mime_type: string;
  file_size_bytes: number;
  width_px: number | null;
  height_px: number | null;
  created_at: string;
}

export interface ApiAIDetection {
  id: string;
  issue_id: string;
  image_id: string | null;
  model_name: string;
  model_version: string;
  inference_status: string;
  predicted_category: string;
  confidence_score: number;
  confidence_tier: string;
  suggested_severity: "low" | "medium" | "high" | "critical";
  severity_breakdown: Record<string, unknown> | null;
  bounding_boxes: Array<Record<string, unknown>> | null;
  error_message: string | null;
  inference_ms: number | null;
  review_decision: string | null;
  created_at: string;
}

export interface ApiStatusHistory {
  id: string;
  from_status: string | null;
  to_status:
    | "submitted"
    | "under_review"
    | "verified"
    | "in_progress"
    | "resolved"
    | "rejected"
    | "duplicate";
  reason: string | null;
  changed_by_id: string;
  created_at: string;
}

export interface ApiIssue {
  id: string;
  tracking_code: string;
  reporter_id: string;
  category_id: string;
  category_slug: string | null;
  category_name: string | null;
  city_code: string;
  zone: string | null;
  ward: string | null;
  title: string;
  description: string;
  address_text: string | null;
  image_reference: string | null;
  latitude: number;
  longitude: number;
  ai_confidence_score: number | null;
  ai_predicted_category: string | null;
  severity_level: "low" | "medium" | "high" | "critical";
  verification_status: "unverified" | "pending_review" | "verified" | "rejected";
  complaint_status:
    | "submitted"
    | "under_review"
    | "verified"
    | "in_progress"
    | "resolved"
    | "rejected"
    | "duplicate";
  status_reason: string | null;
  duplicate_of_issue_id: string | null;
  created_at: string;
  updated_at: string;
  images: ApiUploadedImage[];
  ai_results: ApiAIDetection[];
  status_history: ApiStatusHistory[];
}

export interface ApiPaginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiNotification {
  id: string;
  user_id: string;
  issue_id: string | null;
  notification_type: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
).replace(/\/$/, "");

const TOKEN_STORAGE_KEY = "civiclens_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(message: string, status: number, code = "API_ERROR", details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  try {
    const body = await res.json();
    if (body?.error?.message) {
      return new ApiError(
        body.error.message,
        res.status,
        body.error.code || "API_ERROR",
        body.error.details
      );
    }
    if (typeof body?.detail === "string") {
      return new ApiError(body.detail, res.status);
    }
  } catch {
    // Non-JSON response fallback
  }
  return new ApiError(`Request failed with status ${res.status}.`, res.status);
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      `Unable to reach the CivicLens backend at ${API_BASE_URL}. Ensure the FastAPI server is running.`,
      0,
      "NETWORK_ERROR"
    );
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export async function fetchProtectedImageBlobUrl(
  issueId: string,
  imageId: string
): Promise<string> {
  const token = getStoredToken();
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_BASE_URL}/issues/${issueId}/images/${imageId}`, {
    headers,
    credentials: "include",
  });
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function uploadIssueImageWithProgress(
  issueId: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<ApiUploadedImage> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/issues/${issueId}/images`, true);
    xhr.withCredentials = true;

    const token = getStoredToken();
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve(body as ApiUploadedImage);
          return;
        }
        reject(
          new ApiError(
            body?.error?.message || `Upload failed with status ${xhr.status}.`,
            xhr.status,
            body?.error?.code || "UPLOAD_FAILED",
            body?.error?.details
          )
        );
      } catch {
        reject(new ApiError(`Upload failed with status ${xhr.status}.`, xhr.status));
      }
    };

    xhr.onerror = () => {
      reject(
        new ApiError(
          `Network error while uploading photo to ${API_BASE_URL}.`,
          0,
          "NETWORK_ERROR"
        )
      );
    };

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  });
}
