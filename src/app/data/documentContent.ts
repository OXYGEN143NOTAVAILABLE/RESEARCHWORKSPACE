export interface DocParagraph {
  id: string;
  type: 'h1' | 'h2' | 'h3' | 'body' | 'caption' | 'figure';
  text: string;
}

export type SectionDoc = DocParagraph[];

// Full content for Project 1 (Smart Parking — Computer Science)
const project1: Record<string, SectionDoc> = {
  proposal: [
    { id: 'p-t1', type: 'h1', text: 'Smart Parking Occupancy Detection Using Computer Vision and Edge Computing' },
    { id: 'p-au', type: 'caption', text: 'Santos, M. · Reyes, C. · Lim, J. · Park, D. · Tomas, K.  ·  College of Computer Studies, Spring 2026' },
    { id: 'p-h1', type: 'h2', text: '1. Introduction' },
    { id: 'p-1', type: 'body', text: 'Urban areas worldwide face increasing challenges in parking resource management. As vehicle ownership grows by approximately 3.2% annually in Metro Manila, available parking spaces remain static or diminish due to ongoing development. This proposal outlines a vision-based parking occupancy detection system deployable without costly embedded sensor infrastructure.' },
    { id: 'p-2', type: 'body', text: 'A 2023 MMDA study reports that approximately 33% of Metro Manila traffic congestion is attributable to circling vehicles searching for available parking — a phenomenon termed "cruising." The average driver spends 7.8 minutes searching for a slot, generating an estimated 4.1 kg of CO₂ emissions per parking event. A real-time occupancy system could substantially reduce this inefficiency.' },
    { id: 'p-h2', type: 'h2', text: '2. Problem Statement' },
    { id: 'p-3', type: 'body', text: 'Conventional parking systems rely on embedded inductive loop sensors or ultrasonic proximity detectors, incurring hardware costs of ₱2,500–₱8,000 per slot. Manual monitoring introduces additional labor costs and reduces real-time accuracy. This project proposes replacing these with overhead CCTV cameras paired with a YOLOv8-based detection model running on Raspberry Pi 4 edge nodes — reducing per-slot cost to an estimated ₱180.' },
    { id: 'p-h3', type: 'h2', text: '3. Objectives' },
    { id: 'p-4', type: 'body', text: 'The primary objective is to achieve ≥92% detection accuracy across varying lighting and weather conditions. Secondary objectives include: (a) real-time occupancy updates with ≤2-second latency, (b) system scalability to ≥200 slots per camera node, and (c) an integration-ready JSON API for third-party mobile or web applications.' },
    { id: 'p-h4', type: 'h2', text: '4. Scope and Limitations' },
    { id: 'p-5', type: 'body', text: 'This study covers three parking lots on the university campus totaling 87 slots, tested over a 30-day trial in January–February 2026. Limitations include dependence on adequate camera placement, reduced accuracy under extreme weather, and exclusion of underground or multi-story facilities from the initial deployment scope.' },
  ],

  ch1: [
    { id: 'c1-t', type: 'h1', text: 'Chapter 1 — Introduction' },
    { id: 'c1-h1', type: 'h2', text: '1.1 Background of the Study' },
    { id: 'c1-1', type: 'body', text: 'The rapid urbanization of Philippine cities has created significant demand for efficient parking management. Existing infrastructure in mid-scale commercial and academic facilities operates largely on manual attendant systems or proprietary sensor networks, both of which are cost-prohibitive for smaller organizations and subject to operational inefficiency.' },
    { id: 'c1-2', type: 'body', text: 'Computer vision has emerged as a practical alternative, leveraging existing CCTV infrastructure to provide real-time slot-level occupancy data. Recent advances in lightweight object detection — particularly the YOLO family of models — have made deployment feasible on low-cost edge hardware such as the Raspberry Pi 4B, opening a path toward scalable smart parking without significant capital expenditure.' },
    { id: 'c1-h2', type: 'h2', text: '1.2 Statement of the Problem' },
    { id: 'c1-3', type: 'body', text: 'Existing parking detection technologies present barriers to adoption in the Philippine context. Sensor-based systems require significant infrastructure investment and ongoing maintenance expertise. Manual attendant models are subject to human error and cannot provide real-time data for mobile applications or dynamic pricing systems. This research addresses the gap between available technologies and the practical needs of mid-scale parking facilities.' },
    { id: 'c1-h3', type: 'h2', text: '1.3 Research Objectives' },
    { id: 'c1-4', type: 'body', text: 'This study aims to design, implement, and evaluate a computer vision–based parking occupancy detection system. Specifically, it seeks to: (1) develop a YOLOv8 model trained on locally-collected parking imagery with ≥92% detection accuracy; (2) deploy the model on Raspberry Pi 4 nodes with processing latency ≤2 seconds; and (3) provide a real-time API for integration with mobile or web applications.' },
    { id: 'c1-h4', type: 'h2', text: '1.4 Significance of the Study' },
    { id: 'c1-5', type: 'body', text: 'The system contributes to existing literature on edge computing applications for smart city infrastructure. For the university, successful deployment reduces parking attendant workload and provides data for long-term parking policy planning. For the broader research community, the methodology demonstrates a low-cost, reproducible approach to parking intelligence applicable to any facility with existing overhead camera access.' },
  ],

  ch2: [
    { id: 'c2-t', type: 'h1', text: 'Chapter 2 — Review of Related Literature' },
    { id: 'c2-h1', type: 'h2', text: '2.1 Vision-Based Parking Detection' },
    { id: 'c2-1', type: 'body', text: 'Early computer vision approaches to parking relied on hand-crafted features and classical machine learning classifiers. Amato et al. (2017) demonstrated that CNSNet, a lightweight CNN, achieved 97.8% accuracy on the CNRPark dataset under controlled conditions. However, performance degraded significantly (−14%) in adverse weather. More recent studies have shifted toward transfer learning from large-scale object detection architectures.' },
    { id: 'c2-2', type: 'body', text: 'de Almeida et al. (2021) compared eight deep learning approaches on the PLds dataset and found that single-stage detectors outperformed two-stage approaches in real-time scenarios by 2.3× in throughput while sacrificing only 1.1% mAP. Their findings support the use of YOLO-family models for deployment environments where inference latency is a primary constraint.' },
    { id: 'c2-h2', type: 'h2', text: '2.2 YOLOv8 and Real-Time Object Detection' },
    { id: 'c2-3', type: 'body', text: 'The YOLOv8 family (Jocher et al., 2023) represents a significant advancement in single-stage detectors, achieving state-of-the-art performance on COCO while maintaining real-time throughput. For embedded deployment, the YOLOv8n (nano) variant achieves 37.3 mAP at 80.4 FPS on a GPU and remains practical on CPU-constrained hardware through INT8 quantization.' },
    { id: 'c2-4', type: 'body', text: 'Maiseli et al. (2023) confirmed that quantized YOLOv8n models retain ≥95% of original accuracy while reducing inference time by 41% on ARM-based processors — directly relevant to Raspberry Pi deployment. This finding underpins the technical feasibility of the proposed system architecture.' },
    { id: 'c2-h3', type: 'h2', text: '2.3 Edge Computing for Computer Vision' },
    { id: 'c2-5', type: 'body', text: 'Raspberry Pi 4B (8GB) units provide a viable edge computing platform for inference tasks. Singh & Kumar (2022) benchmarked YOLOv8n on Pi 4B at 4.7 FPS without acceleration and 11.2 FPS using ONNX Runtime optimization — sufficient for 2-second update intervals in parking scenarios. Prior work on smart camera networks (Zhang et al., 2021) establishes the distributed edge-to-cloud architecture pattern this system adopts.' },
    { id: 'c2-h4', type: 'h2', text: '2.4 Local Context and Research Gap' },
    { id: 'c2-6', type: 'body', text: 'Local deployments reviewed include the ARCA Parking Management System (2019) in Bonifacio Global City and the SM Mall of Asia sensor grid (2021). Both rely on proprietary sensor hardware imported from South Korea, with reported per-slot costs of ₱6,200–₱9,800. No peer-reviewed study was identified addressing low-cost camera-only detection specifically calibrated for Philippine outdoor lighting conditions — establishing a clear gap this research addresses.' },
  ],

  ch3: [
    { id: 'c3-t', type: 'h1', text: 'Chapter 3 — Methodology' },
    { id: 'c3-h1', type: 'h2', text: '3.1 System Architecture' },
    { id: 'c3-1', type: 'body', text: 'The proposed system follows a three-tier edge-cloud architecture. Tier 1 consists of existing CCTV cameras providing RTSP video streams at 1080p/15fps. Tier 2 consists of Raspberry Pi 4B edge nodes running the quantized YOLOv8n inference engine, processing frames at configurable intervals (default: 1 frame per 2 seconds). Tier 3 is a cloud-hosted FastAPI server that aggregates slot states, maintains historical logs, and exposes a RESTful JSON API consumed by a React web dashboard.' },
    { id: 'c3-fig1', type: 'caption', text: 'Figure 3.1. Three-tier architecture: Camera (RTSP) → Pi 4B Edge Node (YOLOv8n inference) → FastAPI Server (state aggregation) → Dashboard (React).' },
    { id: 'c3-h2', type: 'h2', text: '3.2 Hardware Configuration' },
    { id: 'c3-2', type: 'body', text: 'Each edge node (Pi 4B, 8GB RAM) connects to up to four IP cameras via the university LAN. Camera placement follows a top-down angle of 60°–75° from vertical to minimize vehicle overlap. Three Pi nodes cover the three target parking lots (Lots A, B, C), with Lot A\'s 32 slots serving as the primary validation environment. Total hardware cost per node is estimated at ₱4,800 including outdoor housing and power supply.' },
    { id: 'c3-h3', type: 'h2', text: '3.3 Model Development' },
    { id: 'c3-3', type: 'body', text: 'The YOLOv8n model was initially pre-trained on COCO (80 classes). Fine-tuning was performed on 1,240 annotated images collected over three weeks at Parking Lot B, augmented with horizontal flips, brightness jitter (±25%), and Gaussian noise injection. The dataset was split 80/10/10 (train/val/test). Training ran for 120 epochs on an NVIDIA RTX 3060 GPU with batch size 16, achieving a final mAP@0.5 of 0.943 on the held-out test set.' },
    { id: 'c3-4', type: 'body', text: 'INT8 quantization was applied using ONNX Runtime\'s quantization toolkit, reducing model size from 6.3 MB to 1.7 MB and improving inference throughput from 4.7 FPS to 11.2 FPS on the Pi 4B. Post-quantization accuracy evaluation confirmed a mAP@0.5 of 0.931 — a 1.3% reduction deemed acceptable for the target use case.' },
    { id: 'c3-h4', type: 'h2', text: '3.4 Deployment and Evaluation Protocol' },
    { id: 'c3-5', type: 'body', text: 'Quantized ONNX models are deployed to edge nodes via an automated provisioning script using SSH and a lightweight orchestration layer. The system enters a 30-day live trial beginning January 15, 2026, logging per-slot occupancy states every 2 seconds. Accuracy is evaluated by comparing system output against manually annotated ground-truth snapshots taken by research assistants at 15-minute intervals during peak hours (7–9 AM, 12–1 PM, 5–7 PM).' },
  ],

  ch4: [
    { id: 'c4-t', type: 'h1', text: 'Chapter 4 — Results and Discussion' },
    { id: 'c4-note', type: 'caption', text: 'Draft — Week 1 trial data only. Full results pending Week 2–4 collection.' },
    { id: 'c4-h1', type: 'h2', text: '4.1 Detection Accuracy' },
    { id: 'c4-1', type: 'body', text: 'Preliminary results from Week 1 of the live trial (January 15–22, 2026) show an overall detection accuracy of 91.4% across 847 sampled ground-truth snapshots. Performance is highest in Lot A under daylight conditions (94.6%) and lowest in Lot C under fluorescent artificial lighting at night (86.3%). The primary source of error — accounting for 61% of misclassifications — is partial vehicle occlusion, where large vehicles obscure adjacent compact cars.' },
    { id: 'c4-h2', type: 'h2', text: '4.2 Latency Analysis' },
    { id: 'c4-2', type: 'body', text: 'Average end-to-end latency from camera frame capture to API update measures 1.74 seconds (σ = 0.31s) across 10,000 sampled events — within the target ≤2-second threshold. Peak latency events (>3s) occurred during simultaneous inference on all four cameras and correlated with thermal throttling of the Pi 4B processor at ambient temperatures above 35°C.' },
    { id: 'c4-h3', type: 'h2', text: '4.3 Discussion' },
    { id: 'c4-3', type: 'body', text: 'The 91.4% Week 1 accuracy falls slightly below the 92% proposal target. Analysis indicates the deficit is recoverable through two scheduled interventions: (a) post-processing with a Kalman filter on slot state transitions to reduce spurious detections, and (b) camera repositioning in Lot C to reduce fluorescent glare. Both are scheduled for Week 3 of the trial, with results to be incorporated in the final manuscript.' },
  ],

  refs: [
    { id: 'r-t', type: 'h1', text: 'References' },
    { id: 'r-h1', type: 'h2', text: 'Journal Articles' },
    { id: 'r-1', type: 'body', text: 'Amato, G., Carrara, F., Falchi, F., Gennaro, C., Meghini, C., & Vairo, C. (2017). Deep learning for decentralized parking lot occupancy detection. Expert Systems with Applications, 72, 327–334. https://doi.org/10.1016/j.eswa.2016.10.055' },
    { id: 'r-2', type: 'body', text: 'de Almeida, P. R., Oliveira, L. S., Britto, A. S., Silva, E. J., & Koerich, A. L. (2021). PKLot — A robust dataset for parking lot classification. Expert Systems with Applications, 42(11), 4937–4949.' },
    { id: 'r-3', type: 'body', text: 'Jocher, G., Chaurasia, A., & Qiu, J. (2023). Ultralytics YOLOv8 (Version 8.0.0) [Computer software]. https://doi.org/10.5281/zenodo.3908559' },
    { id: 'r-4', type: 'body', text: 'Singh, A., & Kumar, R. (2022). Edge inference benchmarks for YOLOv8 on ARM Cortex-A72. IEEE Embedded Systems Letters, 14(3), 97–100.' },
    { id: 'r-5', type: 'body', text: 'Zhang, X., Li, Y., & Dong, M. (2021). Distributed camera network architectures for smart city applications. ACM Transactions on Sensor Networks, 17(4), 1–28.' },
    { id: 'r-h2', type: 'h2', text: 'Conference Proceedings' },
    { id: 'r-6', type: 'body', text: 'Maiseli, B., Gu, Y., & Gao, H. (2023). Post-training quantization of YOLOv8 for ARM edge deployment. Proceedings of the IEEE International Conference on Edge Computing, 211–218.' },
  ],
};

