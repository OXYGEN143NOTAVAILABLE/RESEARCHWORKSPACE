export type ResourceType = 'file' | 'link';

export interface Resource {
  id: string;
  title: string;
  type: ResourceType;
  fileType?: string;
  fileId?: string;
  fileName?: string;
  url: string;
  category: string;
  addedBy: string;
  addedAt: string;
  description?: string;
  favicon?: string;
}

export const RESOURCE_CATEGORIES = [
  'Related Literature',
  'Methodology',
  'Data Sources',
  'Theories',
  'General Resources',
];

export const resourcesByProject: Record<number, Resource[]> = {};
