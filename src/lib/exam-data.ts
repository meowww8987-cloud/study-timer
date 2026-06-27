// Full syllabus data for supported exams.
// Chapters are real NCERT class 11 + 12 chapter names.

export type ExamKey = "NEET" | "JEE_MAIN" | "JEE_ADVANCED" | "FOUNDATION";

export interface SubjectDef {
  name: string;
  slug: string;
  icon: string;
  color: string; // accent hex
  chapters: string[];
}

export interface ExamDef {
  key: ExamKey;
  name: string;
  tagline: string;
  emoji: string;
  gradient: string; // tailwind gradient classes
  subjects: SubjectDef[];
}

const PHYSICS: string[] = [
  // Class 11
  "Physical World & Measurement",
  "Units and Dimensions",
  "Motion in a Straight Line",
  "Motion in a Plane",
  "Laws of Motion",
  "Work, Energy and Power",
  "System of Particles & Rotational Motion",
  "Gravitation",
  "Mechanical Properties of Solids",
  "Mechanical Properties of Fluids",
  "Thermal Properties of Matter",
  "Thermodynamics",
  "Kinetic Theory of Gases",
  "Oscillations",
  "Waves",
  // Class 12
  "Electric Charges and Fields",
  "Electrostatic Potential and Capacitance",
  "Current Electricity",
  "Moving Charges and Magnetism",
  "Magnetism and Matter",
  "Electromagnetic Induction",
  "Alternating Current",
  "Electromagnetic Waves",
  "Ray Optics & Optical Instruments",
  "Wave Optics",
  "Dual Nature of Radiation and Matter",
  "Atoms",
  "Nuclei",
  "Semiconductor Electronics",
];

const CHEMISTRY: string[] = [
  // Class 11
  "Some Basic Concepts of Chemistry",
  "Structure of Atom",
  "Classification of Elements & Periodicity",
  "Chemical Bonding and Molecular Structure",
  "Thermodynamics",
  "Equilibrium",
  "Redox Reactions",
  "Organic Chemistry — Basic Principles",
  "Hydrocarbons",
  // Class 12
  "Solutions",
  "Electrochemistry",
  "Chemical Kinetics",
  "The p-Block Elements",
  "The d- and f-Block Elements",
  "Coordination Compounds",
  "Haloalkanes and Haloarenes",
  "Alcohols, Phenols and Ethers",
  "Aldehydes, Ketones & Carboxylic Acids",
  "Amines",
  "Biomolecules",
];

const BIOLOGY: string[] = [
  // Class 11
  "The Living World",
  "Biological Classification",
  "Plant Kingdom",
  "Animal Kingdom",
  "Morphology of Flowering Plants",
  "Anatomy of Flowering Plants",
  "Cell — The Unit of Life",
  "Biomolecules",
  "Cell Cycle and Cell Division",
  "Photosynthesis in Higher Plants",
  "Respiration in Plants",
  "Plant Growth and Development",
  "Digestion and Absorption",
  "Breathing and Exchange of Gases",
  "Body Fluids and Circulation",
  "Excretory Products & Elimination",
  "Locomotion and Movement",
  "Neural Control & Coordination",
  "Chemical Coordination & Integration",
  // Class 12
  "Reproduction in Organisms",
  "Sexual Reproduction in Flowering Plants",
  "Human Reproduction",
  "Reproductive Health",
  "Principles of Inheritance & Variation",
  "Molecular Basis of Inheritance",
  "Evolution",
  "Human Health and Disease",
  "Microbes in Human Welfare",
  "Biotechnology — Principles & Processes",
  "Biotechnology and Its Applications",
  "Organisms and Populations",
  "Ecosystem",
  "Biodiversity and Conservation",
];

const MATHS: string[] = [
  // Class 11
  "Sets",
  "Relations and Functions",
  "Trigonometric Functions",
  "Complex Numbers & Quadratic Equations",
  "Linear Inequalities",
  "Permutations and Combinations",
  "Binomial Theorem",
  "Sequences and Series",
  "Straight Lines",
  "Conic Sections",
  "3D Geometry",
  "Limits and Derivatives",
  "Statistics",
  "Probability",
  // Class 12
  "Matrices",
  "Determinants",
  "Continuity and Differentiability",
  "Application of Derivatives",
  "Integrals",
  "Application of Integrals",
  "Differential Equations",
  "Vector Algebra",
  "Three Dimensional Geometry",
  "Linear Programming",
  "Probability (Advanced)",
];

const PHYSICS_SUB: SubjectDef = {
  name: "Physics",
  slug: "physics",
  icon: "atom",
  color: "#34d399", // emerald
  chapters: PHYSICS,
};
const CHEM_SUB: SubjectDef = {
  name: "Chemistry",
  slug: "chemistry",
  icon: "flask",
  color: "#f59e0b", // amber
  chapters: CHEMISTRY,
};
const BIO_SUB: SubjectDef = {
  name: "Biology",
  slug: "biology",
  icon: "dna",
  color: "#22d3ee", // cyan
  chapters: BIOLOGY,
};
const MATHS_SUB: SubjectDef = {
  name: "Mathematics",
  slug: "maths",
  icon: "sigma",
  color: "#a78bfa", // violet (allowed, not indigo/blue per se — used sparingly)
  chapters: MATHS,
};

export const EXAMS: ExamDef[] = [
  {
    key: "NEET",
    name: "NEET",
    tagline: "Medical Entrance • Physics • Chemistry • Biology",
    emoji: "🩺",
    gradient: "from-emerald-500 via-teal-500 to-cyan-500",
    subjects: [PHYSICS_SUB, CHEM_SUB, BIO_SUB],
  },
  {
    key: "JEE_MAIN",
    name: "JEE Main",
    tagline: "Engineering Entrance • Physics • Chemistry • Maths",
    emoji: "🚀",
    gradient: "from-amber-500 via-orange-500 to-rose-500",
    subjects: [PHYSICS_SUB, CHEM_SUB, MATHS_SUB],
  },
  {
    key: "JEE_ADVANCED",
    name: "JEE Advanced",
    tagline: "IIT Engineering • Physics • Chemistry • Maths",
    emoji: "🏆",
    gradient: "from-fuchsia-500 via-pink-500 to-rose-500",
    subjects: [PHYSICS_SUB, CHEM_SUB, MATHS_SUB],
  },
  {
    key: "FOUNDATION",
    name: "Foundation",
    tagline: "Class 9–10 • Build your base • All subjects",
    emoji: "📘",
    gradient: "from-lime-500 via-emerald-500 to-teal-500",
    subjects: [PHYSICS_SUB, CHEM_SUB, BIO_SUB, MATHS_SUB],
  },
];

export function getExam(key: string): ExamDef | undefined {
  return EXAMS.find((e) => e.key === key);
}

// Number of lecture slots & DPP slots auto-seeded per chapter
export const LECTURES_PER_CHAPTER = 8;
export const DPPS_PER_CHAPTER = 5;
