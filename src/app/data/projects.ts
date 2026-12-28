export interface ProjectMember {
  name: string;
  initials: string;
  avatar?: string;
}

export interface ResearchProject {
  id: number;
  shared?: boolean;
  title: string;
  description: string;
  field: string;
  status: 'Active' | 'Completed' | 'On Hold' | 'Planning';
  progress: number | null;
  imported?: { token: string; importedAt: string; completedOn?: string; nextStep?: string };
  members: ProjectMember[];
  leader: ProjectMember;
  lastUpdated: string;
  createdDate: string;
  currentMilestone: string;
  taskStats: { total: number; completed: number };
}

export const MY_STUDENT = { name: 'Maria Santos', initials: 'MS' };

export const projects: ResearchProject[] = [
  // No seed projects — users create their own
  /*{
    id: 1,
    title: 'Smart Parking Management Using IoT and Computer Vision',
    description: 'Developing a real-time parking occupancy detection system using low-cost camera nodes and a convolutional neural network classifier deployed on Raspberry Pi units.',
    field: 'Computer Science',
    status: 'Active',
    progress: 62,
    members: [
      { name: 'Maria Santos', initials: 'MS' },
      { name: 'Carlos Reyes', initials: 'CR' },
      { name: 'Jana Lim', initials: 'JL' },
      { name: 'David Park', initials: 'DP' },
    ],
    leader: { name: 'Maria Santos', initials: 'MS' },
    lastUpdated: '2 hours ago',
    createdDate: 'September 5, 2025',
    currentMilestone: 'Chapter 3 — Methodology',
    taskStats: { total: 14, completed: 9 },
  },
  {
    id: 2,
    title: 'Effect of Microplastic Exposure on Zebrafish Embryo Development',
    description: 'Investigating the developmental toxicity of polystyrene microplastics on Danio rerio embryos at varying concentrations to establish dose-response relationships.',
    field: 'Biology',
    status: 'Active',
    progress: 41,
    members: [
      { name: 'Ana Cruz', initials: 'AC' },
      { name: 'Ben Torres', initials: 'BT' },
      { name: 'Lea Mendoza', initials: 'LM' },
    ],
    leader: { name: 'Ana Cruz', initials: 'AC' },
    lastUpdated: 'Yesterday',
    createdDate: 'October 12, 2025',
    currentMilestone: 'Data Collection — Week 6',
    taskStats: { total: 11, completed: 4 },
  },
  {
    id: 3,
    title: 'Social Media Use and Academic Procrastination Among University Students',
    description: 'A quantitative study examining correlations between daily social media consumption patterns and self-reported academic procrastination using validated psychometric scales.',
    field: 'Psychology',
    status: 'Active',
    progress: 78,
    members: [
      { name: 'Sofia Ramos', initials: 'SR' },
      { name: 'Maria Santos', initials: 'MS' },
      { name: 'Kai Navarro', initials: 'KN' },
      { name: 'Trisha Go', initials: 'TG' },
      { name: 'Luis Tan', initials: 'LT' },
    ],
    leader: { name: 'Sofia Ramos', initials: 'SR' },
    lastUpdated: '3 days ago',
    createdDate: 'August 20, 2025',
    currentMilestone: 'Chapter 4 — Results & Discussion',
    taskStats: { total: 18, completed: 14 },
  },
  {
    id: 4,
    title: 'Low-Cost Rainwater Harvesting System for Rural Communities',
    description: 'Designing and prototyping an affordable modular rainwater collection and filtration unit suitable for off-grid rural households with limited access to clean water.',
    field: 'Engineering',
    status: 'Planning',
    progress: 15,
    members: [
      { name: 'Marco Villanueva', initials: 'MV' },
      { name: 'Issa Bautista', initials: 'IB' },
    ],
    leader: { name: 'Marco Villanueva', initials: 'MV' },
    lastUpdated: '1 week ago',
    createdDate: 'January 10, 2026',
    currentMilestone: 'Research Proposal',
    taskStats: { total: 6, completed: 1 },
  },
  {
    id: 5,
    title: 'Mangrove Restoration Outcomes in Coastal Barangays of Palawan',
    description: 'Evaluating the ecological effectiveness of community-led mangrove replanting initiatives by monitoring root density, species survival rates, and fish biodiversity over 18 months.',
    field: 'Environmental Science',
    status: 'Completed',
    progress: 100,
    members: [
      { name: 'Nadia Flores', initials: 'NF' },
      { name: 'Renz Diaz', initials: 'RD' },
      { name: 'Camille Ong', initials: 'CO' },
    ],
    leader: { name: 'Nadia Flores', initials: 'NF' },
    lastUpdated: '2 weeks ago',
    createdDate: 'March 1, 2025',
    currentMilestone: 'Final Manuscript',
    taskStats: { total: 22, completed: 22 },
  },
  {
    id: 6,
    title: 'Gamification of High School Mathematics Using Mobile Applications',
    description: 'Assessing the impact of a gamified mobile learning application on Grade 10 student engagement, motivation, and performance in algebra and basic statistics.',
    field: 'Education',
    status: 'On Hold',
    progress: 33,
    members: [
      { name: 'Jolo Castillo', initials: 'JC' },
      { name: 'Rina dela Cruz', initials: 'RC' },
      { name: 'Maria Santos', initials: 'MS' },
    ],
    leader: { name: 'Jolo Castillo', initials: 'JC' },
    lastUpdated: '3 weeks ago',
    createdDate: 'November 3, 2025',
    currentMilestone: 'Chapter 2 — Review of Literature',
    taskStats: { total: 9, completed: 3 },
  },
  */
];
