import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildReferenceAuditSummary,
  classifyReferenceItem,
  compareMetadataDiscrepancies,
  detectPossibleDuplicates,
  formatReferenceAuditMarkdown,
  parseReferences,
  REFERENCE_LIMIT,
  shortReferenceIssueTag,
  splitReferenceBlocks,
  stripReferencePrefix,
} from '../src/app/utils/references.ts';
import { checkReference } from '../src/app/utils/referenceChecks.ts';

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

test('trailing slash URL does not glue onto uppercase org/author line', () => {
  const sample = [
    'OECD. (2022). Skills outlook report. https://www.oecd.org/education/skills-outlook/',
    'UK Department for Education. (2019). Laboratory resources in UK schools.',
    'https://www.gov.uk/government/publications/laboratory-resources-in-uk-schools',
  ].join('\n');

  const { entries } = parseReferences(sample);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].kind, 'url');
  assert.equal(entries[0].value, 'https://www.oecd.org/education/skills-outlook/');
  assert.equal(entries[1].kind, 'url');
  assert.equal(entries[1].value, 'https://www.gov.uk/government/publications/laboratory-resources-in-uk-schools');
  assert.match(entries[1].citation, /^UK Department for Education/);
});

test('consecutive entries each containing a URL never glue together', () => {
  const sample = [
    'Wörner, S. (2022). Virtual labs note. https://example.org/worner',
    'Paytaren, A. (2023). Simulation design. https://example.org/paytaren',
    'Freeman, S. (2014). Active learning. https://doi.org/10.1073/pnas.1319030111',
    'Chernikova, O. (2020). Simulation-based learning. https://doi.org/10.3102/0034654320933544',
  ].join('\n');

  const { entries } = parseReferences(sample);
  assert.equal(entries.length, 4);
  assert.match(entries[0].citation, /^Wörner/);
  assert.match(entries[1].citation, /^Paytaren/);
  assert.equal(entries[2].kind, 'doi');
  assert.equal(entries[3].kind, 'doi');
});

test('thesis headings and notes are stripped as block breaks', () => {
  const sample = [
    'Chapter I References',
    'Abarca. (2024).',
    'Clean APA 7th Edition Reference List',
    'Aboobaker, N. (2022). Effectiveness of web-based learning environment. https://doi.org/10.1108/dlo-07-2021-0139',
    'RRL',
    'Source Verification Section (Manual Paste)',
    'Checked Duplications: 4 entries reviewed',
  ].join('\n');

  const { entries } = parseReferences(sample);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].citation, 'Abarca. (2024).');
  assert.equal(entries[1].kind, 'doi');
  assert.match(entries[1].citation, /^Aboobaker, N\./);
});

test('malformed DOIs like 100.1007/... are flagged with suggested fix', async () => {
  const sample = [
    'Brummer, L. (2024). Meta-analysis of digital feedback. https://doi.org/100.1007/s10984-024-09501-4',
    'Alt, D. (2023). Bare typo DOI. 100.1000/xyz-999',
  ].join('\n');

  const { entries } = parseReferences(sample);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries[0].malformedDoi, {
    raw: '100.1007/s10984-024-09501-4',
    suggested: '10.1007/s10984-024-09501-4',
  });
  assert.deepEqual(entries[1].malformedDoi, {
    raw: '100.1000/xyz-999',
    suggested: '10.1000/xyz-999',
  });

  let fetchCalled = false;
  const report = await checkReference(entries[0], async () => {
    fetchCalled = true;
    throw new Error('Should not call network for malformed DOI');
  });
  assert.equal(fetchCalled, false);
  assert.equal(report.signals[0].state, 'missing');
  assert.equal(report.signals[0].label, 'Malformed DOI');
  assert.match(report.signals[0].detail ?? '', /10\.1007\/s10984-024-09501-4/);
});

