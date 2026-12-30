"use client";

import { pick } from "../ui-text";

/** fetch for our own API (the session travels in its cookie). */
export function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  return fetch(input, init);
}

/**
 * What to tell the teacher when a request fails, in their language. The server's own messages are in English and are
 * used only for a problem with what was typed or chosen, in the English interface.
 */
export function failureText(lang: string, status: number | null, data?: { error?: string; message?: string } | null): string {
  const L = (en: string, hi: string) => pick(lang, en, hi);
  if (status === null) return L("Could not reach the server. Check your internet connection and try again.", "सर्वर से संपर्क नहीं हो सका। इंटरनेट जाँचें और फिर से कोशिश करें।");
  if (status === 401) return L("You have been signed out. Sign in again to continue.", "आप साइन आउट हो गए हैं। जारी रखने के लिए फिर से साइन इन करें।");
  if (status === 429) return L("Too many requests in a short time. Wait a minute and try again.", "कम समय में बहुत अधिक अनुरोध हुए। एक मिनट रुककर फिर से कोशिश करें।");
  if (data?.error === "quota" || data?.error === "quota_exhausted") return L("Today's free AI limit is used up. Please try again tomorrow.", "आज की मुफ़्त AI सीमा पूरी हो गई है। कृपया कल फिर कोशिश करें।");
  if (status === 503 || status === 504) return L("The AI service is busy right now. Please try again in a minute.", "AI सेवा अभी व्यस्त है। कृपया एक मिनट बाद फिर से कोशिश करें।");
  if (status === 413) return L("That is too large to save.", "यह सहेजने के लिए बहुत बड़ा है।");
  if (lang === "en" && status < 500 && data?.message) return data.message;
  return L("Something went wrong. Please try again.", "कुछ गड़बड़ हुई। फिर से कोशिश करें।");
}
