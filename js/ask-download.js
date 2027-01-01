// The completion marker is created only after the entire pinned GGUF is on disk.
// Stopping the worker releases its exclusive handle; the next attempt replaces a partial file.
self.onmessage = async ({ data: { url, bytes, directory, filename } }) => {
  let writer;
  try {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(directory, { create: true });
    const file = await dir.getFileHandle(filename, { create: true });
    writer = await file.createSyncAccessHandle();
    try { await dir.removeEntry(filename + '.ready'); } catch (error) { if (error.name !== 'NotFoundError') throw error; }
    writer.truncate(0);
    const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok || !response.body) throw new Error('Model download failed.');
    const reader = response.body.getReader();
    let received = 0;
    let percent = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (received + value.byteLength > bytes) throw new Error('Unexpected model size.');
      if (writer.write(value, { at: received }) !== value.byteLength) throw new Error('The device could not store the model.');
      received += value.byteLength;
      const next = Math.floor(100 * received / bytes);
      if (next !== percent) { percent = next; self.postMessage({ percent }); }
    }
    if (received !== bytes) throw new Error('Incomplete model download.');
    writer.flush();
    writer.close();
    writer = null;
    await dir.getFileHandle(filename + '.ready', { create: true });
    self.postMessage({ done: true });
  } catch (error) {
    writer?.close();
    self.postMessage({ error: error.message || 'Model download failed.' });
  }
};
