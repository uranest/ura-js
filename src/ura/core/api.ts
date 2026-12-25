export class ApiErr extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

type ApiConfig = {
  base?: string | (() => string);
  credentials?: RequestCredentials;
};

const config: ApiConfig = {
  base: "",
  credentials: "include",
};

export function setApi(next: ApiConfig) {
  if ("base" in next) config.base = next.base;
  if (next.credentials) config.credentials = next.credentials;
}

function baseUrl() {
  const base = typeof config.base === "function" ? config.base() : config.base;
  return base || "";
}

function urlOf(path: string) {
  if (/^https?:\/\//.test(path)) return path;
  return `${baseUrl()}${path}`;
}

async function read<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let doc: any = null;
  if (text) {
    try {
      doc = JSON.parse(text);
    } catch {
      doc = null;
    }
  }
  if (!res.ok) {
    const detail = doc && typeof doc.detail === "string" ? doc.detail : "The request failed.";
    throw new ApiErr(res.status, detail);
  }
  if (doc != null) return doc as T;
  return text as T;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(urlOf(path), {
      method,
      credentials: config.credentials,
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: body == null ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiErr(0, "The server did not respond.");
  }
  return read<T>(res);
}

async function upload<T>(path: string, body: FormData): Promise<T> {
  let res: Response;
  try {
    res = await fetch(urlOf(path), {
      method: "POST",
      credentials: config.credentials,
      headers: {
        "X-Requested-With": "XMLHttpRequest",
      },
      body,
    });
  } catch {
    throw new ApiErr(0, "The server did not respond.");
  }
  return read<T>(res);
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  del: <T>(path: string) => request<T>("DELETE", path),
  upload: <T>(path: string, body: FormData) => upload<T>(path, body),
};
