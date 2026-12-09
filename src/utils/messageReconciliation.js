function asKey(value) {
  if (value == null || value === '') return '';
  return String(value);
}

export function findPendingMessageIndex(messages, incoming) {
  if (!Array.isArray(messages) || !incoming) return -1;
  const incomingClientId = asKey(incoming.clientMessageId || incoming.clientId);
  if (incomingClientId) {
    const byClient = messages.findIndex(
      (m) => asKey(m.clientMessageId || m.clientId || m.id) === incomingClientId
    );
    if (byClient !== -1) return byClient;
  }
  return -1;
}

export function reconcileIncomingMessage(prev, incoming, { isFromMe } = {}) {
  if (!Array.isArray(prev) || !incoming) return prev || [];
  if (incoming.id != null && prev.some((m) => m.id != null && String(m.id) === String(incoming.id))) {
    return prev;
  }
  if (isFromMe) {
    const idx = findPendingMessageIndex(prev, incoming);
    if (idx !== -1) {
      const next = [...prev];
      next[idx] = { ...incoming, isPending: false };
      return next;
    }
  }
  const incomingClientId = asKey(incoming.clientMessageId || incoming.clientId);
  const cleanPrev = prev.filter((m) => {
    if (!m.isPending) return true;
    const pendingId = asKey(m.clientMessageId || m.clientId || m.id);
    if (incomingClientId && pendingId === incomingClientId) return false;
    return true;
  });
  return [...cleanPrev, incoming];
}

export function mergeFetchedWithPending(prev, fresh) {
  const prevList = Array.isArray(prev) ? prev : [];
  const freshList = Array.isArray(fresh) ? fresh : [];
  const keep = prevList.filter((m) => {
    if (!m?.isPending && !m?.isFailed) return false;
    const clientId = asKey(m.clientMessageId || m.clientId || (String(m.id || '').startsWith('temp') ? m.id : ''));
    return !freshList.some((f) => {
      if (f?.id != null && m?.id != null && String(f.id) === String(m.id)) return true;
      const fClient = asKey(f.clientMessageId || f.clientId);
      return Boolean(clientId) && Boolean(fClient) && fClient === clientId;
    });
  });
  return [...freshList, ...keep];
}
