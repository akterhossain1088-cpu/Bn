import {
  Member,
  CommitteeMember,
  PaymentTransaction,
  Notice,
  Meeting,
  AssistanceRequest,
  Role,
  FinancialAuditEntry,
  PaymentVerificationStatus,
  DocumentItem,
  DocumentCategory,
  UserAccount,
  UserAccountStatus,
  PasswordResetRequest,
  BranchFundEntry,
  MonthlySubscriptionRecord,
  MemberVerificationStatus,
  SmsNotificationSettings,
} from '../types/bdp.ts';
import {
  INITIAL_MEMBERS,
  INITIAL_COMMITTEE,
  INITIAL_TRANSACTIONS,
  INITIAL_NOTICES,
  INITIAL_MEETINGS,
  INITIAL_ASSISTANCE_REQUESTS,
} from '../data/mockData.ts';
import {
  db,
  auth,
  storageBucket,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
  getSecondaryAuth,
} from '../services/firebase.ts';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  deleteField,
  onSnapshot,
  query,
  where,
  orderBy,
  arrayUnion,
  Unsubscribe,
} from 'firebase/firestore';
import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updatePassword,
  sendPasswordResetEmail,
  User as FirebaseUser,
} from 'firebase/auth';

const STORAGE_KEYS = {
  MEMBERS: 'bdp_naogaon_v5_members_59',
  COMMITTEE: 'bdp_naogaon_v5_committee_59',
  TRANSACTIONS: 'bdp_naogaon_v5_transactions',
  NOTICES: 'bdp_naogaon_v5_notices',
  MEETINGS: 'bdp_naogaon_v5_meetings',
  ASSISTANCE: 'bdp_naogaon_v5_assistance',
  CURRENT_USER_ID: 'bdp_naogaon_v5_current_user_id',
  AUDIT_LOGS: 'bdp_naogaon_v5_financial_audit_logs',
  DOCUMENTS: 'bdp_naogaon_v5_documents',
  MIGRATION_DONE: 'bdp_naogaon_v5_migration_done',
  USERS: 'bdp_naogaon_v5_users',
  RESET_REQUESTS: 'bdp_naogaon_v5_reset_requests',
  BRANCH_FUND: 'bdp_naogaon_v5_branch_fund_entries',
  MONTHLY_SUBS: 'bdp_naogaon_v5_monthly_subscriptions',
  DEVICE_ID: 'bdp_naogaon_device_id',
  TRUSTED_UIDS: 'bdp_naogaon_trusted_uids',
  SMS_SETTINGS: 'bdp_naogaon_sms_settings',
};

const INITIAL_AUDIT_LOGS: FinancialAuditEntry[] = [
  {
    id: 'AUDIT-INIT-001',
    memberCentralId: 'ALL_59_MEMBERS',
    memberName: 'বাংলাদেশ ডেন্টাল পরিষদ (নওগাঁ জেলা শাখা)',
    fieldChanged: 'MEMBER_EDIT',
    fieldNameBn: 'পূর্ণাঙ্গ কমিটি ও সদস্য তালিকা (৫৯ জন) ডাটাবেজ প্রণয়ন',
    previousValue: '৩৫ জন',
    newValue: '৫৯ জন (৪ জন উপদেষ্টা, ৩১ জন কার্যনির্বাহী, ২৪ জন সাধারণ সদস্য)',
    adminId: 'BDP-NAO-001',
    adminName: 'মোঃ আকতার হোসেন',
    adminRole: 'সভাপতি',
    timestamp: '২০২৪-১১-১০ ১০:০০',
    note: 'অফিশিয়াল PDF তালিকা অনুযায়ী ৫৯ জন সদস্যের সম্পূর্ণ পরিচিতি, BDP ID, রেজি নং, রক্তের গ্রুপ ও ঠিকানা সেন্ট্রাল সিস্টেমে অন্তর্ভুক্ত করা হলো।',
  },
];

export function sanitizeFirestorePayload<T extends Record<string, any>>(obj: T): Partial<T> {
  const result: any = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) {
      continue;
    }
    if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      result[key] = sanitizeFirestorePayload(val);
    } else {
      result[key] = val;
    }
  }
  return result;
}

export interface AuthState {
  firebaseUser: FirebaseUser | null;
  userAccount: UserAccount | null;
  role: Role;
  linkedMember: Member | null;
  isPendingApproval: boolean;
  isSuspended: boolean;
  mustChangePassword: boolean;
  isAdmin: boolean;
  isTreasurer: boolean;
  isPresident: boolean;
  isGeneralSecretary: boolean;
  isCloudConnected: boolean;
  isLoading: boolean;
  isDeviceOtpPending: boolean;
  otpMaskedMobile?: string;
  otpError?: string;
  otpSending?: boolean;
  otpCooldownUntil?: number;
}

export class StorageManager {
  private listeners: Array<() => void> = [];
  private firestoreUnsubscribers: Unsubscribe[] = [];

  private resetRequests: PasswordResetRequest[] = [];
  private activeOtpToken: string | null = null;
  private smsSettingsUnsub: Unsubscribe | null = null;

  // Public authState accessible by views
  public authState: AuthState = {
    firebaseUser: null,
    userAccount: null,
    role: 'GUEST',
    linkedMember: null,
    isPendingApproval: false,
    isSuspended: false,
    mustChangePassword: false,
    isAdmin: false,
    isTreasurer: false,
    isPresident: false,
    isGeneralSecretary: false,
    isCloudConnected: false,
    isLoading: true,
    isDeviceOtpPending: false,
  };

