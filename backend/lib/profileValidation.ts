// Shared validation and academic option lists for CampusGrow registration & profile editing

export const ENGINEERING_YEARS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "Graduated / Other",
] as const;

export const ENGINEERING_BRANCHES = [
  { code: "CSE", label: "Computer Science & Engineering (CSE)" },
  { code: "CAI", label: "Computer Science & AI (CAI)" },
  { code: "AID", label: "Artificial Intelligence & Data Science (AID)" },
  { code: "CSM", label: "CS & Machine Learning (CSM)" },
  { code: "CSD", label: "CS & Design (CSD)" },
  { code: "CSC", label: "Core Computer Science (CSC)" },
  { code: "IT", label: "Information Technology (IT)" },
] as const;

export const COLLEGE_SUGGESTIONS = [
  "IIT Bombay",
  "IIT Delhi",
  "IIT Madras",
  "IIT Hyderabad",
  "NIT Trichy",
  "NIT Warangal",
  "NIT Surathkal",
  "IIIT Hyderabad",
  "BITS Pilani",
  "VIT Vellore",
  "SRM Institute of Science and Technology",
  "RV College of Engineering",
  "BMS College of Engineering",
  "JNTU Hyderabad",
  "Anna University",
  "COEP Technological University",
  "DTU Delhi",
  "NSUT Delhi",
  "Manipal Institute of Technology",
  "Amrita Vishwa Vidyapeetham",
];

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validateDateOfBirth(dob: string): string | null {
  if (!dob.trim()) return "Date of birth is required.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob.trim())) {
    return "Enter a valid date of birth (YYYY-MM-DD).";
  }
  const parsed = new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return "Invalid calendar date.";
  }
  const now = new Date();
  if (parsed > now) {
    return "Date of birth cannot be in the future.";
  }
  let age = now.getUTCFullYear() - parsed.getUTCFullYear();
  const mDiff = now.getUTCMonth() - parsed.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < parsed.getUTCDate())) {
    age--;
  }
  if (age < 13) return "Students must be at least 13 years old.";
  if (age > 99) return "Please enter a valid date of birth.";
  return null;
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return "Password must include uppercase, lowercase, and at least one number.";
  }
  return null;
}

export function getPasswordStrengthScore(password: string): {
  label: "Weak" | "Fair" | "Strong";
  percent: number;
} {
  let score = 0;
  if (password.length >= 8) score += 35;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 25;
  if (/\d/.test(password)) score += 20;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 20;
  if (score >= 80) return { label: "Strong", percent: 100 };
  if (score >= 55) return { label: "Fair", percent: 65 };
  return { label: "Weak", percent: Math.max(20, score) };
}

export function validateOptionalLinkedIn(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" && u.protocol !== "http:") {
      return "LinkedIn URL must start with https://";
    }
    if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) {
      return "Enter a valid LinkedIn URL (e.g., https://linkedin.com/in/your-name).";
    }
    return null;
  } catch {
    return "Enter a valid LinkedIn profile URL.";
  }
}

export function validateOptionalGitHub(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" && u.protocol !== "http:") {
      return "GitHub URL must start with https://";
    }
    if (host !== "github.com" && host !== "www.github.com") {
      return "Enter a valid GitHub URL (e.g., https://github.com/username).";
    }
    return null;
  } catch {
    return "Enter a valid GitHub profile URL.";
  }
}
