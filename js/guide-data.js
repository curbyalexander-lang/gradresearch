// Content shared by the student guide and the professor dashboard.
// Edit wording, checklists, criteria and milestones here.

export const FORMATS = {
  poster: {
    name: 'Festival poster',
    what: 'A research or pedagogy poster presented at the College of Education Research & Pedagogy Festival each spring. Accelerated Master\'s clinical teacher candidates are eligible to present.',
    best: 'You want to test a question in your own classroom and talk about it with an audience.',
    make: ['Your full project work: question, literature review, method, findings, analysis, implications, limitations', 'A poster on the festival template, with the completed festival checklist', 'An audio voiceover embedded in the final poster', 'An in-person presentation at the festival'],
    extra: '<p style="margin-top:8px"><strong>Course deadlines:</strong> poster draft by early March; final project by mid-April.</p><p class="note">Festival deadlines, from the 2026 cycle, for reference. Confirm this year\'s festival dates on the College of Education website.</p><div class="fest"><div><b>Nov 21</b><span>Intent to Participate form due (previous fall)</span></div><div><b>Mar 9</b><span>Poster and checklist due for committee review</span></div><div><b>Mar 30</b><span>Committee feedback emailed to presenters</span></div><div><b>Apr 6</b><span>Final poster with embedded audio voiceover due</span></div><div><b>Apr 14</b><span>Festival, BLUU Ballroom</span></div></div><p class="note">Recommended poster content: title; background; purpose and research questions; methods; results showing whether your questions were answered; limitations; and how your findings are useful to others. Work with your Graduate Advisor or a faculty mentor, and plan for the intent form in the fall.</p>',
    checks: ['Intent to Participate submitted', 'Advisor or faculty mentor confirmed', 'IRB question asked before collecting data', 'Full written project drafted', 'Poster draft on the festival template, by early March', 'Festival checklist completed', 'Submitted for committee review', 'Committee feedback addressed', 'Audio voiceover embedded', 'Final poster submitted', 'Presented at the festival'],
  },
  litrev: {
    name: 'Comprehensive literature review',
    what: 'An in-depth, publication-style synthesis of research on a critical issue in education, such as chronic absenteeism, AI in K-12 classrooms, or retention of new teachers.',
    best: 'You\'re drawn to a big issue and want to become an expert in what research says about it.',
    make: ['An introduction stating the issue and your guiding question', 'A method section: databases, search terms, date range, inclusion and exclusion criteria, and how many sources you screened and kept', 'A thematic synthesis organized by idea, not by article', 'An analysis of patterns, disagreements, quality of evidence, and gaps', 'Implications for practice and for future research, and limitations of the review', 'An APA 7 reference list'],
    extra: '<p class="note" style="margin-top:8px">Your implementation is the review method itself. Document it so another person could repeat your search.</p>',
    checks: ['Guiding question approved', 'Search protocol written', 'Search log kept', 'Screening record of sources kept and excluded', 'Synthesis matrix complete', 'Themes outlined', 'Full draft complete', 'Advisor feedback addressed', 'APA 7 references verified', 'Final paper submitted'],
  },
  unit: {
    name: 'Instructional unit website',
    what: 'A public website presenting a unit built around an innovative pedagogical strategy, ready for other teachers to use, along with the evidence from teaching it.',
    best: 'You\'ll teach a unit in your placement and want to leave something other teachers can adopt.',
    make: ['Home: overview, grade, subject, standards, and your research question', 'Research base: the literature behind the strategy', 'Unit plan, lessons, materials and assessments that others can copy', 'Implementation story: what you taught and what changed', 'Evidence and analysis: what students learned', 'Implications for teachers, limitations, and references'],
    extra: '<p class="note" style="margin-top:8px">Any site builder your instructor approves works, such as Google Sites. Check every page for student names, faces and identifiable work before you share the link.</p>',
    checks: ['Strategy chosen and justified with research', 'Unit plan and lessons written', 'Materials and assessments ready to share', 'Unit taught in placement', 'Evidence collected', 'All website pages built', 'Privacy check of every page', 'A peer tested the site', 'Accessibility check: alt text, headings, readable links', 'Final link submitted'],
  },
  tool: {
    name: 'Technological tool',
    what: 'A tool you develop, implement, evaluate and revise. It can be a tool your students use, such as an interactive simulation or a custom chatbot for practice, or a tool you use as the teacher, such as a progress-monitoring spreadsheet, a feedback generator, or a web app you build with AI help to plan or differentiate lessons.',
    best: 'You see a specific teaching or learning problem that a tool, used by you or by your students, could help solve, and you like to build.',
    make: ['A statement of the teaching or learning need, with research on it and on similar tools', 'Design goals that say what the tool must do', 'Version 1, used in your classroom by your students or by you', 'Evaluation data: usage, evidence of its effect on learning or teaching, and student or teacher feedback', 'Version 2, with a change log explaining each revision', 'A write-up with findings, analysis, implications and limitations'],
    extra: '<p class="note" style="margin-top:8px">Check student data privacy before you or your students use any tool, especially one that holds student information. Avoid collecting personal information, and follow district rules on approved apps.</p>',
    checks: ['Teaching or learning need defined with research', 'Design goals written', 'Version 1 built', 'Privacy and district approval checked', 'Version 1 used in the classroom', 'Evaluation data collected', 'Version 2 built', 'Change log complete', 'Write-up complete', 'Final link submitted'],
  },
};

export const formatName = (k) => FORMATS[k]?.name || (k === 'other' ? 'Other approved format' : '');

export const DATA = ['Pre/post assessment', 'Work samples scored with a rubric', 'Exit tickets', 'Observation notes or tallies', 'Student survey', 'Student reflections or interviews', 'Teaching journal', 'Mentor teacher feedback', 'Tool usage data', 'Search log (literature review)'];

