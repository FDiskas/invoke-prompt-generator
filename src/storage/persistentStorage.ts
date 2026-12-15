/**
 * Asks the browser not to evict this site's IndexedDB under storage pressure. Films live only there,
 * so eviction would lose them. Browsers may say no; installed PWAs are usually granted.
 */
export async function requestPersistentStorage(): Promise<void> {
  if (!navigator.storage?.persist || (await navigator.storage.persisted())) {
    return;
  }
  await navigator.storage.persist();
}
