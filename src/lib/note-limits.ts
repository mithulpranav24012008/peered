/**
 * Limits for voice notes, shared by the server and the recorder in the browser (no server code here).
 * The host refuses requests over 4.5 MB; 5 minutes at 64 kbit/s is about 2.4 MB.
 */
export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
export const AUDIO_BITS_PER_SECOND = 64_000;
