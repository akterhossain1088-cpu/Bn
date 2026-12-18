export type Role =
  | 'PRESIDENT'
  | 'SENIOR_VICE_PRESIDENT'
  | 'VICE_PRESIDENT'
  | 'GENERAL_SECRETARY'
  | 'JOINT_GENERAL_SECRETARY'
  | 'ORGANIZING_SECRETARY'
  | 'TREASURER'
  | 'DELEGATED_ADMIN'
  | 'MEMBER'
  | 'GUEST';

export type CommitteeCategory = 'ADVISORY' | 'EXECUTIVE' | 'GENERAL';

export type PaymentVerificationStatus = 'VERIFIED' | 'PENDING' | 'NO_RECORD';

export type MemberVerificationStatus = 'VERIFIED' | 'PENDING_VERIFICATION' | 'POSSIBLE_DUPLICATE';

export interface CommitteeMember {
  id: string;
  serial: number;
  nameBn: string;
  nameEn?: string;
  designationBn: string;
  category: CommitteeCategory;
  phone: string;
  email?: string;
  bdpId?: string;
  regNo?: string;
  bloodGroup?: string;
  assignedResolutionFee: number | null;
  paidResolutionFee: number;
  dueResolutionFee: number | null;
  paymentVerificationStatus: PaymentVerificationStatus;
  photoUrl: string;
  hasVerifiedPhoto: boolean;
  chamberAddress?: string;
  presentAddress?: string;
  verificationStatus?: MemberVerificationStatus;
}

export type UserAccountStatus = 'APPROVED' | 'PENDING_APPROVAL' | 'SUSPENDED' | 'REJECTED' | 'DEACTIVATED';

export interface UserAccount {
  uid: string;
  email?: string;
  mobile: string;
  memberCentralId?: string;
  centralId?: string;
  nameBn?: string;
  memberNameBn?: string;
  committeePosition?: string;
  qualification?: string;
  affiliation?: string;
  chamberAddress?: string;
  assignedResolutionFee?: number | null;
  paidResolutionFee?: number;
  dueResolutionFee?: number | null;
  paymentVerificationStatus?: PaymentVerificationStatus;
  role: Role;
  status: UserAccountStatus;
  mustChangePassword?: boolean;
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  authProvider: 'google' | 'password';
  notes?: string;
  photoUrl?: string;
  photoURL?: string;
  trustedDeviceIds?: string[];
}

export interface SmsNotificationSettings {
  otpEnabled: boolean;
  noticeSmsEnabled: boolean;
  monthlySubSmsEnabled: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PasswordResetRequest {
  id: string;
  mobile: string;
  userUid?: string;
  status: 'PENDING' | 'RESOLVED' | 'CANCELLED';
  requestedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  tempPasswordSet?: boolean;
}

export interface Member {
  centralId: string; // Permanent Unique Central ID (e.g. BDP-NAO-001, BDP-NAO-GEN01)
  bdpId?: string; // 12-digit Central BDP ID (e.g. 197508231679)
  nationalBdpId?: string;
  regNo?: string; // Registration No (e.g. 7641)
  smfRegNo?: string;
  serial: number;
  nameBn: string; // Primary Bengali Name
  nameEn?: string; // Reference English Name
  mobile: string;
  email?: string;
  chamberAddress?: string;
  presentAddress?: string;
  bloodGroup?: string;
  qualification: string;
  affiliation: string;
  membershipStatus: 'ACTIVE' | 'PENDING' | 'INACTIVE';
  committeePosition: string;
  category: CommitteeCategory; // 'ADVISORY' | 'EXECUTIVE' | 'GENERAL'
  role: Role;
  photoUrl: string;
  hasVerifiedPhoto: boolean;
  totalMonthlyDues: number;

  // Resolution Fee Fields
  assignedResolutionFee: number | null;
  paidResolutionFee: number;
  dueResolutionFee: number | null;
  paymentVerificationStatus: PaymentVerificationStatus;

  // Verification Status on Member
  verificationStatus: MemberVerificationStatus; // 'VERIFIED' | 'PENDING_VERIFICATION' | 'POSSIBLE_DUPLICATE'

