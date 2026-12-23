/* Same-origin typed API client for Bakalytics Flask backend (/api/v1 via Next.js rewrites). */

export interface ApiEnvelope<T> {
  ok: true;
  data: T;
  request_id: string;
  warnings: Array<{ code?: string; field?: string; message?: string; transaction_id?: string } | string>;
}

export interface ApiErrorEnvelope {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  request_id: string;
}

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: Record<string, unknown>;

  constructor(message: string, code: string, status: number, details?: Record<string, unknown>) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function apiGet<T>(path: string): Promise<ApiEnvelope<T>> {
  const res = await fetch(`/api/v1${path}`, { cache: "no-store" });
  const json = (await res.json()) as ApiEnvelope<T> | ApiErrorEnvelope;
  if (!res.ok || !json.ok) {
    const err = (json as ApiErrorEnvelope).error;
    throw new ApiClientError(
      err?.message || "Permintaan gagal diproses.",
      err?.code || `HTTP_${res.status}`,
      res.status,
      err?.details
    );
  }
  return json;
}

export async function apiPostJson<T>(path: string, body: unknown): Promise<ApiEnvelope<T>> {
  const res = await fetch(`/api/v1${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as ApiEnvelope<T> | ApiErrorEnvelope;
  if (!res.ok || !json.ok) {
    const err = (json as ApiErrorEnvelope).error;
    throw new ApiClientError(
      err?.message || "Permintaan gagal diproses.",
      err?.code || `HTTP_${res.status}`,
      res.status,
      err?.details
    );
  }
  return json;
}

export async function apiPostForm<T>(path: string, formData: FormData): Promise<ApiEnvelope<T>> {
  const res = await fetch(`/api/v1${path}`, {
    method: "POST",
    body: formData,
  });
  const json = (await res.json()) as ApiEnvelope<T> | ApiErrorEnvelope;
  if (!res.ok || !json.ok) {
    const err = (json as ApiErrorEnvelope).error;
    throw new ApiClientError(
      err?.message || "Unggahan gagal diproses.",
      err?.code || `HTTP_${res.status}`,
      res.status,
      err?.details
    );
  }
  return json;
}

export async function downloadExport(
  kind: "clustering" | "association" | "rules" | "bundles",
  format: "csv" | "xlsx",
  rows: Record<string, unknown>[],
  columns?: string[]
): Promise<void> {
  const res = await fetch(`/api/v1/exports/${kind}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ format, rows, columns }),
  });
  if (!res.ok) {
    throw new ApiClientError("Gagal mengekspor file hasil.", "EXPORT_ERROR", res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `bakalytics_${kind}_export.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
