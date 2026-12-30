/** A same-site path to go to after sign-in; anything else falls back to the workspace (so do the sign-in pages, which would loop). */
export function safeNext(next: string | null | undefined): string {
  return next && /^\/(?![/\\])[\w\-/.?=&%#]*$/.test(next) && !/^\/(welcome|sign-in)(?![\w-])/.test(next) ? next : "/";
}