  resolutionFeePaid?: number;
  resolutionFeeTotal?: number;
  linkedUid?: string;
  updatedAt?: string;
  notes?: string;
}

export interface BranchFundEntry {
  id: string;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  amount: number;
  description: string;
  payeeName?: string;
  paymentMethod?: 'CASH' | 'BKASH' | 'NAGAD' | 'BANK_TRANSFER' | string;
  voucherRef?: string;
  date: string;
  createdBy: string;
  createdById?: string;
  createdAt: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
  deleteReason?: string;
  updatedAt?: string;
  updatedBy?: string;
  updateReason?: string;
}

export interface MonthlySubscriptionRecord {
  id: string;
  memberCentralId: string;
  memberName: string;
  year: number;
  month: number;
  monthNameBn: string;
  amount: number;
  paidAmount: number;
  isPaid: boolean;
  paymentDate?: string;
  receivedBy?: string;
  receiptRef?: string;
  notes?: string;
}

export type PaymentType =
  | 'MONTHLY_SUBSCRIPTION'
  | 'RESOLUTION_FEE'
  | 'DONATION'
  | 'SPECIAL_FUND';

export interface PaymentTransaction {
  id: string;
  memberCentralId: string;
  memberName: string;
  type: PaymentType;
  amount: number;
  paymentMethod: 'CASH' | 'BKASH' | 'NAGAD' | 'BANK_TRANSFER';
  transactionRef?: string;
  date: string;
  status: 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'REJECTED';
  confirmedBy?: string;
  confirmedAt?: string;
  notes?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
  deleteReason?: string;
  updatedAt?: string;
  updatedBy?: string;
  updateReason?: string;
}

export interface Notice {
  id: string;
  title: string;
  category: 'CENTRAL' | 'DISTRICT' | 'EMERGENCY' | 'EVENT';
  date: string;
  publishedBy: string;
  content: string;
  shortDescription?: string;
  externalUrl?: string;
  linkType?: 'NEWS' | 'FACEBOOK' | 'OTHER';
  isActive?: boolean;
  attachmentName?: string;
  isPublic: boolean;
  isArchived?: boolean;
  updatedAt?: string;
  archivedAt?: string;
  archivedBy?: string;
}

export interface Meeting {
  id: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  presidedBy: string;
  status: 'UPCOMING' | 'COMPLETED';
  agenda: string[];
  resolutions: string[];
  attendanceCount: number;
  isArchived?: boolean;
  updatedAt?: string;
  archivedAt?: string;
  archivedBy?: string;
}

export interface AssistanceRequest {
  id: string;
  memberCentralId: string;
  memberName: string;
  category:
    | 'ADMINISTRATIVE_HARASSMENT'
    | 'PROFESSIONAL_DIFFICULTY'
    | 'WORKPLACE_ISSUE'
    | 'LEGAL_SUPPORT'
    | 'OTHER';
  title: string;
  description: string;
  date: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'ACTION_TAKEN' | 'RESOLVED';
  committeeResponse?: string;
  isConfidential: boolean;
  submittedByUid?: string;
}

export interface DentalResource {
  id: string;
  title: string;
  category: 'STERILIZATION' | 'CROWN_BRIDGE' | 'PROSTHETICS' | 'PROFESSIONAL_RIGHTS';
  description: string;
  content: string;
  source: string;
  readTime: string;
}

export interface PublicActivityCamp {
  id: string;
  title: string;
  location: string;
  date: string;
  beneficiariesCount: number;
  description: string;
  teamLead: string;
  imageUrl: string;
}

export type FinancialAuditField =
  | 'ASSIGNED_FEE'
  | 'PAID_FEE'
  | 'DUE_FEE'
  | 'PAYMENT_STATUS'
  | 'MEMBER_ID'
  | 'MEMBER_NAME'
  | 'MEMBER_POSITION'
  | 'MEMBER_PHONE'
  | 'MEMBER_PHOTO'
  | 'MEMBER_VERIFICATION_STATUS'
  | 'MEMBER_EDIT'
  | 'ADDRESS_UPDATE';

export interface FinancialAuditEntry {
  id: string;
  memberCentralId: string;
  memberName: string;
  fieldChanged: FinancialAuditField;
  fieldNameBn: string;
  previousValue: string;
  newValue: string;
  adminId: string;
  adminName: string;
  adminRole: string;
  timestamp: string;
  note?: string;
}

export type DocumentCategory =
  | 'RESOLUTION'
  | 'FINANCIAL_REPORT'
  | 'CONSTITUTION'
  | 'NOTICE'
  | 'ID_TEMPLATE'
  | 'OTHER';

export interface DocumentItem {
  id: string;
  title: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSizeBytes: number;
  category: DocumentCategory;
  uploadedBy: string;
  uploadedByUid?: string;
  uploadedAt: string;
  isConfidential: boolean;
  description?: string;
  isArchived?: boolean;
  updatedAt?: string;
  archivedAt?: string;
  archivedBy?: string;
}
