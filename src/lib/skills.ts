import type { UserSkill } from './types';

/*
 * Skill-name matching. Students write "ReactJS", "react.js" or "React"; job posts write
 * "REST API", "RESTful APIs" or "REST". Everything is normalised and mapped through
 * aliases so they all count as the same skill.
 */

const ALIASES: Record<string, string[]> = {
  'data structures': ['dsa', 'data structure', 'data structures and algorithms', 'data structures & algorithms'],
  algorithms: ['dsa', 'algorithm', 'data structures and algorithms', 'competitive programming'],
  javascript: ['js', 'es6', 'ecmascript'],
  typescript: ['ts'],
  react: ['reactjs', 'react.js', 'react js'],
  'next.js': ['nextjs', 'next js', 'next'],
  'node.js': ['node', 'nodejs', 'node js', 'express', 'express.js'],
  'rest apis': ['rest api', 'rest', 'restful', 'restful apis', 'restful api', 'api development'],
  sql: ['mysql', 'postgresql', 'postgres', 'sqlite', 'oracle sql', 'sql server', 'pl/sql', 'dbms', 'databases', 'database'],
  'power bi': ['powerbi', 'power-bi'],
  'machine learning': ['ml', 'scikit-learn', 'sklearn'],
  'deep learning': ['dl', 'neural networks', 'cnn', 'rnn', 'transformers'],
  pytorch: ['torch'],
  'ci/cd': ['cicd', 'github actions', 'jenkins', 'gitlab ci', 'continuous integration'],
  aws: ['amazon web services', 'ec2', 's3', 'cloud', 'gcp', 'azure', 'google cloud'],
  cloud: ['aws', 'gcp', 'azure', 'google cloud'],
  kubernetes: ['k8s'],
  oop: ['object oriented programming', 'object-oriented programming', 'oops', 'java', 'c++'],
  'system design': ['hld', 'lld', 'low level design', 'high level design'],
  statistics: ['stats', 'probability', 'statistical analysis'],
  excel: ['ms excel', 'microsoft excel', 'spreadsheets', 'google sheets'],
  communication: ['public speaking', 'presentation', 'presentations'],
  linux: ['unix', 'bash', 'shell scripting'],
  pandas: ['numpy'],
  html: ['html5'],
  css: ['css3', 'tailwind', 'tailwindcss', 'sass', 'scss'],
  git: ['github', 'version control'],
};

export function normaliseSkill(name: string): string {
  return name.toLowerCase().replace(/\s+/g, ' ').replace(/[()]/g, '').trim();
}

function variantsOf(required: string): Set<string> {
  const key = normaliseSkill(required);
  const set = new Set<string>([key]);
  for (const alias of ALIASES[key] || []) set.add(alias);
  // reverse lookup: if "required" is itself listed as an alias of a canonical skill
  for (const [canonical, list] of Object.entries(ALIASES)) {
    if (list.includes(key)) set.add(canonical);
  }
  return set;
}

export function findUserSkill(skills: UserSkill[], required: string): UserSkill | undefined {
  const variants = variantsOf(required);
  // Prefer the exact name, then any alias
  const exact = skills.find(s => normaliseSkill(s.name) === normaliseSkill(required));
  if (exact) return exact;
  return skills.find(s => variants.has(normaliseSkill(s.name)));
}

export function hasSkill(skills: UserSkill[], required: string): boolean {
  return Boolean(findUserSkill(skills, required));
}

