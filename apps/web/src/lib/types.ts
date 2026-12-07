import type { Role } from '@odak/shared';

export interface SessionUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  username: string | null;
  emailVerified: boolean;
  roles: Role[];
  mfaEnabled: boolean;
  mfaVerified: boolean;
  mfaSetupRequired: boolean;
  homePath: string;
}

export interface TeacherCard {
  id: string;
  slug: string;
  displayName: string;
  initials: string;
  headline: string | null;
  experienceYears: number;
  educationSummary: string | null;
  city: string | null;
  district: string | null;
  offersOnline: boolean;
  offersInPerson: boolean;
  hourlyRateKurus: number | null;
  freeTrial: boolean;
  photoUrl: string | null;
  badges: { identityVerified: boolean; educationVerified: boolean; experienceReviewed: boolean; platformTeacher: boolean };
  rating: number | null;
  ratingCount: number;
  completedLessonCount: number;
  subjects: { slug: string; name: string }[];
  examGoals: string[];
  nextAvailableAt: string | null;
}

export interface TeacherDetail extends TeacherCard {
  bio: string | null;
  teachingStyle: string | null;
  introVideoUrl: string | null;
  lessonDurations: number[];
  trialPriceKurus: number | null;
  gradeLevels: { code: string; name: string }[];
  educations: { institution: string; department: string | null; degree: string; endYear: number | null; isVerified: boolean }[];
  reviews: { id: string; rating: number; comment: string | null; createdAt: string; studentGrade: string }[];
}

export interface Catalog {
  categories: { id: string; slug: string; name: string; subjects: { id: string; slug: string; name: string }[] }[];
  gradeLevels: { code: string; name: string; stage: string; sortOrder: number }[];
  examGoals: { code: string; name: string }[];
}

export interface Student {
  id: string;
  firstName: string;
  lastName: string | null;
  birthDate: string;
  age: number;
  gradeLevel: string;
  examGoal: string;
  schoolType: string | null;
  notes: string | null;
  avatarColor: string;
  login: { username: string | null; active: boolean } | null;
  createdAt: string;
}

export interface HomeData {
  featuredTeachers: TeacherCard[];
  stats: { publishedTeachers: number };
  popularSubjects: { slug: string; name: string; teacherCount: number }[];
  latestReviews: { id: string; rating: number; comment: string; teacherName: string; teacherSlug: string; studentGrade: string; createdAt: string }[];
}
