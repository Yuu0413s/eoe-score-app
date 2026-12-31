import { queryOptions } from "@tanstack/react-query";
import { ApiError, postJson, requestApi } from "./request.ts";

// apps/api/src/app.ts の MeResponse と同じ形
export type MeResponse = {
  participantCode: string;
  role: "participant" | "researcher";
  hasConsented: boolean;
};

async function fetchMe(): Promise<MeResponse | null> {
  try {
    return await requestApi<MeResponse>("/api/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export const meQuery = queryOptions({ queryKey: ["me"], queryFn: fetchMe });

export const recordConsent = () => postJson<MeResponse>("/api/consent", {});
