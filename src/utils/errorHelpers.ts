/**
 * Detects benign AbortError / DOMException abort / cancelled operation errors
 * across fetch, IndexedDB, FontFace, Service Worker, and Firestore channels.
 */
export function isAbortError(err: unknown): boolean {
  if (!err) return false;
  if (typeof err === 'string') {
    const lower = err.toLowerCase();
    return lower.includes('aborterror') || lower.includes('aborted') || lower.includes('operation was aborted');
  }
  const anyErr = err as any;
  const name = typeof anyErr?.name === 'string' ? anyErr.name : '';
  const message = typeof anyErr?.message === 'string' ? anyErr.message : '';
  const code = anyErr?.code;

  if (name === 'AbortError' || code === 20 || code === 'ABORT_ERR' || code === 'aborted') {
    return true;
  }

  const lowerMsg = message.toLowerCase();
  if (
    lowerMsg.includes('aborterror') ||
    lowerMsg.includes('signal is aborted') ||
    lowerMsg.includes('the user aborted a request') ||
    lowerMsg.includes('the operation was aborted') ||
    lowerMsg.includes('transaction was aborted') ||
    lowerMsg.includes('aborted')
  ) {
    return true;
  }

  if (anyErr?.cause && isAbortError(anyErr.cause)) {
    return true;
  }

  try {
    const str = String(err).toLowerCase();
    if (str.includes('aborterror') || str.includes('signal is aborted')) {
      return true;
    }
  } catch {
    // ignore string conversion failures
  }

  return false;
}
