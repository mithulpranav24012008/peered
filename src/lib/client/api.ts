"use client";

/** fetch for our own API (the session travels in its cookie). */
export function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  return fetch(input, init);
}
