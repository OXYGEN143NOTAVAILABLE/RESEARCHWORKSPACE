import test from 'node:test';
import assert from 'node:assert/strict';

import {
  assessScannedLikelihood,
  buildDocumentChunks,
  detectDocumentStructure,
  mergeSections,
  reorderSections,
  retrieveRelevantPassages,
  splitSectionAtParagraph,
} from '../src/app/utils/documentIntelligence';
import {
  BASELINE_SECTION_ID,
  applyScrapedSectionsToProject,
  assembleUnifiedManuscript,
  findDuplicateImport,
  getManuscriptCompositions,
  isCompositionStale,
  saveManuscriptComposition,
} from '../src/app/utils/manuscriptComposition';
import {
  auditManuscriptReferences,
  buildAccuracyCacheKey,
  buildCitationAccuracyPrompt,
  compareMetadataDiscrepancies,
  extractBibliographyBlock,
  extractCitedClaims,
  extractInTextCitations,
  matchClaimToSources,
  parseCitationAccuracyResponse,
} from '../src/app/utils/manuscriptReferences';
import {
  packGroundedRequest,
  parseGroundedCitations,
} from '../src/app/utils/groundedAI';
import { SECTION_TITLES, UNIFIED_MANUSCRIPT_SECTION_ID } from '../src/app/data/paper';
import { computeProjectProgress } from '../src/app/utils/projectProgress';

function makeDefaultSections() {
  return SECTION_TITLES.map((title, index) => ({
    id: `section-${index}`,
    title,
    versions: [],
  }));
}

function makePage(pageNumber, lines) {
  return {
    pageNumber,
    text: lines.join('\n'),
    headings: lines.length > 0 ? [{ text: lines[0], level: 1 }] : [],
  };
}

// ─── Section 11 Acceptance Criteria: Document Intelligence & Paper Scraper ────

test('AC-1: Five-chapter thesis detects all 5 chapters and references cleanly', () => {
  const pages = [
    makePage(1, ['Chapter 1: Introduction', 'Background of the study on distributed learning systems in universities across the region.']),
    makePage(2, ['Chapter 2: Review of Related Literature', 'Prior empirical research shows strong correlation between structured feedback and thesis completion rates.']),
    makePage(3, ['Chapter 3: Research Methodology', 'A mixed-methods sequential explanatory design was conducted with 140 graduate student cohorts.']),
    makePage(4, ['Chapter 4: Results and Discussion', 'Quantitative survey scores rose by 24 percent across groups using structured version checkpoints.']),
    makePage(5, ['Chapter 5: Summary, Conclusions, and Recommendations', 'The study concludes that version-aware chapter assembly improves collaborative manuscript quality.']),
    makePage(6, ['References', 'Smith, J. (2021). Collaborative academic writing workflows. Journal of Higher Education, 44(2), 12-30.']),
  ];

  const detected = detectDocumentStructure(pages);
  assert.equal(detected.detectedPattern, 'five-chapter');
  assert.equal(detected.sections.length, 6);
  assert.match(detected.sections[0].title, /Chapter 1/i);
  assert.match(detected.sections[4].title, /Chapter 5/i);
  assert.equal(detected.sections[5].sectionType, 'references');
  assert.equal(detected.sections[2].startPage, 3);
  assert.equal(detected.sections[2].endPage, 3);
});

test('AC-2: Three-chapter proposal produces exactly 3 chapters with zero invented sections', () => {
  const pages = [
    makePage(1, ['Chapter 1: The Problem and Its Background', 'This thesis proposal defines the research scope and core questions.']),
    makePage(2, ['Chapter 2: Review of Related Literature', 'Key theoretical frameworks for coastal mangrove restoration are synthesized.']),
    makePage(3, ['Chapter 3: Methodology', 'Field sampling sites and statistical protocols are outlined for approval.']),
  ];

  const detected = detectDocumentStructure(pages);
  assert.equal(detected.detectedPattern, 'three-chapter');
  assert.equal(detected.sections.length, 3);

  // Applying to a brand-new project must NOT invent Chapters 4 or 5
  const freshSections = applyScrapedSectionsToProject(makeDefaultSections(), detected.sections, {
    sourceFileId: 'file-proposal-1',
    sourceFileName: 'proposal.pdf',
    sourceFileType: 'PDF',
    sourceFingerprint: 'fp-proposal-1',
    uploadedBy: 'Ana Reyes',
  });
  const canonical = freshSections.filter(s => s.id !== BASELINE_SECTION_ID && s.id !== UNIFIED_MANUSCRIPT_SECTION_ID);
  assert.equal(canonical.length, 3);
  assert.equal(canonical.some(s => /chapter\s+[45]/i.test(s.title)), false);
});

