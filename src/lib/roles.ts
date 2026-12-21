import type { RoleProfile, PayBenchmark } from './types';

/*
 * Entry-level role benchmarks for India.
 *
 * Pay figures are published numbers, each with its source and the date it was read.
 * Skill weights, DSA counts and CGPA cut-offs are Offerline's own guidance for scoring
 * readiness. They are not published hiring rules.
 */

const MASAI_FRESHER = 'https://www.masaischool.com/resources/fresher-salary-in-india-2027';
const DHEYA_SWE = 'https://www.dheya.com/insights/software-engineer-salary-india-2026-complete';
const JOBIPO_ROLES = 'https://jobipo.com/blog/average-salary-in-india-by-job-role';

const SWE_PAY: PayBenchmark[] = [
  {
    label: 'Associate Software Engineer, 0–1 yr (AmbitionBox, ~20,300 salaries)',
    value: '₹5.2–5.7 LPA',
    source: 'AmbitionBox, compiled by Masai School',
    url: MASAI_FRESHER,
    asOf: 'Dec 2026',
  },
  {
    label: 'Software Engineer, entry level average total pay (PayScale)',
    value: '₹5.37 LPA',
    source: 'PayScale, compiled by Masai School',
    url: MASAI_FRESHER,
    asOf: 'Nov 2026',
  },
  {
    label: 'Service companies, mass-hiring CTC (TCS, Infosys)',
    value: '₹3.6 LPA standard · ₹7–9 LPA digital/specialist',
    source: 'Dheya',
    url: DHEYA_SWE,
    asOf: '2026',
  },
  {
    label: 'Product companies, SDE-1 / L3 base salary',
    value: '₹18–35 LPA',
    source: 'Dheya',
    url: DHEYA_SWE,
    asOf: '2026',
  },
];

