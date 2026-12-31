export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`API が ${status} を返しました`);
    this.status = status;
  }
}

export async function requestApi<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) throw new ApiError(response.status);
  return (await response.json()) as T;
}

export function postJson<T>(path: string, body: object): Promise<T> {
  return requestApi<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