test('AC-3: Scanned PDF triggers low-text-density warning', () => {
  const scannedPages = [
    { pageNumber: 1, text: '' },
    { pageNumber: 2, text: '12' },
    { pageNumber: 3, text: '   ' },
    { pageNumber: 4, text: 'Page 4' },
  ];
  const assessment = assessScannedLikelihood(scannedPages);
  assert.equal(assessment.isLikelyScanned, true);
  assert.ok(assessment.warning && /scanned|selectable text|ocr/i.test(assessment.warning));
});

test('AC-4: IMRaD paper detects alternative academic structure accurately', () => {
  const pages = [
    makePage(1, ['Abstract', 'We evaluate neural retrieval accuracy on academic corpora.']),
    makePage(1, ['1. Introduction', 'Information retrieval in academic writing requires verifiable source provenance.']),
    makePage(2, ['2. Methods', 'We indexed 500 open-access papers using deterministic chunking and BM25 ranking.']),
    makePage(3, ['3. Results', 'Precision at 5 reached 0.88 across citation-bearing sentences.']),
    makePage(4, ['4. Discussion', 'Deterministic retrieval minimizes ungrounded claims in technical writing.']),
    makePage(5, ['References', 'Garcia, M. (2022). Verifiable RAG for Science.']),
  ];

  const detected = detectDocumentStructure(pages);
  assert.equal(detected.detectedPattern, 'imrad');
  assert.ok(detected.sections.some(s => /introduction/i.test(s.title)));
  assert.ok(detected.sections.some(s => /methods/i.test(s.title)));
  assert.ok(detected.sections.some(s => /results/i.test(s.title)));
  assert.ok(detected.sections.some(s => /discussion/i.test(s.title)));
});

test('AC-5: Manual boundary correction (split, merge, reorder) works deterministically', () => {
  const pages = [
    makePage(1, ['Chapter 1: Intro', 'First paragraph of intro.\n\nSecond paragraph actually belongs to methods.']),
    makePage(2, ['Chapter 2: Results', 'Results paragraph one.']),
  ];
  const initial = detectDocumentStructure(pages).sections;
  assert.equal(initial.length, 2);

  // Split section 0 at paragraph 1
  const split = splitSectionAtParagraph(initial, initial[0].id, 1, 'Chapter 1B: Methods');
  assert.equal(split.length, 3);
  assert.equal(split[1].title, 'Chapter 1B: Methods');
  assert.match(split[1].content, /actually belongs to methods/);

  // Reorder section 2 up to index 1
  const reordered = reorderSections(split, 2, 1);
  assert.match(reordered[1].title, /Chapter 2/i);

  // Merge section 2 back into section 1
  const merged = mergeSections(reordered, 1, 2);
  assert.equal(merged.length, 2);
  assert.match(merged[1].content, /Results paragraph one/);
  assert.match(merged[1].content, /actually belongs to methods/);
});

