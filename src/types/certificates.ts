export interface CertificateRecord {
  id: number;
  employeeId: number;
  employeeCode?: string;
  employeeEmail?: string;
  employeeStatus?: string;
  employmentType?: string;
  department?: string;
  collegeName?: string;

  certificateNo: string;
  verificationToken: string;
  verificationUrl: string;
  qrImageUrl: string;

  recipientName: string;
  roleMasterId?: number;
  courseOrRoleName: string;
  roleLogo?: string;

  startDate?: string;
  endDate?: string;
  issueDate: string;

  status: 'ISSUED' | 'REVOKED' | string;
  revokeReason?: string;
  verificationEnabled?: boolean;
  verificationCount?: number;
  lastVerifiedAt?: string;

  emailedAt?: string;
  emailedTo?: string;
  emailCount?: number;

  issuedBy?: string;
  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CertificateCandidate {
  employeeId: number;
  employeeCode: string;
  name: string;
  email: string;
  phone?: string;
  department?: string;
  role?: string;
  roleLogo?: string;
  employmentType?: string;
  employeeStatus?: string;
  studentType?: string;
  collegeId?: number;
  collegeName?: string;
  joiningDate?: string;
  internshipEndDate?: string;

  certificateId?: number;
  certificateNo?: string;
  certificateStatus: 'ISSUED' | 'REVOKED' | 'NOT_ISSUED' | string;
  issueDate?: string;
  startDate?: string;
  endDate?: string;
  recipientName?: string;
  courseOrRoleName?: string;
  certRoleLogo?: string;
  verificationToken?: string;
  verificationUrl?: string;
  qrImageUrl?: string;
  issuedBy?: string;
  emailCount?: number;
  verificationCount?: number;
}

export interface CertificateSummary {
  totalCandidates: number;
  issuedCertificates: number;
  pendingCandidates: number;
  revokedCertificates: number;
  emailedCertificates: number;
  totalVerifications: number;
}

export interface CertificateRequestPayload {
  employeeId?: number;
  recipientName: string;
  courseOrRoleName: string;
  startDate?: string;
  endDate?: string;
  issueDate?: string;
}

export interface CertificateVerificationResponse {
  valid: boolean;
  verificationState: 'VERIFIED' | 'REVOKED' | 'NOT_FOUND' | string;
  message: string;
  certificateNumber?: string;
  recipientName?: string;
  courseOrRoleName?: string;
  roleLogo?: string;
  organizationName?: string;
  collegeName?: string;
  department?: string;
  startDate?: string;
  endDate?: string;
  issueDate?: string;
  status?: string;
  revokeReason?: string;
  verificationCount?: number;
  lastVerifiedAt?: string;
}

export interface PageResult<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
