import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseReferences,
  REFERENCE_LIMIT,
  splitReferenceBlocks,
  stripReferencePrefix,
} from '../src/app/utils/references.ts';

test('REFERENCE_LIMIT supports typical thesis bibliographies', () => {
  assert.equal(REFERENCE_LIMIT, 250);
});

test('screenshot sample merges wrapped [RL18]/[RL19] entries and hyphen-broken URL', () => {
  const sample = [
    'Journal of Educational Data Mining. https://jedm.educationaldatamining.org/index.php/JEDM/article/view/612',
    '[RL18] Elmoazen et al. (2023). Learning analytics in virtual laboratories: A systematic literature review of empirical',
    'research. Smart Learning Environments, 10, Article 23. https://doi.org/10.1186/s40561-023-00244-y',
    '[RL19] Pfeiffer and Uckelmann. (2022). Fostering lab-based learning with learning analytics: A literature review.',
    'International Journal of Online and Biomedical Engineering. https://online-journals.org/index.php/i-',
    'joe/article/view/35073',
  ].join('\n');

  const blocks = splitReferenceBlocks(sample);
  assert.equal(blocks.length, 3);

  const { entries, duplicates } = parseReferences(sample);
  assert.equal(duplicates, 0);
  assert.equal(entries.length, 3);

  assert.equal(entries[0].kind, 'url');
  assert.equal(
    entries[0].value,
    'https://jedm.educationaldatamining.org/index.php/JEDM/article/view/612',
  );

  assert.equal(entries[1].kind, 'doi');
  assert.equal(entries[1].value, '10.1186/s40561-023-00244-y');
  assert.match(entries[1].citation, /^Elmoazen et al\. \(2023\)/);
  assert.match(entries[1].citation, /Smart Learning Environments/);

  assert.equal(entries[2].kind, 'url');
  assert.equal(
    entries[2].value,
    'https://online-journals.org/index.php/i-joe/article/view/35073',
  );
  assert.match(entries[2].citation, /^Pfeiffer and Uckelmann\. \(2022\)/);
  assert.match(entries[2].citation, /i-joe\/article\/view\/35073$/);
});

test('30 wrapped [RL1]-[RL30] entries parse as 30 logical references', () => {
  const lines = [];
  for (let i = 1; i <= 30; i++) {
    lines.push(`[RL${i}] Author${i}, A. (202${i % 5}). Study number ${i} about learning`);
    lines.push(`analytics in virtual labs. Journal of Testing, ${i}, 10–20.`);
    lines.push(`https://doi.org/10.1186/s40561-023-${String(i).padStart(5, '0')}-x`);
  }
  const { entries, duplicates } = parseReferences(lines.join('\n'));
  assert.equal(duplicates, 0);
  assert.equal(entries.length, 30);
  assert.ok(entries.length <= REFERENCE_LIMIT);
  assert.ok(entries.every(entry => entry.kind === 'doi'));
});

test('simple one-per-line root URL and bare DOI stay separate', () => {
  const { entries } = parseReferences('https://example.org/\n10.1038/nature14539');
  assert.equal(entries.length, 2);
  assert.equal(entries[0].kind, 'url');
  assert.equal(entries[0].value, 'https://example.org/');
  assert.equal(entries[1].kind, 'doi');
  assert.equal(entries[1].value, '10.1038/nature14539');
});

test('wrapped doi.org root joins bare DOI on next line', () => {
  const { entries } = parseReferences('https://doi.org/\n10.1186/s40561-023-00244-y');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].kind, 'doi');
  assert.equal(entries[0].value, '10.1186/s40561-023-00244-y');
});

test('unnumbered multi-line APA bibliography merges continuations and splits entries', () => {
  const sample = [
    'Smith, J. A., & Lee, K. (2021). Collaborative research workflows in higher',
    'education: A multi-institution study. Computers & Education, 168, 104192.',
    'https://doi.org/10.1016/j.compedu.2021.104192',
    'Garcia, M. (2020). Citation verification practices among undergraduate thesis',
    'writers in computing programs. Journal of Academic Librarianship, 46(3).',
    'Patel, R. (2022). Lightweight version control for scholarly writing. Science',
    'Publishing Quarterly, 12(1), 45–60.',
  ].join('\n');

  const { entries } = parseReferences(sample);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].kind, 'doi');
  assert.equal(entries[0].value, '10.1016/j.compedu.2021.104192');
  assert.equal(entries[1].kind, 'citation');
  assert.match(entries[1].citation, /^Garcia, M\. \(2020\)/);
  assert.equal(entries[2].kind, 'citation');
  assert.match(entries[2].citation, /^Patel, R\. \(2022\)/);
});

