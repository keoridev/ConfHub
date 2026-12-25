export interface User {
  id: number;
  login: string;
  fullName: string;
  groupName?: string;
  /** Set for non-student participants (teachers etc.) instead of a group */
  position?: string;
  university?: string;
  email?: string;
  role: 'student' | 'jury' | 'admin';
  mustChangePassword: boolean;
  consentRequired?: boolean;
}

export interface SectionRoomInfo {
  id: number;
  name: string;
  talksCount: number;
}

/** Printed cover wording for one section; empty fields keep the conference defaults */
export interface SectionPrintCover {
  organization: string;
  heading: string;
  dedication: string;
  details: string;
}

export interface Section {
  printCover?: SectionPrintCover | null;
  id: number;
  conferenceId: number;
  title: string;
  sortOrder: number;
  color?: string;
  supervisor?: string;
  meetingUrl?: string;
  talksCount?: number;
  roomsCount?: number;
  rooms?: SectionRoomInfo[];
  hasKeynote?: boolean;
}

export interface Conference {
  id: number;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Document {
  id: number;
  originalName: string;
  mime: string;
  sizeBytes: number;
}

export interface AIValidationResult {
  id: number;
  attemptNo: number;
  result: {
    sectionFit: { score: number; verdict: string; comment: string };
    annotationMatch: { score: number; verdict: string; comment: string } | null;
    issues: Array<{ type: string; severity: string; description: string }>;
    suggestions: string[];
    overallVerdict: string;
  };
}

export interface Room {
  id: number;
  conferenceId: number;
  name: string;
  capacity?: number;
}

export type CoAuthor =
  | string
  | {
      name?: string;
      fullName?: string;
      university?: string;
      group?: string;
      gradeOrGroup?: string;
      email?: string;
    };

export interface Talk {
  id: number;
  conferenceId: number;
  sectionId: number;
  authorId: number;
  title: string;
  speakerName: string;
  gradeOrGroup?: string;
  supervisor?: string;
  abstract: string;
  tags: string[];
  coAuthors?: CoAuthor[];
  keywords?: string[];
  authorEmail?: string;
  university?: string;
  status: 'pending_review' | 'approved' | 'rejected' | 'needs_revision';
  juryComment?: string;
  section: Section;
  room?: Room;
  startTime?: string;
  endTime?: string;
  isKeynote?: boolean;
  format?: 'offline' | 'online';
  meetingUrl?: string;
  createdAt: string;
  updatedAt: string;
  aiAttempts: number;
  aiResult?: {
    id: number;
    attemptNo: number;
    result: {
      sectionFit: { score: number; verdict: string; comment: string };
      annotationMatch: { score: number; verdict: string; comment: string } | null;
      issues: Array<{ type: string; severity: string; description: string }>;
      suggestions: string[];
      overallVerdict: string;
    };
  };
  document?: {
    id: number;
    originalName: string;
    mime: string;
    sizeBytes: number;
  };
}