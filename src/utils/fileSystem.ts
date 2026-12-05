export interface OpenFileResult {
  content: string;
  name: string;
  handle: FileSystemFileHandle | null;
}

interface PickerWindow extends Window {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle>;
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle[]>;
}

function triggerFallbackDownload(content: string, filename: string) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function saveFileAs(
  content: string,
  suggestedName = 'ct-lab-project.json'
): Promise<{ handle: FileSystemFileHandle | null; name: string } | null> {
  const win = window as PickerWindow;
  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: 'CT Lab Project (*.json)',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return { handle, name: handle.name };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return null;
      }
      throw err;
    }
  }

  triggerFallbackDownload(content, suggestedName);
  return { handle: null, name: suggestedName };
}

export async function saveFile(
  content: string,
  existingHandle: FileSystemFileHandle | null,
  suggestedName = 'ct-lab-project.json'
): Promise<{ handle: FileSystemFileHandle | null; name: string } | null> {
  if (existingHandle) {
    try {
      const writable = await existingHandle.createWritable();
      await writable.write(content);
      await writable.close();
      return { handle: existingHandle, name: existingHandle.name };
    } catch {
      return saveFileAs(content, suggestedName);
    }
  }
  return saveFileAs(content, suggestedName);
}

export async function openProjectFile(): Promise<OpenFileResult | null> {
  const win = window as PickerWindow;
  if (typeof win.showOpenFilePicker === 'function') {
    try {
      const [handle] = await win.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'CT Lab Project (*.json)',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      const file = await handle.getFile();
      const content = await file.text();
      return { content, name: file.name, handle };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return null;
      }
      throw err;
    }
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const content = await file.text();
      resolve({ content, name: file.name, handle: null });
    };
    input.click();
  });
}
