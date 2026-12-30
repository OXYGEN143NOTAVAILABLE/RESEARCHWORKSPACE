import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyAcademicHeading,
  detectDocumentStructure,
} from '../src/app/utils/documentIntelligence.ts';
import {
  applyScrapedSectionsToProject,
} from '../src/app/utils/manuscriptComposition.ts';
import { SECTION_TITLES } from '../src/app/data/paper.ts';

function defaultProjectSections() {
  return SECTION_TITLES.map((title, index) => ({
    id: `section-${index}`,
    title,
    versions: [],
  }));
}

test('detects space-separated ALL-CAPS chapters 1 through 5 without punctuation', () => {
  const pages = [
    { pageNumber: 1, text: 'CHAPTER 1 THE PROBLEM AND ITS BACKGROUND\nThis study explores automated PC assembly verification tools for students.' },
    { pageNumber: 2, text: 'CHAPTER 2 REVIEW OF RELATED LITERATURE\nPrevious research demonstrates the effectiveness of visual assembly checklists.' },
    { pageNumber: 3, text: 'CHAPTER 3 METHODOLOGY\nWe used a developmental research design with forty undergraduate participants.' },
    { pageNumber: 4, text: 'CHAPTER 4 RESULTS AND DISCUSSION\nAccuracy improved by thirty percent compared with manual paper guides.' },
    { pageNumber: 5, text: 'CHAPTER 5 SUMMARY, CONCLUSIONS, AND RECOMMENDATIONS\nGuided checklists significantly reduce hardware assembly errors.' },
  ];

  const result = detectDocumentStructure(pages, 'pc-assembly.pdf');
  assert.equal(result.detectedPattern, 'five-chapter');
  assert.equal(result.sections.length, 5);
  assert.match(result.sections[0].title, /^Chapter 1 — /i);
  assert.match(result.sections[4].title, /^Chapter 5 — /i);

  const mapped = applyScrapedSectionsToProject(defaultProjectSections(), result.sections, {
    sourceFileId: 'file-1',
    sourceFileName: 'pc-assembly.pdf',
    sourceFileType: 'PDF',
    sourceFingerprint: 'fp-1',
    uploadedBy: 'QA User',
    preserveExistingEmptyDefaults: true,
  });

  // Confirm all five canonical chapter slots (section-1..section-5) were populated!
  for (let i = 1; i <= 5; i++) {
    const slot = mapped.find(s => s.id === `section-${i}`);
    assert.ok(slot, `Expected section-${i} to exist`);
    assert.equal(slot.versions.length, 1, `Expected Chapter ${i} (section-${i}) to be populated`);
    assert.ok((slot.versions[0].draftText ?? '').length > 20);
  }
});

test('detects Roman numeral chapters and maps them into Chapters 1-5', () => {
  const pages = [
    { pageNumber: 1, text: 'CHAPTER I INTRODUCTION\nOverview of the capstone project scope and objectives.' },
    { pageNumber: 2, text: 'CHAPTER II REVIEW OF RELATED LITERATURE\nSynthesis of relevant systems engineering papers.' },
    { pageNumber: 3, text: 'CHAPTER III METHODOLOGY\nSystem architecture and evaluation methods described here.' },
    { pageNumber: 4, text: 'CHAPTER IV RESULTS\nUsability scores averaged 4.6 out of 5.0 across trials.' },
    { pageNumber: 5, text: 'CHAPTER V CONCLUSIONS\nFinal conclusions and recommendations for future cohorts.' },
  ];

  const result = detectDocumentStructure(pages, 'roman.pdf');
  assert.equal(result.detectedPattern, 'five-chapter');
  assert.equal(result.sections.length, 5);
  assert.match(result.sections[0].title, /^Chapter 1 — /i);
  assert.match(result.sections[3].title, /^Chapter 4 — /i);

  const mapped = applyScrapedSectionsToProject(defaultProjectSections(), result.sections, {
    sourceFileId: 'file-2',
    sourceFileName: 'roman.pdf',
    sourceFileType: 'PDF',
    sourceFingerprint: 'fp-2',
    uploadedBy: 'QA User',
    preserveExistingEmptyDefaults: true,
  });
  for (let i = 1; i <= 5; i++) {
    assert.equal(mapped.find(s => s.id === `section-${i}`)?.versions.length, 1);
  }
});