test('AC-6 & AC-7: Import to existing project preserves existing chapters and detects duplicate re-import', () => {
  const existing = makeDefaultSections();
  existing[1] = {
    ...existing[1],
    versions: [
      {
        versionNumber: 1,
        type: 'draft',
        url: '',
        draftText: 'Existing manually authored Chapter 1 text.',
        uploadedBy: 'Ana Reyes',
        uploadedAt: '2026-01-10',
      },
    ],
  };

  const extracted = detectDocumentStructure([
    makePage(1, ['Chapter 1: Introduction', 'Scraped introduction content.']),
    makePage(2, ['Chapter 2: Related Literature', 'Scraped literature review content.']),
  ]).sections;

  const updated = applyScrapedSectionsToProject(existing, extracted, {
    sourceFileId: 'file-thesis-99',
    sourceFileName: 'thesis-v1.pdf',
    sourceFileType: 'PDF',
    sourceFingerprint: 'sha256-abc123',
    uploadedBy: 'Ana Reyes',
    preserveExistingEmptyDefaults: true,
  });

  // Chapter 1 gets v2 while preserving v1 intact (no overwritten history!)
  const ch1 = updated.find(s => /chapter\s+1/i.test(s.title));
  assert.ok(ch1);
  assert.equal(ch1.versions.length, 2);
  assert.equal(ch1.versions[0].versionNumber, 2);
  assert.equal(ch1.versions[1].draftText, 'Existing manually authored Chapter 1 text.');

  // Immutable baseline stored separately
  const baseline = updated.find(s => s.id === BASELINE_SECTION_ID);
  assert.ok(baseline);
  assert.equal(baseline.versions[0].fileId, 'file-thesis-99');

  // Re-importing same fingerprint triggers duplicate detection
  const dup = findDuplicateImport(updated, 'sha256-abc123', 'different-file-id');
  assert.ok(dup);
  assert.equal(dup.matchedBy, 'fingerprint');
});

test('AC-8, AC-9, AC-10 & AC-11: Independent chapter edit keeps baseline intact, reorder updates manuscript, edit triggers stale status, historical compositions & versions stay recoverable', () => {
  const detected = detectDocumentStructure([
    makePage(1, ['Chapter 1: Introduction', 'Intro v1 body text.']),
    makePage(2, ['Chapter 2: Literature Review', 'Lit review v1 body text.']),
  ]).sections;

  let sections = applyScrapedSectionsToProject(makeDefaultSections(), detected, {
    sourceFileId: 'orig-file-1',
    sourceFileName: 'manuscript.docx',
    sourceFileType: 'DOCX',
    sourceFingerprint: 'fp-manuscript-1',
    uploadedBy: 'Ben Cruz',
  });

  // Assemble & save Composition v1
  const assembled1 = assembleUnifiedManuscript(sections, { documentTitle: 'My Thesis' });
  assert.equal(assembled1.members.length, 2);
  assert.match(assembled1.markdown, /Intro v1 body text/);

  const saved1 = saveManuscriptComposition(sections, assembled1, 'Ben Cruz');
  sections = saved1.sections;
  assert.equal(saved1.compositionVersion, 1);

  // Immediately after saving, composition is NOT stale
  let comps = getManuscriptCompositions(sections);
  assert.equal(isCompositionStale(comps[0].compositionMeta, sections).stale, false);

  // Progress calculation ignores internal unified-manuscript container
  const progress = computeProjectProgress({ status: 'Active', sections, tasks: [] });
  assert.equal(progress.progress, 100);

  // AC-8 & AC-10: Edit Chapter 1 (save v2) -> baseline file unchanged AND composition becomes stale
  sections = sections.map(s =>
    /chapter\s+1/i.test(s.title)
      ? {
          ...s,
          versions: [
            {
              versionNumber: 2,
              type: 'draft',
              url: '',
              draftText: 'Intro v2 revised body text.',
              uploadedBy: 'Ben Cruz',
              uploadedAt: '2026-02-01',
            },
            ...s.versions,
          ],
        }
      : s,
  );

  const baselineAfterEdit = sections.find(s => s.id === BASELINE_SECTION_ID);
  assert.equal(baselineAfterEdit?.versions[0].fileId, 'orig-file-1');

  const staleAfterEdit = isCompositionStale(comps[0].compositionMeta, sections);
  assert.equal(staleAfterEdit.stale, true);
  assert.ok(staleAfterEdit.reasons.some(r => /changed from v1 to v2/i.test(r)));

  // AC-9: Reorder chapters -> assembled manuscript reflects new order
  const ch1Idx = sections.findIndex(s => /chapter\s+1/i.test(s.title));
  const ch2Idx = sections.findIndex(s => /chapter\s+2/i.test(s.title));
  const reordered = [...sections];
  [reordered[ch1Idx], reordered[ch2Idx]] = [reordered[ch2Idx], reordered[ch1Idx]];
  const assembled2 = assembleUnifiedManuscript(reordered, { documentTitle: 'My Thesis' });
  assert.match(assembled2.items[0].title, /Chapter 2/i);
  assert.match(assembled2.items[1].title, /Chapter 1/i);

  // Saving Composition v2 preserves Composition v1 intact (no silent overwrite)
  const saved2 = saveManuscriptComposition(reordered, assembled2, 'Ben Cruz');
  comps = getManuscriptCompositions(saved2.sections);
  assert.equal(comps.length, 2);
  assert.equal(comps[0].compositionMeta?.compositionVersion, 2);
  assert.equal(comps[1].compositionMeta?.compositionVersion, 1);

  // AC-11: Restoring Chapter 1 v1 recovers previous text cleanly
  const ch1Section = saved2.sections.find(s => /chapter\s+1/i.test(s.title));
  const v1 = ch1Section?.versions.find(v => v.versionNumber === 1);
  assert.equal(v1?.draftText, 'Intro v1 body text.');
});

