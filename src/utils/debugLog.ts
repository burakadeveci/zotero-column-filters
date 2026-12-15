/**
 * In-memory event log for development and test builds, read by the tests to
 * explain timing failures. A no-op in production builds.
 */
export function debugLog(message: string): void {
  if (__env__ === "production") return;
  const log = (addon.data.debugLog ??= []);
  log.push(`${Date.now() % 100000} ${message}`);
  if (log.length > 300) log.shift();
}