test('short stubs and bare topic headings return Incomplete reference without calling Crossref', async () => {
  let fetchCalled = false;
  const stubFetcher = async () => {
    fetchCalled = true;
    throw new Error('Should not hit Crossref');
  };

  for (const input of ['Abragan et al. (2025).', 'Li (2023)', 'Virtual-reality and metaverse systems']) {
    const report = await checkReference({ kind: 'citation', value: input }, stubFetcher);
    assert.equal(report.signals[0].label, 'Incomplete reference');
  }
  assert.equal(fetchCalled, false);
});

test('checkReference populates Crossref metadata including online/print years and author count', async () => {
  const mockCrossref = {
    message: {
      DOI: '10.1007/s10055-021-00607-1',
      title: ['Immersive virtual-reality computer-assembly serious game to enhance autonomous learning'],
      author: [
        { given: 'David', family: 'Checa' },
        { given: 'Ines', family: 'Miguel-Alonso' },
        { given: 'Andres', family: 'Bustillo' },
      ],
      'container-title': ['Virtual Reality'],
      publisher: 'Springer Science and Business Media LLC',
      volume: '27',
      issue: '4',
      page: '3301-3318',
      issued: { 'date-parts': [[2021]] },
      'published-online': { 'date-parts': [[2021]] },
      'published-print': { 'date-parts': [[2023]] },
    },
  };

  const report = await checkReference(
    { kind: 'doi', value: '10.1007/s10055-021-00607-1' },
    async () => new Response(JSON.stringify(mockCrossref), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  );
  assert.equal(report.metadata?.authorCount, 3);
  assert.equal(report.metadata?.onlineYear, 2021);
  assert.equal(report.metadata?.printYear, 2023);
  assert.equal(report.metadata?.volume, '27');
  assert.equal(report.metadata?.issue, '4');

  // OnlineFirst vs print year should not raise a hard Year mismatch
  const printCitation = 'Checa, D., Miguel-Alonso, I., & Bustillo, A. (2023). Immersive virtual-reality computer-assembly serious game to enhance autonomous learning. Virtual Reality, 27(4), 3301–3318.';
  assert.deepEqual(compareMetadataDiscrepancies(printCitation, report), []);
});

test('compareMetadataDiscrepancies detects title, initial, sole-author, incomplete-list, year, and issue mismatches', () => {
  // 1. Title mismatch on wrong DOI
  const wrongDoiReport = {
    signals: [{ source: 'Crossref', state: 'found', label: 'DOI registration found', detail: 'Unrelated Chemistry Paper' }],
    metadata: {
      title: 'Catalytic Hydrogenation of Aromatic Ketones Over Palladium Surfaces',
      authors: [{ given: 'Jane', family: 'Doe', full: 'Jane Doe' }],
      authorCount: 1,
      year: 2022,
    },
  };
  const titleWarnings = compareMetadataDiscrepancies(
    'Doe, J. (2022). Virtual laboratories for computer assembly instruction in higher education. https://doi.org/10.1000/wrong',
    wrongDoiReport,
  );
  assert.ok(titleWarnings.some(w => w.startsWith('Title mismatch:')));

  // 2. Author initial mismatch (Li, S. vs Jiaxing Li)
  const liReport = {
    signals: [{ source: 'Crossref', state: 'found', label: 'DOI registration found', detail: 'Effectiveness of virtual laboratory' }],
    metadata: {
      title: 'Effectiveness of virtual laboratory in engineering education: A meta-analysis',
      authors: [
        { given: 'Jiaxing', family: 'Li', full: 'Jiaxing Li' },
        { given: 'Wenhong', family: 'Liang', full: 'Wenhong Liang' },
      ],
      authorCount: 2,
      year: 2024,
    },
  };
  const liWarnings = compareMetadataDiscrepancies(
    'Li, S., & Liang, X. (2024). Effectiveness of virtual laboratory in engineering education: A meta-analysis.',
    liReport,
  );
  assert.ok(liWarnings.some(w => w.startsWith('Author initial mismatch:')));

  // 3. Sole author vs multi-author
  const soleReport = {
    signals: [{ source: 'Crossref', state: 'found', label: 'DOI registration found', detail: 'Web-based learning' }],
    metadata: {
      title: 'Effectiveness of web-based learning environment',
      authors: [{ given: 'Nimitha', family: 'Aboobaker', full: 'Nimitha Aboobaker' }],
      authorCount: 1,
      year: 2022,
    },
  };
  const soleWarnings = compareMetadataDiscrepancies(
    'Aboobaker, N., & Muneer, K. H. (2022). Effectiveness of web-based learning environment.',
    soleReport,
  );
  assert.ok(soleWarnings.some(w => w.startsWith('Author count mismatch:')));

  // 4. Incomplete author list (4 listed vs 6 actual)
  const osmanReport = {
    signals: [{ source: 'Crossref', state: 'found', label: 'DOI registration found', detail: 'PC assembly AR' }],
    metadata: {
      title: 'Using augmented reality application to reduce time completion and error rate in PC assembly',
      authors: [
        { given: 'S.', family: 'Osman', full: 'S. Osman' },
        { given: 'D. N.', family: 'Eh Phon', full: 'D. N. Eh Phon' },
        { given: 'N. A.', family: 'Omar', full: 'N. A. Omar' },
        { given: 'M. R. M.', family: 'Rameli', full: 'M. R. M. Rameli' },
        { given: 'N. S. A.', family: 'Alhassora', full: 'N. S. A. Alhassora' },
        { given: 'T.', family: 'Gusman', full: 'T. Gusman' },
      ],
      authorCount: 6,
      year: 2020,
      volume: '4',
      issue: '3',
    },
  };
  const osmanWarnings = compareMetadataDiscrepancies(
    'Osman, S., Eh Phon, D. N., Omar, N. A., & Rameli, M. R. M. (2020). Using augmented reality application to reduce time completion and error rate in PC assembly. JOIV, 4(4), 245–250.',
    osmanReport,
  );
  assert.ok(osmanWarnings.some(w => w.startsWith('Incomplete author list:')));
  assert.ok(osmanWarnings.some(w => w.startsWith('Issue mismatch:')));

  // 5. Year + issue mismatch (Wahyudi 2023 7(1) vs 2024 7(2))
  const wahyudiReport = {
    signals: [{ source: 'Crossref', state: 'review', label: 'Possible title match', detail: 'Understanding Virtual Laboratories' }],
    metadata: {
      title: 'Understanding Virtual Laboratories in Engineering Education: A Systematic Literature Review',
      authors: [{ given: 'A.', family: 'Wahyudi', full: 'A. Wahyudi' }],
      authorCount: 1,
      year: 2024,
      volume: '7',
      issue: '2',
    },
  };
  const wahyudiWarnings = compareMetadataDiscrepancies(
    'Wahyudi, A. (2023). Understanding virtual laboratories in engineering education: A systematic literature review. IJPTE, 7(1), 12–28.',
    wahyudiReport,
  );
  assert.ok(wahyudiWarnings.some(w => w.startsWith('Year mismatch:')));
  assert.ok(wahyudiWarnings.some(w => w.startsWith('Issue mismatch:')));
});

test('detectPossibleDuplicates catches same-year variants and stubs without merging different years', () => {
  const { entries } = parseReferences([
    'Fitri, I. N., & Dewanto, A. (2017). Development and analysis of desktop-based learning media of computer assembly simulation. Jurnal Elektronika, 6(6).',
    'Fitri, I., & Dewanto, A. (2017). Development and analysis of desktop-based learning media of computer assembly simulation. E-JPTE, 7(1), 1–10.',
    'Checa et al. (2023).',
    'Checa, D., Miguel-Alonso, I., & Bustillo, A. (2023). Immersive virtual-reality computer-assembly serious game to enhance autonomous learning. Virtual Reality, 27, 3301–3318.',
    'Osman, S., Eh Phon, D. N., & Omar, N. A. (2020). Using augmented reality application to reduce time completion and error rate in PC assembly.',
    'Osman, S., Abdullah, A. Z., & Hazali, H. A. (2023). Augmented reality application: An approach to enhance students motivation in learning PC assembly.',
  ].join('\n\n'));

  const dupes = detectPossibleDuplicates(entries);
  assert.deepEqual(dupes.get(0), [2]);
  assert.deepEqual(dupes.get(1), [1]);
  assert.deepEqual(dupes.get(2), [4]);
  assert.deepEqual(dupes.get(3), [3]);
  assert.equal(dupes.get(4), undefined);
  assert.equal(dupes.get(5), undefined);
});

test('checkReference falls back to OpenAlex for DOIs and non-Crossref citations', async () => {
  // 1. DOI 404 on Crossref and DataCite -> OpenAlex resolves
  const openAlexDoiWork = {
    id: 'https://openalex.org/W123456789',
    doi: 'https://doi.org/10.30630/joiv.4.3.245',
    display_name: 'Using augmented reality application to reduce time completion and error rate in PC assembly',
    publication_year: 2020,
    authorships: [
      { author: { display_name: 'S. Osman' } },
      { author: { display_name: 'D. N. Eh Phon' } },
      { author: { display_name: 'N. A. Omar' } },
      { author: { display_name: 'M. R. M. Rameli' } },
      { author: { display_name: 'N. S. A. Alhassora' } },
      { author: { display_name: 'T. Gusman' } },
    ],
    primary_location: { source: { display_name: 'International Journal on Informatics Visualization' } },
    biblio: { volume: '4', issue: '3', first_page: '166', last_page: '171' },
  };
  const doiReport = await checkReference(
    { kind: 'doi', value: '10.30630/joiv.4.3.245' },
    async url => {
      if (String(url).includes('api.openalex.org')) {
        return new Response(JSON.stringify(openAlexDoiWork), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('', { status: 404 });
    },
  );
  assert.equal(doiReport.signals[0].source, 'OpenAlex');
  assert.equal(doiReport.signals[0].state, 'found');
  assert.equal(doiReport.metadata?.authorCount, 6);
  assert.equal(doiReport.metadata?.volume, '4');
  assert.equal(doiReport.metadata?.issue, '3');

  // 2. Citation 0 matches on Crossref -> OpenAlex fallback matches + compareMetadataDiscrepancies works
  const openAlexSearch = {
    results: [
      {
        id: 'https://openalex.org/W987654321',
        doi: null,
        display_name: 'Using experiential learning theory to improve teaching and learning in higher education',
        publication_year: 2024,
        authorships: [
          { author: { display_name: 'L. Y. Jonathan' } },
          { author: { display_name: 'M. N. Laik' } },
        ],
        primary_location: {
          landing_page_url: 'https://eric.ed.gov/?id=EJ1463448',
          source: { display_name: 'European Journal of Education' },
        },
        biblio: { volume: '7', issue: '2', first_page: '18', last_page: '33' },
      },
    ],
  };
  const citationText = 'Jonathan, L. Y., & Laik, M. N. (2024). Using experiential learning theory to improve teaching and learning in higher education. European Journal of Education, 7(1), 1–10.';
  const citationReport = await checkReference(
    { kind: 'citation', value: citationText },
    async url => {
      if (String(url).includes('api.crossref.org')) {
        return new Response(JSON.stringify({ message: { items: [] } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify(openAlexSearch), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  );
  assert.equal(citationReport.signals[0].source, 'OpenAlex');
  assert.equal(citationReport.signals[0].label, 'Possible title match');
  assert.equal(citationReport.suggestedUrl, 'https://eric.ed.gov/?id=EJ1463448');

  const warnings = compareMetadataDiscrepancies(citationText, citationReport);
  assert.ok(warnings.some(w => w.startsWith('Issue mismatch:')));
});

test('buildReferenceAuditSummary computes readiness, counts, priority order, and Markdown report', () => {
  const makeItem = (index, entry, report, discrepancies = [], duplicateRefs = []) => {
    const category = classifyReferenceItem(entry, report, discrepancies, duplicateRefs);
    const issueTag = shortReferenceIssueTag(entry, report, discrepancies, duplicateRefs, category);
    return { index, entry, report, discrepancies, duplicateRefs, category, issueTag };
  };

  // 1. needs-fixes with malformed DOI prioritized ahead of metadata mismatch and stub
  const items = [
    makeItem(
      0,
      { kind: 'citation', value: 'Li (2023)', citation: 'Li (2023)' },
      { signals: [{ source: 'Input', state: 'review', label: 'Incomplete reference', detail: 'Short stub.' }] },
    ),
    makeItem(
      1,
      { kind: 'doi', value: '10.1000/meta', citation: 'Wahyudi (2023).' },
      { signals: [{ source: 'Crossref', state: 'found', label: 'DOI registration found' }] },
      ['Year mismatch: citation lists 2023, while Crossref records 2024.'],
    ),
    makeItem(
      2,
      {
        kind: 'doi',
        value: '100.1007/s10984-024-09501-4',
        citation: 'Brummer (2024). https://doi.org/100.1007/s10984-024-09501-4',
        malformedDoi: { raw: '100.1007/s10984-024-09501-4', suggested: '10.1007/s10984-024-09501-4' },
      },
      { signals: [{ source: 'DOI check', state: 'missing', label: 'Malformed DOI' }] },
    ),
    makeItem(
      3,
      { kind: 'url', value: 'https://example.org/', citation: 'Example (2024). https://example.org/' },
      {
        signals: [
          { source: 'Google Public DNS', state: 'found', label: 'Domain resolves' },
          { source: 'Wayback Machine', state: 'found', label: 'Archived copy found' },
        ],
      },
    ),
  ];

  const summary = buildReferenceAuditSummary(items, 5);
  assert.equal(summary.readiness, 'needs-fixes');
  assert.equal(summary.headline, 'Needs corrections before submission');
  assert.equal(summary.exactDuplicatesSkipped, 5);
  assert.equal(summary.doiTotal, 2);
  assert.equal(summary.doiVerified, 1);
  assert.equal(summary.webTotal, 1);
  assert.equal(summary.webResolved, 1);
  assert.equal(summary.webArchived, 1);
  assert.equal(summary.counts.verified, 1);
  assert.equal(summary.counts.attention, 3);
  assert.deepEqual(
    summary.topIssues.map(issue => issue.tag),
    ['Malformed DOI', 'Year mismatch', 'Incomplete stub'],
  );

  const md = formatReferenceAuditMarkdown(summary, items);
  assert.match(md, /# Reference Audit Report/);
  assert.match(md, /Needs corrections before submission/);
  assert.match(md, /Malformed DOI/);
  assert.match(md, /Year mismatch/);

  // 2. needs-review when only unverified items exist
  const reviewOnly = buildReferenceAuditSummary(
    [
      makeItem(
        0,
        { kind: 'citation', value: 'Unlisted paper (2022). Some long local thesis title.', citation: 'Unlisted paper (2022). Some long local thesis title.' },
        { signals: [{ source: 'Crossref / OpenAlex', state: 'review', label: 'No clear title match' }] },
      ),
    ],
    0,
  );
  assert.equal(reviewOnly.readiness, 'needs-review');

  // 3. ready when all entries have evidence and zero issues
  const ready = buildReferenceAuditSummary([items[3]], 0);
  assert.equal(ready.readiness, 'ready');
});
