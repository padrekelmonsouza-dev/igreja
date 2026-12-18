export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = path.startsWith("/api") ? path : `/api/${path.replace(/^\/+/, "")}`;
  const headers = new Headers(options.headers || {});
  if (options.body && typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error || `Erro na requisição (${res.status})`, res.status);
  }
  return data as T;
}

export async function apiUploadFile(
  endpoint: string,
  file: File,
): Promise<{ url?: string }> {
  const form = new FormData();
  form.append("file", file);

  const url = endpoint.startsWith("/api") ? endpoint : `/api/${endpoint.replace(/^\/+/, "")}`;
  const res = await fetch(url, {
    method: "POST",
    body: form,
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error || "Falha ao enviar arquivo.", res.status);
  }
  return data;
}