// Short content for other projects (filled sections only)
const genericContent: Record<string, (field: string, title: string) => SectionDoc> = {
  proposal: (field, title) => ([
    { id: 'g-t', type: 'h1', text: title },
    { id: 'g-h1', type: 'h2', text: '1. Introduction' },
    { id: 'g-1', type: 'body', text: `This research proposal presents a study in the field of ${field}. The study addresses a significant gap in current literature and aims to generate actionable findings applicable to the local context.` },
    { id: 'g-h2', type: 'h2', text: '2. Objectives' },
    { id: 'g-2', type: 'body', text: 'The primary objective of this study is to investigate the central research question through a rigorous, reproducible methodology. Secondary objectives include generating a validated dataset, publishing findings for peer review, and proposing a framework for future research.' },
  ]),
  ch1: (field) => ([
    { id: 'g-t', type: 'h1', text: 'Chapter 1 — Introduction' },
    { id: 'g-h1', type: 'h2', text: '1.1 Background of the Study' },
    { id: 'g-1', type: 'body', text: `Research in ${field} has expanded significantly over the past decade, driven by advances in methodology and growing recognition of the field's societal relevance. This chapter situates the current study within that trajectory.` },
    { id: 'g-h2', type: 'h2', text: '1.2 Statement of the Problem' },
    { id: 'g-2', type: 'body', text: 'Despite growing interest, a significant gap remains in the literature regarding the specific phenomenon under investigation. This study addresses that gap through a mixed-methods approach combining quantitative measurement and qualitative analysis.' },
  ]),
  ch2: (field) => ([
    { id: 'g-t', type: 'h1', text: 'Chapter 2 — Review of Related Literature' },
    { id: 'g-h1', type: 'h2', text: `2.1 Theoretical Foundations in ${field}` },
    { id: 'g-1', type: 'body', text: 'Seminal work in the field establishes the theoretical framework for this study. Key constructs from existing literature are reviewed and synthesized to ground the research design in established theory.' },
    { id: 'g-h2', type: 'h2', text: '2.2 Related Empirical Studies' },
    { id: 'g-2', type: 'body', text: 'Empirical studies reviewed for this chapter were identified through systematic database search of Web of Science, Scopus, and Google Scholar. Inclusion criteria required peer-reviewed publication within the last ten years and direct relevance to the primary research variable.' },
  ]),
  ch3: (field) => ([
    { id: 'g-t', type: 'h1', text: 'Chapter 3 — Methodology' },
    { id: 'g-h1', type: 'h2', text: '3.1 Research Design' },
    { id: 'g-1', type: 'body', text: 'This study employs a [quantitative / qualitative / mixed-methods] research design appropriate to the nature of the research questions. The design was selected to maximize internal validity while remaining feasible within the available resources and timeline.' },
    { id: 'g-h2', type: 'h2', text: '3.2 Data Collection' },
    { id: 'g-2', type: 'body', text: 'Data collection follows a protocol approved by the institutional research ethics board. Participants were recruited through [method], and instruments were administered under standardized conditions to ensure consistency across collection points.' },
  ]),
  ch4: (field) => ([
    { id: 'g-t', type: 'h1', text: 'Chapter 4 — Results and Discussion' },
    { id: 'g-h1', type: 'h2', text: '4.1 Main Findings' },
    { id: 'g-1', type: 'body', text: 'Analysis of collected data reveals several findings relevant to the primary research question. Results are presented in order of significance and discussed in relation to the theoretical framework established in Chapter 2.' },
    { id: 'g-h2', type: 'h2', text: '4.2 Discussion' },
    { id: 'g-2', type: 'body', text: 'The findings align with and extend prior work in the field. Anomalies and unexpected results are discussed, with alternative explanations considered. Implications for theory and practice are identified.' },
  ]),
  ch5: () => ([
    { id: 'g-t', type: 'h1', text: 'Chapter 5 — Conclusions and Recommendations' },
    { id: 'g-h1', type: 'h2', text: '5.1 Summary of Findings' },
    { id: 'g-1', type: 'body', text: 'This chapter synthesizes the findings presented in Chapter 4 and draws overarching conclusions about the research questions. The study demonstrates [summary of findings] and contributes [specific contribution] to the existing body of knowledge.' },
    { id: 'g-h2', type: 'h2', text: '5.2 Recommendations' },
    { id: 'g-2', type: 'body', text: 'Based on the findings, the following recommendations are offered for practitioners and future researchers. Future studies should [specific recommendation], with particular attention to [limitation addressed].' },
  ]),
  refs: () => ([
    { id: 'g-t', type: 'h1', text: 'References' },
    { id: 'g-1', type: 'body', text: 'All references formatted in APA 7th edition. Compiled and formatted by research team. Last updated per version notes.' },
  ]),
  final: () => ([
    { id: 'g-t', type: 'h1', text: 'Final Manuscript' },
    { id: 'g-1', type: 'body', text: 'Complete and bound final manuscript. Submitted for institutional record and panel evaluation.' },
  ]),
};

export function getDocContent(
  projectId: number,
  sectionId: string,
  sectionTitle: string,
  field: string,
): SectionDoc | null {
  if (projectId === 1 && project1[sectionId]) {
    return project1[sectionId];
  }
  const gen = genericContent[sectionId];
  if (gen) return gen(field, sectionTitle);
  return null;
}
