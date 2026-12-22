/**
 * Incremental parser for a `text/event-stream` body. Network chunks can end
 * anywhere (mid-line, mid-event), so text is buffered until a blank line
 * completes an event. `onData` receives the joined `data:` lines of each event.
 */
export function createSSEParser(onData: (data: string) => void) {
  let buffer = '';

  const dispatch = (raw: string) => {
    const data = raw
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).replace(/^ /, ''));
    if (data.length > 0) onData(data.join('\n'));
  };

  return {
    push(chunk: string) {
      buffer += chunk;
      // Normalise CRLF, but keep a trailing CR in case its LF is in the next chunk.
      const keepCR = buffer.endsWith('\r');
      buffer = buffer.slice(0, keepCR ? -1 : undefined).replace(/\r\n?/g, '\n') + (keepCR ? '\r' : '');

      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        dispatch(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf('\n\n');
      }
    },
    /** Dispatches whatever is left once the stream has ended. */
    flush() {
      const rest = buffer.replace(/\r$/, '');
      buffer = '';
      if (rest.trim()) dispatch(rest);
    },
  };
}
