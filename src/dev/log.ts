/** A short memory of what happened, for the rig screen and the device logs. */
const lines: string[] = [];
const listeners = new Set<() => void>();

const stamp = () => new Date().toISOString().slice(11, 23);

export const log = (...parts: unknown[]) => {
  const line = `${stamp()} ${parts.map(p => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ')}`;
  lines.push(line);
  if (lines.length > 300) lines.shift();
  if (!('expect' in globalThis)) console.log(`[lurk] ${line}`);
  listeners.forEach(f => f());
};

export const logLines = () => lines;
export const onLog = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};