test('detects word-number chapters like Chapter One and Chapter Two', () => {
  const h1 = classifyAcademicHeading('Chapter One: Introduction');
  const h2 = classifyAcademicHeading('Chapter Two Review of Literature');
  assert.equal(h1?.sectionType, 'chapter');
  assert.equal(h1?.normalizedTitle, 'Chapter 1 — Introduction');
  assert.equal(h2?.sectionType, 'chapter');
  assert.equal(h2?.normalizedTitle, 'Chapter 2 — Review of Literature');
});

test('skips Table of Contents page so TOC entries do not hijack Chapters 1-5', () => {
  const pages = [
    {
      pageNumber: 1,
      text: [
        'TABLE OF CONTENTS',
        'Chapter 1 — Introduction .... 1',
        'Chapter 2 — Review of Related Literature    5',
        'Chapter 3 — Methodology .... 12',
        'Chapter 4 — Results and Discussion    18',
        'Chapter 5 — Conclusions .... 25',
      ].join('\n'),
    },
    {
      pageNumber: 2,
      text: 'Chapter 1 — Introduction\nThis is the real introduction paragraph with substantive background details and study objectives for the entire thesis.',
    },
    {
      pageNumber: 3,
      text: 'Chapter 2 — Review of Related Literature\nThis is the real literature review paragraph synthesizing multiple peer-reviewed journals and studies.',
    },
    {
      pageNumber: 4,
      text: 'Chapter 3 — Methodology\nThis is the real methodology paragraph detailing sampling, instruments, and statistical analysis procedures.',
    },
  ];

  const result = detectDocumentStructure(pages, 'toc-thesis.pdf');
  assert.equal(result.sections.length, 3);
  assert.equal(result.sections[0].startPage, 2);
  assert.match(result.sections[0].content, /real introduction paragraph/);
  assert.equal(result.sections[2].startPage, 4);
});

test('ignores prose sentences beginning with Chapter 1', () => {
  assert.equal(classifyAcademicHeading('Chapter 1 discusses the background of the study.'), null);
  assert.equal(classifyAcademicHeading('Chapter 2 reviews recent studies on solar microgrids'), null);
  assert.deepEqual(classifyAcademicHeading('CHAPTER 3 METHODOLOGY'), {
    sectionType: 'chapter',
    level: 1,
    normalizedTitle: 'Chapter 3 — METHODOLOGY',
    chapterNumber: 3,
    confidence: 'high',
  });
});

test('maps unprefixed standard 5-chapter headings into section-1 through section-5', () => {
  const pages = [
    { pageNumber: 1, text: 'I. INTRODUCTION\nReal introduction body text describing the core problem clearly.' },
    { pageNumber: 2, text: 'II. REVIEW OF RELATED LITERATURE\nReal literature review body text synthesizing prior work.' },
    { pageNumber: 3, text: 'III. METHODOLOGY\nReal methodology body text detailing design and instruments.' },
    { pageNumber: 4, text: 'IV. RESULTS AND DISCUSSION\nReal results and discussion body text showing findings.' },
    { pageNumber: 5, text: 'V. CONCLUSIONS AND RECOMMENDATIONS\nReal conclusions body text summarizing recommendations.' },
  ];

  const result = detectDocumentStructure(pages, 'unprefixed.pdf');
  assert.equal(result.sections.length, 5);

  const mapped = applyScrapedSectionsToProject(defaultProjectSections(), result.sections, {
    sourceFileId: 'file-3',
    sourceFileName: 'unprefixed.pdf',
    sourceFileType: 'PDF',
    sourceFingerprint: 'fp-3',
    uploadedBy: 'QA User',
    preserveExistingEmptyDefaults: true,
  });
  for (let i = 1; i <= 5; i++) {
    assert.equal(mapped.find(s => s.id === `section-${i}`)?.versions.length, 1);
  }
});