export const PERMS = ['Mentor teacher agreed', 'Campus administrator informed or agreed', 'Advisor approved the plan', 'IRB question asked and answered', 'District research policy checked'];

export const RUB = ['My question is focused, open, and answerable in my timeframe.', 'My literature review synthesizes credible, current sources by theme.', 'My implementation is described clearly enough for someone to repeat it.', 'My evidence lines up with my research question.', 'My findings are reported honestly, including surprises.', 'My analysis explains how I made sense of the evidence and connects it to the literature.', 'My implications give teachers specific, practical advice tied to my findings.', 'My limitations are named honestly, with ideas for future work.', 'I protected student privacy and had the permissions I needed.', 'My work is polished: clear writing, APA 7, accessible design.'];
export const RLV = ['Not yet', 'Getting there', 'Ready'];

// [position, milestone, note, fixed date]. Positions 1-15 are spread from the student's start date to the
// mid-April due date; for the festival poster, position 11 is pinned to the early-March poster draft.
export const DUE = { m: 3, d: 15, label: 'Mid-April' }, DRAFT = { m: 2, d: 2, label: 'Early March' };
export const MS = [[1, 'Choose your format and meet your advisor', 'Bring two or three topic ideas, and leave with an approved direction.'], [2, 'Draft your research question', 'Use the question builder and get feedback.'], [3, 'Search the literature', 'Fill in your synthesis matrix as you read.'], [4, 'Finalize your implementation plan and permissions', 'Mentor teacher, campus, advisor. Ask about IRB before collecting any data.'], [5, 'Draft the literature review', 'Organize it by theme.'], [6, 'Begin implementation and data collection', 'Tool: start using version 1 in your classroom. Literature review: run and log your search.'], [10, 'Finish data collection', 'Tool: revise into version 2.'], [11, 'Analyze your evidence', 'Code themes, compare scores, connect to the literature.'], [12, 'Draft findings, analysis, implications and limitations', ''], [13, 'Send a full draft to your advisor', ''], [14, 'Revise and polish', 'APA 7, accessibility and a privacy check.'], [15, 'Submit your final project', 'All projects are due by mid-April. Your course calendar gives the exact date.', 'due']];
export const MS_POSTER = [[1, 'Choose your format and meet your advisor', 'Confirm your festival Intent to Participate form was submitted in the fall.'], [2, 'Draft your research question', 'Use the question builder and get feedback.'], [3, 'Search the literature', 'Fill in your synthesis matrix as you read.'], [4, 'Finalize your implementation plan and permissions', 'Mentor teacher, campus, advisor. Ask about IRB before collecting any data.'], [5, 'Draft the literature review', 'Organize it by theme. You will condense it for the poster.'], [6, 'Begin implementation and data collection', 'Start early: your poster draft is due in early March.'], [8, 'Finish data collection', ''], [9, 'Analyze your evidence', 'Code themes, compare scores, connect to the literature.'], [10, 'Draft findings, analysis, implications and limitations', 'Lay them out on the festival poster template.'], [11, 'Poster draft due', 'Finish your poster draft by early March, with the festival checklist. Your course calendar gives the exact date.', 'draft'], [13, 'Revise from feedback', 'Address advisor and committee feedback, and record your audio voiceover.'], [14, 'Finish the full written project', 'APA 7 and a privacy check.'], [15, 'Submit your final project and present', 'All projects are due by mid-April. Your course calendar gives the exact date.', 'due']];

export const STAGES = [['Research question', 'A focused, open question'], ['Literature review', 'Sources synthesized by theme'], ['Implementation', 'Plan, evidence, permissions'], ['Findings and meaning', 'Findings, analysis, implications, limits']];

// Feedback can be tagged to a part of the plan.
export const SECTIONS = { general: 'General', question: 'Research question', literature: 'Literature review', implementation: 'Implementation', findings: 'Findings and meaning', deliverable: 'Deliverable' };

export const BLANK = { v: 1, name: '', format: '', topic: '', rq1: '', rq2: '', why: '', sources: [], themes: '', path: '', context: '', plan: '', data: [], perms: [], findings: '', analysis: '', implications: '', limitations: '', checks: {}, rubric: {}, start: '', weeks: 15, notes: '' };

export const normalize = (d) => {
  const s = { ...structuredClone(BLANK), ...(d || {}) };
  if (!Array.isArray(s.sources)) s.sources = [];
  if (!Array.isArray(s.data)) s.data = [];
  if (!Array.isArray(s.perms)) s.perms = [];
  if (!s.checks || typeof s.checks !== 'object') s.checks = {};
  if (!s.rubric || typeof s.rubric !== 'object') s.rubric = {};
  return s;
};

const filled = (s) => String(s || '').trim().length >= 15;

// Returns [question, literature, implementation, findings], each 0–1.
export function progress(s) {
  s = normalize(s);
  const rq = filled(s.rq1) ? (filled(s.why) ? 1 : 0.75) : (filled(s.topic) ? 0.2 : 0);
  const target = s.format === 'litrev' ? 25 : 10;
  const lit = Math.min(1, s.sources.filter((x) => x && x.c && x.c.trim()).length / target * 0.8 + (filled(s.themes) ? 0.2 : 0));
  const im = ((s.path ? 1 : 0) + (filled(s.plan) ? 1 : 0) + (s.data.length ? 1 : 0) + Math.min(1, s.perms.length / 3)) / 4;
  const fi = [s.findings, s.analysis, s.implications, s.limitations].filter(filled).length / 4;
  return [rq, lit, im, fi];
}
export const overall = (s) => Math.round(progress(s).reduce((a, b) => a + b, 0) / 4 * 100);
