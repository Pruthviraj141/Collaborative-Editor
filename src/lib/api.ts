import type { Session } from "@supabase/supabase-js";

export type DocumentRow = {
  id: string;
  title: string;
  owner_id: string;
  archived_at: string | null;
  updated_at: string;
  content_epoch: number;
};
export type DocumentAccess = {
  document: DocumentRow;
  role: "owner" | "editor" | "viewer";
  isGuest?: boolean;
};
export type ShareSettings = {
  enabled: boolean;
  role: "editor" | "viewer";
  url: string | null;
  isLoopback: boolean;
  guestCount: number;
};
export type Api = <T>(path: string, method?: string, body?: unknown) => Promise<T>;

export async function request<T>(
  session: Session,
  path: string,
  method = "GET",
  body?: unknown
): Promise<T> {
  const response = await fetch(`/api/documents${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json"
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const data = (await response.json()) as { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Request failed.");
  return data as T;
}

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

export async function readDocumentAsset(documentId: string, assetId: string, token: string) {
  const response = await fetch(
    `/api/documents/${encodeURIComponent(documentId)}/assets/${encodeURIComponent(assetId)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!response.ok) throw Error("An image could not be loaded. Reopen the document and try again.");
  return response.blob();
}