test('numbered and bracketed numeric wrapped entries parse and deduplicate', () => {
  const sample = [
    '1. Brown, T. (2020). Wrapped numbered citation line one',
    'continued on line two. https://example.com/articles/one',
    '2) Green, S. (2021). Duplicate link test.',
    'https://example.com/articles/one',
    '[1] White, P. (2019). Bracketed numeric entry spanning',
    'two lines. https://doi.org/10.1000/xyz123',
  ].join('\n');

  assert.equal(stripReferencePrefix('[RL18] Elmoazen et al.'), 'Elmoazen et al.');
  assert.equal(stripReferencePrefix('[2023] Not a marker'), '[2023] Not a marker');

  const { entries, duplicates } = parseReferences(sample);
  assert.equal(entries.length, 2);
  assert.equal(duplicates, 1);
  assert.equal(entries[0].kind, 'url');
  assert.equal(entries[0].value, 'https://example.com/articles/one');
  assert.equal(entries[1].kind, 'doi');
  assert.equal(entries[1].value, '10.1000/xyz123');
});

test('mixed [RL18]/[RL19] and unmarked APA section split cleanly', () => {
  const sample = [
    '[RL18] Elmoazen et al. (2023). Learning analytics in virtual laboratories.',
    'Smart Learning Environments, 10, Article 23. https://doi.org/10.1186/s40561-023-00244-y',
    '[RL19] Pfeiffer and Uckelmann. (2022). Fostering lab-based learning.',
    'International Journal of Online and Biomedical Engineering. https://online-journals.org/index.php/i-',
    'joe/article/view/35073',
    'De Jong, T., & Lazonder, A. W. (2022). Inquiry learning and virtual',
    'experiments in science education. Review of Educational Research, 92(6), 911–952.',
    'https://doi.org/10.3102/00346543221079417',
    'Xiang, X. L., Chen, F., & Lan, S. H. (2023). Connecting device for connecting an electrical device under test to a test',
    'instrument (U.S. Patent No. 11,726,110). U.S. Patent and Trademark Office.',
    'https://patents.google.com/patent/US11726110B2/en',
    'Miller, S. (2021). Qualitative thesis coding practices in engineering education.',
    'Springer, Cham.',
    'Santos, R. L., & Cruz, A. (2022). Capstone repository workflows. Journal of Systems, 8(2), 11–25.',
  ].join('\n');

  const { entries, duplicates } = parseReferences(sample);
  assert.equal(duplicates, 0);
  assert.equal(entries.length, 6);
  assert.equal(entries[0].kind, 'doi');
  assert.equal(entries[1].kind, 'url');
  assert.equal(entries[1].value, 'https://online-journals.org/index.php/i-joe/article/view/35073');
  assert.equal(entries[2].kind, 'doi');
  assert.equal(entries[2].value, '10.3102/00346543221079417');
  assert.match(entries[2].citation, /^De Jong, T\./);
  assert.equal(entries[3].kind, 'url');
  assert.equal(entries[3].value, 'https://patents.google.com/patent/US11726110B2/en');
  assert.match(entries[3].citation, /^Xiang, X\. L\./);
  assert.equal(entries[4].kind, 'citation');
  assert.match(entries[4].citation, /^Miller, S\. \(2021\).*Springer, Cham\.$/);
  assert.equal(entries[5].kind, 'citation');
  assert.match(entries[5].citation, /^Santos, R\. L\./);
});

test('110-reference thesis bibliography parses under REFERENCE_LIMIT', () => {
  const lines = [];
  for (let i = 1; i <= 110; i++) {
    lines.push(`Author${i}, A. (202${i % 5}). Thesis entry number ${i} spanning multiple`);
    lines.push(`lines in a bibliography. Journal of Science, ${i}, 1–10.`);
    lines.push(`https://doi.org/10.1000/thesis-${String(i).padStart(4, '0')}`);
  }
  const { entries, duplicates } = parseReferences(lines.join('\n'));
  assert.equal(duplicates, 0);
  assert.equal(entries.length, 110);
  assert.ok(entries.length <= REFERENCE_LIMIT);
});

test('PDF page numbers, References headings, and Retrieved tails are handled cleanly', () => {
  const sample = [
    'References',
    'Smith, J. (2020). Learning platforms in higher',
    '82',
    'education. Journal of EdTech, 4(1), 10–22.',
    'https://example.org/platforms/report',
    'Retrieved March 2024.',
    'Page 83',
    'Jones, K. (2021). Archive study. https://example.org/archive-study',
  ].join('\n');

  const { entries } = parseReferences(sample);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].kind, 'url');
  assert.equal(entries[0].value, 'https://example.org/platforms/report');
  assert.match(entries[0].citation, /higher education\./);
  assert.match(entries[0].citation, /Retrieved March 2024\.$/);
  assert.equal(entries[1].kind, 'url');
  assert.equal(entries[1].value, 'https://example.org/archive-study');
});
