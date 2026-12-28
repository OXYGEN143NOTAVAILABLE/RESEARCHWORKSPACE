import type { Resource } from '../data/resources';

export type ResourceUploadDraft = { fileId?: string };

export function resourceFileType(file: Pick<File, 'name' | 'size'>) {
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toUpperCase();
  return file.size > 0 && file.size <= 20 * 1024 * 1024 &&
    (extension === 'PDF' || extension === 'DOCX' || extension === 'PPTX') ? extension : null;
}

export async function saveResourceFile(
  draft: ResourceUploadDraft,
  file: File,
  metadata: Pick<Resource, 'title' | 'category' | 'description' | 'addedBy' | 'addedAt'>,
  storage: { upload: (file: File) => Promise<string>; save: (resource: Resource) => Promise<void> },
) {
  const fileType = resourceFileType(file);
  if (!fileType) throw new Error('Choose a non-empty PDF, DOCX, or PPTX up to 20 MB.');
  const fileId = draft.fileId ?? await storage.upload(file);
  draft.fileId = fileId;
  const resource: Resource = {
    ...metadata, id: fileId, type: 'file', fileId, fileType, fileName: file.name, url: '',
  };
  await storage.save(resource);
  return resource;
}
