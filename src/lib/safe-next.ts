/** A same-site path to go to after sign-in; anything else falls back to the workspace. */
export function safeNext(next: string | null | undefined): string {
  return next && /^\/(?![/\\])[\w\-/.?=&%#]*$/.test(next) ? next : "/";
}
