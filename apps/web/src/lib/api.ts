// API（apps/api）とのやり取り。Web と API は同じドメインなので、Cookie は自動で付く

// apps/api の MeResponse と同じ形にする
export type Me = {
  participantCode: string;
  role: "participant" | "researcher";
  hasConsented: boolean;
};

// apps/api の ErrorResponse と同じ形
type ErrorResponse = { code: string; message: string };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers: { accept: "application/json", ...init?.headers },
    });
  } catch {
    // ネットにつながっていないときなど、応答そのものが届かなかった
    throw new ApiError(0, "NETWORK_ERROR", "サーバーにつながりませんでした");
  }

  if (!response.ok) {
    // エラーの本文が JSON でないこともある（中継のエラーなど）ので、読めなければ既定の文にする
    const body = (await response.json().catch(() => null)) as Partial<ErrorResponse> | null;
    throw new ApiError(
      response.status,
      body?.code ?? "UNKNOWN",
      body?.message ?? "サーバーでエラーが起きました",
    );
  }
  return (await response.json()) as T;
}

/** ログインしていなければ null を返す */
export async function fetchMe(): Promise<Me | null> {
  try {
    return await request<Me>("/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export function postConsent(): Promise<Me> {
  return request<Me>("/consent", { method: "POST" });
}