// ─── Reference Checker Audit & Optional AI Citation Accuracy ──────────────────

test('Reference Audit: detects matched, missing, unused, and year-mismatched citations (APA & numeric)', () => {
  const fullManuscript = `
Chapter 1: Introduction

Prior research shows clear gains in group writing quality (Smith, 2021; Garcia & Lee, 2019).
Patel et al. (2022) confirmed similar findings, while Orphan (2020) was never added to the bibliography.
Numeric methods were also validated [1, 3].

References

[1] Smith, J. (2021). Collaborative Writing Systems. Journal of Research, 12(1), 1-15.
[2] Garcia, M., & Lee, K. (2020). Academic Editing Tools. Education Review, 8(3), 44-59.
[3] Patel, R., & Kim, S. (2022). Thesis Structure Mining. ACL Proceedings.
[4] Unused, A. (2018). An Uncited Background Paper.
`;

  const { bodyText, bibliographyEntries, hasHeading } = extractBibliographyBlock(fullManuscript);
  assert.equal(hasHeading, true);
  assert.equal(bibliographyEntries.length, 4);

  const inText = extractInTextCitations(bodyText);
  assert.ok(inText.some(c => c.author === 'Smith' && c.year === '2021'));
  assert.ok(inText.some(c => c.author === 'Orphan' && c.year === '2020'));
  assert.ok(inText.some(c => c.kind === 'numeric' && c.number === 1));

  const audit = auditManuscriptReferences(bodyText, bibliographyEntries);
  assert.ok(audit.missingFromBibliography.some(c => c.author === 'Orphan'));
  assert.ok(audit.unusedReferences.some(b => b.firstAuthor === 'Unused'));
  const garciaMatch = audit.matched.find(m => m.citation.author === 'Garcia');
  assert.ok(garciaMatch?.yearMismatch && /2019.*2020/.test(garciaMatch.yearMismatch));
});

test('Reference Checker: flags Crossref metadata year and author discrepancies deterministically', () => {
  const report = {
    title: 'Deep Learning',
    signals: [
      {
        source: 'Crossref',
        state: 'found',
        label: 'DOI registration found',
        detail: 'Deep Learning · Yann LeCun, Yoshua Bengio, Geoffrey Hinton · Nature · 2015',
      },
    ],
  };

  const mismatches = compareMetadataDiscrepancies(
    'Smith, J. (2017). Deep Learning. Nature. https://doi.org/10.1038/nature14539',
    report,
  );
  assert.equal(mismatches.length, 2);
  assert.ok(mismatches.some(m => /2017.*2015/.test(m)));
  assert.ok(mismatches.some(m => /Smith/.test(m)));
});

