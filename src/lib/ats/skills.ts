import type { KeywordCategory } from './types';

// ── Skill / tool dictionary with alias mapping ─────────────────────
// Each canonical term maps to an array of aliases (lowercased) that
// should all resolve to the same concept. This is what lets us match
// "JS" → "JavaScript", "node" → "Node.js", "k8s" → "Kubernetes", etc.

export interface SkillDef {
	canonical: string;
	category: KeywordCategory;
	aliases: string[];
}

export const SKILL_DEFS: SkillDef[] = [
	// Languages
	{ canonical: 'JavaScript', category: 'skill', aliases: ['javascript', 'js', 'ecmascript', 'es6', 'es2015'] },
	{ canonical: 'TypeScript', category: 'skill', aliases: ['typescript', 'ts'] },
	{ canonical: 'Python', category: 'skill', aliases: ['python', 'py'] },
	{ canonical: 'Java', category: 'skill', aliases: ['java'] },
	{ canonical: 'C++', category: 'skill', aliases: ['c++', 'cpp'] },
	{ canonical: 'C#', category: 'skill', aliases: ['c#', 'csharp', 'c sharp'] },
	{ canonical: 'Go', category: 'skill', aliases: ['golang', 'go lang'] },
	{ canonical: 'Rust', category: 'skill', aliases: ['rust'] },
	{ canonical: 'Ruby', category: 'skill', aliases: ['ruby'] },
	{ canonical: 'PHP', category: 'skill', aliases: ['php'] },
	{ canonical: 'Swift', category: 'skill', aliases: ['swift'] },
	{ canonical: 'Kotlin', category: 'skill', aliases: ['kotlin'] },
	{ canonical: 'SQL', category: 'skill', aliases: ['sql', 'structured query language'] },
	{ canonical: 'Scala', category: 'skill', aliases: ['scala'] },
	{ canonical: 'R', category: 'skill', aliases: ['r programming', 'rlang'] },

	// Frontend
	{ canonical: 'React', category: 'tool', aliases: ['react', 'react.js', 'reactjs'] },
	{ canonical: 'Next.js', category: 'tool', aliases: ['next.js', 'nextjs', 'next js'] },
	{ canonical: 'Vue', category: 'tool', aliases: ['vue', 'vue.js', 'vuejs'] },
	{ canonical: 'Angular', category: 'tool', aliases: ['angular', 'angularjs'] },
	{ canonical: 'Svelte', category: 'tool', aliases: ['svelte', 'sveltekit'] },
	{ canonical: 'Astro', category: 'tool', aliases: ['astro'] },
	{ canonical: 'Tailwind CSS', category: 'tool', aliases: ['tailwind', 'tailwindcss', 'tailwind css'] },
	{ canonical: 'HTML', category: 'skill', aliases: ['html', 'html5'] },
	{ canonical: 'CSS', category: 'skill', aliases: ['css', 'css3', 'scss', 'sass'] },
	{ canonical: 'Redux', category: 'tool', aliases: ['redux'] },

	// Backend / frameworks
	{ canonical: 'Node.js', category: 'tool', aliases: ['node', 'node.js', 'nodejs'] },
	{ canonical: 'Express', category: 'tool', aliases: ['express', 'express.js', 'expressjs'] },
	{ canonical: 'Django', category: 'tool', aliases: ['django'] },
	{ canonical: 'Flask', category: 'tool', aliases: ['flask'] },
	{ canonical: 'FastAPI', category: 'tool', aliases: ['fastapi', 'fast api'] },
	{ canonical: 'Spring Boot', category: 'tool', aliases: ['spring', 'spring boot', 'springboot'] },
	{ canonical: '.NET', category: 'tool', aliases: ['.net', 'dotnet', 'asp.net', 'aspnet'] },
	{ canonical: 'Rails', category: 'tool', aliases: ['rails', 'ruby on rails'] },
	{ canonical: 'GraphQL', category: 'tool', aliases: ['graphql', 'graph ql'] },
	{ canonical: 'REST APIs', category: 'skill', aliases: ['rest', 'rest api', 'rest apis', 'restful', 'restful api'] },
	{ canonical: 'gRPC', category: 'tool', aliases: ['grpc'] },
	{ canonical: 'Microservices', category: 'skill', aliases: ['microservices', 'microservice', 'micro services'] },

	// Databases
	{ canonical: 'PostgreSQL', category: 'tool', aliases: ['postgres', 'postgresql', 'psql'] },
	{ canonical: 'MySQL', category: 'tool', aliases: ['mysql'] },
	{ canonical: 'MongoDB', category: 'tool', aliases: ['mongo', 'mongodb'] },
	{ canonical: 'Redis', category: 'tool', aliases: ['redis'] },
	{ canonical: 'Elasticsearch', category: 'tool', aliases: ['elasticsearch', 'elastic search', 'elk'] },
	{ canonical: 'DynamoDB', category: 'tool', aliases: ['dynamodb', 'dynamo db'] },
	{ canonical: 'Cassandra', category: 'tool', aliases: ['cassandra'] },
	{ canonical: 'SQLite', category: 'tool', aliases: ['sqlite'] },

	// Cloud / DevOps
	{ canonical: 'AWS', category: 'tool', aliases: ['aws', 'amazon web services'] },
	{ canonical: 'Azure', category: 'tool', aliases: ['azure', 'microsoft azure'] },
	{ canonical: 'GCP', category: 'tool', aliases: ['gcp', 'google cloud', 'google cloud platform'] },
	{ canonical: 'Docker', category: 'tool', aliases: ['docker', 'containerization', 'containers'] },
	{ canonical: 'Kubernetes', category: 'tool', aliases: ['kubernetes', 'k8s'] },
	{ canonical: 'Terraform', category: 'tool', aliases: ['terraform', 'iac', 'infrastructure as code'] },
	{ canonical: 'CI/CD', category: 'skill', aliases: ['ci/cd', 'cicd', 'ci cd', 'continuous integration', 'continuous delivery', 'continuous deployment'] },
	{ canonical: 'Jenkins', category: 'tool', aliases: ['jenkins'] },
	{ canonical: 'GitHub Actions', category: 'tool', aliases: ['github actions', 'gh actions'] },
	{ canonical: 'Git', category: 'tool', aliases: ['git', 'version control'] },
	{ canonical: 'Linux', category: 'tool', aliases: ['linux', 'unix'] },
	{ canonical: 'Kafka', category: 'tool', aliases: ['kafka', 'apache kafka'] },
	{ canonical: 'RabbitMQ', category: 'tool', aliases: ['rabbitmq', 'rabbit mq'] },
	{ canonical: 'Nginx', category: 'tool', aliases: ['nginx'] },

	// Data / ML
	{ canonical: 'Machine Learning', category: 'skill', aliases: ['machine learning', 'ml'] },
	{ canonical: 'Deep Learning', category: 'skill', aliases: ['deep learning', 'dl', 'neural networks'] },
	{ canonical: 'TensorFlow', category: 'tool', aliases: ['tensorflow', 'tensor flow'] },
	{ canonical: 'PyTorch', category: 'tool', aliases: ['pytorch', 'py torch'] },
	{ canonical: 'Pandas', category: 'tool', aliases: ['pandas'] },
	{ canonical: 'NumPy', category: 'tool', aliases: ['numpy'] },
	{ canonical: 'Scikit-learn', category: 'tool', aliases: ['scikit-learn', 'sklearn', 'scikit learn'] },
	{ canonical: 'Spark', category: 'tool', aliases: ['spark', 'apache spark', 'pyspark'] },
	{ canonical: 'Data Analysis', category: 'skill', aliases: ['data analysis', 'data analytics'] },
	{ canonical: 'NLP', category: 'skill', aliases: ['nlp', 'natural language processing'] },
	{ canonical: 'Tableau', category: 'tool', aliases: ['tableau'] },
	{ canonical: 'Power BI', category: 'tool', aliases: ['power bi', 'powerbi'] },

	// Practices / concepts
	{ canonical: 'Agile', category: 'skill', aliases: ['agile', 'scrum', 'kanban'] },
	{ canonical: 'System Design', category: 'skill', aliases: ['system design', 'distributed systems', 'scalability'] },
	{ canonical: 'Testing', category: 'skill', aliases: ['unit testing', 'integration testing', 'test automation', 'tdd', 'jest', 'pytest', 'cypress'] },
	{ canonical: 'Performance Optimization', category: 'skill', aliases: ['performance optimization', 'performance tuning', 'optimization'] },
	{ canonical: 'Observability', category: 'skill', aliases: ['observability', 'monitoring', 'logging', 'prometheus', 'grafana', 'datadog'] },
	{ canonical: 'Security', category: 'skill', aliases: ['security', 'cybersecurity', 'oauth', 'authentication', 'authorization'] },
	{ canonical: 'Data Structures', category: 'skill', aliases: ['data structures', 'algorithms', 'dsa'] },

	// Soft skills
	{ canonical: 'Leadership', category: 'soft', aliases: ['leadership', 'team lead', 'led a team', 'mentoring', 'mentorship'] },
	{ canonical: 'Communication', category: 'soft', aliases: ['communication', 'communicating', 'stakeholder management'] },
	{ canonical: 'Collaboration', category: 'soft', aliases: ['collaboration', 'cross-functional', 'cross functional', 'teamwork'] },
	{ canonical: 'Problem Solving', category: 'soft', aliases: ['problem solving', 'problem-solving', 'troubleshooting'] },
	{ canonical: 'Project Management', category: 'soft', aliases: ['project management', 'program management'] },
	{ canonical: 'Ownership', category: 'soft', aliases: ['ownership', 'end-to-end', 'end to end'] },
];