/** Skill list used to find skills in free text (resumes and job descriptions). */
export const TEXT_SKILLS: { name: string; patterns: RegExp[] }[] = [
  ['Python', ['python']],
  ['Java', ['java(?!\\s*script)']],
  ['C++', ['c\\+\\+', 'cpp']],
  ['C', ['\\bc(?= programming| language|\\s*,|\\s*/)']],
  ['C#', ['c#', '\\.net']],
  ['JavaScript', ['javascript', '\\bjs\\b', 'es6']],
  ['TypeScript', ['typescript']],
  ['Go', ['golang', '\\bgo\\b(?= ?(?:lang|developer|engineer|,|/))']],
  ['Rust', ['\\brust\\b']],
  ['Kotlin', ['kotlin']],
  ['Swift', ['\\bswift\\b']],
  ['PHP', ['\\bphp\\b']],
  ['React', ['react(?:\\.?js)?\\b']],
  ['Next.js', ['next\\.?js']],
  ['Angular', ['angular']],
  ['Vue', ['vue(?:\\.?js)?\\b']],
  ['HTML', ['\\bhtml5?\\b']],
  ['CSS', ['\\bcss3?\\b', 'tailwind']],
  ['Node.js', ['node(?:\\.?js)?\\b']],
  ['Express', ['express(?:\\.?js)?\\b']],
  ['Django', ['django']],
  ['Flask', ['flask']],
  ['FastAPI', ['fastapi']],
  ['Spring Boot', ['spring(?: boot)?\\b']],
  ['REST APIs', ['rest(?:ful)?\\s*apis?', '\\brest\\b']],
  ['GraphQL', ['graphql']],
  ['SQL', ['\\bsql\\b', 'mysql', 'postgres(?:ql)?', 'sqlite']],
  ['MongoDB', ['mongo(?:db)?']],
  ['Redis', ['\\bredis\\b']],
  ['Kafka', ['kafka']],
  ['AWS', ['\\baws\\b', 'amazon web services']],
  ['GCP', ['\\bgcp\\b', 'google cloud']],
  ['Azure', ['\\bazure\\b']],
  ['Docker', ['docker']],
  ['Kubernetes', ['kubernetes', '\\bk8s\\b']],
  ['CI/CD', ['ci\\s*/\\s*cd', 'github actions', 'jenkins']],
  ['Terraform', ['terraform']],
  ['Linux', ['linux', '\\bunix\\b']],
  ['Git', ['\\bgit\\b', 'github']],
  ['Data Structures', ['data structures?', '\\bdsa\\b']],
  ['Algorithms', ['algorithms?']],
  ['System Design', ['system design', 'distributed systems', '\\bhld\\b', '\\blld\\b']],
  ['OOP', ['\\boops?\\b', 'object[- ]oriented']],
  ['Operating Systems', ['operating systems?']],
  ['DBMS', ['\\bdbms\\b']],
  ['Computer Networks', ['computer networks?', 'networking']],
  ['Machine Learning', ['machine learning', '\\bml\\b']],
  ['Deep Learning', ['deep learning', 'neural networks?']],
  ['NLP', ['\\bnlp\\b', 'natural language processing']],
  ['Computer Vision', ['computer vision', 'opencv']],
  ['PyTorch', ['pytorch']],
  ['TensorFlow', ['tensorflow', 'keras']],
  ['scikit-learn', ['scikit-?learn', 'sklearn']],
  ['Pandas', ['pandas']],
  ['NumPy', ['numpy']],
  ['LLMs', ['\\bllms?\\b', 'large language models?', '\\brag\\b', 'langchain']],
  ['Statistics', ['statistics', 'statistical']],
  ['Excel', ['excel']],
  ['Power BI', ['power ?bi']],
  ['Tableau', ['tableau']],
  ['Spark', ['\\bspark\\b', 'pyspark']],
  ['Testing', ['unit test', 'jest', 'pytest', 'junit', 'test-driven', '\\btdd\\b']],
  ['Microservices', ['microservices?']],
  ['Agile', ['agile', 'scrum']],
].map(([name, patterns]) => ({
  name: name as string,
  patterns: (patterns as string[]).map(p => new RegExp(p, 'i')),
}));

export function extractSkillsFromText(text: string): string[] {
  return TEXT_SKILLS.filter(s => s.patterns.some(p => p.test(text))).map(s => s.name);
}