export const ROLE_PROFILES: RoleProfile[] = [
  {
    id: 'swe',
    title: 'Software Engineer',
    description: 'Generalist SDE roles at product and service companies',
    requiredSkills: [
      { skill: 'Data Structures', weight: 30, required: true },
      { skill: 'Algorithms', weight: 20, required: true },
      { skill: 'OOP', weight: 15, required: true },
      { skill: 'System Design', weight: 10, required: false },
      { skill: 'Git', weight: 5, required: true },
      { skill: 'SQL', weight: 10, required: false },
    ],
    niceToHave: ['Docker', 'Cloud', 'Testing', 'Open Source'],
    minCGPA: 7.0,
    dsaRequired: 200,
    projectsRequired: 2,
    internshipBonus: true,
    systemDesignRequired: false,
    avgPackage: '₹5.2–5.7 LPA median band (service) · ₹18–35 LPA base (top product)',
    payBenchmarks: SWE_PAY,
  },
  {
    id: 'frontend',
    title: 'Frontend Engineer',
    description: 'React / Next.js product UI roles',
    requiredSkills: [
      { skill: 'JavaScript', weight: 25, required: true },
      { skill: 'React', weight: 25, required: true },
      { skill: 'TypeScript', weight: 15, required: false },
      { skill: 'HTML', weight: 10, required: true },
      { skill: 'CSS', weight: 10, required: true },
      { skill: 'REST APIs', weight: 10, required: true },
    ],
    niceToHave: ['Next.js', 'Testing', 'Accessibility', 'Web Performance'],
    minCGPA: 6.5,
    dsaRequired: 100,
    projectsRequired: 3,
    internshipBonus: true,
    systemDesignRequired: false,
    avgPackage: 'No separate fresher band published; use the Software Engineer figures',
    payBenchmarks: SWE_PAY.slice(0, 2),
  },
  {
    id: 'backend',
    title: 'Backend Engineer',
    description: 'APIs, databases and services (Java, Node.js, Python, Go)',
    requiredSkills: [
      { skill: 'Data Structures', weight: 15, required: true },
      { skill: 'SQL', weight: 20, required: true },
      { skill: 'REST APIs', weight: 20, required: true },
      { skill: 'Node.js', weight: 10, required: false },
      { skill: 'Java', weight: 10, required: false },
      { skill: 'System Design', weight: 15, required: false },
      { skill: 'Docker', weight: 10, required: false },
    ],
    niceToHave: ['Redis', 'Kafka', 'Microservices', 'AWS'],
    minCGPA: 7.0,
    dsaRequired: 150,
    projectsRequired: 2,
    internshipBonus: true,
    systemDesignRequired: true,
    avgPackage: 'No separate fresher band published; use the Software Engineer figures',
    payBenchmarks: SWE_PAY,
  },
  {
    id: 'fullstack',
    title: 'Full-Stack Engineer',
    description: 'End-to-end product development',
    requiredSkills: [
      { skill: 'JavaScript', weight: 15, required: true },
      { skill: 'React', weight: 20, required: true },
      { skill: 'Node.js', weight: 20, required: true },
      { skill: 'SQL', weight: 15, required: true },
      { skill: 'REST APIs', weight: 15, required: true },
      { skill: 'Git', weight: 5, required: true },
    ],
    niceToHave: ['TypeScript', 'Docker', 'Cloud', 'Testing'],
    minCGPA: 7.0,
    dsaRequired: 120,
    projectsRequired: 3,
    internshipBonus: true,
    systemDesignRequired: false,
    avgPackage: 'No separate fresher band published; use the Software Engineer figures',
    payBenchmarks: SWE_PAY,
  },
  {
    id: 'data-analyst',
    title: 'Data Analyst',
    description: 'SQL, dashboards and business analysis',
    requiredSkills: [
      { skill: 'SQL', weight: 30, required: true },
      { skill: 'Excel', weight: 20, required: true },
      { skill: 'Python', weight: 15, required: false },
      { skill: 'Power BI', weight: 15, required: false },
      { skill: 'Statistics', weight: 15, required: true },
    ],
    niceToHave: ['Tableau', 'Pandas', 'A/B Testing', 'Looker'],
    minCGPA: 6.5,
    dsaRequired: 30,
    projectsRequired: 2,
    internshipBonus: true,
    systemDesignRequired: false,
    avgPackage: '₹4.7–5.2 LPA (Associate Data Analyst, 0–1 yr)',
    payBenchmarks: [
      {
        label: 'Associate Data Analyst, 0–1 yr (AmbitionBox, 539 salaries)',
        value: '₹4.7–5.2 LPA',
        source: 'AmbitionBox, compiled by Masai School',
        url: MASAI_FRESHER,
        asOf: 'Dec 2026',
      },
      {
        label: 'Data Analyst, entry level average total pay (PayScale)',
        value: '₹4.13 LPA',
        source: 'PayScale, compiled by Masai School',
        url: MASAI_FRESHER,
        asOf: 'Nov 2026',
      },
      {
        label: 'Data Analyst, fresher range',
        value: '₹4–8 LPA',
        source: 'Jobipo salary guide',
        url: JOBIPO_ROLES,
        asOf: '2026',
      },
    ],
  },
  {
    id: 'data-scientist',
    title: 'Data Scientist',
    description: 'Statistical modelling and machine learning',
    requiredSkills: [
      { skill: 'Python', weight: 25, required: true },
      { skill: 'Machine Learning', weight: 25, required: true },
      { skill: 'Statistics', weight: 20, required: true },
      { skill: 'SQL', weight: 15, required: true },
      { skill: 'Pandas', weight: 10, required: false },
    ],
    niceToHave: ['Deep Learning', 'Spark', 'Experiment Design', 'scikit-learn'],
    minCGPA: 7.0,
    dsaRequired: 60,
    projectsRequired: 3,
    internshipBonus: true,
    systemDesignRequired: false,
    avgPackage: '₹7–15 LPA fresher range',
    payBenchmarks: [
      {
        label: 'Data Scientist, fresher range',
        value: '₹7–15 LPA',
        source: 'Jobipo salary guide',
        url: JOBIPO_ROLES,
        asOf: '2026',
      },
    ],
  },
  {
    id: 'ai-ml',
    title: 'AI / ML Engineer',
    description: 'Training, evaluating and shipping ML models',
    requiredSkills: [
      { skill: 'Python', weight: 20, required: true },
      { skill: 'Machine Learning', weight: 20, required: true },
      { skill: 'Deep Learning', weight: 20, required: true },
      { skill: 'PyTorch', weight: 15, required: false },
      { skill: 'Data Structures', weight: 10, required: true },
      { skill: 'Docker', weight: 5, required: false },
    ],
    niceToHave: ['Transformers', 'MLOps', 'FastAPI', 'Vector Databases'],
    minCGPA: 7.5,
    dsaRequired: 120,
    projectsRequired: 3,
    internshipBonus: true,
    systemDesignRequired: false,
    avgPackage: '₹8.4–9.2 LPA (AmbitionBox estimate, 0–1 yr)',
    payBenchmarks: [
      {
        label: 'AI/ML Engineer, 0–1 yr (AmbitionBox estimate, no sample count)',
        value: '₹8.4–9.2 LPA',
        source: 'AmbitionBox, compiled by Masai School',
        url: MASAI_FRESHER,
        asOf: 'Dec 2026',
      },
      {
        label: 'Machine Learning Engineer, entry level average total pay (PayScale, 39 salaries)',
        value: '₹5.96 LPA',
        source: 'PayScale, compiled by Masai School',
        url: MASAI_FRESHER,
        asOf: 'Jul 2026',
      },
    ],
  },
  {
    id: 'devops',
    title: 'DevOps / Cloud Engineer',
    description: 'CI/CD, containers and cloud infrastructure',
    requiredSkills: [
      { skill: 'Linux', weight: 20, required: true },
      { skill: 'Docker', weight: 20, required: true },
      { skill: 'CI/CD', weight: 15, required: true },
      { skill: 'AWS', weight: 20, required: true },
      { skill: 'Kubernetes', weight: 15, required: false },
      { skill: 'Git', weight: 5, required: true },
    ],
    niceToHave: ['Terraform', 'Ansible', 'Prometheus', 'Bash'],
    minCGPA: 6.5,
    dsaRequired: 50,
    projectsRequired: 2,
    internshipBonus: true,
    systemDesignRequired: true,
    avgPackage: '₹5–10 LPA fresher range (Cloud Engineer)',
    payBenchmarks: [
      {
        label: 'Cloud Engineer (AWS/Azure/GCP), fresher range',
        value: '₹5–10 LPA',
        source: 'Jobipo salary guide',
        url: JOBIPO_ROLES,
        asOf: '2026',
      },
    ],
  },
  {
    id: 'business-analyst',
    title: 'Business Analyst',
    description: 'Requirements, process and metrics analysis',
    requiredSkills: [
      { skill: 'SQL', weight: 25, required: true },
      { skill: 'Excel', weight: 25, required: true },
      { skill: 'Communication', weight: 25, required: true },
      { skill: 'Power BI', weight: 10, required: false },
      { skill: 'Statistics', weight: 10, required: false },
    ],
    niceToHave: ['Python', 'JIRA', 'Product Analytics', 'Tableau'],
    minCGPA: 6.5,
    dsaRequired: 10,
    projectsRequired: 1,
    internshipBonus: true,
    systemDesignRequired: false,
    avgPackage: '₹5.5–6.1 LPA (Associate BA) · ₹3.8–4.2 LPA (Junior BA)',
    payBenchmarks: [
      {
        label: 'Associate Business Analyst, 0–1 yr (AmbitionBox, 826 salaries)',
        value: '₹5.5–6.1 LPA',
        source: 'AmbitionBox, compiled by Masai School',
        url: MASAI_FRESHER,
        asOf: 'Dec 2026',
      },
      {
        label: 'Junior Business Analyst, 0–1 yr (AmbitionBox, 492 salaries)',
        value: '₹3.8–4.2 LPA',
        source: 'AmbitionBox, compiled by Masai School',
        url: MASAI_FRESHER,
        asOf: 'Dec 2026',
      },
      {
        label: 'Business Analyst (IT), entry level average total pay (PayScale)',
        value: '₹4.58 LPA',
        source: 'PayScale, compiled by Masai School',
        url: MASAI_FRESHER,
        asOf: 'Sep 2026',
      },
    ],
  },
];

/** Market-wide reference points shown on the readiness page. */
export const MARKET_BENCHMARKS: PayBenchmark[] = [
  {
    label: 'B.Tech campus median CTC, top-10 institutes vs Tier 3 (Deloitte Campus Workforce Trends 2026; 257 employers, 505 campuses)',
    value: '₹18.7 lakh vs ₹5.75 lakh',
    source: 'Deloitte India, compiled by Masai School',
    url: MASAI_FRESHER,
    asOf: 'Aug 2026',
  },
  {
    label: 'Entry-level software engineer, India, median total pay incl. stock and bonus (Levels.fyi, 2,096 salaries; 25th–75th pct ₹7.4–23.9 L)',
    value: '₹14.3 lakh',
    source: 'Levels.fyi, compiled by Masai School',
    url: MASAI_FRESHER,
    asOf: 'Nov 2026',
  },
];

export function getRole(id: string): RoleProfile | undefined {
  return ROLE_PROFILES.find(r => r.id === id);
}