// Build a fast lookup: alias → SkillDef
const aliasIndex = new Map<string, SkillDef>();
for (const def of SKILL_DEFS) {
	for (const alias of def.aliases) {
		aliasIndex.set(alias, def);
	}
	aliasIndex.set(def.canonical.toLowerCase(), def);
}

export function lookupSkill(term: string): SkillDef | undefined {
	return aliasIndex.get(term.trim().toLowerCase());
}

/** All aliases sorted by length desc — used for multi-word phrase scanning. */
export const ALL_ALIASES: { alias: string; def: SkillDef }[] = (() => {
	const out: { alias: string; def: SkillDef }[] = [];
	for (const def of SKILL_DEFS) {
		for (const alias of def.aliases) out.push({ alias, def });
		out.push({ alias: def.canonical.toLowerCase(), def });
	}
	// Longer phrases first so "machine learning" wins before "learning"
	return out.sort((a, b) => b.alias.length - a.alias.length);
})();

// Strong action verbs for readability scoring
export const ACTION_VERBS = new Set([
	'led', 'built', 'designed', 'developed', 'implemented', 'launched', 'created',
	'architected', 'optimized', 'improved', 'increased', 'reduced', 'delivered',
	'managed', 'owned', 'drove', 'shipped', 'scaled', 'automated', 'migrated',
	'engineered', 'spearheaded', 'streamlined', 'accelerated', 'transformed',
	'established', 'pioneered', 'orchestrated', 'mentored', 'collaborated',
	'analyzed', 'resolved', 'deployed', 'integrated', 'refactored', 'modernized',
	'achieved', 'generated', 'boosted', 'cut', 'grew', 'saved', 'negotiated',
]);

// Stopwords to drop during JD keyword extraction
export const STOPWORDS = new Set([
	'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
	'with', 'by', 'from', 'up', 'about', 'into', 'over', 'after', 'is', 'are',
	'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does',
	'did', 'will', 'would', 'should', 'could', 'may', 'might', 'must', 'can',
	'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we',
	'they', 'them', 'their', 'our', 'your', 'his', 'her', 'its', 'as', 'so',
	'than', 'then', 'too', 'very', 'just', 'not', 'no', 'yes', 'all', 'any',
	'each', 'few', 'more', 'most', 'other', 'some', 'such', 'only', 'own',
	'same', 'who', 'whom', 'which', 'what', 'when', 'where', 'why', 'how',
	'work', 'working', 'team', 'role', 'job', 'position', 'company', 'years',
	'year', 'experience', 'ability', 'strong', 'good', 'excellent', 'including',
	'etc', 'using', 'use', 'used', 'within', 'across', 'well', 'new', 'help',
	'plus', 'preferred', 'required', 'requirements', 'responsibilities', 'skills',
	'looking', 'seeking', 'candidate', 'candidates', 'ideal', 'must', 'should',
	'knowledge', 'understanding', 'familiarity', 'proficiency', 'proficient',
]);