  constructor() {
    this.initLocalStorage();
    this.initAuth();
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== cb);
    };
  }

  private notify() {
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch (err) {
        console.error('Storage subscriber error:', err);
      }
    });
  }

  private initLocalStorage() {
    if (!localStorage.getItem(STORAGE_KEYS.MEMBERS)) {
      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(INITIAL_MEMBERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.COMMITTEE)) {
      localStorage.setItem(STORAGE_KEYS.COMMITTEE, JSON.stringify(INITIAL_COMMITTEE));
    }
    if (!localStorage.getItem(STORAGE_KEYS.NOTICES)) {
      localStorage.setItem(STORAGE_KEYS.NOTICES, JSON.stringify(INITIAL_NOTICES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.MEETINGS)) {
      localStorage.setItem(STORAGE_KEYS.MEETINGS, JSON.stringify(INITIAL_MEETINGS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS)) {
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(INITIAL_AUDIT_LOGS));
    }
  }

  private initAuth() {
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        this.authState.firebaseUser = user;
        this.authState.isCloudConnected = true;

        const isMasterAdmin = (user.email || '').toLowerCase() === 'akter.hossain.1088@gmail.com';
        this.authState.linkedMember = null;

        let userAcc: UserAccount | null = null;
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            userAcc = userDoc.data() as UserAccount;
          }
        } catch (e) {
          console.warn('Could not fetch user doc:', e);
        }

        if (isMasterAdmin) {
          const needsRepair =
            !userAcc ||
            userAcc.memberCentralId !== 'BDP-NAO-001' ||
            userAcc.centralId !== 'BDP-NAO-001' ||
            userAcc.role !== 'PRESIDENT' ||
            userAcc.status !== 'APPROVED';

          userAcc = {
            ...(userAcc || {}),
            uid: user.uid,
            email: user.email || 'akter.hossain.1088@gmail.com',
            mobile: '01737102609',
            memberCentralId: 'BDP-NAO-001',
            centralId: 'BDP-NAO-001',
            nameBn: 'মোঃ আকতার হোসেন',
            memberNameBn: 'মোঃ আকতার হোসেন',
            committeePosition: 'সভাপতি',
            role: 'PRESIDENT',
            status: 'APPROVED',
            createdAt: userAcc?.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            authProvider: userAcc?.authProvider || 'google',
          };

          if (needsRepair) {
            try {
              await setDoc(doc(db, 'users', user.uid), sanitizeFirestorePayload(userAcc), { merge: true });
            } catch (e) {
              console.warn('Could not repair master admin user doc:', e);
            }
          }
        }

        this.authState.userAccount = userAcc;
        const role = isMasterAdmin ? 'PRESIDENT' : (userAcc?.role || 'MEMBER');
        this.authState.role = role;
        this.authState.isAdmin = role === 'PRESIDENT' || role === 'GENERAL_SECRETARY' || role === 'DELEGATED_ADMIN' || isMasterAdmin;
        this.authState.isPresident = role === 'PRESIDENT' || isMasterAdmin;
        this.authState.isGeneralSecretary = role === 'GENERAL_SECRETARY';
        this.authState.isTreasurer = !isMasterAdmin && role === 'TREASURER';
        this.authState.isPendingApproval = !isMasterAdmin && (userAcc?.status === 'PENDING_APPROVAL' || userAcc?.status === 'REJECTED' || !userAcc?.status);
        this.authState.isSuspended = Boolean(!isMasterAdmin && userAcc?.status === 'SUSPENDED');
        this.authState.mustChangePassword = Boolean(!isMasterAdmin && userAcc?.mustChangePassword);

        // Resolve member strictly - NEVER fallback to wrong member
        const resolvedMember = this.getCurrentMember();
        this.authState.linkedMember = resolvedMember;
        this.authState.isLoading = false;

        // Auto-heal bidirectional link safely
        if (isMasterAdmin && user) {
          try {
            await updateDoc(doc(db, 'members', 'BDP-NAO-001'), { linkedUid: user.uid });
          } catch (e) {}

          // Remove President's UID from any other member records where old updateMember bug copied it
          try {
            const pollutedSnap = await getDocs(query(collection(db, 'members'), where('linkedUid', '==', user.uid)));
            const usersSnap = await getDocs(collection(db, 'users'));
            const allCloudUsers: UserAccount[] = [];
            usersSnap.forEach((uDoc) => allCloudUsers.push(uDoc.data() as UserAccount));

            const pollutedIds: string[] = [];
            for (const mDoc of pollutedSnap.docs) {
              if (mDoc.id !== 'BDP-NAO-001') {
                pollutedIds.push(mDoc.id);
                const realOwner = allCloudUsers.find(
                  (u) => u.uid && u.uid !== user.uid && (u.memberCentralId === mDoc.id || u.centralId === mDoc.id)
                );
                await updateDoc(doc(db, 'members', mDoc.id), {
                  linkedUid: realOwner?.uid ? realOwner.uid : deleteField(),
                });
              }
            }

            if (pollutedIds.length > 0) {
              const cachedMembers = this.getMembers().map((m) => {
                if (m.centralId === 'BDP-NAO-001') return { ...m, linkedUid: user.uid };
                if (pollutedIds.includes(m.centralId) && m.linkedUid === user.uid) {
                  const cleaned = { ...m };
                  delete cleaned.linkedUid;
                  return cleaned;
                }
                return m;
              });
              localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(cachedMembers));
            }
          } catch (e) {
            console.warn('Could not clean up polluted linkedUid fields:', e);
          }
        } else if (resolvedMember && user) {
          if (!resolvedMember.linkedUid) {
            try {
              await updateDoc(doc(db, 'members', resolvedMember.centralId), { linkedUid: user.uid });
            } catch (e) {}
          }
          if (userAcc && !userAcc.memberCentralId) {
            try {
              await updateDoc(doc(db, 'users', user.uid), {
                memberCentralId: resolvedMember.centralId,
                centralId: resolvedMember.centralId,
              });
            } catch (e) {}
          }
        }

        // Load SMS settings and evaluate whether new device OTP is required
        await this.fetchSmsSettingsOnce();
        this.attachSmsSettingsListener();

        const currentSmsSettings = this.getSmsSettings();
        const shouldCheckOtp =
          currentSmsSettings.otpEnabled &&
          !this.authState.isPendingApproval &&
          !this.authState.isSuspended &&
          !this.isDeviceTrusted(user.uid, userAcc);

        if (shouldCheckOtp) {
          const gwStatus = await this.getSmsGatewayStatus();
          if (gwStatus.ok && gwStatus.configured) {
            this.authState.isDeviceOtpPending = true;
            this.authState.otpError = undefined;
            this.notify();
            await this.requestDeviceOtp();
            return;
          }
        }

        this.authState.isDeviceOtpPending = false;
        this.attachRealtimeListeners();
        this.performInitialMigration();
      } else {
        this.activeOtpToken = null;
        this.detachSmsSettingsListener();
        this.authState = {
          firebaseUser: null,
          userAccount: null,
          role: 'GUEST',
          linkedMember: null,
          isPendingApproval: false,
          isSuspended: false,
          mustChangePassword: false,
          isAdmin: false,
          isTreasurer: false,
          isPresident: false,
          isGeneralSecretary: false,
          isCloudConnected: false,
          isLoading: false,
          isDeviceOtpPending: false,
          otpMaskedMobile: undefined,
          otpError: undefined,
          otpSending: false,
          otpCooldownUntil: undefined,
        };
        this.detachRealtimeListeners();
      }
      this.notify();
    });
  }

  public getAuthState(): AuthState {
    return { ...this.authState };
  }

  public getCurrentUser(): any {
    if (this.authState.linkedMember) {
      return {
        ...this.authState.linkedMember,
        ...this.authState.userAccount,
        nameBn: this.authState.linkedMember.nameBn,
        centralId: this.authState.linkedMember.centralId,
        committeePosition: this.authState.linkedMember.committeePosition,
      };
    }
    return this.authState.userAccount;
  }

  public isUserAuthenticated(): boolean {
    return Boolean(this.authState.firebaseUser);
  }

  public canManageAdministration(user?: any): boolean {
    return this.authState.isAdmin;
  }

  public canEditFinancials(userOrRole?: any): boolean {
    if (typeof userOrRole === 'string') {
      return (
        userOrRole === 'PRESIDENT' ||
        userOrRole === 'TREASURER' ||
        userOrRole === 'GENERAL_SECRETARY' ||
        userOrRole === 'DELEGATED_ADMIN'
      );
    }
    return this.authState.isAdmin || this.authState.isTreasurer;
  }

  public canViewConfidentialComplaints(user?: any): boolean {
    return this.authState.isPresident || this.authState.isGeneralSecretary || this.authState.isAdmin;
  }

  public async loginWithGoogle() {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return { success: true, user: cred.user };
    } catch (error: any) {
      console.error('Google Sign In Error:', error);
      return { success: false, error: error.message };
    }
  }

  // --- Normalization Helpers ---
  public normalizeBanglaDigits(input: string): string {
    if (!input) return '';
    const bnToEn: Record<string, string> = {
      '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
      '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
    };
    return input.toString().replace(/[০-৯]/g, (d) => bnToEn[d] || d);
  }

  public normalizeMobileNumber(raw: string): string {
    if (!raw) return '';
    const digits = this.normalizeBanglaDigits(raw).replace(/[^0-9]/g, '');
    if (digits.startsWith('880')) {
      return '0' + digits.slice(3);
    }
    if (digits.length === 10 && digits.startsWith('1')) {
      return '0' + digits;
    }
    return digits;
  }

  public async loginWithMobile(identifier: string, pass: string): Promise<{ success: boolean; error?: string }> {
    try {
      const raw = (identifier || '').trim();
      const normalized = this.normalizeBanglaDigits(raw);
      if (!normalized) {
        return { success: false, error: 'মোবাইল নম্বর অথবা সেন্ট্রাল মেম্বার আইডি লিখুন।' };
      }
      if (!pass) {
        return { success: false, error: 'পাসওয়ার্ড লিখুন।' };
      }

      // Step 1: Check existing users and members to resolve the account
      const users = this.getUserAccounts();
      const members = this.getMembers();

      let targetUser: UserAccount | undefined;
      let targetMember: Member | undefined;
      let candidateEmail: string | undefined;

      // Check if identifier matches Central ID (e.g. BDP-NAO-001 or BDP-1975...)
      const matchCentral = members.find((m) => m.centralId && m.centralId.toUpperCase() === normalized.toUpperCase());
      if (matchCentral) {
        targetMember = matchCentral;
        targetUser = users.find(
          (u) =>
            (u.memberCentralId && u.memberCentralId.toUpperCase() === normalized.toUpperCase()) ||
            (u.centralId && u.centralId.toUpperCase() === normalized.toUpperCase())
        );
      }

      // Check if identifier matches National BDP ID (e.g. 197508231679)
      if (!targetMember) {
        const matchBdp = members.find((m) => m.bdpId && m.bdpId === normalized);
        if (matchBdp) {
          targetMember = matchBdp;
          targetUser = users.find(
            (u) =>
              u.memberCentralId === matchBdp.centralId ||
              u.centralId === matchBdp.centralId
          );
        }
      }

      // Check by mobile number
      const cleanMobile = this.normalizeMobileNumber(normalized);
      if (!targetUser && cleanMobile) {
        targetUser = users.find((u) => u.mobile && this.normalizeMobileNumber(u.mobile) === cleanMobile);
      }
      if (!targetMember && cleanMobile) {
        targetMember = members.find((m) => m.mobile && this.normalizeMobileNumber(m.mobile) === cleanMobile);
      }

      // Pre-check status: block PENDING_APPROVAL, SUSPENDED, DEACTIVATED, and REJECTED
      if (targetUser) {
        if (targetUser.status === 'PENDING_APPROVAL') {
          return {
            success: false,
            error: 'আপনার অ্যাকাউন্টটি বর্তমানে সভাপতি কর্তৃক অনুমোদনের অপেক্ষায় রয়েছে। অনুমোদন সম্পন্ন হওয়ার পর লগইন করতে পারবেন।',
          };
        }
        if (targetUser.status === 'SUSPENDED') {
          return {
            success: false,
            error: 'আপনার অ্যাকাউন্টটি সাময়িকভাবে স্থগিত (SUSPENDED) করা হয়েছে। পুনরায় সক্রিয় করতে সভাপতি (০১৭৩৭-১০২৬০৯) বরাবর যোগাযোগ করুন।',
          };
        }
        if (targetUser.status === 'DEACTIVATED') {
          return {
            success: false,
            error: 'আপনার লগইন অ্যাকাউন্টটি নিষ্ক্রিয় (DEACTIVATED) করা হয়েছে। বিস্তারিত জানতে সভাপতি বরাবর যোগাযোগ করুন।',
          };
        }
        if (targetUser.status === 'REJECTED') {
          return {
            success: false,
            error: 'আপনার রেজিস্ট্রেশন আবেদনটি অনুমোদিত হয়নি। বিস্তারিত জানতে সভাপতি (০১৭৩৭-১০২৬০৯) বরাবর যোগাযোগ করুন।',
          };
        }
        if (targetUser.email) {
          candidateEmail = targetUser.email;
        }
      }

      // Build candidate emails to try
      const mobileForAuth = cleanMobile || (targetMember ? this.normalizeMobileNumber(targetMember.mobile) : '');
      const candidateEmails: string[] = [];
      if (candidateEmail) candidateEmails.push(candidateEmail);
      if (mobileForAuth) {
        const emailMember = `${mobileForAuth}@member.bdpnaogaon.org`;
        const emailBdp = `${mobileForAuth}@bdpnaogaon.org`;
        if (!candidateEmails.includes(emailMember)) candidateEmails.push(emailMember);
        if (!candidateEmails.includes(emailBdp)) candidateEmails.push(emailBdp);
      }

      if (candidateEmails.length === 0) {
        return {
          success: false,
          error: 'প্রদত্ত মোবাইল নম্বর বা মেম্বার আইডির বিপরীতে কোনো নিবন্ধিত অ্যাকাউন্ট পাওয়া যায়নি।',
        };
      }

      // Attempt signing in with candidate emails
      let lastError: any = null;
      let authenticated = false;
      let signedInCred: any = null;

      for (const email of candidateEmails) {
        try {
          signedInCred = await signInWithEmailAndPassword(auth, email, pass);
          authenticated = true;
          break;
        } catch (err: any) {
          lastError = err;
          // If password was wrong for an existing account, stop trying other domains
          if (err.code === 'auth/wrong-password') {
            break;
          }
        }
      }

      if (!authenticated) {
        if (lastError?.code === 'auth/wrong-password' || lastError?.code === 'auth/invalid-credential') {
          return { success: false, error: 'মোবাইল নম্বর/আইডি অথবা পাসওয়ার্ড সঠিক নয়।' };
        }
        if (lastError?.code === 'auth/user-not-found') {
          return { success: false, error: 'এই মোবাইল নম্বর বা মেম্বার আইডিতে কোনো অ্যাকাউন্ট পাওয়া যায়নি। অনুগ্রহ করে নিবন্ধন করুন।' };
        }
        return { success: false, error: lastError?.message || 'লগইন ব্যর্থ হয়েছে।' };
      }

      // Verify Firestore status for the signed-in user
      const userDoc = await getDoc(doc(db, 'users', signedInCred.user.uid));
      if (userDoc.exists()) {
        const uData = userDoc.data() as UserAccount;
        if (uData.status === 'PENDING_APPROVAL') {
          await signOut(auth);
          return {
            success: false,
            error: 'আপনার অ্যাকাউন্টটি বর্তমানে সভাপতি কর্তৃক অনুমোদনের অপেক্ষায় রয়েছে।',
          };
        }
        if (uData.status === 'SUSPENDED') {
          await signOut(auth);
          return {
            success: false,
            error: 'আপনার অ্যাকাউন্টটি সাময়িকভাবে স্থগিত (SUSPENDED) করা হয়েছে। পুনরায় সক্রিয় করতে সভাপতি (০১৭৩৭-১০২৬০৯) বরাবর যোগাযোগ করুন।',
          };
        }
        if (uData.status === 'DEACTIVATED') {
          await signOut(auth);
          return {
            success: false,
            error: 'আপনার অ্যাকাউন্টটি নিষ্ক্রিয় (DEACTIVATED) করা হয়েছে। বিস্তারিত জানতে সভাপতি বরাবর যোগাযোগ করুন।',
          };
        }
        if (uData.status === 'REJECTED') {
          await signOut(auth);
          return {
            success: false,
            error: 'আপনার রেজিস্ট্রেশন আবেদনটি অনুমোদিত হয়নি।',
          };
        }
        if (uData.mustChangePassword) {
          this.authState.mustChangePassword = true;
        }
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async registerWithMobile(mobileOrData: any, pass?: string, nameBn?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const rawMobile = typeof mobileOrData === 'object' ? mobileOrData.mobile : mobileOrData;
      const cleanMobile = this.normalizeMobileNumber(rawMobile);
      const password = typeof mobileOrData === 'object' ? mobileOrData.password : pass;
      const name = typeof mobileOrData === 'object' ? (mobileOrData.nameBn || mobileOrData.memberNameBn) : nameBn;
      const centralId = typeof mobileOrData === 'object' ? mobileOrData.centralId : undefined;

      if (!cleanMobile || cleanMobile.length !== 11) {
        return { success: false, error: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন।' };
      }

      const email = `${cleanMobile}@member.bdpnaogaon.org`;
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const userAcc: UserAccount = {
        uid: cred.user.uid,
        email,
        mobile: cleanMobile,
        memberCentralId: centralId,
        centralId: centralId,
        nameBn: name || '',
        memberNameBn: name || '',
        role: 'MEMBER',
        status: 'PENDING_APPROVAL',
        mustChangePassword: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        authProvider: 'password',
      };
      await setDoc(doc(db, 'users', cred.user.uid), sanitizeFirestorePayload(userAcc));

      const users = this.getUserAccounts();
      users.unshift(userAcc);
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

      // Sign out immediately so pending user cannot access member features until admin approval
      await signOut(auth);

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // --- Admin Direct Member Account Creation ---
  public async adminCreateMemberAccount(params: {
    memberCentralId: string;
    mobile: string;
    temporaryPassword?: string;
    role?: Role;
  }): Promise<{ success: boolean; error?: string; userAccount?: UserAccount }> {
    try {
      const { memberCentralId, role } = params;
      const initialPassword = params.temporaryPassword?.trim() || '123456';
      const cleanMobile = this.normalizeMobileNumber(params.mobile);
      if (!cleanMobile || cleanMobile.length !== 11) {
        return { success: false, error: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর প্রদান করুন।' };
      }

      const member = this.getMemberById(memberCentralId);
      if (!member) return { success: false, error: 'নির্বাচিত সদস্য রেকর্ড ডাটাবেজে পাওয়া যায়নি।' };

      const existingUsers = this.getUserAccounts();
      if (existingUsers.some((u) => u.memberCentralId === memberCentralId || this.normalizeMobileNumber(u.mobile) === cleanMobile)) {
        return { success: false, error: 'এই সদস্য বা মোবাইল নম্বরের জন্য ইতোমধ্যে একটি লগইন অ্যাকাউন্ট সক্রিয় রয়েছে।' };
      }

      const secondaryAuth = getSecondaryAuth();
      const email = `${cleanMobile}@member.bdpnaogaon.org`;
      let uid = '';

      try {
        const cred = await createUserWithEmailAndPassword(secondaryAuth, email, initialPassword);
        uid = cred.user.uid;
        await signOut(secondaryAuth);
      } catch (authErr: any) {
        if (authErr.code === 'auth/email-already-in-use') {
          try {
            // Check if account can sign in with initial password
            const cred = await signInWithEmailAndPassword(secondaryAuth, email, initialPassword);
            uid = cred.user.uid;
            await signOut(secondaryAuth);
          } catch (signErr: any) {
            return {
              success: false,
              error: 'এই মোবাইল নম্বরের বিপরীতে ফায়ারবেস অথেনটিকেশনে ইতোমধ্যে একটি অ্যাকাউন্ট রয়েছে। অ্যাডমিন কনসোল থেকে পাসওয়ার্ড রিসেট করুন।',
            };
          }
        } else {
          return { success: false, error: 'ফায়ারবেস অথেনটিকেশন ত্রুটি: ' + authErr.message };
        }
      }

      const userAcc: UserAccount = {
        uid,
        email,
        mobile: cleanMobile,
        memberCentralId: member.centralId,
        centralId: member.centralId,
        nameBn: member.nameBn,
        memberNameBn: member.nameBn,
        committeePosition: member.committeePosition,
        qualification: member.qualification,
        affiliation: member.affiliation,
        chamberAddress: member.chamberAddress,
        role: role || 'MEMBER',
        status: 'APPROVED', // Direct Admin creation is approved by default
        mustChangePassword: true, // User must change password on first login
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        approvedBy: 'সভাপতি (প্রধান প্রশাসক)',
        approvedAt: new Date().toISOString(),
        authProvider: 'password',
      };

      await setDoc(doc(db, 'users', uid), sanitizeFirestorePayload(userAcc));

      // Link to official member document in Firestore
      try {
        await updateDoc(doc(db, 'members', member.centralId), { linkedUid: uid });
      } catch (e) {}

      this.addAuditLog({
        id: `AUDIT-ACC-${Date.now()}`,
        memberCentralId: member.centralId,
        memberName: member.nameBn,
        fieldChanged: 'MEMBER_ID',
        fieldNameBn: 'অ্যাডমিন কর্তৃক অ্যাকাউন্ট তৈরি',
        previousValue: 'কোনো লগইন অ্যাকাউন্ট ছিল না',
        newValue: `মোবাইল: ${cleanMobile}, পদবি: ${member.committeePosition}`,
        adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
        adminName: this.authState.linkedMember?.nameBn || 'সভাপতি',
        adminRole: 'PRESIDENT',
        timestamp: new Date().toLocaleString('bn-BD'),
        note: 'অ্যাডমিন প্যানেল থেকে প্রাথমিক পাসওয়ার্ড (123456)-সহ অ্যাকাউন্ট তৈরি সম্পন্ন।',
      });

      existingUsers.unshift(userAcc);
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(existingUsers));
      this.notify();
      return { success: true, userAccount: userAcc };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // --- Admin Approval Actions ---
  public async approveUserAccount(uid: string): Promise<{ success: boolean; error?: string }> {
    try {
      const userDocRef = doc(db, 'users', uid);
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) return { success: false, error: 'ইউজার অ্যাকাউন্ট পাওয়া যায়নি।' };

      const userAcc = snap.data() as UserAccount;
      const updates: Partial<UserAccount> = {
        status: 'APPROVED',
        approvedBy: 'সভাপতি (প্রধান প্রশাসক)',
        approvedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await updateDoc(userDocRef, updates);

      if (userAcc.memberCentralId) {
        try {
          await updateDoc(doc(db, 'members', userAcc.memberCentralId), { linkedUid: uid });
        } catch (e) {}
      }

      this.addAuditLog({
        id: `AUDIT-APPR-${Date.now()}`,
        memberCentralId: userAcc.memberCentralId || userAcc.centralId || 'N/A',
        memberName: userAcc.nameBn || userAcc.memberNameBn || userAcc.mobile,
        fieldChanged: 'MEMBER_ID',
        fieldNameBn: 'অ্যাকাউন্ট অনুমোদন',
        previousValue: 'PENDING_APPROVAL',
        newValue: 'APPROVED',
        adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
        adminName: 'সভাপতি (মোঃ আকতার হোসেন)',
        adminRole: 'PRESIDENT',
        timestamp: new Date().toLocaleString('bn-BD'),
        note: 'অ্যাডমিন কর্তৃক রেজিস্ট্রেশন অনুমোদন সম্পন্ন হয়েছে।',
      });

      const users = this.getUserAccounts().map((u) => (u.uid === uid ? { ...u, ...updates } : u));
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      this.notify();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async rejectUserAccount(uid: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const userDocRef = doc(db, 'users', uid);
      const updates: Partial<UserAccount> = {
        status: 'REJECTED',
        notes: reason || 'অ্যাডমিন কর্তৃক বাতিলকৃত',
        updatedAt: new Date().toISOString(),
      };
      await updateDoc(userDocRef, updates);

      const users = this.getUserAccounts().map((u) => (u.uid === uid ? { ...u, ...updates } : u));
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      this.notify();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async suspendUserAccount(uid: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const userDocRef = doc(db, 'users', uid);
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) return { success: false, error: 'ইউজার অ্যাকাউন্ট পাওয়া যায়নি।' };
      const userAcc = snap.data() as UserAccount;

      const updates: Partial<UserAccount> = {
        status: 'SUSPENDED',
        notes: reason || 'অ্যাডমিন কর্তৃক সাময়িকভাবে স্থগিত',
        updatedAt: new Date().toISOString(),
      };
      await updateDoc(userDocRef, updates);

      this.addAuditLog({
        id: `AUDIT-SUSP-${Date.now()}`,
        memberCentralId: userAcc.memberCentralId || userAcc.centralId || 'N/A',
        memberName: userAcc.nameBn || userAcc.memberNameBn || userAcc.mobile,
        fieldChanged: 'MEMBER_ID',
        fieldNameBn: 'অ্যাকাউন্ট স্থগিতকরণ (SUSPENDED)',
        previousValue: userAcc.status,
        newValue: 'SUSPENDED',
        adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
        adminName: 'সভাপতি (মোঃ আকতার হোসেন)',
        adminRole: 'PRESIDENT',
        timestamp: new Date().toLocaleString('bn-BD'),
        note: reason ? `কারণ: ${reason}` : 'শৃঙ্খলা বা সাংগঠনিক কারণে অ্যাকাউন্ট স্থগিত করা হয়েছে।',
      });

      const users = this.getUserAccounts().map((u) => (u.uid === uid ? { ...u, ...updates } : u));
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      this.notify();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async reactivateUserAccount(uid: string): Promise<{ success: boolean; error?: string }> {
    try {
      const userDocRef = doc(db, 'users', uid);
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) return { success: false, error: 'ইউজার অ্যাকাউন্ট পাওয়া যায়নি।' };
      const userAcc = snap.data() as UserAccount;

      const updates: Partial<UserAccount> = {
        status: 'APPROVED',
        notes: 'পুনরায় সক্রিয়কৃত',
        updatedAt: new Date().toISOString(),
      };
      await updateDoc(userDocRef, updates);

      this.addAuditLog({
        id: `AUDIT-REACT-${Date.now()}`,
        memberCentralId: userAcc.memberCentralId || userAcc.centralId || 'N/A',
        memberName: userAcc.nameBn || userAcc.memberNameBn || userAcc.mobile,
        fieldChanged: 'MEMBER_ID',
        fieldNameBn: 'অ্যাকাউন্ট পুনরায় সক্রিয়করণ',
        previousValue: userAcc.status,
        newValue: 'APPROVED',
        adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
        adminName: 'সভাপতি (মোঃ আকতার হোসেন)',
        adminRole: 'PRESIDENT',
        timestamp: new Date().toLocaleString('bn-BD'),
        note: 'অ্যাডমিন কর্তৃক অ্যাকাউন্ট পুনরায় সক্রিয় করা হয়েছে।',
      });

      const users = this.getUserAccounts().map((u) => (u.uid === uid ? { ...u, ...updates } : u));
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      this.notify();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async deactivateUserAccount(uid: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const userDocRef = doc(db, 'users', uid);
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) return { success: false, error: 'ইউজার অ্যাকাউন্ট পাওয়া যায়নি।' };
      const userAcc = snap.data() as UserAccount;

      const updates: Partial<UserAccount> = {
        status: 'DEACTIVATED',
        notes: reason || 'অ্যাডমিন কর্তৃক লগইন অ্যাক্সেস প্রত্যাহার / নিষ্ক্রিয়',
        updatedAt: new Date().toISOString(),
      };
      await updateDoc(userDocRef, updates);

      this.addAuditLog({
        id: `AUDIT-DEACT-${Date.now()}`,
        memberCentralId: userAcc.memberCentralId || userAcc.centralId || 'N/A',
        memberName: userAcc.nameBn || userAcc.memberNameBn || userAcc.mobile,
        fieldChanged: 'MEMBER_ID',
        fieldNameBn: 'অ্যাকাউন্ট নিষ্ক্রিয়করণ (DEACTIVATED)',
        previousValue: userAcc.status,
        newValue: 'DEACTIVATED',
        adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
        adminName: 'সভাপতি (মোঃ আকতার হোসেন)',
        adminRole: 'PRESIDENT',
        timestamp: new Date().toLocaleString('bn-BD'),
        note: reason ? `কারণ: ${reason}` : 'লগইন অ্যাক্সেস প্রত্যাহার করা হয়েছে (সদস্য ও আর্থিক হিসেব অক্ষুণ্ণ)।',
      });

      const users = this.getUserAccounts().map((u) => (u.uid === uid ? { ...u, ...updates } : u));
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      this.notify();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async adminResetUserPassword(uid: string, newPass = '123456'): Promise<{ success: boolean; error?: string }> {
    try {
      const userDocRef = doc(db, 'users', uid);
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) return { success: false, error: 'ইউজার অ্যাকাউন্ট পাওয়া যায়নি।' };
      const userAcc = snap.data() as UserAccount;

      // Update Firestore user document: require password change on next login
      await updateDoc(userDocRef, {
        mustChangePassword: true,
        updatedAt: new Date().toISOString(),
      });

      // Also if there's a pending password reset request for this mobile, mark it as resolved
      try {
        const cleanMobile = this.normalizeMobileNumber(userAcc.mobile);
        const reqSnap = await getDocs(
          query(collection(db, 'reset_requests'), where('mobile', '==', cleanMobile), where('status', '==', 'PENDING'))
        );
        for (const d of reqSnap.docs) {
          await updateDoc(d.ref, {
            status: 'RESOLVED',
            resolvedAt: new Date().toISOString(),
            resolvedBy: 'সভাপতি (প্রধান প্রশাসক)',
          });
        }
      } catch (e) {}

      this.addAuditLog({
        id: `AUDIT-RST-${Date.now()}`,
        memberCentralId: userAcc.memberCentralId || userAcc.centralId || 'N/A',
        memberName: userAcc.nameBn || userAcc.mobile,
        fieldChanged: 'MEMBER_ID',
        fieldNameBn: 'পাসওয়ার্ড রিসেট',
        previousValue: 'পুরাতন পাসওয়ার্ড',
        newValue: `প্রাথমিক পাসওয়ার্ড (${newPass}) নির্ধারিত (পরবর্তী লগইনে পরিবর্তন বাধ্যতামূলক)`,
        adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
        adminName: 'সভাপতি (মোঃ আকতার হোসেন)',
        adminRole: 'PRESIDENT',
        timestamp: new Date().toLocaleString('bn-BD'),
        note: 'অ্যাডমিন কর্তৃক পাসওয়ার্ড রিসেট সম্পন্ন।',
      });

      // Update local storage
      const users = this.getUserAccounts().map((u) => (u.uid === uid ? { ...u, mustChangePassword: true } : u));
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      this.notify();

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async requestPasswordReset(identifier: string): Promise<{ success: boolean; error?: string; message?: string }> {
    try {
      const normalized = this.normalizeBanglaDigits((identifier || '').trim());
      if (!normalized) return { success: false, error: 'মোবাইল নম্বর অথবা সেন্ট্রাল মেম্বার আইডি লিখুন।' };

      const cleanMobile = this.normalizeMobileNumber(normalized);
      const members = this.getMembers();

      const member = members.find(
        (m) =>
          (m.centralId && m.centralId.toUpperCase() === normalized.toUpperCase()) ||
          (cleanMobile && m.mobile && this.normalizeMobileNumber(m.mobile) === cleanMobile) ||
          (m.bdpId && m.bdpId === normalized)
      );

      const targetMobile = cleanMobile || (member ? this.normalizeMobileNumber(member.mobile) : '');
      const centralId = member ? member.centralId : normalized;
      const memberName = member ? member.nameBn : 'সদস্য';

      const req: PasswordResetRequest = {
        id: `RESET-${Date.now()}`,
        mobile: targetMobile || normalized,
        status: 'PENDING',
        requestedAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'reset_requests', req.id), sanitizeFirestorePayload(req));

      // Also add audit log
      this.addAuditLog({
        id: `AUDIT-RSTREQ-${Date.now()}`,
        memberCentralId: centralId,
        memberName: memberName,
        fieldChanged: 'MEMBER_ID',
        fieldNameBn: 'পাসওয়ার্ড রিসেট অনুরোধ',
        previousValue: 'সক্রিয় একাউন্ট',
        newValue: 'রিসেট অনুরোধ দাখিল',
        adminId: 'SYSTEM',
        adminName: memberName,
        adminRole: 'MEMBER',
        timestamp: new Date().toLocaleString('bn-BD'),
        note: `সদস্য কর্তৃক পাসওয়ার্ড রিসেট অনুরোধ দাখিল হয়েছে। মোবাইল: ${targetMobile}`,
      });

      return {
        success: true,
        message: 'পাসওয়ার্ড রিসেট অনুরোধ সফলভাবে দাখিল হয়েছে। সভাপতি কর্তৃক যাচাই সাপেক্ষে পাসওয়ার্ড রিসেট কার্যকর করা হবে।',
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async updatePasswordSelf(newPass: string): Promise<{ success: boolean; error?: string }> {
    if (!auth.currentUser) return { success: false, error: 'লগইন আবশ্যক।' };
    if (!newPass || newPass.length < 6) return { success: false, error: 'পাসওয়ার্ড ন্যূনতম ৬ অক্ষরের হতে হবে।' };
    try {
      await updatePassword(auth.currentUser, newPass);

      // Update Firestore user document
      try {
        await updateDoc(doc(db, 'users', auth.currentUser.uid), {
          mustChangePassword: false,
          updatedAt: new Date().toISOString(),
        });
      } catch (e) {}

      if (this.authState.userAccount) {
        this.authState.userAccount.mustChangePassword = false;
      }
      this.authState.mustChangePassword = false;
      this.notify();

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public getResetRequests(): PasswordResetRequest[] {
    return this.resetRequests || [];
  }

  public async updateMemberSelf(arg1: any, arg2?: any): Promise<{ success: boolean; error?: string }> {
    const currentMember = this.getCurrentMember();
    const centralId = typeof arg1 === 'string' ? arg1 : (currentMember?.centralId || this.authState.userAccount?.memberCentralId || this.authState.userAccount?.centralId);
    if (!centralId) {
      return { success: false, error: 'সদস্য আইডি পাওয়া যায়নি।' };
    }
    const updates = typeof arg1 === 'object' ? arg1 : (arg2 || {});
    const res = await this.updateMember(centralId, updates);
    if (res.success && updates.photoUrl) {
      if (this.authState.userAccount) {
        this.authState.userAccount.photoUrl = updates.photoUrl;
      }
    }
    return res;
  }

  public async logout() {
    try {
      await signOut(auth);
      this.activeOtpToken = null;
      this.detachSmsSettingsListener();
      this.authState.role = 'GUEST';
      this.authState.firebaseUser = null;
      this.authState.userAccount = null;
      this.authState.linkedMember = null;
      this.authState.isAdmin = false;
      this.authState.isPresident = false;
      this.authState.isGeneralSecretary = false;
      this.authState.isTreasurer = false;
      this.authState.isPendingApproval = false;
      this.authState.isSuspended = false;
      this.authState.mustChangePassword = false;
      this.authState.isDeviceOtpPending = false;
      this.authState.otpMaskedMobile = undefined;
      this.authState.otpError = undefined;
      this.authState.otpSending = false;
      this.authState.otpCooldownUntil = undefined;
      this.notify();
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  public attachRealtimeListeners() {
    this.detachRealtimeListeners();

    try {
      // 1. Realtime listener for 59 Official Members
      const unsub = onSnapshot(collection(db, 'members'), (snapshot) => {
        if (!snapshot.empty) {
          const cloudMembers: Member[] = [];
          snapshot.forEach((d) => {
            const data = d.data() as Member;
            // Only accept canonical BDP-NAO- IDs to exclude legacy ghost duplicates
            if (d.id.startsWith('BDP-NAO-')) {
              cloudMembers.push(data);
            }
          });

          cloudMembers.sort((a, b) => {
            const catOrder: Record<string, number> = { EXECUTIVE: 1, ADVISORY: 2, GENERAL: 3 };
            const orderA = catOrder[a.category] || 4;
            const orderB = catOrder[b.category] || 4;
            if (orderA !== orderB) return orderA - orderB;
            return a.serial - b.serial;
          });

          localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(cloudMembers));

          // Re-sync current authenticated member so photos and profile updates reflect immediately
          const current = this.getCurrentMember();
          if (current) {
            this.authState.linkedMember = current;
          }

          this.notify();
        }
      }, (err) => {
        console.warn('Realtime members listener notice:', err.message);
      });
      this.firestoreUnsubscribers.push(unsub);

      // 2. Realtime listener for User Accounts & Approvals
      const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
        if (!snapshot.empty) {
          const cloudUsers: UserAccount[] = [];
          snapshot.forEach((d) => {
            cloudUsers.push(d.data() as UserAccount);
          });
          localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(cloudUsers));

          // Also update currentUserAccount if current user doc changed
          if (this.authState.firebaseUser) {
            const isMasterAdmin = (this.authState.firebaseUser.email || '').toLowerCase() === 'akter.hossain.1088@gmail.com';
            const myUserDoc = cloudUsers.find((u) => u.uid === this.authState.firebaseUser?.uid);
            if (myUserDoc) {
              if (isMasterAdmin) {
                this.authState.userAccount = {
                  ...myUserDoc,
                  memberCentralId: 'BDP-NAO-001',
                  centralId: 'BDP-NAO-001',
                  nameBn: 'মোঃ আকতার হোসেন',
                  memberNameBn: 'মোঃ আকতার হোসেন',
                  committeePosition: 'সভাপতি',
                  role: 'PRESIDENT',
                  status: 'APPROVED',
                };
                this.authState.isSuspended = false;
              } else {
                this.authState.userAccount = myUserDoc;
                this.authState.isSuspended = Boolean(myUserDoc.status === 'SUSPENDED');
              }
              const refreshedMember = this.getCurrentMember();
              if (refreshedMember) {
                this.authState.linkedMember = refreshedMember;
              }
            }
          }

          this.notify();
        }
      }, (err) => {
        console.warn('Realtime users listener notice:', err.message);
      });
      this.firestoreUnsubscribers.push(unsubUsers);

      // 3. Realtime listener for Password Reset Requests
      const unsubResets = onSnapshot(collection(db, 'reset_requests'), (snapshot) => {
        if (!snapshot.empty) {
          const reqs: PasswordResetRequest[] = [];
          snapshot.forEach((d) => {
            reqs.push({ ...(d.data() as PasswordResetRequest), id: d.id });
          });
          this.resetRequests = reqs;
          this.notify();
        }
      }, (err) => {
        console.warn('Realtime reset requests listener notice:', err.message);
      });
      this.firestoreUnsubscribers.push(unsubResets);

      // 4. Realtime listener for Branch Fund
      const unsubFund = onSnapshot(collection(db, 'branch_fund'), (snapshot) => {
        const fundEntries: BranchFundEntry[] = [];
        snapshot.forEach((d) => {
          fundEntries.push({ ...(d.data() as BranchFundEntry), id: d.id });
        });
        fundEntries.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
        localStorage.setItem(STORAGE_KEYS.BRANCH_FUND, JSON.stringify(fundEntries));
        this.notify();
      }, (err) => console.warn('Realtime fund listener:', err.message));
      this.firestoreUnsubscribers.push(unsubFund);

      // 5. Realtime listener for Monthly Subscriptions
      const unsubSubs = onSnapshot(collection(db, 'monthly_subscriptions'), (snapshot) => {
        const subs: MonthlySubscriptionRecord[] = [];
        snapshot.forEach((d) => {
          subs.push({ ...(d.data() as MonthlySubscriptionRecord), id: d.id });
        });
        subs.sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || '') || (b.year - a.year) || (b.month - a.month));
        localStorage.setItem(STORAGE_KEYS.MONTHLY_SUBS, JSON.stringify(subs));
        this.notify();
      }, (err) => console.warn('Realtime subs listener:', err.message));
      this.firestoreUnsubscribers.push(unsubSubs);

      // 6. Realtime listener for Transactions
      const unsubTx = onSnapshot(collection(db, 'transactions'), (snapshot) => {
        if (!snapshot.empty) {
          const txs: PaymentTransaction[] = [];
          snapshot.forEach((d) => txs.push(d.data() as PaymentTransaction));
          localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(txs));
          this.notify();
        }
      }, (err) => console.warn('Realtime tx listener:', err.message));
      this.firestoreUnsubscribers.push(unsubTx);

      // 7. Realtime listener for Notices
      const unsubNotices = onSnapshot(collection(db, 'notices'), (snapshot) => {
        if (!snapshot.empty) {
          const notices: Notice[] = [];
          snapshot.forEach((d) => notices.push(d.data() as Notice));
          localStorage.setItem(STORAGE_KEYS.NOTICES, JSON.stringify(notices));
          this.notify();
        }
      }, (err) => console.warn('Realtime notices listener:', err.message));
      this.firestoreUnsubscribers.push(unsubNotices);

      // 8. Realtime listener for Meetings
      const unsubMeetings = onSnapshot(collection(db, 'meetings'), (snapshot) => {
        if (!snapshot.empty) {
          const meetings: Meeting[] = [];
          snapshot.forEach((d) => meetings.push(d.data() as Meeting));
          localStorage.setItem(STORAGE_KEYS.MEETINGS, JSON.stringify(meetings));
          this.notify();
        }
      }, (err) => console.warn('Realtime meetings listener:', err.message));
      this.firestoreUnsubscribers.push(unsubMeetings);

      // 9. Realtime listener for Audit Logs
      const unsubAudit = onSnapshot(collection(db, 'audit_logs'), (snapshot) => {
        if (!snapshot.empty) {
          const logs: FinancialAuditEntry[] = [];
          snapshot.forEach((d) => logs.push(d.data() as FinancialAuditEntry));
          localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(logs));
          this.notify();
        }
      }, (err) => console.warn('Realtime audit listener:', err.message));
      this.firestoreUnsubscribers.push(unsubAudit);

    } catch (e) {
      console.warn('Could not attach listeners:', e);
    }
  }

  public detachRealtimeListeners() {
    this.firestoreUnsubscribers.forEach((u) => u());
    this.firestoreUnsubscribers = [];
  }

  public async performInitialMigration(): Promise<{ success: boolean; count: number; error?: string }> {
    try {
      // 1. If migration was already performed on this client, skip immediately
      if (localStorage.getItem(STORAGE_KEYS.MIGRATION_DONE) === 'true') {
        return { success: true, count: 0 };
      }

      // 2. Authoritative check: Check if cloud Firestore already has documents
      const existingMembersSnap = await getDocs(query(collection(db, 'members')));
      if (!existingMembersSnap.empty && existingMembersSnap.size >= 50) {
        // Cloud already has the full database! NEVER overwrite with local mockData!
        localStorage.setItem(STORAGE_KEYS.MIGRATION_DONE, 'true');
        console.log(`Firestore already has ${existingMembersSnap.size} members. Skipping migration to preserve cloud data.`);
        return { success: true, count: existingMembersSnap.size };
      }

      // 3. Fallback only if Firestore is completely empty (initial project bootstrap)
      console.log('Firestore members collection empty. Initializing baseline members...');
      const localMembers = this.getMembers();
      let syncedCount = 0;

      for (const m of localMembers) {
        if (!m.centralId) continue;
        const mRef = doc(db, 'members', m.centralId);
        await setDoc(mRef, sanitizeFirestorePayload({
          ...m,
          updatedAt: new Date().toISOString(),
        }), { merge: true });
        syncedCount++;
      }

      localStorage.setItem(STORAGE_KEYS.MIGRATION_DONE, 'true');
      console.log(`Firestore baseline sync complete: ${syncedCount} members.`);
      return { success: true, count: syncedCount };
    } catch (error: any) {
      console.warn('Initial migration notice:', error?.message);
      return { success: false, count: 0, error: error?.message };
    }
  }

  // --- Member Methods ---

  public getMembers(): Member[] {
    const raw = localStorage.getItem(STORAGE_KEYS.MEMBERS);
    if (!raw) return INITIAL_MEMBERS;
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_MEMBERS;
      return parsed;
    } catch {
      return INITIAL_MEMBERS;
    }
  }

  public getCommittee(arg?: any): CommitteeMember[] {
    const all = this.getMembers();
    return all
      .filter((m) => m.category === 'EXECUTIVE' || m.category === 'ADVISORY')
      .map((m) => ({
        id: m.centralId,
        serial: m.serial,
        nameBn: m.nameBn,
        nameEn: m.nameEn,
        designationBn: m.committeePosition,
        category: m.category,
        phone: m.mobile,
        email: m.email,
        bdpId: m.bdpId,
        regNo: m.regNo,
        bloodGroup: m.bloodGroup,
        chamberAddress: m.chamberAddress,
        presentAddress: m.presentAddress,
        assignedResolutionFee: m.assignedResolutionFee,
        paidResolutionFee: m.paidResolutionFee,
        dueResolutionFee: m.dueResolutionFee,
        paymentVerificationStatus: m.paymentVerificationStatus,
        photoUrl: m.photoUrl,
        hasVerifiedPhoto: m.hasVerifiedPhoto,
        verificationStatus: m.verificationStatus,
      }));
  }

  public getMemberById(identifier?: string | null): Member | undefined {
    if (!identifier) return undefined;
    const cleanId = String(identifier).trim();
    if (!cleanId) return undefined;

    const members = this.getMembers();

    // 1. Exact match by canonical centralId (e.g. 'BDP-NAO-001', 'BDP-NAO-002')
    const byCentralId = members.find((m) => m.centralId && m.centralId.toUpperCase() === cleanId.toUpperCase());
    if (byCentralId) return byCentralId;

    // 2. Match by bdpId or nationalBdpId (e.g. '197503241763', 'BDP-197503241763')
    const sanitizedDigits = cleanId.replace(/\D/g, '');
    const byBdpId = members.find((m) => {
      if (m.bdpId && m.bdpId === cleanId) return true;
      if (m.nationalBdpId && m.nationalBdpId === cleanId) return true;
      if (sanitizedDigits.length >= 8) {
        const mDigits = (m.bdpId || '').replace(/\D/g, '');
        if (mDigits && mDigits === sanitizedDigits) return true;
      }
      return false;
    });
    if (byBdpId) return byBdpId;

    // 3. Match by linkedUid
    const byUid = members.find((m) => m.linkedUid && m.linkedUid === cleanId);
    if (byUid) return byUid;

    // 4. Match by normalized mobile number
    const cleanMobile = this.normalizeMobileNumber(cleanId);
    if (cleanMobile && cleanMobile.length === 11) {
      const byMobile = members.find((m) => this.normalizeMobileNumber(m.mobile) === cleanMobile);
      if (byMobile) return byMobile;
    }

    // 5. Match by email
    if (cleanId.includes('@')) {
      const byEmail = members.find((m) => m.email && m.email.toLowerCase() === cleanId.toLowerCase());
      if (byEmail) return byEmail;
    }

    return undefined;
  }

  public getCurrentMember(): Member | null {
    const userAcc = this.authState.userAccount;
    const fbUser = this.authState.firebaseUser;
    if (!userAcc && !fbUser) return null;

    // Master Admin is ALWAYS canonically resolved to President (BDP-NAO-001)
    if ((fbUser?.email || '').toLowerCase() === 'akter.hossain.1088@gmail.com') {
      const president = this.getMemberById('BDP-NAO-001');
      if (president) return president;
    }

    // 1. Search by memberCentralId or centralId on userAccount
    if (userAcc?.memberCentralId) {
      const byId = this.getMemberById(userAcc.memberCentralId);
      if (byId) return byId;
    }
    if (userAcc?.centralId) {
      const byId = this.getMemberById(userAcc.centralId);
      if (byId) return byId;
    }

    // 2. Search by Firebase Auth UID in linkedUid
    if (fbUser?.uid) {
      const byUid = this.getMemberById(fbUser.uid);
      if (byUid) return byUid;
    }

    // 3. Search by mobile on userAccount or firebaseUser
    const mob = userAcc?.mobile || fbUser?.phoneNumber;
    if (mob) {
      const byMob = this.getMemberById(mob);
      if (byMob) return byMob;
    }

    // 4. Search by email
    const email = userAcc?.email || fbUser?.email;
    if (email) {
      const byEmail = this.getMemberById(email);
      if (byEmail) return byEmail;
    }

    // Fallback to cached linkedMember only if still set for same user
    if (this.authState.linkedMember) return this.authState.linkedMember;

    // Strictly return null - NEVER fallback to President
    return null;
  }

  public async updateMember(centralId: string, updates: Partial<Member>): Promise<{ success: boolean; error?: string }> {
    if (!centralId) {
      return { success: false, error: 'কেন্দ্রীয় আইডি অনুপস্থিত।' };
    }

    const currentList = this.getMembers();
    const existing = currentList.find((m) => m.centralId === centralId);
    if (!existing) {
      return { success: false, error: `সদস্য পাওয়া যায়নি (আইডি: ${centralId})` };
    }

    const safeUpdates: Partial<Member> = {
      ...updates,
      centralId: existing.centralId,
      category: updates.category || existing.category,
      serial: existing.serial,
      linkedUid: updates.linkedUid !== undefined ? updates.linkedUid : existing.linkedUid,
      updatedAt: new Date().toISOString(),
    };

    const mergedMember: Member = {
      ...existing,
      ...safeUpdates,
    };

    try {
      const mRef = doc(db, 'members', centralId);
      await setDoc(mRef, sanitizeFirestorePayload(mergedMember), { merge: true });

      // Immediate post-save existence verification in Firestore
      try {
        const verifySnap = await getDoc(mRef);
        if (verifySnap.exists()) {
          console.log(`[Firestore Verified] Member document ${centralId} confirmed in cloud.`);
        }
      } catch (verifyErr) {
        console.warn(`[Firestore Verification Notice] ${centralId}:`, verifyErr);
      }

      const updatedList = currentList.map((m) => (m.centralId === centralId ? mergedMember : m));
      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(updatedList));

      // Also update in-memory linked member if it matches current user
      if (this.authState.linkedMember && (this.authState.linkedMember.centralId === centralId || this.authState.linkedMember.bdpId === centralId)) {
        this.authState.linkedMember = mergedMember;
      }

      // 1. General Profile Edit Audit Log
      this.addAuditLog({
        id: `AUDIT-${Date.now()}`,
        memberCentralId: centralId,
        memberName: mergedMember.nameBn,
        fieldChanged: 'MEMBER_EDIT',
        fieldNameBn: 'সদস্য তথ্য হালনাগাদ',
        previousValue: `${existing.nameBn} (${existing.mobile})`,
        newValue: `${mergedMember.nameBn} (${mergedMember.mobile})`,
        adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
        adminName: this.authState.linkedMember?.nameBn || 'অ্যাডমিন',
        adminRole: this.authState.role,
        timestamp: new Date().toLocaleString('bn-BD'),
        note: `BDP ID: ${mergedMember.bdpId || '-'}, স্ট্যাটাস: ${mergedMember.verificationStatus}`,
      });

      // 2. Specific Address Change Audit Trail
      const isPresentAddrChanged = updates.presentAddress !== undefined && updates.presentAddress.trim() !== (existing.presentAddress || '').trim();
      const isChamberAddrChanged = updates.chamberAddress !== undefined && updates.chamberAddress.trim() !== (existing.chamberAddress || '').trim();
      if (isPresentAddrChanged || isChamberAddrChanged) {
        this.addAuditLog({
          id: `AUDIT-ADDR-${Date.now()}`,
          memberCentralId: centralId,
          memberName: mergedMember.nameBn,
          fieldChanged: 'ADDRESS_UPDATE',
          fieldNameBn: 'ঠিকানা সংশোধন ও হালনাগাদ',
          previousValue: `বর্তমান: ${existing.presentAddress || 'অনির্ধারিত'} | চেম্বার: ${existing.chamberAddress || 'অনির্ধারিত'}`,
          newValue: `বর্তমান: ${mergedMember.presentAddress || 'অনির্ধারিত'} | চেম্বার: ${mergedMember.chamberAddress || 'অনির্ধারিত'}`,
          adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
          adminName: this.authState.linkedMember?.nameBn || 'অ্যাডমিন',
          adminRole: this.authState.role,
          timestamp: new Date().toLocaleString('bn-BD'),
          note: 'অফিশিয়াল রেকর্ড অনুযায়ী সদস্যের ঠিকানা সংশোধন করা হয়েছে।',
        });
      }

      this.notify();
      return { success: true };
    } catch (err: any) {
      console.error('Error updating member in cloud:', err);
      return { success: false, error: `ক্লাউড ডাটাবেজে সংরক্ষণ ব্যর্থ হয়েছে: ${err.message}` };
    }
  }

  public async deleteMember(centralId: string, reason: string): Promise<{ success: boolean; error?: string }> {
    if (!centralId) {
      return { success: false, error: 'কেন্দ্রীয় আইডি অনুপস্থিত।' };
    }

    const currentList = this.getMembers();
    const existing = currentList.find((m) => m.centralId === centralId);
    if (!existing) {
      return { success: false, error: 'সদস্য পাওয়া যায়নি।' };
    }

    try {
      await deleteDoc(doc(db, 'members', centralId));

      const updatedList = currentList.filter((m) => m.centralId !== centralId);
      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(updatedList));

      this.addAuditLog({
        id: `AUDIT-DEL-${Date.now()}`,
        memberCentralId: centralId,
        memberName: existing.nameBn,
        fieldChanged: 'MEMBER_EDIT',
        fieldNameBn: 'সদস্য রেকর্ড অপসারণ',
        previousValue: `${existing.nameBn} (${centralId})`,
        newValue: 'অপসারিত',
        adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
        adminName: this.authState.linkedMember?.nameBn || 'অ্যাডমিন',
        adminRole: this.authState.role,
        timestamp: new Date().toLocaleString('bn-BD'),
        note: `কারণ: ${reason || 'অ্যাডমিন কর্তৃক অপসারিত'}`,
      });

      this.notify();
      return { success: true };
    } catch (err: any) {
      console.error('Delete member error:', err);
      return { success: false, error: err.message };
    }
  }

  // --- Financial & Branch Fund Methods ---

  public getBranchFundEntries(category?: any): BranchFundEntry[] {
    const raw = localStorage.getItem(STORAGE_KEYS.BRANCH_FUND);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      let list: BranchFundEntry[] = [];
      if (Array.isArray(parsed)) {
        list = parsed;
      } else if (parsed && typeof parsed === 'object') {
        if (parsed.id || parsed.amount !== undefined) {
          list = [parsed as BranchFundEntry];
        }
      }
      if (typeof category === 'string' && category !== 'ALL') {
        return list.filter((e) => e && e.category === category);
      }
      return list;
    } catch {
      return [];
    }
  }

  public getBranchFundSummary(arg?: any) {
    const rawEntries = this.getBranchFundEntries();
    const entries = Array.isArray(rawEntries) ? rawEntries : [];
    let otherIncome = 0;
    let totalExpense = 0;
    for (const e of entries) {
      if (!e || e.isDeleted) continue;
      const amt = Number(e.amount) || 0;
      if (e.type === 'INCOME') otherIncome += amt;
      else totalExpense += amt;
    }

    const rawSubs = this.getMonthlySubscriptions();
    const subs = Array.isArray(rawSubs) ? rawSubs : [];
    let subscriptionIncome = 0;
    for (const s of subs) {
      if (!s || (s as any).isDeleted) continue;
      const paid = Number(s.paidAmount ?? s.amount) || 0;
      if (paid > 0) subscriptionIncome += paid;
    }

    const openingBalance = 0;
    const totalIncome = subscriptionIncome + otherIncome;
    const balance = openingBalance + totalIncome - totalExpense;
    return {
      totalIncome,
      totalExpense,
      totalExpenses: totalExpense,
      balance,
      currentBalance: balance,
      openingBalance,
      subscriptionIncome,
      otherIncome,
      entriesCount: entries.length,
    };
  }

  public async addBranchFundEntry(entry: Omit<BranchFundEntry, 'id' | 'createdAt'>): Promise<{ success: boolean; error?: string }> {
    const newEntry: BranchFundEntry = {
      ...entry,
      id: `BF-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const list = this.getBranchFundEntries();
    list.unshift(newEntry);
    localStorage.setItem(STORAGE_KEYS.BRANCH_FUND, JSON.stringify(list));
    try {
      await setDoc(doc(db, 'branch_fund', newEntry.id), sanitizeFirestorePayload(newEntry));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async updateBranchFundEntry(id: string, updates: Partial<BranchFundEntry>, reason?: string): Promise<{ success: boolean; error?: string }> {
    const list = this.getBranchFundEntries();
    const updated = list.map((e) => (e.id === id ? { ...e, ...updates, updateReason: reason || updates.updateReason, updatedAt: new Date().toISOString() } : e));
    localStorage.setItem(STORAGE_KEYS.BRANCH_FUND, JSON.stringify(updated));
    try {
      await updateDoc(doc(db, 'branch_fund', id), sanitizeFirestorePayload(updates));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async deleteBranchFundEntry(id: string, reason: string): Promise<{ success: boolean; error?: string }> {
    return this.updateBranchFundEntry(id, {
      isDeleted: true,
      deletedAt: new Date().toISOString(),
      deleteReason: reason,
      deletedBy: this.authState.linkedMember?.nameBn || 'অ্যাডমিন',
    });
  }

  public async restoreBranchFundEntry(id: string): Promise<{ success: boolean; error?: string }> {
    return this.updateBranchFundEntry(id, { isDeleted: false, deleteReason: undefined });
  }

  public getMonthlySubscriptions(memberId?: string): MonthlySubscriptionRecord[] {
    const raw = localStorage.getItem(STORAGE_KEYS.MONTHLY_SUBS);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      const all: MonthlySubscriptionRecord[] = Array.isArray(parsed) ? parsed : [];
      if (memberId) return all.filter((s) => s && s.memberCentralId === memberId);
      return all;
    } catch {
      return [];
    }
  }

  public getMemberSubscriptionStats(memberId: string) {
    const subs = this.getMonthlySubscriptions(memberId);
    let totalAssigned = 0;
    let totalPaid = 0;
    let totalPaidMonths = 0;
    let totalDueMonths = 0;
    for (const s of subs) {
      if (!s || (s as any).isDeleted) continue;
      const amt = Number(s.amount) || 200;
      const paid = Number(s.paidAmount) || 0;
      totalAssigned += amt;
      totalPaid += paid;
      if (s.isPaid || paid >= amt) {
        totalPaidMonths += 1;
      } else {
        totalDueMonths += 1;
      }
    }
    const due = Math.max(0, totalAssigned - totalPaid);
    return {
      totalAssigned,
      totalPaid,
      totalPaidMonths,
      totalPaidAmount: totalPaid,
      totalDue: due,
      totalDueMonths,
      totalDueAmount: due,
      records: subs,
    };
  }

  public async recordMonthlySubscription(record: Omit<MonthlySubscriptionRecord, 'id'>): Promise<{ success: boolean; error?: string }> {
    if (!this.canEditFinancials()) {
      return { success: false, error: 'মাসিক চাঁদা এন্ট্রি করার অনুমতি আপনার নেই।' };
    }
    if (!record.memberCentralId) {
      return { success: false, error: 'অনুগ্রহ করে সঠিক সদস্য নির্বাচন করুন।' };
    }
    const paidAmount = Number(record.paidAmount) || 0;
    if (paidAmount <= 0) {
      return { success: false, error: 'আদায়কৃত টাকার পরিমাণ ০ এর বেশি হতে হবে।' };
    }

    const list = this.getMonthlySubscriptions();
    const duplicate = list.find(
      (s) =>
        s &&
        !(s as any).isDeleted &&
        s.memberCentralId === record.memberCentralId &&
        Number(s.year) === Number(record.year) &&
        Number(s.month) === Number(record.month)
    );
    if (duplicate) {
      return {
        success: false,
        error: `${record.memberName}-এর ${record.monthNameBn} ${record.year}-এর মাসিক চাঁদা ইতোমধ্যে এন্ট্রি করা আছে। নতুন করে এন্ট্রি করতে চাইলে প্রথমে পূর্বের রেকর্ডটি মুছুন।`,
      };
    }

    const newRecord: MonthlySubscriptionRecord = {
      ...record,
      amount: Number(record.amount) || 200,
      paidAmount,
      year: Number(record.year),
      month: Number(record.month),
      id: `SUB-${Date.now()}`,
    };

    try {
      await setDoc(doc(db, 'monthly_subscriptions', newRecord.id), sanitizeFirestorePayload(newRecord));
    } catch (err: any) {
      console.error('Error recording monthly subscription in Firestore:', err);
      return {
        success: false,
        error: `ক্লাউড ডাটাবেজে মাসিক চাঁদা সংরক্ষণ ব্যর্থ হয়েছে: ${err?.message || 'অনুমতি বা নেটওয়ার্ক সমস্যা'}`,
      };
    }

    const updatedList = [newRecord, ...list];
    localStorage.setItem(STORAGE_KEYS.MONTHLY_SUBS, JSON.stringify(updatedList));

    this.addAuditLog({
      id: `AUDIT-SUB-ADD-${Date.now()}`,
      memberCentralId: newRecord.memberCentralId,
      memberName: newRecord.memberName,
      fieldChanged: 'PAID_FEE',
      fieldNameBn: 'মাসিক চাঁদা আদায় (জেলা শাখা তহবিল)',
      previousValue: 'অপরিশোধিত',
      newValue: `${newRecord.monthNameBn} ${newRecord.year} — ৳ ${newRecord.paidAmount.toLocaleString()}`,
      adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
      adminName: this.authState.linkedMember?.nameBn || newRecord.receivedBy || 'অর্থ সম্পাদক',
      adminRole: this.authState.role,
      timestamp: new Date().toLocaleString('bn-BD'),
      note: `রসিদ নং: ${newRecord.receiptRef || 'ক্যাশ মেমো'}${newRecord.notes ? ` | ${newRecord.notes}` : ''}`,
    });

    this.notify();
    return { success: true };
  }

  public async deleteMonthlySubscription(id: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    if (!this.canEditFinancials()) {
      return { success: false, error: 'মাসিক চাঁদা মুছে ফেলার অনুমতি আপনার নেই।' };
    }
    if (!id) {
      return { success: false, error: 'সঠিক রেকর্ড আইডি পাওয়া যায়নি।' };
    }

    const list = this.getMonthlySubscriptions();
    const existing = list.find((s) => s && s.id === id);
    if (!existing) {
      return { success: false, error: 'মাসিক চাঁদার রেকর্ডটি খুঁজে পাওয়া যায়নি।' };
    }

    try {
      await deleteDoc(doc(db, 'monthly_subscriptions', id));
    } catch (err: any) {
      console.error('Error deleting monthly subscription from Firestore:', err);
      return {
        success: false,
        error: `ক্লাউড ডাটাবেজ থেকে এন্ট্রি মুছতে ব্যর্থ হয়েছে: ${err?.message || 'অনুমতি বা নেটওয়ার্ক সমস্যা'}`,
      };
    }

    const updatedList = list.filter((s) => s && s.id !== id);
    localStorage.setItem(STORAGE_KEYS.MONTHLY_SUBS, JSON.stringify(updatedList));

    this.addAuditLog({
      id: `AUDIT-SUB-DEL-${Date.now()}`,
      memberCentralId: existing.memberCentralId,
      memberName: existing.memberName,
      fieldChanged: 'PAID_FEE',
      fieldNameBn: 'মাসিক চাঁদা এন্ট্রি অপসারণ',
      previousValue: `${existing.monthNameBn} ${existing.year} — ৳ ${(Number(existing.paidAmount) || 0).toLocaleString()}`,
      newValue: 'মুছে ফেলা হয়েছে',
      adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
      adminName: this.authState.linkedMember?.nameBn || 'অ্যাডমিন',
      adminRole: this.authState.role,
      timestamp: new Date().toLocaleString('bn-BD'),
      note: `কারণ: ${reason?.trim() || 'ভুল / দ্বৈত এন্ট্রি অপসারণ'} (আইডি: ${existing.id})`,
    });

    this.notify();
    return { success: true };
  }

  public async updateFinancialRecord(memberId: string, assigned: number, paid: number, status?: any, notes?: any): Promise<{ success: boolean; error?: string }> {
    const due = Math.max(0, assigned - paid);
    return this.updateMember(memberId, {
      assignedResolutionFee: assigned,
      paidResolutionFee: paid,
      dueResolutionFee: due,
      paymentVerificationStatus: status || (paid >= assigned && assigned > 0 ? 'VERIFIED' : 'PENDING'),
      notes: notes,
    });
  }

  // --- Transactions ---

  public getTransactions(): PaymentTransaction[] {
    const raw = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    if (!raw) return INITIAL_TRANSACTIONS;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : INITIAL_TRANSACTIONS;
    } catch {
      return INITIAL_TRANSACTIONS;
    }
  }

  public async addTransaction(tx: any): Promise<{ success: boolean; error?: string }> {
    const newTx: PaymentTransaction = {
      ...tx,
      status: tx.status || 'PENDING_CONFIRMATION',
      id: `TX-${Date.now()}`,
    };
    const list = this.getTransactions();
    list.unshift(newTx);
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(list));
    try {
      await setDoc(doc(db, 'transactions', newTx.id), sanitizeFirestorePayload(newTx));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async confirmTransaction(txId: string, adminName?: string): Promise<{ success: boolean; error?: string }> {
    const list = this.getTransactions();
    const updated = list.map((t) => (t.id === txId ? { ...t, status: 'CONFIRMED' as const, confirmedBy: adminName || this.authState.linkedMember?.nameBn || 'অর্থ সম্পাদক', confirmedAt: new Date().toISOString() } : t));
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(updated));
    try {
      await updateDoc(doc(db, 'transactions', txId), { status: 'CONFIRMED' });
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async rejectTransaction(txId: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    const list = this.getTransactions();
    const updated = list.map((t) => (t.id === txId ? { ...t, status: 'REJECTED' as const, notes: reason } : t));
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(updated));
    try {
      await updateDoc(doc(db, 'transactions', txId), { status: 'REJECTED' });
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  // --- Notices ---

  public getNotices(): Notice[] {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTICES);
    if (!raw) return INITIAL_NOTICES;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : INITIAL_NOTICES;
    } catch {
      return INITIAL_NOTICES;
    }
  }

  public async addNotice(n: Omit<Notice, 'id'>): Promise<{ success: boolean; error?: string }> {
    const newN: Notice = { ...n, id: `NOT-${Date.now()}` };
    const list = this.getNotices();
    list.unshift(newN);
    localStorage.setItem(STORAGE_KEYS.NOTICES, JSON.stringify(list));
    try {
      await setDoc(doc(db, 'notices', newN.id), sanitizeFirestorePayload(newN));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async updateNotice(id: string, updates: Partial<Notice>): Promise<{ success: boolean; error?: string }> {
    const list = this.getNotices();
    const updated = list.map((n) => (n.id === id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n));
    localStorage.setItem(STORAGE_KEYS.NOTICES, JSON.stringify(updated));
    try {
      await updateDoc(doc(db, 'notices', id), sanitizeFirestorePayload(updates));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async archiveNotice(id: string): Promise<{ success: boolean; error?: string }> {
    return this.updateNotice(id, { isArchived: true, archivedAt: new Date().toISOString() });
  }

  public async restoreNotice(id: string): Promise<{ success: boolean; error?: string }> {
    return this.updateNotice(id, { isArchived: false });
  }

  public async deleteNotice(id: string): Promise<{ success: boolean; error?: string }> {
    const list = this.getNotices().filter((n) => n.id !== id);
    localStorage.setItem(STORAGE_KEYS.NOTICES, JSON.stringify(list));
    try {
      await deleteDoc(doc(db, 'notices', id));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  // --- Meetings ---

  public getMeetings(): Meeting[] {
    const raw = localStorage.getItem(STORAGE_KEYS.MEETINGS);
    if (!raw) return INITIAL_MEETINGS;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : INITIAL_MEETINGS;
    } catch {
      return INITIAL_MEETINGS;
    }
  }

  public async addMeeting(m: Omit<Meeting, 'id'>): Promise<{ success: boolean; error?: string }> {
    const newM: Meeting = { ...m, id: `MTG-${Date.now()}` };
    const list = this.getMeetings();
    list.unshift(newM);
    localStorage.setItem(STORAGE_KEYS.MEETINGS, JSON.stringify(list));
    try {
      await setDoc(doc(db, 'meetings', newM.id), sanitizeFirestorePayload(newM));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async updateMeeting(id: string, updates: Partial<Meeting>): Promise<{ success: boolean; error?: string }> {
    const list = this.getMeetings();
    const updated = list.map((m) => (m.id === id ? { ...m, ...updates, updatedAt: new Date().toISOString() } : m));
    localStorage.setItem(STORAGE_KEYS.MEETINGS, JSON.stringify(updated));
    try {
      await updateDoc(doc(db, 'meetings', id), sanitizeFirestorePayload(updates));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async archiveMeeting(id: string): Promise<{ success: boolean; error?: string }> {
    return this.updateMeeting(id, { isArchived: true, archivedAt: new Date().toISOString() });
  }

  public async restoreMeeting(id: string): Promise<{ success: boolean; error?: string }> {
    return this.updateMeeting(id, { isArchived: false });
  }

  public async deleteMeeting(id: string): Promise<{ success: boolean; error?: string }> {
    const list = this.getMeetings().filter((m) => m.id !== id);
    localStorage.setItem(STORAGE_KEYS.MEETINGS, JSON.stringify(list));
    try {
      await deleteDoc(doc(db, 'meetings', id));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  // --- Documents ---

  public getDocuments(): DocumentItem[] {
    const raw = localStorage.getItem(STORAGE_KEYS.DOCUMENTS);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }

  public async uploadDocument(docItemOrFile: any, metaOrProgress?: any, onProgress?: any): Promise<{ success: boolean; error?: string }> {
    let newD: DocumentItem;
    if (typeof docItemOrFile === 'object' && docItemOrFile.title) {
      newD = { ...docItemOrFile, id: docItemOrFile.id || `DOC-${Date.now()}`, uploadedAt: new Date().toISOString() };
    } else {
      newD = {
        id: `DOC-${Date.now()}`,
        title: metaOrProgress?.title || 'ডকুমেন্ট',
        fileName: docItemOrFile?.name || 'document.pdf',
        fileUrl: '',
        fileType: 'application/pdf',
        fileSizeBytes: 1024,
        category: metaOrProgress?.category || 'OTHER',
        uploadedBy: this.authState.linkedMember?.nameBn || 'অ্যাডমিন',
        uploadedAt: new Date().toISOString(),
        isConfidential: Boolean(metaOrProgress?.isConfidential),
      };
    }
    const list = this.getDocuments();
    list.unshift(newD);
    localStorage.setItem(STORAGE_KEYS.DOCUMENTS, JSON.stringify(list));
    try {
      await setDoc(doc(db, 'documents', newD.id), sanitizeFirestorePayload(newD));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async updateDocument(id: string, updates: Partial<DocumentItem>): Promise<{ success: boolean; error?: string }> {
    const list = this.getDocuments();
    const updated = list.map((d) => (d.id === id ? { ...d, ...updates, updatedAt: new Date().toISOString() } : d));
    localStorage.setItem(STORAGE_KEYS.DOCUMENTS, JSON.stringify(updated));
    try {
      await updateDoc(doc(db, 'documents', id), sanitizeFirestorePayload(updates));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async archiveDocument(id: string): Promise<{ success: boolean; error?: string }> {
    return this.updateDocument(id, { isArchived: true, archivedAt: new Date().toISOString() });
  }

  public async restoreDocument(id: string): Promise<{ success: boolean; error?: string }> {
    return this.updateDocument(id, { isArchived: false });
  }

  public async deleteDocument(id: string): Promise<{ success: boolean; error?: string }> {
    const list = this.getDocuments().filter((d) => d.id !== id);
    localStorage.setItem(STORAGE_KEYS.DOCUMENTS, JSON.stringify(list));
    try {
      await deleteDoc(doc(db, 'documents', id));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  // --- Assistance Requests ---

  public getAssistanceRequests(): AssistanceRequest[] {
    const raw = localStorage.getItem(STORAGE_KEYS.ASSISTANCE);
    if (!raw) return INITIAL_ASSISTANCE_REQUESTS;
    try {
      return JSON.parse(raw);
    } catch {
      return INITIAL_ASSISTANCE_REQUESTS;
    }
  }

  public async addAssistanceRequest(req: any): Promise<{ success: boolean; error?: string }> {
    const newReq: AssistanceRequest = {
      id: `AST-${Date.now()}`,
      date: req.date || new Date().toLocaleDateString('bn-BD'),
      status: req.status || 'SUBMITTED',
      ...req,
    };
    const list = this.getAssistanceRequests();
    list.unshift(newReq);
    localStorage.setItem(STORAGE_KEYS.ASSISTANCE, JSON.stringify(list));
    try {
      await setDoc(doc(db, 'assistance', newReq.id), sanitizeFirestorePayload(newReq));
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  public async updateAssistanceStatus(id: string, status: AssistanceRequest['status'], response?: string): Promise<{ success: boolean; error?: string }> {
    const list = this.getAssistanceRequests();
    const updated = list.map((a) => (a.id === id ? { ...a, status, committeeResponse: response || a.committeeResponse } : a));
    localStorage.setItem(STORAGE_KEYS.ASSISTANCE, JSON.stringify(updated));
    try {
      await updateDoc(doc(db, 'assistance', id), { status, committeeResponse: response });
    } catch (e) {}
    this.notify();
    return { success: true };
  }

  // --- User Accounts ---

  public getUserAccounts(): UserAccount[] {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  // --- Audit Logs ---

  public getFinancialAuditLogs(): FinancialAuditEntry[] {
    const raw = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
    if (!raw) return INITIAL_AUDIT_LOGS;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : INITIAL_AUDIT_LOGS;
    } catch {
      return INITIAL_AUDIT_LOGS;
    }
  }

  public addAuditLog(entry: FinancialAuditEntry) {
    const list = this.getFinancialAuditLogs();
    list.unshift(entry);
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(list));
    setDoc(doc(db, 'audit_logs', entry.id), sanitizeFirestorePayload(entry), { merge: true }).catch(() => {});
  }

  // --- JSON Export ---

  public exportDatabaseJson(): string {
    const data = {
      members: this.getMembers(),
      committee: this.getCommittee(),
      branchFund: this.getBranchFundEntries(),
      monthlySubscriptions: this.getMonthlySubscriptions(),
      transactions: this.getTransactions(),
      notices: this.getNotices(),
      meetings: this.getMeetings(),
      auditLogs: this.getFinancialAuditLogs(),
      exportedAt: new Date().toISOString(),
    };
    return JSON.stringify(data, null, 2);
  }

  // --- Device OTP & MRAM Bulk SMS Settings & API Helpers ---

  public getDeviceId(): string {
    let deviceId = localStorage.getItem(STORAGE_KEYS.DEVICE_ID);
    if (!deviceId || !/^[a-zA-Z0-9_-]{8,100}$/.test(deviceId)) {
      const randBytes = new Uint8Array(12);
      crypto.getRandomValues(randBytes);
      deviceId =
        'dev_' +
        Array.from(randBytes)
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      localStorage.setItem(STORAGE_KEYS.DEVICE_ID, deviceId);
    }
    return deviceId;
  }

  private getLocalTrustedUids(): string[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TRUSTED_UIDS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private addLocalTrustedUid(uid: string) {
    const existing = this.getLocalTrustedUids();
    if (!existing.includes(uid)) {
      existing.push(uid);
      localStorage.setItem(STORAGE_KEYS.TRUSTED_UIDS, JSON.stringify(existing));
    }
  }

  private removeLocalTrustedUid(uid: string) {
    const next = this.getLocalTrustedUids().filter((id) => id !== uid);
    localStorage.setItem(STORAGE_KEYS.TRUSTED_UIDS, JSON.stringify(next));
  }

  private isDeviceTrusted(uid: string, userAcc: UserAccount | null): boolean {
    const deviceId = this.getDeviceId();
    if (userAcc && Array.isArray(userAcc.trustedDeviceIds)) {
      return userAcc.trustedDeviceIds.includes(deviceId);
    }
    return this.getLocalTrustedUids().includes(uid);
  }

  public getSmsSettings(): SmsNotificationSettings {
    const defaults: SmsNotificationSettings = {
      otpEnabled: false,
      noticeSmsEnabled: false,
      monthlySubSmsEnabled: false,
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SMS_SETTINGS);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        otpEnabled: Boolean(parsed?.otpEnabled),
        noticeSmsEnabled: Boolean(parsed?.noticeSmsEnabled),
        monthlySubSmsEnabled: Boolean(parsed?.monthlySubSmsEnabled),
        updatedAt: parsed?.updatedAt,
        updatedBy: parsed?.updatedBy,
      };
    } catch {
      return defaults;
    }
  }

  private async fetchSmsSettingsOnce(): Promise<SmsNotificationSettings> {
    try {
      const snap = await getDoc(doc(db, 'app_settings', 'sms_config'));
      if (snap.exists()) {
        const data = snap.data() as SmsNotificationSettings;
        const normalized: SmsNotificationSettings = {
          otpEnabled: Boolean(data.otpEnabled),
          noticeSmsEnabled: Boolean(data.noticeSmsEnabled),
          monthlySubSmsEnabled: Boolean(data.monthlySubSmsEnabled),
          updatedAt: data.updatedAt,
          updatedBy: data.updatedBy,
        };
        localStorage.setItem(STORAGE_KEYS.SMS_SETTINGS, JSON.stringify(normalized));
        return normalized;
      }
    } catch (err) {
      console.warn('Could not fetch sms_config:', err);
    }
    return this.getSmsSettings();
  }

  private attachSmsSettingsListener() {
    this.detachSmsSettingsListener();
    try {
      this.smsSettingsUnsub = onSnapshot(
        doc(db, 'app_settings', 'sms_config'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as SmsNotificationSettings;
            const normalized: SmsNotificationSettings = {
              otpEnabled: Boolean(data.otpEnabled),
              noticeSmsEnabled: Boolean(data.noticeSmsEnabled),
              monthlySubSmsEnabled: Boolean(data.monthlySubSmsEnabled),
              updatedAt: data.updatedAt,
              updatedBy: data.updatedBy,
            };
            localStorage.setItem(STORAGE_KEYS.SMS_SETTINGS, JSON.stringify(normalized));

            // If admin turns OFF otpEnabled while a user is on the OTP screen, unlock immediately
            if (!normalized.otpEnabled && this.authState.isDeviceOtpPending) {
              this.authState.isDeviceOtpPending = false;
              this.authState.otpError = undefined;
              this.attachRealtimeListeners();
              this.performInitialMigration();
            }

            this.notify();
          }
        },
        (err) => {
          console.warn('SMS settings listener notice:', err.message);
        }
      );
    } catch (e) {
      console.warn('Could not attach SMS settings listener:', e);
    }
  }

  private detachSmsSettingsListener() {
    if (this.smsSettingsUnsub) {
      this.smsSettingsUnsub();
      this.smsSettingsUnsub = null;
    }
  }

  public async updateSmsSettings(
    updates: Partial<SmsNotificationSettings>
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.authState.isAdmin) {
      return { success: false, error: 'SMS ও OTP সেটিংস পরিবর্তনের অনুমতি শুধুমাত্র অ্যাডমিনদের জন্য।' };
    }

    const current = this.getSmsSettings();
    const adminName = this.authState.linkedMember?.nameBn || 'প্রধান প্রশাসক';
    const nextSettings: SmsNotificationSettings = {
      otpEnabled: updates.otpEnabled !== undefined ? Boolean(updates.otpEnabled) : current.otpEnabled,
      noticeSmsEnabled:
        updates.noticeSmsEnabled !== undefined ? Boolean(updates.noticeSmsEnabled) : current.noticeSmsEnabled,
      monthlySubSmsEnabled:
        updates.monthlySubSmsEnabled !== undefined
          ? Boolean(updates.monthlySubSmsEnabled)
          : current.monthlySubSmsEnabled,
      updatedAt: new Date().toISOString(),
      updatedBy: adminName,
    };

    try {
      await setDoc(doc(db, 'app_settings', 'sms_config'), sanitizeFirestorePayload(nextSettings), {
        merge: true,
      });
      localStorage.setItem(STORAGE_KEYS.SMS_SETTINGS, JSON.stringify(nextSettings));

      // Mark current admin's current browser as trusted automatically when enabling OTP so admin isn't locked out mid-session
      if (nextSettings.otpEnabled && auth.currentUser) {
        await this.markCurrentDeviceTrustedOnCloud(auth.currentUser.uid);
      }

      this.addAuditLog({
        id: `AUDIT-SMS-${Date.now()}`,
        memberCentralId: 'SYSTEM_SMS_CONFIG',
        memberName: 'MRAM SMS ও OTP সিস্টেম কনফিগারেশন',
        fieldChanged: 'MEMBER_EDIT',
        fieldNameBn: 'SMS নোটিফিকেশন ও OTP সেটিংস হালনাগাদ',
        previousValue: `OTP: ${current.otpEnabled ? 'ON' : 'OFF'}, নোটিশ: ${current.noticeSmsEnabled ? 'ON' : 'OFF'}, চাঁদা: ${current.monthlySubSmsEnabled ? 'ON' : 'OFF'}`,
        newValue: `OTP: ${nextSettings.otpEnabled ? 'ON' : 'OFF'}, নোটিশ: ${nextSettings.noticeSmsEnabled ? 'ON' : 'OFF'}, চাঁদা: ${nextSettings.monthlySubSmsEnabled ? 'ON' : 'OFF'}`,
        adminId: this.authState.linkedMember?.centralId || 'BDP-NAO-001',
        adminName,
        adminRole: this.authState.role,
        timestamp: new Date().toLocaleString('bn-BD'),
        note: 'অ্যাডমিন কনসোল থেকে MRAM SMS / OTP অটোমেশন সেটিংস পরিবর্তন করা হয়েছে।',
      });

      this.notify();
      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        error: `সেটিংস সংরক্ষণ ব্যর্থ হয়েছে: ${err?.message || 'ফায়ারস্টোর অনুমতি সমস্যা'}`,
      };
    }
  }

  private async markCurrentDeviceTrustedOnCloud(uid: string) {
    const deviceId = this.getDeviceId();
    this.addLocalTrustedUid(uid);
    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          trustedDeviceIds: arrayUnion(deviceId),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      if (this.authState.userAccount) {
        const existing = Array.isArray(this.authState.userAccount.trustedDeviceIds)
          ? this.authState.userAccount.trustedDeviceIds
          : [];
        if (!existing.includes(deviceId)) {
          this.authState.userAccount.trustedDeviceIds = [...existing, deviceId];
        }
      }
    } catch (e) {
      console.warn('Could not sync trustedDeviceIds:', e);
    }
  }

  public async resetMyTrustedDevices(): Promise<{ success: boolean; error?: string }> {
    if (!auth.currentUser) {
      return { success: false, error: 'লগইন আবশ্যক।' };
    }
    const uid = auth.currentUser.uid;
    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          trustedDeviceIds: [],
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      this.removeLocalTrustedUid(uid);
      if (this.authState.userAccount) {
        this.authState.userAccount.trustedDeviceIds = [];
      }
      this.notify();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'বিশ্বস্ত ডিভাইস রিসেট ব্যর্থ হয়েছে।' };
    }
  }

  private async authorizedFetch(url: string, options: RequestInit = {}): Promise<any> {
    if (!auth.currentUser) {
      return { ok: false, error: 'লগইন সেশন অনুপস্থিত।' };
    }
    const idToken = await auth.currentUser.getIdToken();
    const headers: Record<string, string> = {
      Authorization: `Bearer ${idToken}`,
      ...((options.headers as Record<string, string>) || {}),
    };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const resp = await fetch(url, { ...options, headers });
    try {
      return await resp.json();
    } catch {
      return { ok: false, error: 'সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।' };
    }
  }

  public async getSmsGatewayStatus(): Promise<{
    ok: boolean;
    configured: boolean;
    gatewayName?: string;
    error?: string;
  }> {
    try {
      const res = await this.authorizedFetch('/api/sms/status', { method: 'GET' });
      return {
        ok: Boolean(res?.ok),
        configured: Boolean(res?.configured),
        gatewayName: res?.gatewayName,
        error: res?.error,
      };
    } catch (err: any) {
      return { ok: false, configured: false, error: err?.message || 'সার্ভার সংযোগ ত্রুটি' };
    }
  }

  public async requestDeviceOtp(): Promise<{
    ok: boolean;
    maskedMobile?: string;
    error?: string;
    cooldownSeconds?: number;
  }> {
    if (!auth.currentUser) {
      return { ok: false, error: 'লগইন আবশ্যক।' };
    }

    this.authState.otpSending = true;
    this.authState.otpError = undefined;
    this.notify();

    const deviceId = this.getDeviceId();
    const res = await this.authorizedFetch('/api/otp/request', {
      method: 'POST',
      body: JSON.stringify({ deviceId }),
    });

    this.authState.otpSending = false;

    if (!res?.ok) {
      // If server reports MRAM is unconfigured or user has no BD mobile, never lock the user out permanently
      if (res?.configured === false) {
        this.authState.isDeviceOtpPending = false;
        this.attachRealtimeListeners();
        this.performInitialMigration();
        this.notify();
        return { ok: false, error: res?.error };
      }
      this.authState.otpError = res?.error || 'OTP কোড পাঠানো সম্ভব হয়নি।';
      if (res?.cooldownSeconds) {
        this.authState.otpCooldownUntil = Date.now() + Number(res.cooldownSeconds) * 1000;
      }
      this.notify();
      return { ok: false, error: this.authState.otpError, cooldownSeconds: res?.cooldownSeconds };
    }

    this.activeOtpToken = res.otpToken;
    this.authState.otpMaskedMobile = res.maskedMobile;
    this.authState.otpCooldownUntil = Date.now() + (Number(res.cooldownSeconds) || 45) * 1000;
    this.authState.otpError = undefined;
    this.notify();

    return {
      ok: true,
      maskedMobile: res.maskedMobile,
      cooldownSeconds: res.cooldownSeconds || 45,
    };
  }

  public async verifyDeviceOtp(code: string): Promise<{ ok: boolean; error?: string }> {
    if (!auth.currentUser) {
      return { ok: false, error: 'লগইন সেশন অনুপস্থিত।' };
    }
    if (!this.activeOtpToken) {
      return { ok: false, error: 'প্রথমে নতুন OTP কোড পাঠান।' };
    }

    const cleanCode = this.normalizeBanglaDigits(code).replace(/\D/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      return { ok: false, error: 'দয়া করে ৬ সংখ্যার সঠিক OTP কোড লিখুন।' };
    }

    const deviceId = this.getDeviceId();
    const res = await this.authorizedFetch('/api/otp/verify', {
      method: 'POST',
      body: JSON.stringify({
        code: cleanCode,
        otpToken: this.activeOtpToken,
        deviceId,
      }),
    });

    if (!res?.ok) {
      this.authState.otpError = res?.error || 'OTP যাচাই ব্যর্থ হয়েছে।';
      this.notify();
      return { ok: false, error: this.authState.otpError };
    }

    this.activeOtpToken = null;
    await this.markCurrentDeviceTrustedOnCloud(auth.currentUser.uid);
    this.authState.isDeviceOtpPending = false;
    this.authState.otpError = undefined;
    this.attachRealtimeListeners();
    this.performInitialMigration();
    this.notify();
    return { ok: true };
  }

  public async sendNoticeBulkSms(params: {
    noticeTitle: string;
    categoryLabel: string;
  }): Promise<{
    ok: boolean;
    configured?: boolean;
    recipientCount?: number;
    successCount?: number;
    failedCount?: number;
    error?: string;
  }> {
    return this.authorizedFetch('/api/sms/send-notice', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  public async sendMonthlySubscriptionSms(params: {
    memberCentralId: string;
    monthNameBn: string;
    year: number;
    paidAmount: number;
    receiptRef?: string;
  }): Promise<{
    ok: boolean;
    configured?: boolean;
    maskedMobile?: string;
    memberName?: string;
    error?: string;
  }> {
    return this.authorizedFetch('/api/sms/send-subscription', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  public async sendTestSms(mobile: string): Promise<{
    ok: boolean;
    configured?: boolean;
    maskedMobile?: string;
    error?: string;
  }> {
    return this.authorizedFetch('/api/sms/test', {
      method: 'POST',
      body: JSON.stringify({ mobile }),
    });
  }
}

export const storage = new StorageManager();
export default storage;
