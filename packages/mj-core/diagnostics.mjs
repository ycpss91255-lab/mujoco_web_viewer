export function logConnection(message, level = 'info') {
  console[level](`[mjviz] ${message}`);
}

function describeError(value) {
  try {
    if (value instanceof SyntaxError) return 'Invalid JSON';
    const text = typeof value === 'string' ? value : value?.message ?? value?.info;
    if (typeof text === 'string' && text.trim()) {
      const message = text.trim().replace(/(?:https?|wss?):\/\/\S+/gi, '[redacted]');
      if (!/authorization|bearer\s|cookie|(?:key|token|password|secret)["']?\s*[:=]/i.test(message)) {
        return message;
      }
    } else if (Number.isInteger(value?.code)) {
      return `Connection error (${value.code})`;
    }
  } catch {}
  return 'Unknown connection error';
}

export function reportConnectionError(value, key) {
  const message = describeError(value);
  const safe = key ? message.replaceAll(key, '[redacted]') : message;
  logConnection(safe, 'error');
  return safe;
}
