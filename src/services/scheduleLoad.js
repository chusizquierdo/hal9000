// Skip obsolete loads when React immediately cleans up and restarts an effect.
// Loaders that support cancellation can also use the signal after starting.
export function scheduleLoad(load) {
  const controller = new AbortController();
  queueMicrotask(() => {
    if (!controller.signal.aborted) load(controller.signal);
  });
  return () => controller.abort();
}
