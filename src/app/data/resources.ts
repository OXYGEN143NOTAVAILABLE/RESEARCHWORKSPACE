export type ResourceType = 'file' | 'link';

export interface Resource {
  id: string;
  title: string;
  type: ResourceType;
  fileType?: string;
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

export const resourcesByProject: Record<number, Resource[]> = {
  1: [
    { id: 'r1', title: 'YOLOv8 Documentation', type: 'link', url: 'https://docs.ultralytics.com', category: 'Methodology', addedBy: 'Maria Santos', addedAt: 'Jan 5, 2026', description: 'Official docs for the YOLOv8 object detection model used in our CV pipeline.' },
    { id: 'r2', title: 'OpenCV Python Tutorials', type: 'link', url: 'https://docs.opencv.org', category: 'Methodology', addedBy: 'Jana Lim', addedAt: 'Jan 8, 2026', description: 'Image processing reference for camera preprocessing steps.' },
    { id: 'r3', title: 'IoT-Based Parking Survey (2023)', type: 'file', fileType: 'PDF', url: '#', category: 'Related Literature', addedBy: 'Carlos Reyes', addedAt: 'Nov 20, 2025', description: 'Survey of 34 IoT parking systems from 2018–2023. Key reference for Chapter 2.' },
    { id: 'r4', title: 'Raspberry Pi GPIO Reference', type: 'link', url: 'https://www.raspberrypi.com/documentation', category: 'Methodology', addedBy: 'David Park', addedAt: 'Dec 3, 2025' },
    { id: 'r5', title: 'CNN Architecture Comparison Sheet', type: 'file', fileType: 'XLSX', url: '#', category: 'Data Sources', addedBy: 'Maria Santos', addedAt: 'Feb 10, 2026', description: 'Comparison of MobileNet, ResNet, and custom CNN on our dataset.' },
    { id: 'r6', title: 'Parking Dataset — Lot B Photos', type: 'file', fileType: 'ZIP', url: '#', category: 'Data Sources', addedBy: 'Jana Lim', addedAt: 'Feb 20, 2026', description: '1,240 labeled images collected over 3 weeks.' },
    { id: 'r7', title: 'Related Work — Google Scholar Search', type: 'link', url: 'https://scholar.google.com', category: 'General Resources', addedBy: 'Carlos Reyes', addedAt: 'Oct 15, 2025' },
  ],
  2: [
    { id: 'r1', title: 'Microplastics in Aquatic Systems — Review (2022)', type: 'file', fileType: 'PDF', url: '#', category: 'Related Literature', addedBy: 'Ana Cruz', addedAt: 'Oct 25, 2025', description: 'Meta-analysis of microplastic toxicity studies. Primary lit review source.' },
    { id: 'r2', title: 'Zebrafish Embryo Assay Protocol', type: 'link', url: 'https://zfin.org', category: 'Methodology', addedBy: 'Ben Torres', addedAt: 'Nov 2, 2025', description: 'Standard OECD protocol for zebrafish embryo toxicity tests.' },
    { id: 'r3', title: 'OECD TG 236 Guidelines', type: 'file', fileType: 'PDF', url: '#', category: 'Methodology', addedBy: 'Ana Cruz', addedAt: 'Nov 5, 2025' },
    { id: 'r4', title: 'Polystyrene Bead Supplier Data Sheet', type: 'file', fileType: 'PDF', url: '#', category: 'Data Sources', addedBy: 'Lea Mendoza', addedAt: 'Dec 10, 2025' },
  ],
  3: [
    { id: 'r1', title: 'Procrastination Scale (Tuckman, 1991)', type: 'link', url: 'https://scholar.google.com/tuckman', category: 'Theories', addedBy: 'Sofia Ramos', addedAt: 'Sep 5, 2025', description: 'Validated psychometric instrument used in our survey.' },
    { id: 'r2', title: 'Bergen Social Media Addiction Scale', type: 'file', fileType: 'PDF', url: '#', category: 'Theories', addedBy: 'Maria Santos', addedAt: 'Sep 10, 2025', description: 'Scale for measuring social media use frequency and compulsivity.' },
    { id: 'r3', title: 'Survey Data — Raw SPSS File', type: 'file', fileType: 'SAV', url: '#', category: 'Data Sources', addedBy: 'Luis Tan', addedAt: 'Feb 5, 2026' },
    { id: 'r4', title: 'Social Media & Academic Performance Meta-Analysis', type: 'file', fileType: 'PDF', url: '#', category: 'Related Literature', addedBy: 'Trisha Go', addedAt: 'Oct 3, 2025', description: 'Reviews 52 studies from 2015–2023.' },
    { id: 'r5', title: 'APA Ethics Guidelines', type: 'link', url: 'https://www.apa.org/ethics', category: 'General Resources', addedBy: 'Sofia Ramos', addedAt: 'Aug 25, 2025' },
  ],
  4: [
    { id: 'r1', title: 'WHO Drinking Water Guidelines', type: 'link', url: 'https://www.who.int/water', category: 'Related Literature', addedBy: 'Marco Villanueva', addedAt: 'Jan 12, 2026' },
    { id: 'r2', title: 'Low-Cost Filtration Methods Review', type: 'file', fileType: 'PDF', url: '#', category: 'Related Literature', addedBy: 'Issa Bautista', addedAt: 'Jan 15, 2026' },
  ],
  5: [
    { id: 'r1', title: 'Mangrove Restoration Outcomes — Palawan (2020)', type: 'file', fileType: 'PDF', url: '#', category: 'Related Literature', addedBy: 'Nadia Flores', addedAt: 'Mar 10, 2025' },
    { id: 'r2', title: 'Fish Biodiversity Index Protocol', type: 'link', url: 'https://www.iucn.org', category: 'Methodology', addedBy: 'Renz Diaz', addedAt: 'Apr 2, 2025' },
    { id: 'r3', title: 'Field Survey Data — Months 1–6', type: 'file', fileType: 'XLSX', url: '#', category: 'Data Sources', addedBy: 'Camille Ong', addedAt: 'Sep 1, 2025' },
    { id: 'r4', title: 'Field Survey Data — Months 7–18', type: 'file', fileType: 'XLSX', url: '#', category: 'Data Sources', addedBy: 'Camille Ong', addedAt: 'Jan 10, 2026' },
  ],
  6: [
    { id: 'r1', title: 'Gamification in Education — Review', type: 'file', fileType: 'PDF', url: '#', category: 'Related Literature', addedBy: 'Jolo Castillo', addedAt: 'Nov 15, 2025' },
    { id: 'r2', title: 'Khan Academy Gamification Case Study', type: 'link', url: 'https://www.khanacademy.org', category: 'Related Literature', addedBy: 'Rina dela Cruz', addedAt: 'Nov 20, 2025' },
    { id: 'r3', title: 'Student Motivation Scale (SMS)', type: 'file', fileType: 'PDF', url: '#', category: 'Theories', addedBy: 'Maria Santos', addedAt: 'Dec 1, 2025' },
  ],
};
