import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Download, X } from 'lucide-react';
import { getFile } from '../utils/api';
import { UnifiedFileViewer } from './PaperFilePreview';
import { docToolbarButton } from './DocumentCanvasShell';

export interface PreviewableFile {
  fileId: string;
  title: string;
  fileType?: string;
  fileName?: string;
  subtitle?: string;
  projectId?: number;
}

export function FilePreviewModal({
  file,
  onClose,
}: {
  file: PreviewableFile | null;
  onClose: () => void;
}) {
  const [result, setResult] = useState<{ blob?: Blob; url?: string; failed?: boolean }>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!file) {
      setResult({});
      return;
    }
    const controller = new AbortController();
    let objectUrl: string | undefined;
    setResult({});
    getFile(file.fileId, controller.signal, file.projectId).then(
      blob => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setResult({ blob, url: objectUrl });
      },
      () => {
        if (!controller.signal.aborted) setResult({ failed: true });
      },
    );
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file?.fileId, file?.projectId, attempt]);

  const extension = file?.fileType && ['PDF', 'DOCX', 'PPTX'].includes(file.fileType.toUpperCase())
    ? `.${file.fileType.toLowerCase()}`
    : '';
  const downloadName = file?.fileName || `${(file?.title || 'research-document').replace(/[\\/:*?"<>|]+/g, '-')}${extension}`;

  return (
    <Dialog.Root open={!!file} onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-2 z-50 flex flex-col overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-2xl focus:outline-none sm:inset-5"
        >
          {file && (
            <>
              <div className="doc-viewer-chrome flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4">
                <div className="min-w-0">
                  <Dialog.Title className="truncate text-base font-semibold text-foreground">
                    {file.title}
                  </Dialog.Title>
                  {file.subtitle && (
                    <p className="truncate text-xs text-muted-foreground">{file.subtitle}</p>
                  )}
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Close document preview"
                    className="grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <UnifiedFileViewer
                  blob={result.blob}
                  fileType={file.fileType}
                  subtitle={file.fileName}
                  loading={!result.blob && !result.failed}
                  failed={result.failed}
                  onRetry={() => setAttempt(value => value + 1)}
                  actions={
                    result.url ? (
                      <a href={result.url} download={downloadName} className={docToolbarButton}>
                        <Download className="size-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Download original</span>
                      </a>
                    ) : undefined
                  }
                />
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