test('Optional AI Citation Accuracy: isolates cited claims, marks missing papers source-unavailable, and parses verdicts', () => {
  const body =
    'This sentence has no citation at all and must be skipped. Smith (2021) found that structured checkpoints reduced revision conflicts by 40 percent. MissingAuthor (2024) proposed a completely separate protocol.';

  const claims = extractCitedClaims(body);
  assert.equal(claims.length, 2);
  assert.equal(claims.some(c => /no citation/.test(c.sentence)), false);

  const chunks = buildDocumentChunks('src-smith', 'Smith 2021 Collaborative Checkpoints', [
    {
      sectionTitle: 'Results',
      text: 'Structured checkpoints reduced revision conflicts by 40 percent across 120 thesis teams in Smith 2021.',
      pageStart: 4,
      pageEnd: 4,
    },
  ]);

  const smithPassages = matchClaimToSources(claims[0], chunks);
  assert.ok(smithPassages.length >= 1);

  const missingPassages = matchClaimToSources(claims[1], chunks);
  assert.equal(missingPassages.length, 0);

  const batch = [
    { claim: claims[0], passages: smithPassages },
    { claim: claims[1], passages: missingPassages },
  ];
  const prompt = buildCitationAccuracyPrompt(batch);
  assert.ok(prompt.question.length <= 2000);
  assert.ok(prompt.excerpt.length <= 10000);

  const parsed = parseCitationAccuracyResponse(
    `${claims[0].id} | SUPPORTED | Page 4 directly reports a 40 percent reduction in revision conflicts.`,
    batch,
  );
  assert.equal(parsed[0].verdict, 'supported');
  assert.equal(parsed[0].supportingPassage?.pageLabel, 'p. 4');
  // Unavailable paper is NEVER classified as contradicted/unsupported!
  assert.equal(parsed[1].verdict, 'source-unavailable');

  // Cache key changes when manuscript or sources change
  const k1 = buildAccuracyCacheKey(body, ['fp1']);
  const k2 = buildAccuracyCacheKey(body, ['fp1']);
  const k3 = buildAccuracyCacheKey(body, ['fp1', 'fp2']);
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
});

// ─── 3-Mode Source-Grounded Research AI ──────────────────────────────────────

test('Grounded AI: BM25 retrieval packs [S#] excerpts safely under 10k chars and parses inline citations', () => {
  const chunks = buildDocumentChunks('ch-3', 'Chapter 3: Methodology', [
    {
      sectionTitle: 'Sampling',
      text: 'Participants were recruited from three engineering departments using stratified random sampling.',
      pageStart: 12,
      pageEnd: 12,
    },
    {
      sectionTitle: 'Interviews',
      text: 'Semi-structured interviews lasted 45 minutes and were coded thematically by two independent raters.',
      pageStart: 13,
      pageEnd: 13,
    },
  ]);

  const retrieved = retrieveRelevantPassages('How were participants sampled?', chunks);
  assert.ok(retrieved.length >= 1);
  assert.match(retrieved[0].chunk.text, /stratified random sampling/);

  const packed = packGroundedRequest('source-only', 'How were participants sampled?', chunks);
  assert.equal(packed.insufficientSources, false);
  assert.ok(packed.question.length <= 2000);
  assert.ok(packed.excerpt.length <= 10000);
  assert.ok(packed.passages.length >= 1);
  assert.equal(packed.passages[0].label, 'S1');

  // Source-only mode with zero matching sources flags insufficientSources without fabricating
  const emptyPacked = packGroundedRequest('source-only', 'What is the GDP of Mars?', []);
  assert.equal(emptyPacked.insufficientSources, true);

  // Citation parser links [S1] back to exact source passage
  const segments = parseGroundedCitations('Sampling used stratified random sampling [S1].', packed.passages);
  const citationSeg = segments.find(s => s.type === 'citation');
  assert.ok(citationSeg && citationSeg.type === 'citation');
  assert.equal(citationSeg.label, 'S1');
  assert.equal(citationSeg.passage?.sourceTitle, 'Chapter 3: Methodology');
});
