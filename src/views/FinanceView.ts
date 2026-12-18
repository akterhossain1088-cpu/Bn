import { storage } from '../utils/storage.ts';
import {
  Member,
  PaymentTransaction,
  PaymentType,
  PaymentVerificationStatus,
  BranchFundEntry,
  MonthlySubscriptionRecord,
} from '../types/bdp.ts';
import { renderLoginModal } from './Header.ts';
import { maskEmail } from '../utils/masking.ts';

export function renderFinanceView(): HTMLElement {
  const container = document.createElement('div');
  container.id = 'finance-root-container';
  container.className = 'w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto text-slate-800';

  // STRICT PRIVACY: Unauthenticated public visitors cannot see any financial or member records
  if (!storage.isUserAuthenticated()) {
    container.innerHTML = `
      <div class="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5 shadow-sm my-12">
        <div class="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
          <span class="material-symbols-outlined text-3xl">lock</span>
        </div>
        <div class="space-y-1">
          <h2 class="text-xl sm:text-2xl font-bold text-slate-900">
            আর্থিক বিবরণী দেখতে লগইন আবশ্যক
          </h2>
          <p class="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
            Authentication Required for Financial Records
          </p>
        </div>
        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
          সাংগঠনিক প্রাইভেসির স্বার্থে বাংলাদেশ ডেন্টাল পরিষদ (বিডিপি), নওগাঁ জেলা শাখার রেজুলেশন ফি, মাসিক চাঁদা ও শাখা তহবিলের আর্থিক হিসাব দেখতে অ্যাকাউন্টে লগইন করা আবশ্যক।
        </p>
        <button id="finance-login-btn" class="px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm shadow transition-all inline-flex items-center gap-2">
          <span class="material-symbols-outlined text-base">login</span>
          <span>সদস্য লগইন করুন</span>
        </button>
      </div>
    `;
    container.querySelector('#finance-login-btn')?.addEventListener('click', () => {
      renderLoginModal();
    });
    return container;
  }

  const currentUser = storage.getCurrentUser();
  const authState = storage.authState;

  // CRITICAL SECURITY & IDENTITY CHECK:
  // If user is authenticated in Firebase but NOT approved, hide financial figures and show Pending screen
  if (authState.firebaseUser && authState.isPendingApproval) {
    container.innerHTML = `
      <div class="max-w-xl mx-auto bg-white border border-amber-300 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-md">
        <div class="w-16 h-16 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
          <span class="material-symbols-outlined text-3xl">hourglass_top</span>
        </div>
        <div>
          <h2 class="text-xl sm:text-2xl font-bold text-slate-900">
            অ্যাকাউন্ট অনুমোদনের অপেক্ষায়
          </h2>
          <p class="text-xs font-semibold text-amber-800 uppercase tracking-wider mt-1">
            Account Pending Approval
          </p>
        </div>
        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
          আর্থিক বিবরণী ও সদস্যদের লেনদেনের হিসাব দেখার জন্য বিডিপি নওগাঁ জেলা শাখার সভাপতি কর্তৃক আপনার অ্যাকাউন্ট অনুমোদন আবশ্যক।
        </p>
        <div class="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 text-left space-y-1">
          <div class="flex justify-between">
            <span class="text-slate-500">লগইন অ্যাকাউন্ট:</span>
            <span class="font-mono font-bold">${maskEmail(authState.firebaseUser.email) || authState.firebaseUser.phoneNumber || 'সংযুক্ত অ্যাকাউন্ট'}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">স্ট্যাটাস:</span>
            <span class="font-bold text-amber-700">পেন্ডিং ভেরিফিকেশন (Pending)</span>
          </div>
        </div>
      </div>
    `;
    return container;
  }

  const isTreasurerOrPresident = storage.canEditFinancials(currentUser?.role);

  const MONTHS_BN = [
    { num: 1, name: 'জানুয়ারি', short: 'জানু' },
    { num: 2, name: 'ফেব্রুয়ারি', short: 'ফেব্রু' },
    { num: 3, name: 'মার্চ', short: 'মার্চ' },
    { num: 4, name: 'এপ্রিল', short: 'এপ্রি' },
    { num: 5, name: 'মে', short: 'মে' },
    { num: 6, name: 'জুন', short: 'জুন' },
    { num: 7, name: 'জুলাই', short: 'জুলা' },
    { num: 8, name: 'আগস্ট', short: 'আগস্ট' },
    { num: 9, name: 'সেপ্টেম্বর', short: 'সেপ্টে' },
    { num: 10, name: 'অক্টোবর', short: 'অক্টো' },
    { num: 11, name: 'নভেম্বর', short: 'নভে' },
    { num: 12, name: 'ডিসেম্বর', short: 'ডিসে' },
  ];

  const escapeHtml = (val?: string | number | null): string =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const isAdvancePaymentForMonth = (
    paymentDate: string | undefined,
    targetYear: number,
    targetMonth: number
  ): boolean => {
    if (!paymentDate) return false;
    const parts = paymentDate.split('-');
    if (parts.length < 2) return false;
    const py = Number(parts[0]);
    const pm = Number(parts[1]);
    if (!Number.isFinite(py) || !Number.isFinite(pm)) return false;
    return py < targetYear || (py === targetYear && pm < targetMonth);
  };

  let activeTab: 'BRANCH_FUND' | 'RESOLUTION' | 'MONTHLY' | 'OVERVIEW' | 'AUDIT' = 'BRANCH_FUND';
  try {
    const requestedInitialTab = sessionStorage.getItem('bdp_finance_initial_tab');
    if (requestedInitialTab === 'MONTHLY') {
      activeTab = 'MONTHLY';
      sessionStorage.removeItem('bdp_finance_initial_tab');
    }
  } catch {}

  const nowDate = new Date();
  const runningMonth = nowDate.getMonth() + 1;
  const runningYear = nowDate.getFullYear();

  let sheetMode: 'MONTH' | 'FINAL' = 'MONTH';
  let sheetMonth: number = runningMonth;
  let sheetYear: number | 'ALL' = runningYear;
  let sheetStatusFilter: 'ALL' | 'PAID' | 'DUE' = 'ALL';

  let branchFundFilter: 'ALL' | 'INCOME' | 'EXPENSE' | 'DELETED' = 'ALL';
  let auditSearchQuery = '';
  let activeNoticeMessage: string | null = null;

  function render() {
    const allMembers = storage.getMembers();
    const allTransactions = storage.getTransactions();
    const fundSummary = storage.getBranchFundSummary();
    const fundEntries = storage.getBranchFundEntries(true);
    const monthlySubscriptions = storage.getMonthlySubscriptions();
    const pendingTxns = allTransactions.filter((t) => t.status === 'PENDING_CONFIRMATION');

    // Role-based privacy filtering:
    // Treasurer, President, and General Secretary can view all members' financial statuses
    // Ordinary members can ONLY see their own personal fees and dues
    const isLeadership =
      isTreasurerOrPresident ||
      storage.authState.isGeneralSecretary ||
      currentUser?.role === 'GENERAL_SECRETARY';

    const visibleMembers = isLeadership
      ? allMembers
      : allMembers.filter(
          (m) =>
            m.centralId === currentUser?.centralId ||
            (storage.authState.linkedMember && m.centralId === storage.authState.linkedMember.centralId)
        );

    const visibleMonthlySubscriptions = isLeadership
      ? monthlySubscriptions
      : monthlySubscriptions.filter(
          (s) =>
            s.memberCentralId === currentUser?.centralId ||
            (storage.authState.linkedMember && s.memberCentralId === storage.authState.linkedMember.centralId)
        );

    const visibleTransactions = isLeadership
      ? allTransactions
      : allTransactions.filter(
          (t) =>
            t.memberCentralId === currentUser?.centralId ||
            (storage.authState.linkedMember && t.memberCentralId === storage.authState.linkedMember.centralId)
        );

    // Total fixed resolution calculation (20,000 BDT per member)
    const totalAssignedResolutionSum = allMembers.reduce(
      (sum, m) => sum + (m.assignedResolutionFee ?? 20000),
      0
    );
    const totalPaidResolutionSum = allMembers.reduce(
      (sum, m) => sum + (m.paidResolutionFee || 0),
      0
    );
    const totalDueResolutionSum = allMembers.reduce(
      (sum, m) => sum + (m.dueResolutionFee || 0),
      0
    );

    container.innerHTML = `
      <!-- Top Title and Subtitle -->
      <div class="finance-non-sheet flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-700">payments</span>
              চাঁদা ও আর্থিক ব্যবস্থাপনা (Finance & Ledger)
            </h2>
            ${
              isTreasurerOrPresident
                ? '<span class="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] px-2 py-0.5 rounded font-bold font-mono">TREASURER / ADMIN PRIVILEGES ACTIVE</span>'
                : '<span class="bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] px-2 py-0.5 rounded font-bold font-mono">AUTHENTICATED MEMBER (READ-ONLY)</span>'
            }
          </div>
          <p class="text-xs text-slate-600 mt-1">
            নওগাঁ জেলা শাখা তহবিল, কেন্দ্রীয় রেজুলেশন ফি (২০,০০০/-), মাসিক চাঁদা (২০০/-) ও স্বচ্ছ অডিট ট্রেইল
          </p>
        </div>

        <div class="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button id="open-submit-payment-btn" class="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm transition-all">
            <span class="material-symbols-outlined text-base">add_circle</span>
            অর্থ জমা রসিদ দাখিল
          </button>
          
          ${
            isTreasurerOrPresident
              ? `
            <button id="export-backup-btn" class="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 font-bold text-xs transition-all" title="ডাটাবেজ ব্যাকআপ ডাউনলোড করুন">
              <span class="material-symbols-outlined text-base">download</span>
              ব্যাকআপ ডাউনলোড
            </button>
          `
              : ''
          }
        </div>
      </div>

      <!-- Live Notice Banner -->
      ${
        activeNoticeMessage
          ? `
        <div class="finance-non-sheet p-3.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-950 text-xs font-semibold flex items-center justify-between shadow-sm">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-800">check_circle</span>
            <span>${activeNoticeMessage}</span>
          </div>
          <button id="dismiss-finance-notice-btn" class="text-emerald-900 hover:text-black">
            <span class="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      `
          : ''
      }

      <!-- Financial Metric Cards (Decoupled: Branch Fund vs Central Resolution) -->
      <div class="finance-non-sheet grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <!-- 1. Branch Fund Balance -->
        <div class="p-4 rounded-xl bg-white border border-emerald-300 shadow-sm relative overflow-hidden">
          <div class="flex justify-between items-center text-slate-500 text-xs mb-1">
            <span class="font-bold uppercase tracking-wider text-emerald-900">নওগাঁ শাখা তহবিল স্থিতি</span>
            <span class="material-symbols-outlined text-emerald-700 text-xl">account_balance_wallet</span>
          </div>
          <p class="text-2xl sm:text-3xl font-extrabold text-emerald-900">৳ ${fundSummary.currentBalance.toLocaleString()}</p>
          <p class="text-[11px] text-slate-500 mt-1">প্রারম্ভিক: ৳ ${fundSummary.openingBalance.toLocaleString()} + চাঁদা ও আয় - ব্যয়</p>
        </div>

        <!-- 2. Monthly Subscription Collection -->
        <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div class="flex justify-between items-center text-slate-500 text-xs mb-1">
            <span class="font-bold uppercase tracking-wider text-slate-600">মাসিক চাঁদা আদায়</span>
            <span class="material-symbols-outlined text-emerald-700 text-xl">receipt_long</span>
          </div>
          <p class="text-2xl sm:text-3xl font-extrabold text-emerald-900">৳ ${fundSummary.subscriptionIncome.toLocaleString()}</p>
          <p class="text-[11px] text-slate-500 mt-1">হার: ২০০/- টাকা প্রতি সদস্য / মাস</p>
        </div>

        <!-- 3. Central Resolution Fee Paid -->
        <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div class="flex justify-between items-center text-slate-500 text-xs mb-1">
            <span class="font-bold uppercase tracking-wider text-slate-600">কেন্দ্রীয় রেজুলেশন ফি আদায়</span>
            <span class="material-symbols-outlined text-emerald-700 text-xl">flag</span>
          </div>
          <p class="text-2xl sm:text-3xl font-extrabold text-emerald-900">৳ ${totalPaidResolutionSum.toLocaleString()}</p>
          <p class="text-[11px] text-slate-500 mt-1">ধার্য: ৳ ${totalAssignedResolutionSum.toLocaleString()} (বকেয়া: ৳ ${totalDueResolutionSum.toLocaleString()})</p>
        </div>

        <!-- 4. Pending Approval -->
        <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div class="flex justify-between items-center text-slate-500 text-xs mb-1">
            <span class="font-bold uppercase tracking-wider text-slate-600">যাচাই অপেক্ষমাণ</span>
            <span class="material-symbols-outlined text-amber-600 text-xl">hourglass_top</span>
          </div>
          <p class="text-2xl sm:text-3xl font-extrabold text-amber-700">${pendingTxns.length} টি</p>
          <p class="text-[11px] text-slate-500 mt-1">অর্থ সম্পাদকের অনুমোদন সাপেক্ষ</p>
        </div>
      </div>

      <!-- Navigation Subtabs -->
      <div class="finance-non-sheet flex items-center gap-2 border-b border-slate-200 text-xs font-semibold overflow-x-auto pb-1">
        <button data-subtab="BRANCH_FUND" class="subtab-btn px-4 py-2 rounded-t-lg transition-colors flex items-center gap-1.5 ${
          activeTab === 'BRANCH_FUND'
            ? 'bg-emerald-800 text-white font-bold'
            : 'text-slate-600 hover:text-emerald-800'
        }">
          <span class="material-symbols-outlined text-sm">account_balance_wallet</span>
          ১. নওগাঁ জেলা শাখা তহবিল
        </button>
        <button data-subtab="RESOLUTION" class="subtab-btn px-4 py-2 rounded-t-lg transition-colors flex items-center gap-1.5 ${
          activeTab === 'RESOLUTION'
            ? 'bg-emerald-800 text-white font-bold'
            : 'text-slate-600 hover:text-emerald-800'
        }">
          <span class="material-symbols-outlined text-sm">flag</span>
          ২. কেন্দ্রীয় রেজুলেশন ফি লেজার (২০,০০০৳)
        </button>
        <button data-subtab="MONTHLY" class="subtab-btn px-4 py-2 rounded-t-lg transition-colors flex items-center gap-1.5 ${
          activeTab === 'MONTHLY'
            ? 'bg-emerald-800 text-white font-bold'
            : 'text-slate-600 hover:text-emerald-800'
        }">
          <span class="material-symbols-outlined text-sm">calendar_month</span>
          ৩. মাসিক চাঁদা লেজার ও শিট (২০০৳/মাস)
        </button>
        <button data-subtab="OVERVIEW" class="subtab-btn px-4 py-2 rounded-t-lg transition-colors flex items-center gap-1.5 ${
          activeTab === 'OVERVIEW'
            ? 'bg-emerald-800 text-white font-bold'
            : 'text-slate-600 hover:text-emerald-800'
        }">
          <span class="material-symbols-outlined text-sm">receipt</span>
          ৪. সার্বিক লেনদেন ও রসিদ
          ${
            pendingTxns.length > 0
              ? `<span class="ml-1 px-1.5 py-0.2 rounded-full bg-amber-400 text-emerald-950 font-bold text-[10px]">${pendingTxns.length}</span>`
              : ''
          }
        </button>
        <button data-subtab="AUDIT" class="subtab-btn px-4 py-2 rounded-t-lg transition-colors flex items-center gap-1.5 ${
          activeTab === 'AUDIT'
            ? 'bg-emerald-800 text-white font-bold'
            : 'text-slate-600 hover:text-emerald-800'
        }">
          <span class="material-symbols-outlined text-sm">history_edu</span>
          ৫. আর্থিক অডিট ট্রেইল (Audit History)
        </button>
      </div>

      <!-- Tab Content Area -->
      <div class="space-y-4">
        ${renderActiveTabContent(
          visibleMembers,
          visibleTransactions,
          fundSummary,
          fundEntries,
          visibleMonthlySubscriptions,
          pendingTxns,
          allMembers,
          monthlySubscriptions,
          isLeadership
        )}
      </div>
    `;

    // Attach Tab Listeners
    container.querySelectorAll('.subtab-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        activeTab = (e.currentTarget as HTMLElement).getAttribute('data-subtab') as any;
        render();
      });
    });

    // Monthly & Final Sheet Toolbar Listeners
    container.querySelector('#sheet-mode-month')?.addEventListener('click', () => {
      if (!isLeadership) return;
      sheetMode = 'MONTH';
      if (sheetYear === 'ALL') sheetYear = runningYear;
      render();
    });

    container.querySelector('#sheet-mode-final')?.addEventListener('click', () => {
      if (!isLeadership) return;
      sheetMode = 'FINAL';
      render();
    });

    container.querySelector('#sheet-month-select')?.addEventListener('change', (e) => {
      if (!isLeadership) return;
      const val = Number((e.target as HTMLSelectElement).value);
      if (val >= 1 && val <= 12) {
        sheetMonth = val;
        render();
      }
    });

    container.querySelector('#sheet-year-select')?.addEventListener('change', (e) => {
      if (!isLeadership) return;
      const rawVal = (e.target as HTMLSelectElement).value;
      sheetYear = rawVal === 'ALL' ? 'ALL' : Number(rawVal) || runningYear;
      render();
    });

    container.querySelectorAll('.sheet-filter-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const f = (e.currentTarget as HTMLElement).getAttribute('data-sheet-filter') as
          | 'ALL'
          | 'PAID'
          | 'DUE'
          | null;
        if (f) {
          sheetStatusFilter = f;
          render();
        }
      });
    });

    container.querySelector('#print-monthly-sheet-btn')?.addEventListener('click', () => {
      const originalTitle = document.title;
      const effectiveMode = isLeadership ? sheetMode : 'MONTH';
      const targetYear = isLeadership ? (sheetYear === 'ALL' ? runningYear : sheetYear) : runningYear;
      const targetMonth = isLeadership ? sheetMonth : runningMonth;
      const monthInfo = MONTHS_BN.find((m) => m.num === targetMonth) || MONTHS_BN[0];

      document.title =
        effectiveMode === 'FINAL'
          ? `BDP-Naogaon-Final-Account-${sheetYear === 'ALL' ? 'All-Years' : sheetYear}`
          : `BDP-Naogaon-Monthly-Sheet-${monthInfo.name}-${targetYear}`;

      document.body.classList.add('printing-monthly-sheet');

      let cleaned = false;
      const cleanupPrint = () => {
        if (cleaned) return;
        cleaned = true;
        document.body.classList.remove('printing-monthly-sheet');
        document.title = originalTitle;
      };

      window.addEventListener('afterprint', cleanupPrint, { once: true });
      try {
        window.print();
      } finally {
        setTimeout(cleanupPrint, 2500);
      }
    });

    container.querySelector('#dismiss-finance-notice-btn')?.addEventListener('click', () => {
      activeNoticeMessage = null;
      render();
    });

    container.querySelector('#open-submit-payment-btn')?.addEventListener('click', () => {
      showSubmitPaymentModal(allMembers);
    });

    container.querySelector('#export-backup-btn')?.addEventListener('click', () => {
      downloadDatabaseBackup();
    });

    // Branch Fund filter and action triggers
    container.querySelectorAll('.fund-filter-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const filter = (e.currentTarget as HTMLElement).getAttribute('data-filter') as any;
        if (filter) {
          branchFundFilter = filter;
          render();
        }
      });
    });

    container.querySelectorAll('.view-fund-entry-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-fund-id');
        if (id) {
          const entry = fundEntries.find((item) => item.id === id);
          if (entry) showEntryDetailsModal(entry);
        }
      });
    });

    container.querySelectorAll('.edit-fund-entry-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-fund-id');
        if (id) {
          const entry = fundEntries.find((item) => item.id === id);
          if (entry) showEditBranchFundModal(entry);
        }
      });
    });

    container.querySelectorAll('.delete-fund-entry-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-fund-id');
        if (id) {
          const entry = fundEntries.find((item) => item.id === id);
          if (entry) showDeleteBranchFundModal(entry);
        }
      });
    });

    container.querySelectorAll('.restore-fund-entry-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-fund-id');
        if (id) {
          const entry = fundEntries.find((item) => item.id === id);
          if (entry) showRestoreBranchFundModal(entry);
        }
      });
    });

    // Branch Fund entry modal trigger
    container.querySelector('#add-branch-fund-btn')?.addEventListener('click', () => {
      showAddBranchFundModal();
    });

    // Monthly subscription entry modal trigger
    container.querySelector('#add-monthly-sub-btn')?.addEventListener('click', () => {
      showRecordMonthlySubscriptionModal(allMembers);
    });

    // Monthly subscription delete trigger
    container.querySelectorAll('.delete-monthly-sub-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const subId = (e.currentTarget as HTMLElement).getAttribute('data-sub-id');
        if (subId) {
          const sub = monthlySubscriptions.find((item) => item.id === subId);
          if (sub) showDeleteMonthlySubscriptionModal(sub);
        }
      });
    });

    // Edit resolution fee trigger
    container.querySelectorAll('.quick-edit-finance-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-member-id');
        if (id) {
          const member = storage.getMemberById(id);
          if (member) showQuickFinancialEditModal(member);
        }
      });
    });

    // Confirm transaction triggers
    container.querySelectorAll('.confirm-txn-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const txnId = (e.currentTarget as HTMLElement).getAttribute('data-txn-id');
        if (txnId) {
          const operatorName = currentUser?.nameBn || 'অর্থ সম্পাদক (নওগাঁ জেলা শাখা)';
          storage.confirmTransaction(txnId, operatorName);
          activeNoticeMessage = `লেনদেন ${txnId} সফলভাবে অনুমোদন করা হয়েছে এবং সদস্য ব্যালেন্সে যোগ হয়েছে।`;
          render();
        }
      });
    });

    // Reject transaction triggers
    container.querySelectorAll('.reject-txn-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const txnId = (e.currentTarget as HTMLElement).getAttribute('data-txn-id');
        if (txnId) {
          const reason = prompt('লেনদেন বাতিলের কারণ লিখুন:') || 'তথ্যাদি অসম্পূর্ণ';
          storage.rejectTransaction(txnId, reason);
          activeNoticeMessage = `লেনদেন ${txnId} বাতিল করা হয়েছে।`;
          render();
        }
      });
    });

    // Audit Search Input
    const auditSearchInput = container.querySelector('#audit-search-input') as HTMLInputElement;
    if (auditSearchInput) {
      auditSearchInput.addEventListener('input', (e) => {
        auditSearchQuery = (e.target as HTMLInputElement).value;
        const tbody = container.querySelector('#audit-table-body');
        if (tbody) {
          tbody.innerHTML = renderAuditTableRows();
        }
      });
    }
  }

  function renderMonthlyAndFinalSheet(
    allMembersRaw: Member[],
    allSubsRaw: MonthlySubscriptionRecord[],
    fundSummary: ReturnType<typeof storage.getBranchFundSummary>,
    fundEntries: BranchFundEntry[],
    isLeadership: boolean
  ): string {
    const activePaidSubs = allSubsRaw.filter(
      (s) =>
        s &&
        !(s as any).isDeleted &&
        (s.isPaid || (Number(s.paidAmount) || 0) >= (Number(s.amount) || 200)) &&
        (Number(s.paidAmount ?? s.amount) || 0) > 0
    );

    const effectiveMode: 'MONTH' | 'FINAL' = isLeadership ? sheetMode : 'MONTH';
    const targetMonth = isLeadership ? sheetMonth : runningMonth;
    const targetYear = isLeadership ? (sheetYear === 'ALL' ? runningYear : sheetYear) : runningYear;

    const runningMonthInfo = MONTHS_BN.find((m) => m.num === runningMonth) || MONTHS_BN[0];
    const targetMonthInfo = MONTHS_BN.find((m) => m.num === targetMonth) || MONTHS_BN[0];

    const availableYearsSet = new Set<number>([
      runningYear - 1,
      runningYear,
      runningYear + 1,
      ...activePaidSubs.map((s) => Number(s.year)).filter((y) => Number.isFinite(y) && y >= 2020),
    ]);
    const availableYears = Array.from(availableYearsSet).sort((a, b) => a - b);

    const generatedAtStr = new Date().toLocaleString('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    if (effectiveMode === 'FINAL' && isLeadership) {
      const yearScopedSubs =
        sheetYear === 'ALL'
          ? activePaidSubs
          : activePaidSubs.filter((s) => Number(s.year) === Number(sheetYear));

      const yearLabel =
        sheetYear === 'ALL' ? 'সকল বছর (সর্বমোট সমন্বিত)' : `${sheetYear} ইং (বার্ষিক সমন্বিত)`;

      const yearFilteredEntries = fundEntries.filter((e) => {
        if (!e || e.isDeleted) return false;
        if (sheetYear === 'ALL') return true;
        return String(e.date || '').startsWith(String(sheetYear));
      });
      const yearOtherIncome = yearFilteredEntries
        .filter((e) => e.type === 'INCOME')
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      const yearExpenses = yearFilteredEntries
        .filter((e) => e.type === 'EXPENSE')
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      const yearSubscriptionIncome = yearScopedSubs.reduce(
        (sum, s) => sum + (Number(s.paidAmount ?? s.amount) || 0),
        0
      );

      const totalAssignedResolution = allMembersRaw.reduce(
        (sum, m) => sum + (m.assignedResolutionFee ?? 20000),
        0
      );
      const totalPaidResolution = allMembersRaw.reduce(
        (sum, m) => sum + (m.paidResolutionFee || 0),
        0
      );
      const totalDueResolution = Math.max(0, totalAssignedResolution - totalPaidResolution);

      const memberRows = allMembersRaw.map((m, idx) => {
        const subsForMember = yearScopedSubs
          .filter((s) => s.memberCentralId === m.centralId)
          .sort((a, b) => Number(a.year) * 12 + Number(a.month) - (Number(b.year) * 12 + Number(b.month)));

        const runningSubs = activePaidSubs.filter(
          (s) =>
            s.memberCentralId === m.centralId &&
            Number(s.year) === runningYear &&
            Number(s.month) === runningMonth
        );
        const isRunningPaid = runningSubs.length > 0;
        const isRunningAdvance = runningSubs.some((s) =>
          isAdvancePaymentForMonth(s.paymentDate, runningYear, runningMonth)
        );

        const totalPaidAmount = subsForMember.reduce(
          (sum, s) => sum + (Number(s.paidAmount ?? s.amount) || 0),
          0
        );
        const resPaid = m.paidResolutionFee || 0;
        const resDue = Math.max(0, (m.assignedResolutionFee ?? 20000) - resPaid);

        return {
          idx: idx + 1,
          member: m,
          subsForMember,
          totalPaidMonths: subsForMember.length,
          totalPaidAmount,
          isRunningPaid,
          isRunningAdvance,
          resPaid,
          resDue,
        };
      });

      const runningPaidTotalCount = memberRows.filter((r) => r.isRunningPaid).length;
      const runningDueTotalCount = memberRows.length - runningPaidTotalCount;

      const filteredFinalRows = memberRows.filter((r) => {
        if (sheetStatusFilter === 'PAID') return r.isRunningPaid;
        if (sheetStatusFilter === 'DUE') return !r.isRunningPaid;
        return true;
      });

      const sumDisplayedMonths = filteredFinalRows.reduce((s, r) => s + r.totalPaidMonths, 0);
      const sumDisplayedMonthlyAmt = filteredFinalRows.reduce((s, r) => s + r.totalPaidAmount, 0);
      const sumDisplayedResPaid = filteredFinalRows.reduce((s, r) => s + r.resPaid, 0);
      const sumDisplayedResDue = filteredFinalRows.reduce((s, r) => s + r.resDue, 0);

      return `
        <div id="monthly-printable-sheet" class="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
          <!-- Toolbar (Hidden in Print) -->
          <div class="print:hidden flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button id="sheet-mode-month" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all text-slate-600 hover:text-emerald-900">
                  মাস-ওয়ারি হিসাব ও শিট
                </button>
                <button id="sheet-mode-final" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-emerald-800 text-white shadow-sm">
                  ফাইনাল সমন্বিত হিসাব শিট
                </button>
              </div>

              <select id="sheet-year-select" class="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800">
                <option value="ALL" ${sheetYear === 'ALL' ? 'selected' : ''}>সকল বছর (সর্বমোট)</option>
                ${availableYears
                  .map(
                    (y) =>
                      `<option value="${y}" ${sheetYear === y ? 'selected' : ''}>${y} ইং</option>`
                  )
                  .join('')}
              </select>

              <div class="inline-flex items-center gap-1 rounded-lg bg-slate-50 p-1 border border-slate-200">
                <button data-sheet-filter="ALL" class="sheet-filter-btn px-2.5 py-1 rounded text-[11px] font-bold ${
                  sheetStatusFilter === 'ALL' ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-200'
                }">সব (${memberRows.length})</button>
                <button data-sheet-filter="PAID" class="sheet-filter-btn px-2.5 py-1 rounded text-[11px] font-bold ${
                  sheetStatusFilter === 'PAID' ? 'bg-emerald-800 text-white' : 'text-emerald-800 hover:bg-emerald-100'
                }">চলতি মাসে পরিশোধিত (${runningPaidTotalCount})</button>
                <button data-sheet-filter="DUE" class="sheet-filter-btn px-2.5 py-1 rounded text-[11px] font-bold ${
                  sheetStatusFilter === 'DUE' ? 'bg-rose-800 text-white' : 'text-rose-800 hover:bg-rose-100'
                }">চলতি মাসে বাকি (${runningDueTotalCount})</button>
              </div>
            </div>

            <button id="print-monthly-sheet-btn" class="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm transition-all shrink-0">
              <span class="material-symbols-outlined text-base">print</span>
              <span>ফাইনাল হিসাব প্রিন্ট / PDF</span>
            </button>
          </div>

          <!-- Printable Institutional Letterhead -->
          <div class="border-b-2 border-emerald-800 pb-3 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p class="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">বাংলাদেশ ডেন্টাল পরিষদ (BDP) — নওগাঁ জেলা শাখা</p>
              <h3 class="text-lg sm:text-xl font-extrabold text-slate-900">
                ফাইনাল সমন্বিত আর্থিক ও মাসিক চাঁদা হিসাব শিট
              </h3>
              <p class="text-xs text-slate-600 font-semibold mt-0.5">
                হিসাবকাল: ${escapeHtml(yearLabel)} • চলতি মাস: ${runningMonthInfo.name} ${runningYear} • মোট সদস্য: ${allMembersRaw.length} জন
              </p>
            </div>
            <div class="text-left sm:text-right text-[11px] text-slate-500">
              <p>প্রস্তুতকারক: <strong class="text-slate-800">${escapeHtml(currentUser?.nameBn || 'দায়িত্বপ্রাপ্ত কর্মকর্তা')}</strong></p>
              <p>তারিখ ও সময়: <span class="font-mono text-slate-700">${escapeHtml(generatedAtStr)}</span></p>
            </div>
          </div>

          <!-- Final Financial Summary Boxes (Branch Fund + Separated Resolution Fee) -->
          <div class="final-summary-grid grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div class="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
              <div class="flex items-center justify-between border-b border-emerald-200 pb-1">
                <span class="font-extrabold text-emerald-950">১. নওগাঁ জেলা শাখা তহবিল সারসংক্ষেপ</span>
                <span class="text-[10px] font-mono font-bold text-emerald-800">DISTRICT BRANCH FUND</span>
              </div>
              <div class="grid grid-cols-2 gap-x-4 gap-y-1">
                <div class="flex justify-between"><span class="text-slate-600">প্রারম্ভিক স্থিতি:</span><strong class="font-mono">৳ ${fundSummary.openingBalance.toLocaleString()}</strong></div>
                <div class="flex justify-between"><span class="text-slate-600">মাসিক চাঁদা (${sheetYear === 'ALL' ? 'সর্বমোট' : sheetYear}):</span><strong class="font-mono text-emerald-800">৳ ${yearSubscriptionIncome.toLocaleString()}</strong></div>
                <div class="flex justify-between"><span class="text-slate-600">অন্যান্য শাখা আয়:</span><strong class="font-mono text-emerald-800">+ ৳ ${yearOtherIncome.toLocaleString()}</strong></div>
                <div class="flex justify-between"><span class="text-slate-600">মোট শাখা ব্যয়:</span><strong class="font-mono text-rose-700">- ৳ ${yearExpenses.toLocaleString()}</strong></div>
              </div>
              <div class="pt-1 border-t border-emerald-300 flex justify-between items-center font-extrabold text-emerald-950">
                <span>বর্তমান নিট শাখা তহবিল ব্যালেন্স (সর্বমোট):</span>
                <span class="font-mono text-sm">৳ ${fundSummary.currentBalance.toLocaleString()}</span>
              </div>
            </div>

            <div class="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
              <div class="flex items-center justify-between border-b border-blue-200 pb-1">
                <span class="font-extrabold text-blue-950">২. কেন্দ্রীয় রেজুলেশন ফি (পৃথক তহবিল)</span>
                <span class="text-[10px] font-mono font-bold text-blue-800">20,000 BDT / MEMBER</span>
              </div>
              <div class="grid grid-cols-2 gap-x-4 gap-y-1">
                <div class="flex justify-between"><span class="text-slate-600">মোট ধার্যকৃত ফি:</span><strong class="font-mono">৳ ${totalAssignedResolution.toLocaleString()}</strong></div>
                <div class="flex justify-between"><span class="text-slate-600">মোট আদায়কৃত ফি:</span><strong class="font-mono text-emerald-800">৳ ${totalPaidResolution.toLocaleString()}</strong></div>
                <div class="flex justify-between"><span class="text-slate-600">মোট বকেয়া ফি:</span><strong class="font-mono text-amber-800">৳ ${totalDueResolution.toLocaleString()}</strong></div>
                <div class="flex justify-between"><span class="text-slate-600">চলতি মাস (${runningMonthInfo.short}):</span><strong class="font-mono text-emerald-900">${runningPaidTotalCount}/${memberRows.length} পরিশোধিত</strong></div>
              </div>
              <p class="pt-1 border-t border-blue-200 text-[10px] text-blue-900 font-medium">
                * কেন্দ্রীয় রেজুলেশন ফি (২০,০০০৳) জেলা শাখা তহবিল থেকে সম্পূর্ণ পৃথক সংরক্ষিত হিসাব।
              </p>
            </div>
          </div>

          <!-- 59 Members Final Consolidated Ledger Table -->
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse border border-slate-200">
              <thead>
                <tr class="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                  <th class="py-2 px-2.5 border border-slate-200 text-center w-10">ক্র.</th>
                  <th class="py-2 px-2.5 border border-slate-200">আইডি</th>
                  <th class="py-2 px-2.5 border border-slate-200">সদস্যের নাম ও পদবি</th>
                  <th class="py-2 px-2.5 border border-slate-200">পরিশোধিত মাসসমূহ</th>
                  <th class="py-2 px-2.5 border border-slate-200 text-center">মাস</th>
                  <th class="py-2 px-2.5 border border-slate-200 text-right">মাসিক জমা</th>
                  <th class="py-2 px-2.5 border border-slate-200 text-center">চলতি মাস (${runningMonthInfo.short})</th>
                  <th class="py-2 px-2.5 border border-slate-200 text-right">রেজুলেশন (জমা / বকেয়া)</th>
                </tr>
              </thead>
              <tbody>
                ${
                  filteredFinalRows.length === 0
                    ? `<tr><td colspan="8" class="py-8 text-center text-slate-500">নির্বাচিত ফিল্টারে কোনো সদস্য পাওয়া যায়নি।</td></tr>`
                    : filteredFinalRows
                        .map((row) => {
                          const paidMonthsText =
                            row.subsForMember.length === 0
                              ? '<span class="text-slate-400">কোনো মাস জমা নেই</span>'
                              : row.subsForMember
                                  .map((s) => {
                                    const mObj = MONTHS_BN.find((m) => m.num === Number(s.month));
                                    const shortM = mObj ? mObj.short : s.monthNameBn;
                                    const yrShort = String(s.year).slice(-2);
                                    const adv = isAdvancePaymentForMonth(
                                      s.paymentDate,
                                      Number(s.year),
                                      Number(s.month)
                                    );
                                    return `<span class="inline-block px-1.5 py-0.5 rounded text-[10px] mr-1 mb-0.5 ${
                                      adv
                                        ? 'bg-blue-50 text-blue-900 border border-blue-200'
                                        : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                                    }">${escapeHtml(shortM)}'${escapeHtml(yrShort)}${adv ? ' (অগ্রিম)' : ''}</span>`;
                                  })
                                  .join('');

                          const runningBadge = row.isRunningAdvance
                            ? '<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-900 border border-blue-300">অগ্রিম পরিশোধিত</span>'
                            : row.isRunningPaid
                            ? '<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">পরিশোধিত</span>'
                            : '<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">বকেয়া</span>';

                          return `
                          <tr class="hover:bg-slate-50">
                            <td class="py-1.5 px-2.5 border border-slate-200 text-center font-mono text-slate-600">${row.idx}</td>
                            <td class="py-1.5 px-2.5 border border-slate-200 font-mono font-bold text-emerald-900 whitespace-nowrap">${escapeHtml(row.member.centralId)}</td>
                            <td class="py-1.5 px-2.5 border border-slate-200">
                              <span class="font-bold text-slate-900 block leading-snug">${escapeHtml(row.member.nameBn)}</span>
                              <span class="text-[10px] text-slate-500 block">${escapeHtml(row.member.committeePosition)}</span>
                            </td>
                            <td class="py-1.5 px-2.5 border border-slate-200 leading-tight">${paidMonthsText}</td>
                            <td class="py-1.5 px-2.5 border border-slate-200 text-center font-mono font-bold whitespace-nowrap">${row.totalPaidMonths}</td>
                            <td class="py-1.5 px-2.5 border border-slate-200 text-right font-mono font-bold text-emerald-900 whitespace-nowrap">৳ ${row.totalPaidAmount.toLocaleString()}</td>
                            <td class="py-1.5 px-2.5 border border-slate-200 text-center whitespace-nowrap">${runningBadge}</td>
                            <td class="py-1.5 px-2.5 border border-slate-200 text-right font-mono whitespace-nowrap">
                              <span class="font-bold text-emerald-800">৳ ${row.resPaid.toLocaleString()}</span>
                              <span class="text-slate-400 mx-0.5">/</span>
                              <span class="${row.resDue > 0 ? 'text-amber-800 font-semibold' : 'text-emerald-700 font-semibold'}">${
                            row.resDue > 0 ? `৳ ${row.resDue.toLocaleString()}` : '০'
                          }</span>
                            </td>
                          </tr>
                        `;
                        })
                        .join('')
                }
              </tbody>
              <tfoot>
                <tr class="bg-emerald-50 font-extrabold text-slate-900 border-t-2 border-emerald-700">
                  <td colspan="4" class="py-2 px-2.5 border border-slate-200 text-right">সর্বমোট (${filteredFinalRows.length} জন সদস্য):</td>
                  <td class="py-2 px-2.5 border border-slate-200 text-center font-mono">${sumDisplayedMonths} মাস</td>
                  <td class="py-2 px-2.5 border border-slate-200 text-right font-mono text-emerald-950">৳ ${sumDisplayedMonthlyAmt.toLocaleString()}</td>
                  <td class="py-2 px-2.5 border border-slate-200 text-center font-mono text-[11px]">${runningPaidTotalCount}/${memberRows.length}</td>
                  <td class="py-2 px-2.5 border border-slate-200 text-right font-mono text-[11px]">৳ ${sumDisplayedResPaid.toLocaleString()} / ৳ ${sumDisplayedResDue.toLocaleString()}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Official Signature Block for Print -->
          <div class="print-only-grid grid-cols-3 gap-8 pt-10 text-center text-xs text-slate-800">
            <div class="pt-2 border-t border-slate-400">
              <p class="font-bold">অর্থ সম্পাদক / কোষাধ্যক্ষ</p>
              <p class="text-[10px] text-slate-500">BDP নওগাঁ জেলা শাখা</p>
            </div>
            <div class="pt-2 border-t border-slate-400">
              <p class="font-bold">সাধারণ সম্পাদক</p>
              <p class="text-[10px] text-slate-500">BDP নওগাঁ জেলা শাখা</p>
            </div>
            <div class="pt-2 border-t border-slate-400">
              <p class="font-bold">সভাপতি</p>
              <p class="text-[10px] text-slate-500">BDP নওগাঁ জেলা শাখা</p>
            </div>
          </div>
        </div>
      `;
    }

    // MONTHLY MODE:
    // - Ordinary members: strictly locked to current/running month & year ONLY
    // - Leadership: can inspect ANY month & year across all 59 members
    const monthMemberRows = allMembersRaw.map((m, idx) => {
      const matchingSubs = activePaidSubs.filter(
        (s) =>
          s.memberCentralId === m.centralId &&
          Number(s.year) === targetYear &&
          Number(s.month) === targetMonth
      );
      const isPaid = matchingSubs.length > 0;
      const isAdvance = matchingSubs.some((s) =>
        isAdvancePaymentForMonth(s.paymentDate, targetYear, targetMonth)
      );
      const paidAmount = matchingSubs.reduce(
        (sum, s) => sum + (Number(s.paidAmount ?? s.amount) || 0),
        0
      );
      const primarySub = matchingSubs[0] || null;
      return {
        idx: idx + 1,
        member: m,
        isPaid,
        isAdvance,
        paidAmount,
        paymentDate: primarySub?.paymentDate || '',
        receiptRef: primarySub?.receiptRef || '',
      };
    });

    const totalPaidMembersCount = monthMemberRows.filter((r) => r.isPaid).length;
    const totalAdvanceMembersCount = monthMemberRows.filter((r) => r.isAdvance).length;
    const totalDueMembersCount = monthMemberRows.length - totalPaidMembersCount;
    const totalCollectedThisMonth = monthMemberRows.reduce((sum, r) => sum + r.paidAmount, 0);

    const filteredMonthRows = monthMemberRows.filter((r) => {
      if (sheetStatusFilter === 'PAID') return r.isPaid;
      if (sheetStatusFilter === 'DUE') return !r.isPaid;
      return true;
    });

    const isRunningMonthView = targetYear === runningYear && targetMonth === runningMonth;

    return `
      <div id="monthly-printable-sheet" class="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
        <!-- Toolbar (Hidden in Print) -->
        <div class="print:hidden flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div class="flex flex-wrap items-center gap-2">
            ${
              isLeadership
                ? `
              <div class="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button id="sheet-mode-month" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-emerald-800 text-white shadow-sm">
                  মাস-ওয়ারি হিসাব ও শিট
                </button>
                <button id="sheet-mode-final" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all text-slate-600 hover:text-emerald-900">
                  ফাইনাল সমন্বিত হিসাব শিট
                </button>
              </div>

              <select id="sheet-month-select" class="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800">
                ${MONTHS_BN.map(
                  (m) =>
                    `<option value="${m.num}" ${targetMonth === m.num ? 'selected' : ''}>${m.name}</option>`
                ).join('')}
              </select>

              <select id="sheet-year-select" class="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800">
                ${availableYears
                  .map(
                    (y) =>
                      `<option value="${y}" ${targetYear === y ? 'selected' : ''}>${y} ইং</option>`
                  )
                  .join('')}
              </select>
            `
                : `
              <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs font-bold">
                <span class="material-symbols-outlined text-base text-emerald-700">calendar_today</span>
                <span>চলতি মাস: ${targetMonthInfo.name} ${targetYear} — সকল সদস্যের মাসিক চাঁদার অবস্থা</span>
              </div>
            `
            }

            <div class="inline-flex items-center gap-1 rounded-lg bg-slate-50 p-1 border border-slate-200">
              <button data-sheet-filter="ALL" class="sheet-filter-btn px-2.5 py-1 rounded text-[11px] font-bold ${
                sheetStatusFilter === 'ALL' ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-200'
              }">সব (${monthMemberRows.length})</button>
              <button data-sheet-filter="PAID" class="sheet-filter-btn px-2.5 py-1 rounded text-[11px] font-bold ${
                sheetStatusFilter === 'PAID' ? 'bg-emerald-800 text-white' : 'text-emerald-800 hover:bg-emerald-100'
              }">পরিশোধিত (${totalPaidMembersCount})</button>
              <button data-sheet-filter="DUE" class="sheet-filter-btn px-2.5 py-1 rounded text-[11px] font-bold ${
                sheetStatusFilter === 'DUE' ? 'bg-rose-800 text-white' : 'text-rose-800 hover:bg-rose-100'
              }">বাকি আছে (${totalDueMembersCount})</button>
            </div>
          </div>

          <button id="print-monthly-sheet-btn" class="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm transition-all shrink-0">
            <span class="material-symbols-outlined text-base">print</span>
            <span>${isLeadership ? 'মাসিক শিট প্রিন্ট / PDF' : 'চলতি মাসের শিট প্রিন্ট / PDF'}</span>
          </button>
        </div>

        <!-- Printable Institutional Letterhead -->
        <div class="border-b-2 border-emerald-800 pb-3 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p class="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">বাংলাদেশ ডেন্টাল পরিষদ (BDP) — নওগাঁ জেলা শাখা</p>
            <h3 class="text-lg sm:text-xl font-extrabold text-slate-900">
              ${isRunningMonthView ? 'চলতি মাসের' : `${targetMonthInfo.name} ${targetYear} মাসের`} মাসিক চাঁদা আদায় শিট (${targetMonthInfo.name} ${targetYear})
            </h3>
            <p class="text-xs text-slate-600 font-semibold mt-0.5">
              নির্ধারিত চাঁদার হার: ২০০/- টাকা/সদস্য • অগ্রিম পরিশোধসহ মোট ${monthMemberRows.length} জন সদস্যের তালিকা
            </p>
          </div>
          <div class="text-left sm:text-right text-[11px] text-slate-500">
            <p>সদস্য / প্রস্তুতকারক: <strong class="text-slate-800">${escapeHtml(currentUser?.nameBn || 'অনুমোদিত সদস্য')}</strong></p>
            <p>তারিখ ও সময়: <span class="font-mono text-slate-700">${escapeHtml(generatedAtStr)}</span></p>
          </div>
        </div>

        <!-- Summary Strip -->
        <div class="sheet-summary-grid grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span class="text-[11px] text-slate-500 block font-medium">মোট সদস্য</span>
            <span class="text-base font-extrabold text-slate-900 font-mono">${monthMemberRows.length} জন</span>
          </div>
          <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <span class="text-[11px] text-emerald-800 block font-medium">পরিশোধ করেছেন</span>
            <span class="text-base font-extrabold text-emerald-900 font-mono">${totalPaidMembersCount} জন${
      totalAdvanceMembersCount > 0 ? ` <span class="text-[11px] text-blue-800">(অগ্রিম ${totalAdvanceMembersCount})</span>` : ''
    }</span>
          </div>
          <div class="p-3 rounded-xl bg-rose-50 border border-rose-200">
            <span class="text-[11px] text-rose-800 block font-medium">বাকি / বকেয়া</span>
            <span class="text-base font-extrabold text-rose-800 font-mono">${totalDueMembersCount} জন</span>
          </div>
          <div class="p-3 rounded-xl bg-emerald-100 border border-emerald-300">
            <span class="text-[11px] text-emerald-950 font-bold block">মোট আদায় (${targetMonthInfo.name})</span>
            <span class="text-base font-black text-emerald-950 font-mono">৳ ${totalCollectedThisMonth.toLocaleString()}</span>
          </div>
        </div>

        <!-- 59 Members Running / Selected Month Table -->
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse border border-slate-200">
            <thead>
              <tr class="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                <th class="py-2 px-2.5 border border-slate-200 text-center w-12">ক্র.নং</th>
                <th class="py-2 px-2.5 border border-slate-200">সেন্ট্রাল আইডি</th>
                <th class="py-2 px-2.5 border border-slate-200">সদস্যের নাম ও পদবি</th>
                <th class="py-2 px-2.5 border border-slate-200 text-center">মাস ও বছর</th>
                <th class="py-2 px-2.5 border border-slate-200 text-center">স্ট্যাটাস</th>
                <th class="py-2 px-2.5 border border-slate-200 text-right">পরিমাণ</th>
                <th class="py-2 px-2.5 border border-slate-200">জমার তারিখ ও রসিদ নং</th>
              </tr>
            </thead>
            <tbody>
              ${
                filteredMonthRows.length === 0
                  ? `<tr><td colspan="7" class="py-8 text-center text-slate-500">নির্বাচিত ফিল্টারে কোনো সদস্য পাওয়া যায়নি।</td></tr>`
                  : filteredMonthRows
                      .map((r) => {
                        const statusHtml = r.isAdvance
                          ? '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-900 border border-blue-300">অগ্রিম পরিশোধিত</span>'
                          : r.isPaid
                          ? '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">পরিশোধিত</span>'
                          : '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">বকেয়া</span>';

                        return `
                        <tr class="hover:bg-slate-50 ${r.isPaid ? '' : 'bg-rose-50/20'}">
                          <td class="py-1.5 px-2.5 border border-slate-200 text-center font-mono text-slate-600">${r.idx}</td>
                          <td class="py-1.5 px-2.5 border border-slate-200 font-mono font-bold text-emerald-900 whitespace-nowrap">${escapeHtml(r.member.centralId)}</td>
                          <td class="py-1.5 px-2.5 border border-slate-200">
                            <span class="font-bold text-slate-900 block">${escapeHtml(r.member.nameBn)}</span>
                            <span class="text-[10px] text-slate-500">${escapeHtml(r.member.committeePosition)}</span>
                          </td>
                          <td class="py-1.5 px-2.5 border border-slate-200 text-center font-semibold text-slate-700 whitespace-nowrap">${targetMonthInfo.name} ${targetYear}</td>
                          <td class="py-1.5 px-2.5 border border-slate-200 text-center whitespace-nowrap">${statusHtml}</td>
                          <td class="py-1.5 px-2.5 border border-slate-200 text-right font-mono font-bold whitespace-nowrap ${
                            r.isPaid ? 'text-emerald-900' : 'text-slate-400'
                          }">${r.isPaid ? `৳ ${r.paidAmount.toLocaleString()}` : '৳ ০'}</td>
                          <td class="py-1.5 px-2.5 border border-slate-200 font-mono text-[11px] text-slate-600 whitespace-nowrap">${
                            r.isPaid
                              ? `${escapeHtml(r.paymentDate || '—')}${r.receiptRef ? ` • ${escapeHtml(r.receiptRef)}` : ''}`
                              : '—'
                          }</td>
                        </tr>
                      `;
                      })
                      .join('')
              }
            </tbody>
            <tfoot>
              <tr class="bg-emerald-50 font-extrabold text-slate-900 border-t-2 border-emerald-700">
                <td colspan="5" class="py-2 px-2.5 border border-slate-200 text-right">মোট আদায় (${totalPaidMembersCount} / ${monthMemberRows.length} জন পরিশোধিত):</td>
                <td class="py-2 px-2.5 border border-slate-200 text-right font-mono text-emerald-950">৳ ${totalCollectedThisMonth.toLocaleString()}</td>
                <td class="py-2 px-2.5 border border-slate-200 text-[11px] text-slate-600">${totalDueMembersCount} জন বাকি</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <!-- Official Signature Block for Print -->
        <div class="print-only-grid grid-cols-3 gap-8 pt-10 text-center text-xs text-slate-800">
          <div class="pt-2 border-t border-slate-400">
            <p class="font-bold">অর্থ সম্পাদক / কোষাধ্যক্ষ</p>
            <p class="text-[10px] text-slate-500">BDP নওগাঁ জেলা শাখা</p>
          </div>
          <div class="pt-2 border-t border-slate-400">
            <p class="font-bold">সাধারণ সম্পাদক</p>
            <p class="text-[10px] text-slate-500">BDP নওগাঁ জেলা শাখা</p>
          </div>
          <div class="pt-2 border-t border-slate-400">
            <p class="font-bold">সভাপতি</p>
            <p class="text-[10px] text-slate-500">BDP নওগাঁ জেলা শাখা</p>
          </div>
        </div>
      </div>
    `;
  }

  function renderActiveTabContent(
    allMembers: Member[],
    allTransactions: PaymentTransaction[],
    fundSummary: ReturnType<typeof storage.getBranchFundSummary>,
    fundEntries: BranchFundEntry[],
    monthlySubscriptions: MonthlySubscriptionRecord[],
    pendingTxns: PaymentTransaction[],
    allMembersRaw: Member[],
    allMonthlySubsRaw: MonthlySubscriptionRecord[],
    isLeadership: boolean
  ): string {
    // 1. BRANCH FUND TAB (আয় ও ব্যয় ব্যবস্থাপনা)
    if (activeTab === 'BRANCH_FUND') {
      const activeEntries = fundEntries.filter((e) => !e.isDeleted);
      const deletedEntries = fundEntries.filter((e) => Boolean(e.isDeleted));
      const activeIncomeEntries = activeEntries.filter((e) => e.type === 'INCOME');
      const activeExpenseEntries = activeEntries.filter((e) => e.type === 'EXPENSE');

      const totalActiveIncome =
        fundSummary.subscriptionIncome +
        activeIncomeEntries.reduce((sum, e) => sum + e.amount, 0);
      const totalActiveExpense = activeExpenseEntries.reduce(
        (sum, e) => sum + e.amount,
        0
      );
      const netRemainingBalance =
        fundSummary.openingBalance + totalActiveIncome - totalActiveExpense;

      const displayedEntries = fundEntries.filter((e) => {
        if (branchFundFilter === 'DELETED') return Boolean(e.isDeleted);
        if (e.isDeleted) return false;
        if (branchFundFilter === 'INCOME') return e.type === 'INCOME';
        if (branchFundFilter === 'EXPENSE') return e.type === 'EXPENSE';
        return true;
      });

      return `
        <div class="bg-white border border-slate-200 rounded-xl p-5 space-y-5 shadow-sm">
          <!-- Header and Action Toolbar -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 class="font-bold text-sm text-slate-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-700">account_balance_wallet</span>
                নওগাঁ জেলা শাখা তহবিল আয় ও ব্যয় ব্যবস্থাপনা (Income & Expense Management)
              </h3>
              <p class="text-xs text-slate-500">
                শাখার অভ্যন্তরীণ পরিচালন ব্যয়, আয়, অনুদান ও সদস্য মাসিক চাঁদার স্বয়ংক্রিয় হিসাব
              </p>
            </div>
            ${
              isTreasurerOrPresident
                ? `
              <div class="flex items-center gap-2">
                <button id="add-branch-fund-btn" class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm transition-all">
                  <span class="material-symbols-outlined text-sm">add_card</span>
                  নতুন আয় / ব্যয় ভাউচার এন্ট্রি
                </button>
              </div>
            `
                : ''
            }
          </div>

          <!-- Highlight Box: Strict Fund Separation Policy -->
          <div class="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-2.5">
            <span class="material-symbols-outlined text-amber-700 text-lg shrink-0 mt-0.5">info</span>
            <div>
              <p class="font-bold text-slate-900">তহবিল পৃথকীকরণ ও অডিট নীতিমালা:</p>
              <p class="text-slate-700 leading-relaxed mt-0.5">
                কেন্দ্রীয় রেজুলেশন ফি (২০,০০০/- টাকা) সম্পূর্ণ পৃথক তহবিল এবং তা কোনোভাবেই জেলা শাখা ব্যয়ের সাথে মিশ্রিত হয় না। 
                শাখার খরচ সম্পাদনা বা মুছে ফেলার ফলে কোনো সদস্যের লেজার বা চাঁদা হিসাব পরিবর্তিত হয় না। প্রতিটি পরিবর্তন অডিট ট্রেইলে সংরক্ষিত থাকে।
              </p>
            </div>
          </div>

          <!-- Dynamic Fund Summary Balance Cards -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div class="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
              <span class="text-[11px] text-slate-500 block font-medium">১. প্রারম্ভিক স্থিতি</span>
              <span class="text-base font-extrabold text-slate-900 font-mono">৳ ${fundSummary.openingBalance.toLocaleString()}</span>
              <span class="text-[10px] text-slate-400 block mt-0.5">স্থায়ী শাখা মূলধন</span>
            </div>
            <div class="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl">
              <span class="text-[11px] text-emerald-800 block font-medium">২. মোট সক্রিয় আয়</span>
              <span class="text-base font-extrabold text-emerald-900 font-mono">+ ৳ ${totalActiveIncome.toLocaleString()}</span>
              <span class="text-[10px] text-emerald-700 block mt-0.5">চাঁদা ৳ ${fundSummary.subscriptionIncome.toLocaleString()} + অন্যান্য</span>
            </div>
            <div class="p-3.5 bg-rose-50 border border-rose-200 rounded-xl">
              <span class="text-[11px] text-rose-800 block font-medium">৩. মোট সক্রিয় ব্যয়</span>
              <span class="text-base font-extrabold text-rose-700 font-mono">- ৳ ${totalActiveExpense.toLocaleString()}</span>
              <span class="text-[10px] text-rose-600 block mt-0.5">${activeExpenseEntries.length} টি ভাউচার ব্যয়</span>
            </div>
            <div class="p-3.5 bg-emerald-100 border border-emerald-300 rounded-xl">
              <span class="text-[11px] text-emerald-950 font-bold block">৪. নিট অবশিষ্ট ব্যালেন্স</span>
              <span class="text-lg font-black text-emerald-950 font-mono">৳ ${netRemainingBalance.toLocaleString()}</span>
              <span class="text-[10px] text-emerald-800 block mt-0.5">আয় - ব্যয় স্থিতি</span>
            </div>
          </div>

          <!-- Filter Pills (All / Income / Expense / Deleted) -->
          <div class="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              <button data-filter="ALL" class="fund-filter-btn px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                branchFundFilter === 'ALL'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }">
                <span>সকল লেনদেন</span>
                <span class="px-1.5 py-0.2 rounded-full text-[10px] ${branchFundFilter === 'ALL' ? 'bg-slate-600 text-white' : 'bg-slate-200 text-slate-700'}">${activeEntries.length}</span>
              </button>

              <button data-filter="INCOME" class="fund-filter-btn px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                branchFundFilter === 'INCOME'
                  ? 'bg-emerald-800 text-white shadow-sm'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }">
                <span class="material-symbols-outlined text-xs">arrow_downward</span>
                <span>আয়সমূহ (Income)</span>
                <span class="px-1.5 py-0.2 rounded-full text-[10px] ${branchFundFilter === 'INCOME' ? 'bg-emerald-700 text-white' : 'bg-emerald-200 text-emerald-900'}">${activeIncomeEntries.length}</span>
              </button>

              <button data-filter="EXPENSE" class="fund-filter-btn px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                branchFundFilter === 'EXPENSE'
                  ? 'bg-rose-800 text-white shadow-sm'
                  : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
              }">
                <span class="material-symbols-outlined text-xs">arrow_upward</span>
                <span>ব্যয়সমূহ (Expense)</span>
                <span class="px-1.5 py-0.2 rounded-full text-[10px] ${branchFundFilter === 'EXPENSE' ? 'bg-rose-700 text-white' : 'bg-rose-200 text-rose-900'}">${activeExpenseEntries.length}</span>
              </button>

              <button data-filter="DELETED" class="fund-filter-btn px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                branchFundFilter === 'DELETED'
                  ? 'bg-amber-800 text-white shadow-sm'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
              }">
                <span class="material-symbols-outlined text-xs">delete</span>
                <span>বাতিল / ট্র্যাশ</span>
                ${
                  deletedEntries.length > 0
                    ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] ${branchFundFilter === 'DELETED' ? 'bg-amber-700 text-white' : 'bg-amber-200 text-amber-950'}">${deletedEntries.length}</span>`
                    : ''
                }
              </button>
            </div>

            <span class="text-[11px] text-slate-500 font-medium">
              প্রদর্শিত: ${displayedEntries.length} টি রেকর্ড
            </span>
          </div>

          <!-- Fund Entries Table -->
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="border-b border-slate-200 text-slate-700 bg-slate-50 font-bold">
                  <th class="py-2.5 px-3">তারিখ</th>
                  <th class="py-2.5 px-3">ভাউচার / আইডি</th>
                  <th class="py-2.5 px-3">ধরন</th>
                  <th class="py-2.5 px-3">খাত ও প্রাপক / দাতা</th>
                  <th class="py-2.5 px-3">পরিশোধ মাধ্যম</th>
                  <th class="py-2.5 px-3">বিবরণ</th>
                  <th class="py-2.5 px-3">পরিমাণ</th>
                  <th class="py-2.5 px-3">অবস্থা</th>
                  <th class="py-2.5 px-3 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${
                  displayedEntries.length === 0
                    ? `
                  <tr>
                    <td colspan="9" class="py-8 text-center text-slate-500 text-xs">
                      এই ক্যাটাগরিতে বর্তমানে কোনো লেনদেন রেকর্ড নেই।
                    </td>
                  </tr>
                `
                    : displayedEntries
                        .map(
                          (entry) => `
                  <tr class="hover:bg-slate-50 transition-colors ${entry.isDeleted ? 'bg-rose-50/40 text-slate-500' : ''}">
                    <td class="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">${entry.date}</td>
                    <td class="py-2.5 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                      ${entry.voucherRef || entry.id}
                    </td>
                    <td class="py-2.5 px-3 whitespace-nowrap">
                      <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                        entry.type === 'INCOME'
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                          : 'bg-rose-100 text-rose-900 border border-rose-300'
                      }">
                        ${entry.type === 'INCOME' ? 'আয় (Income)' : 'ব্যয় (Expense)'}
                      </span>
                    </td>
                    <td class="py-2.5 px-3">
                      <span class="font-bold text-slate-900 block">${entry.category}</span>
                      <span class="text-[11px] text-slate-600">
                        ${entry.payeeName ? `প্রাপক/দাতা: <strong class="text-slate-800">${entry.payeeName}</strong>` : '—'}
                      </span>
                    </td>
                    <td class="py-2.5 px-3 whitespace-nowrap">
                      <span class="text-[10px] px-1.5 py-0.5 rounded font-mono bg-slate-100 text-slate-700 border border-slate-200">
                        ${entry.paymentMethod || 'CASH'}
                      </span>
                    </td>
                    <td class="py-2.5 px-3 max-w-xs">
                      <p class="truncate text-slate-700" title="${entry.description}">${entry.description}</p>
                      ${
                        entry.isDeleted
                          ? `<p class="text-[10px] text-rose-600 font-semibold mt-0.5 truncate">বাতিল কারণ: ${entry.deleteReason || 'মুছে ফেলা হয়েছে'}</p>`
                          : ''
                      }
                    </td>
                    <td class="py-2.5 px-3 font-mono font-extrabold whitespace-nowrap ${
                      entry.isDeleted
                        ? 'line-through text-slate-400'
                        : entry.type === 'INCOME'
                        ? 'text-emerald-800'
                        : 'text-rose-700'
                    }">
                      ${entry.type === 'INCOME' ? '+' : '-'} ৳ ${entry.amount.toLocaleString()}
                    </td>
                    <td class="py-2.5 px-3 whitespace-nowrap">
                      ${
                        entry.isDeleted
                          ? `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">মুছে ফেলা</span>`
                          : `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">সক্রিয়</span>`
                      }
                    </td>
                    <td class="py-2.5 px-3 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1">
                        <button data-fund-id="${entry.id}" class="view-fund-entry-btn px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] border border-slate-300" title="রসিদের বিস্তারিত দেখুন">
                          বিস্তারিত
                        </button>
                        ${
                          isTreasurerOrPresident
                            ? !entry.isDeleted
                              ? `
                            <button data-fund-id="${entry.id}" class="edit-fund-entry-btn px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-[11px] border border-emerald-300" title="সম্পাদনা করুন">
                              সম্পাদনা
                            </button>
                            <button data-fund-id="${entry.id}" class="delete-fund-entry-btn px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-800 font-semibold text-[11px] border border-rose-300" title="মুছে ফেলুন">
                              মুছুন
                            </button>
                          `
                              : `
                            <button data-fund-id="${entry.id}" class="restore-fund-entry-btn px-2.5 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[11px] border border-amber-300" title="পুনরুদ্ধার করুন">
                              পুনরুদ্ধার
                            </button>
                          `
                            : ''
                        }
                      </div>
                    </td>
                  </tr>
                `
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    // 2. CENTRAL RESOLUTION FEE TAB (20,000 BDT FIXED PER MEMBER)
    if (activeTab === 'RESOLUTION') {
      return `
        <div class="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 class="font-bold text-sm text-slate-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-700">flag</span>
                কেন্দ্রীয় রেজুলেশন ফি লেজার (Central Resolution Fee - 20,000 BDT Fixed)
              </h3>
              <p class="text-xs text-slate-500">
                কেন্দ্রীয় সাংগঠনিক রেজুলেশন অনুযায়ী নওগাঁ জেলা শাখার সকল সদস্যের জন্য নির্ধারিত ফি ২০,০০০/- টাকা
              </p>
            </div>
            <div class="flex items-center gap-2 text-xs flex-wrap">
              <span class="px-2.5 py-1 rounded bg-emerald-50 text-emerald-900 border border-emerald-200 font-semibold">
                ধার্য ফি: ২০,০০০/- টাকা (সদস্য প্রতি)
              </span>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="border-b border-slate-200 text-slate-700 bg-slate-50 font-bold">
                  <th class="py-2.5 px-3">ক্র.নং</th>
                  <th class="py-2.5 px-3">সদস্যের নাম</th>
                  <th class="py-2.5 px-3">সেন্ট্রাল আইডি</th>
                  <th class="py-2.5 px-3">কমিটি পদবি</th>
                  <th class="py-2.5 px-3">ক্যাটাগরি</th>
                  <th class="py-2.5 px-3">নির্ধারিত ফি</th>
                  <th class="py-2.5 px-3">পরিশোধিত টাকা</th>
                  <th class="py-2.5 px-3">বকেয়া টাকা</th>
                  <th class="py-2.5 px-3">যাচাই অবস্থা</th>
                  ${isTreasurerOrPresident ? '<th class="py-2.5 px-3 text-right">কার্যক্রম</th>' : ''}
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${allMembers
                  .map((m, index) => {
                    const assignedFee = 20000;
                    const paidFee = m.paidResolutionFee || 0;
                    const dueFee = Math.max(0, assignedFee - paidFee);

                    const categoryBadge =
                      m.category === 'ADVISORY'
                        ? '<span class="px-2 py-0.5 rounded text-[10px] bg-purple-100 text-purple-900 border border-purple-200 font-bold">উপদেষ্টা</span>'
                        : m.category === 'GENERAL'
                        ? '<span class="px-2 py-0.5 rounded text-[10px] bg-slate-100 text-slate-800 border border-slate-200 font-bold">সাধারণ সদস্য</span>'
                        : '<span class="px-2 py-0.5 rounded text-[10px] bg-blue-100 text-blue-900 border border-blue-200 font-bold">কার্যনির্বাহী</span>';

                    const statusBadge =
                      m.paymentVerificationStatus === 'VERIFIED'
                        ? '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">যাচাইকৃত</span>'
                        : '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">অপেক্ষমাণ / বকেয়া</span>';

                    return `
                    <tr class="hover:bg-slate-50 transition-colors">
                      <td class="py-2.5 px-3 font-mono text-slate-500">${index + 1}</td>
                      <td class="py-2.5 px-3 font-bold text-slate-900">${m.nameBn}</td>
                      <td class="py-2.5 px-3 font-mono font-bold text-emerald-900">${m.centralId}</td>
                      <td class="py-2.5 px-3 text-slate-600">${m.committeePosition}</td>
                      <td class="py-2.5 px-3">${categoryBadge}</td>
                      <td class="py-2.5 px-3 font-mono font-bold text-slate-900">৳ ২০,০০০</td>
                      <td class="py-2.5 px-3 font-mono font-bold text-emerald-800">৳ ${paidFee.toLocaleString()}</td>
                      <td class="py-2.5 px-3 font-mono font-bold ${dueFee > 0 ? 'text-amber-800' : 'text-emerald-700'}">
                        ${dueFee > 0 ? `৳ ${dueFee.toLocaleString()}` : 'পরিশোধিত'}
                      </td>
                      <td class="py-2.5 px-3">${statusBadge}</td>
                      ${
                        isTreasurerOrPresident
                          ? `
                        <td class="py-2.5 px-3 text-right">
                          <button data-member-id="${m.centralId}" class="quick-edit-finance-btn px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-[11px] inline-flex items-center gap-1 transition-all">
                            <span class="material-symbols-outlined text-xs text-emerald-700">edit</span>
                            আপডেট
                          </button>
                        </td>
                      `
                          : ''
                      }
                    </tr>
                  `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    // 3. MONTHLY SUBSCRIPTION TAB (200 BDT/MONTH)
    if (activeTab === 'MONTHLY') {
      return `
        ${renderMonthlyAndFinalSheet(allMembersRaw, allMonthlySubsRaw, fundSummary, fundEntries, isLeadership)}

        <div class="finance-non-sheet bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 class="font-bold text-sm text-slate-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-700">calendar_month</span>
                ${isLeadership ? 'মাসিক চাঁদা ভাউচার এন্ট্রি ও ইতিহাস (সকল সদস্য)' : 'আমার ব্যক্তিগত মাসিক চাঁদার রসিদ ইতিহাস'}
              </h3>
              <p class="text-xs text-slate-500">
                প্রতি সদস্যের নিয়মিত চাঁদা ২০০/- টাকা/মাস • নওগাঁ জেলা শাখা তহবিলে সরাসরি জমা
              </p>
            </div>
            ${
              isTreasurerOrPresident
                ? `
              <button id="add-monthly-sub-btn" class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm">
                <span class="material-symbols-outlined text-sm">receipt_long</span>
                মাসিক চাঁদা সংগ্রহ এন্ট্রি
              </button>
            `
                : ''
            }
          </div>

          <!-- Monthly Subscription Collection Records -->
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="border-b border-slate-200 text-slate-700 bg-slate-50 font-bold">
                  <th class="py-2.5 px-3">তারিখ</th>
                  <th class="py-2.5 px-3">সদস্যের নাম</th>
                  <th class="py-2.5 px-3">সেন্ট্রাল আইডি</th>
                  <th class="py-2.5 px-3">মাস ও বছর</th>
                  <th class="py-2.5 px-3">চাঁদার হার</th>
                  <th class="py-2.5 px-3">আদায়কৃত টাকা</th>
                  <th class="py-2.5 px-3">রসিদ / মেমো নং</th>
                  <th class="py-2.5 px-3">আদায়কারী</th>
                  ${isTreasurerOrPresident ? '<th class="py-2.5 px-3 text-right">কার্যক্রম</th>' : ''}
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${
                  monthlySubscriptions.length === 0
                    ? `
                  <tr>
                    <td colspan="${isTreasurerOrPresident ? 9 : 8}" class="py-8 text-center text-slate-500 text-xs">
                      বর্তমানে কোনো মাসিক চাঁদা ভাউচার রেকর্ড নেই।
                    </td>
                  </tr>
                `
                    : monthlySubscriptions
                        .map(
                          (sub) => `
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="py-2.5 px-3 font-mono text-slate-600">${sub.paymentDate || '—'}</td>
                    <td class="py-2.5 px-3 font-bold text-slate-900">${sub.memberName}</td>
                    <td class="py-2.5 px-3 font-mono font-bold text-emerald-900">${sub.memberCentralId}</td>
                    <td class="py-2.5 px-3 font-semibold text-slate-800">${sub.monthNameBn} ${sub.year}</td>
                    <td class="py-2.5 px-3 font-mono">৳ ${sub.amount}</td>
                    <td class="py-2.5 px-3 font-mono font-bold text-emerald-800">৳ ${(Number(sub.paidAmount) || 0).toLocaleString()}</td>
                    <td class="py-2.5 px-3 font-mono text-slate-600">${sub.receiptRef || 'ক্যাশ মেমো'}</td>
                    <td class="py-2.5 px-3 text-slate-600">${sub.receivedBy || 'অর্থ সম্পাদক'}</td>
                    ${
                      isTreasurerOrPresident
                        ? `
                      <td class="py-2.5 px-3 text-right whitespace-nowrap">
                        <button data-sub-id="${sub.id}" class="delete-monthly-sub-btn px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-800 font-semibold text-[11px] border border-rose-300 transition-colors" title="ভুল বা দ্বৈত এন্ট্রি মুছে ফেলুন">
                          মুছুন
                        </button>
                      </td>
                    `
                        : ''
                    }
                  </tr>
                `
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    // 4. OVERVIEW & ALL TRANSACTIONS TAB
    if (activeTab === 'OVERVIEW') {
      return `
        <div class="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 class="font-bold text-sm text-slate-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-700">receipt</span>
                সার্বিক লেনদেন ও অর্থ জমা রসিদ (All Transactions & Receipts)
              </h3>
              <p class="text-xs text-slate-500">অনুমোদিত ও অপেক্ষমাণ সকল লেনদেনের কেন্দ্রীয় রেকর্ড</p>
            </div>
            <span class="text-xs px-2.5 py-1 rounded bg-slate-100 text-slate-800 border border-slate-300 font-bold font-mono">
              ${allTransactions.length} TRANSACTIONS
            </span>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="border-b border-slate-200 text-slate-700 bg-slate-50 font-bold">
                  <th class="py-2.5 px-3">তারিখ</th>
                  <th class="py-2.5 px-3">লেনদেন নং</th>
                  <th class="py-2.5 px-3">সদস্যের নাম ও সেন্ট্রাল আইডি</th>
                  <th class="py-2.5 px-3">খাত</th>
                  <th class="py-2.5 px-3">মাধ্যম</th>
                  <th class="py-2.5 px-3">পরিমাণ</th>
                  <th class="py-2.5 px-3">স্ট্যাটাস</th>
                  ${isTreasurerOrPresident ? '<th class="py-2.5 px-3 text-right">অনুমোদন কার্যক্রম</th>' : ''}
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${allTransactions
                  .map((t) => {
                    const statusBadge =
                      t.status === 'CONFIRMED'
                        ? '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">অনুমোদিত</span>'
                        : t.status === 'PENDING_CONFIRMATION'
                        ? '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">অপেক্ষমাণ</span>'
                        : '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-900 border border-rose-300">বাতিল</span>';

                    return `
                    <tr class="hover:bg-slate-50 transition-colors">
                      <td class="py-2.5 px-3 font-mono text-slate-600">${t.date}</td>
                      <td class="py-2.5 px-3 font-mono font-semibold text-slate-800">${t.id}</td>
                      <td class="py-2.5 px-3">
                        <span class="font-bold text-slate-900 block">${t.memberName}</span>
                        <span class="font-mono text-emerald-900 text-[10px]">${t.memberCentralId}</span>
                      </td>
                      <td class="py-2.5 px-3">
                        ${t.type === 'MONTHLY_SUBSCRIPTION' ? 'মাসিক চাঁদা' : 'রেজুলেশন ফি'}
                      </td>
                      <td class="py-2.5 px-3 text-slate-700">${t.paymentMethod}</td>
                      <td class="py-2.5 px-3 font-mono font-bold text-emerald-800">৳ ${t.amount.toLocaleString()}</td>
                      <td class="py-2.5 px-3">${statusBadge}</td>
                      ${
                        isTreasurerOrPresident
                          ? `
                        <td class="py-2.5 px-3 text-right">
                          ${
                            t.status === 'PENDING_CONFIRMATION'
                              ? `
                            <div class="inline-flex items-center gap-1.5">
                              <button data-txn-id="${t.id}" class="confirm-txn-btn px-2.5 py-1 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-[11px] shadow-sm transition-all">
                                অনুমোদন
                              </button>
                              <button data-txn-id="${t.id}" class="reject-txn-btn px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold text-[11px] border border-rose-300 transition-all">
                                বাতিল
                              </button>
                            </div>
                          `
                              : `<span class="text-[11px] text-slate-500">${t.confirmedBy || 'যাচাইকৃত'}</span>`
                          }
                        </td>
                      `
                          : ''
                      }
                    </tr>
                  `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    // 5. AUDIT TRAIL TAB
    if (activeTab === 'AUDIT') {
      return `
        <div class="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 class="font-bold text-sm text-slate-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-700">history_edu</span>
                আর্থিক পরিবর্তন অডিট ইতিহাস (Financial Audit Trail)
              </h3>
              <p class="text-xs text-slate-500">
                রেজুলেশন ফি সংশোধন, পেমেন্ট হালনাগাদ, অ্যাডমিনের নাম ও তারিখের স্থায়ী ও অপরিবর্তনীয় প্রমাণ
              </p>
            </div>

            <div class="relative w-full sm:w-72">
              <input 
                type="text" 
                id="audit-search-input" 
                value="${auditSearchQuery}" 
                placeholder="সদস্য, অ্যাডমিন বা খাত দিয়ে খুঁজুন..." 
                class="w-full bg-slate-50 border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500" 
              />
              <span class="material-symbols-outlined absolute left-2.5 top-2 text-slate-400 text-xs">search</span>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="border-b border-slate-200 text-slate-700 bg-slate-50 font-bold">
                  <th class="py-2.5 px-3">তারিখ ও সময়</th>
                  <th class="py-2.5 px-3">সদস্য ও সেন্ট্রাল আইডি</th>
                  <th class="py-2.5 px-3">পরিবর্তিত খাত</th>
                  <th class="py-2.5 px-3">পূর্ববর্তী মান</th>
                  <th class="py-2.5 px-3">নতুন মান</th>
                  <th class="py-2.5 px-3">দায়িত্বপ্রাপ্ত অ্যাডমিন</th>
                  <th class="py-2.5 px-3">অডিট নোট / কারণ</th>
                </tr>
              </thead>
              <tbody id="audit-table-body" class="divide-y divide-slate-100">
                ${renderAuditTableRows()}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    return '';
  }

  function renderAuditTableRows(): string {
    const logs = storage.getFinancialAuditLogs();
    const filtered = logs.filter((l) => {
      if (!auditSearchQuery.trim()) return true;
      const q = auditSearchQuery.toLowerCase();
      return (
        l.memberCentralId.toLowerCase().includes(q) ||
        l.memberName.toLowerCase().includes(q) ||
        l.fieldNameBn.toLowerCase().includes(q) ||
        l.adminName.toLowerCase().includes(q) ||
        (l.note && l.note.toLowerCase().includes(q))
      );
    });

    if (filtered.length === 0) {
      return `
        <tr>
          <td colspan="7" class="py-8 text-center text-slate-500 text-xs">
            কোনো অডিট রেকর্ড খুঁজে পাওয়া যায়নি।
          </td>
        </tr>
      `;
    }

    return filtered
      .map(
        (log) => `
      <tr class="hover:bg-slate-50 transition-colors">
        <td class="py-2.5 px-3 font-mono text-slate-500 text-[11px] whitespace-nowrap">
          ${log.timestamp}
        </td>
        <td class="py-2.5 px-3">
          <span class="font-bold text-slate-900 block">${log.memberName}</span>
          <span class="font-mono text-[10px] text-emerald-800 font-bold">${log.memberCentralId}</span>
        </td>
        <td class="py-2.5 px-3 font-semibold text-slate-800">
          <span class="px-2 py-0.5 rounded text-[10px] bg-slate-100 text-slate-800 border border-slate-200">
            ${log.fieldNameBn}
          </span>
        </td>
        <td class="py-2.5 px-3 font-mono text-rose-700 bg-rose-50/40 font-semibold">
          ${log.previousValue}
        </td>
        <td class="py-2.5 px-3 font-mono text-emerald-800 bg-emerald-50/40 font-bold">
          ${log.newValue}
        </td>
        <td class="py-2.5 px-3">
          <span class="font-semibold text-slate-900 block">${log.adminName}</span>
          <span class="text-[10px] text-slate-500">${log.adminRole}</span>
        </td>
        <td class="py-2.5 px-3 text-slate-600 text-[11px]">
          ${log.note || '—'}
        </td>
      </tr>
    `
      )
      .join('');
  }

  // --- Modal: Add Branch Fund Entry (আয় / ব্যয় ভাউচার) ---
  function showAddBranchFundModal() {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm text-slate-800';

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl text-xs max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="font-bold text-base text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">add_card</span>
            শাখা তহবিল নতুন ভাউচার এন্ট্রি (Income & Expense)
          </h3>
          <button id="close-branch-fund-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="branch-fund-form" class="space-y-3.5">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">লেনদেনের ধরন:</label>
              <select id="fund-entry-type" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 font-bold text-slate-900">
                <option value="EXPENSE">ব্যয় / খরচ (Expense)</option>
                <option value="INCOME">শাখা আয় / প্রাপ্তি / অনুদান (Income)</option>
              </select>
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">টাকার পরিমাণ (BDT):</label>
              <input type="number" id="fund-entry-amount" min="1" step="1" placeholder="যেমন: ১৫০০" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-mono font-bold text-slate-900" required />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">ভাউচার / মেমো নং:</label>
              <input type="text" id="fund-entry-voucher" placeholder="যেমন: VOUCH-012 বা রসিদ-৫" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-mono" />
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">তারিখ:</label>
              <input type="date" id="fund-entry-date" value="${new Date().toISOString().split('T')[0]}" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-mono" required />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">খাত / ক্যাটাগরি:</label>
              <select id="fund-entry-category-select" class="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-semibold mb-1">
                <option value="অফিস পরিচালনা ও ভাড়া">অফিস পরিচালনা ও ভাড়া</option>
                <option value="সভা ও আপ্যায়ন">সভা ও আপ্যায়ন</option>
                <option value="স্টেশনারি, প্রিন্টিং ও আইডি কার্ড">স্টেশনারি, প্রিন্টিং ও আইডি কার্ড</option>
                <option value="ডেন্টাল স্বাস্থ্য ক্যাম্প ও সমাজসেবা">ডেন্টাল স্বাস্থ্য ক্যাম্প ও সমাজসেবা</option>
                <option value="আইনি ও পেশাগত মর্যাদা সুরক্ষা">আইনি ও পেশাগত মর্যাদা সুরক্ষা</option>
                <option value="সদস্য অনুদান ও সহায়তা">সদস্য অনুদান ও সহায়তা</option>
                <option value="অন্যান্য সাংগঠনিক ব্যয়">অন্যান্য সাংগঠনিক ব্যয়</option>
                <option value="শাখা বিশেষ তহবিল আয়">শাখা বিশেষ তহবিল আয়</option>
                <option value="অনুদান গ্রহণ">অনুদান গ্রহণ</option>
                <option value="CUSTOM">অন্যান্য নির্দিষ্ট খাত...</option>
              </select>
              <input type="text" id="fund-entry-category-custom" placeholder="কাস্টম খাত লিখুন..." class="w-full bg-white border border-slate-300 rounded-lg p-2 hidden" />
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">পরিশোধের মাধ্যম:</label>
              <select id="fund-entry-method" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-semibold text-slate-900">
                <option value="CASH">ক্যাশ / নগদ হাতে লেনদেন</option>
                <option value="BKASH">বিকাশ (bKash)</option>
                <option value="NAGAD">নগদ (Nagad)</option>
                <option value="BANK_TRANSFER">ব্যাংক ট্রান্সফার / চেক</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-semibold">যাকে/যে প্রতিষ্ঠানে টাকা দেওয়া হয়েছে (অথবা জমাদানকারী):</label>
            <input type="text" id="fund-entry-payee" placeholder="যেমন: গ্রিন ডেন্টাল ল্যাব / বাড়িওয়ালা / মেসার্স প্রিন্টিং প্রেস" class="w-full bg-white border border-slate-300 rounded-lg p-2" />
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-semibold">বিস্তারিত বিবরণ:</label>
            <textarea id="fund-entry-desc" rows="2" placeholder="খরচ বা আয়ের সুনির্দিষ্ট কারণ ও বিবরণ লিখুন..." class="w-full bg-white border border-slate-300 rounded-lg p-2" required></textarea>
          </div>

          <div class="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button type="button" id="cancel-branch-fund-modal" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
              বাতিল
            </button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow">
              শাখা তহবিলে সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    const catSelect = modal.querySelector('#fund-entry-category-select') as HTMLSelectElement;
    const catCustom = modal.querySelector('#fund-entry-category-custom') as HTMLInputElement;

    catSelect?.addEventListener('change', () => {
      if (catSelect.value === 'CUSTOM') {
        catCustom.classList.remove('hidden');
        catCustom.required = true;
        catCustom.focus();
      } else {
        catCustom.classList.add('hidden');
        catCustom.required = false;
      }
    });

    modal.querySelector('#close-branch-fund-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-branch-fund-modal')?.addEventListener('click', () => modal.remove());

    modal.querySelector('#branch-fund-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const type = (modal.querySelector('#fund-entry-type') as HTMLSelectElement).value as 'INCOME' | 'EXPENSE';
      const amount = Number((modal.querySelector('#fund-entry-amount') as HTMLInputElement).value);
      const voucherRef = (modal.querySelector('#fund-entry-voucher') as HTMLInputElement).value.trim();
      const date = (modal.querySelector('#fund-entry-date') as HTMLInputElement).value;
      const category = catSelect.value === 'CUSTOM' ? catCustom.value.trim() : catSelect.value;
      const paymentMethod = (modal.querySelector('#fund-entry-method') as HTMLSelectElement).value;
      const payeeName = (modal.querySelector('#fund-entry-payee') as HTMLInputElement).value.trim();
      const description = (modal.querySelector('#fund-entry-desc') as HTMLTextAreaElement).value.trim();

      const user = storage.getCurrentUser();
      await storage.addBranchFundEntry({
        type,
        amount,
        voucherRef,
        date,
        category,
        payeeName: payeeName || undefined,
        paymentMethod,
        description,
        createdBy: user?.nameBn || 'অর্থ সম্পাদক (নওগাঁ জেলা শাখা)',
      });

      modal.remove();
      activeNoticeMessage = 'শাখা তহবিল ভাউচার সফলভাবে সংরক্ষিত ও অডিট ইতিহাসে রেকর্ড করা হয়েছে।';
      render();
    });
  }

  // --- Modal: Edit Branch Fund Entry ---
  function showEditBranchFundModal(entry: BranchFundEntry) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm text-slate-800';

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl text-xs max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">edit_note</span>
            <h3 class="font-bold text-base text-slate-900">
              ${entry.type === 'INCOME' ? 'আয়' : 'ব্যয়'} ভাউচার সম্পাদনা (${entry.id})
            </h3>
          </div>
          <button id="close-edit-fund-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="edit-branch-fund-form" class="space-y-3.5">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">লেনদেনের ধরন:</label>
              <select id="edit-fund-type" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 font-bold text-slate-900">
                <option value="EXPENSE" ${entry.type === 'EXPENSE' ? 'selected' : ''}>ব্যয় / খরচ (Expense)</option>
                <option value="INCOME" ${entry.type === 'INCOME' ? 'selected' : ''}>শাখা আয় / অনুদান (Income)</option>
              </select>
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">টাকার পরিমাণ (BDT):</label>
              <input type="number" id="edit-fund-amount" value="${entry.amount}" min="1" step="1" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-mono font-bold text-slate-900" required />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">ভাউচার / মেমো নং:</label>
              <input type="text" id="edit-fund-voucher" value="${entry.voucherRef || ''}" placeholder="যেমন: VOUCH-012" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-mono" />
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">তারিখ:</label>
              <input type="date" id="edit-fund-date" value="${entry.date}" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-mono" required />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">খাত / ক্যাটাগরি:</label>
              <input type="text" id="edit-fund-category" value="${entry.category}" class="w-full bg-white border border-slate-300 rounded-lg p-2" required />
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">পরিশোধের মাধ্যম:</label>
              <select id="edit-fund-method" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-semibold text-slate-900">
                <option value="CASH" ${entry.paymentMethod === 'CASH' || !entry.paymentMethod ? 'selected' : ''}>ক্যাশ / নগদ</option>
                <option value="BKASH" ${entry.paymentMethod === 'BKASH' ? 'selected' : ''}>বিকাশ (bKash)</option>
                <option value="NAGAD" ${entry.paymentMethod === 'NAGAD' ? 'selected' : ''}>নগদ (Nagad)</option>
                <option value="BANK_TRANSFER" ${entry.paymentMethod === 'BANK_TRANSFER' ? 'selected' : ''}>ব্যাংক ট্রান্সফার / চেক</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-semibold">যাকে/যে প্রতিষ্ঠানে টাকা দেওয়া হয়েছে (বা জমাদানকারী):</label>
            <input type="text" id="edit-fund-payee" value="${entry.payeeName || ''}" class="w-full bg-white border border-slate-300 rounded-lg p-2" />
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-semibold">বিস্তারিত বিবরণ:</label>
            <textarea id="edit-fund-desc" rows="2" class="w-full bg-white border border-slate-300 rounded-lg p-2" required>${entry.description}</textarea>
          </div>

          <div class="p-3 bg-amber-50 border border-amber-300 rounded-xl space-y-1">
            <label class="block text-amber-950 font-bold">সম্পাদনার কারণ (অডিট ট্রেইলে সংরক্ষিত হবে):</label>
            <input type="text" id="edit-fund-reason" placeholder="যেমন: ভাউচার রসিদ যাচাই বা টাকার অঙ্ক সংশোধন" class="w-full bg-white border border-amber-300 rounded-lg p-2" required />
          </div>

          <div class="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button type="button" id="cancel-edit-fund-modal" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
              বাতিল
            </button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow">
              সংশোধন সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('#close-edit-fund-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-edit-fund-modal')?.addEventListener('click', () => modal.remove());

    modal.querySelector('#edit-branch-fund-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const type = (modal.querySelector('#edit-fund-type') as HTMLSelectElement).value as 'INCOME' | 'EXPENSE';
      const amount = Number((modal.querySelector('#edit-fund-amount') as HTMLInputElement).value);
      const voucherRef = (modal.querySelector('#edit-fund-voucher') as HTMLInputElement).value.trim();
      const date = (modal.querySelector('#edit-fund-date') as HTMLInputElement).value;
      const category = (modal.querySelector('#edit-fund-category') as HTMLInputElement).value.trim();
      const paymentMethod = (modal.querySelector('#edit-fund-method') as HTMLSelectElement).value;
      const payeeName = (modal.querySelector('#edit-fund-payee') as HTMLInputElement).value.trim();
      const description = (modal.querySelector('#edit-fund-desc') as HTMLTextAreaElement).value.trim();
      const reason = (modal.querySelector('#edit-fund-reason') as HTMLInputElement).value.trim();

      const res = await storage.updateBranchFundEntry(
        entry.id,
        {
          type,
          amount,
          voucherRef: voucherRef || undefined,
          date,
          category,
          paymentMethod,
          payeeName: payeeName || undefined,
          description,
        },
        reason
      );

      if (res.success) {
        modal.remove();
        activeNoticeMessage = `ভাউচার ${entry.id} সফলভাবে হালনাগাদ করা হয়েছে।`;
        render();
      } else {
        alert(res.error || 'হালনাগাদ ব্যর্থ হয়েছে।');
      }
    });
  }

  // --- Modal: Delete Branch Fund Entry (Soft Delete with Reason) ---
  function showDeleteBranchFundModal(entry: BranchFundEntry) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm text-slate-800';

    modal.innerHTML = `
      <div class="bg-white border border-rose-300 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-xs">
        <div class="flex items-center justify-between border-b border-rose-100 pb-3">
          <div class="flex items-center gap-2 text-rose-700">
            <span class="material-symbols-outlined">delete_forever</span>
            <h3 class="font-bold text-base text-slate-900">ভাউচার মুছে ফেলার নিশ্চয়তা</h3>
          </div>
          <button id="close-delete-fund-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
          <p><span class="text-slate-500">ভাউচার আইডি:</span> <strong class="font-mono text-slate-900">${entry.id}</strong></p>
          <p><span class="text-slate-500">খাত ও বিবরণ:</span> <span class="font-bold text-slate-800">${entry.category} - ${entry.description}</span></p>
          <p><span class="text-slate-500">পরিমাণ:</span> <strong class="font-mono text-base ${entry.type === 'INCOME' ? 'text-emerald-800' : 'text-rose-700'}">৳ ${entry.amount.toLocaleString()}</strong></p>
        </div>

        <form id="delete-fund-form" class="space-y-3">
          <div>
            <label class="block text-slate-800 font-semibold mb-1">মুছে ফেলার কারণ লিখুন (বাধ্যতামূলক):</label>
            <input type="text" id="delete-fund-reason" placeholder="যেমন: ভুল দ্বৈত এন্ট্রি বা বাতিলকৃত ভাউচার" class="w-full bg-white border border-rose-300 rounded-lg p-2.5 text-slate-900 focus:ring-2 focus:ring-rose-500" required />
          </div>

          <p class="text-[11px] text-slate-500 leading-relaxed">
            * এটি একটি সফট-ডিলিট। ভাউচারটি সক্রিয় ব্যালেন্স থেকে বাদ পড়বে কিন্তু ডাটাবেজ অডিটে সংরক্ষিত থাকবে এবং প্রয়োজনে পুনরুদ্ধার করা যাবে।
          </p>

          <div class="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button type="button" id="cancel-delete-fund-modal" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
              বাতিল
            </button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold shadow">
              মুছে ফেলুন (Soft Delete)
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('#close-delete-fund-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-delete-fund-modal')?.addEventListener('click', () => modal.remove());

    modal.querySelector('#delete-fund-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const reason = (modal.querySelector('#delete-fund-reason') as HTMLInputElement).value.trim();
      const res = await storage.deleteBranchFundEntry(entry.id, reason);
      if (res.success) {
        modal.remove();
        activeNoticeMessage = `ভাউচার ${entry.id} মুছে ফেলা হয়েছে এবং অডিটে সংরক্ষিত আছে।`;
        render();
      } else {
        alert(res.error || 'মুছে ফেলা ব্যর্থ হয়েছে।');
      }
    });
  }

  // --- Modal: Restore Branch Fund Entry ---
  async function showRestoreBranchFundModal(entry: BranchFundEntry) {
    if (confirm(`আপনি কি ভাউচার '${entry.id}' (৳ ${entry.amount.toLocaleString()}) পুনরায় সক্রিয় তহবিলে পুনরুদ্ধার করতে চান?`)) {
      const res = await storage.restoreBranchFundEntry(entry.id);
      if (res.success) {
        activeNoticeMessage = `ভাউচার ${entry.id} সফলভাবে সক্রিয় তহবিলে পুনরুদ্ধার করা হয়েছে।`;
        render();
      } else {
        alert(res.error || 'পুনরুদ্ধার ব্যর্থ হয়েছে।');
      }
    }
  }

  // --- Modal: View Entry Details ---
  function showEntryDetailsModal(entry: BranchFundEntry) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm text-slate-800';

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-xs">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">receipt</span>
            <h3 class="font-bold text-base text-slate-900">ভাউচার বিবরণী (${entry.id})</h3>
          </div>
          <button id="close-view-fund-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <div class="space-y-2.5 divide-y divide-slate-100">
          <div class="flex justify-between py-1">
            <span class="text-slate-500">ধরন:</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
              entry.type === 'INCOME' ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'
            }">
              ${entry.type === 'INCOME' ? 'আয় (Income)' : 'ব্যয় (Expense)'}
            </span>
          </div>

          <div class="flex justify-between py-1">
            <span class="text-slate-500">টাকার পরিমাণ:</span>
            <span class="font-mono font-extrabold text-base ${entry.type === 'INCOME' ? 'text-emerald-800' : 'text-rose-700'}">
              ${entry.type === 'INCOME' ? '+' : '-'} ৳ ${entry.amount.toLocaleString()}
            </span>
          </div>

          <div class="flex justify-between py-1">
            <span class="text-slate-500">খাত / ক্যাটাগরি:</span>
            <span class="font-bold text-slate-900">${entry.category}</span>
          </div>

          <div class="flex justify-between py-1">
            <span class="text-slate-500">প্রাপক / দাতা:</span>
            <span class="font-semibold text-slate-800">${entry.payeeName || '—'}</span>
          </div>

          <div class="flex justify-between py-1">
            <span class="text-slate-500">পরিশোধ মাধ্যম:</span>
            <span class="font-mono font-semibold text-slate-800">${entry.paymentMethod || 'CASH'}</span>
          </div>

          <div class="flex justify-between py-1">
            <span class="text-slate-500">ভাউচার / মেমো নং:</span>
            <span class="font-mono text-slate-900 font-bold">${entry.voucherRef || '—'}</span>
          </div>

          <div class="flex justify-between py-1">
            <span class="text-slate-500">লেনদেনের তারিখ:</span>
            <span class="font-mono text-slate-800">${entry.date}</span>
          </div>

          <div class="py-1">
            <span class="text-slate-500 block mb-0.5">বিবরণ:</span>
            <p class="text-slate-800 bg-slate-50 p-2 rounded-lg leading-relaxed">${entry.description}</p>
          </div>

          <div class="flex justify-between py-1">
            <span class="text-slate-500">এন্ট্রিকারী কর্মকর্তা:</span>
            <span class="text-slate-800 font-medium">${entry.createdBy}</span>
          </div>

          ${
            entry.updatedAt
              ? `
            <div class="py-1 bg-amber-50/70 p-2 rounded-lg text-amber-950 space-y-0.5">
              <p><strong>সর্বশেষ সংশোধন:</strong> ${new Date(entry.updatedAt).toLocaleDateString('bn-BD')} (${entry.updatedBy || 'অর্থ সম্পাদক'})</p>
              <p><strong>সংশোধনের কারণ:</strong> ${entry.updateReason || 'তথ্য সংশোধন'}</p>
            </div>
          `
              : ''
          }

          ${
            entry.isDeleted
              ? `
            <div class="py-1 bg-rose-50 p-2 rounded-lg text-rose-950 space-y-0.5">
              <p><strong>মুছে ফেলার তারিখ:</strong> ${entry.deletedAt ? new Date(entry.deletedAt).toLocaleDateString('bn-BD') : '—'} (${entry.deletedBy || 'অর্থ সম্পাদক'})</p>
              <p><strong>মুছে ফেলার কারণ:</strong> ${entry.deleteReason || 'মুছে ফেলা হয়েছে'}</p>
            </div>
          `
              : ''
          }
        </div>

        <div class="pt-2 flex justify-end">
          <button id="dismiss-details-modal" class="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">
            বন্ধ করুন
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelector('#close-view-fund-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#dismiss-details-modal')?.addEventListener('click', () => modal.remove());
  }

  // --- Modal: Record Monthly Subscription (200 BDT) ---
  function showRecordMonthlySubscriptionModal(allMembers: Member[]) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm';

    const months = [
      { num: 1, name: 'জানুয়ারি' },
      { num: 2, name: 'ফেব্রুয়ারি' },
      { num: 3, name: 'মার্চ' },
      { num: 4, name: 'এপ্রিল' },
      { num: 5, name: 'মে' },
      { num: 6, name: 'জুন' },
      { num: 7, name: 'জুলাই' },
      { num: 8, name: 'আগস্ট' },
      { num: 9, name: 'সেপ্টেম্বর' },
      { num: 10, name: 'অক্টোবর' },
      { num: 11, name: 'নভেম্বর' },
      { num: 12, name: 'ডিসেম্বর' },
    ];
    const currentMonthNum = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 text-slate-800 shadow-2xl text-xs">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="font-bold text-base text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">receipt_long</span>
            মাসিক চাঁদা আদায় ও রসিদ এন্ট্রি (২০০/- টাকা)
          </h3>
          <button id="close-monthly-sub-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="monthly-sub-form" class="space-y-3.5">
          <div>
            <label class="block text-slate-700 mb-1 font-semibold">সদস্য নির্বাচন করুন:</label>
            <select id="sub-member-select" class="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 font-semibold" required>
              <option value="">-- সদস্য নির্বাচন করুন --</option>
              ${allMembers
                .map(
                  (m) => `
                <option value="${m.centralId}" data-name="${m.nameBn}">
                  ${m.centralId} - ${m.nameBn} (${m.committeePosition})
                </option>
              `
                )
                .join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">চাঁদার মাস:</label>
              <select id="sub-month-select" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-semibold text-slate-900">
                ${months
                  .map(
                    (m) => `
                  <option value="${m.num}" data-name="${m.name}" ${m.num === currentMonthNum ? 'selected' : ''}>
                    ${m.name}
                  </option>
                `
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">বছর:</label>
              <input type="number" id="sub-year" value="${currentYear}" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-mono font-bold" required />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">আদায়কৃত টাকার পরিমাণ:</label>
              <input type="number" id="sub-amount" value="200" class="w-full bg-emerald-50 border border-emerald-300 rounded-lg p-2 font-mono font-bold text-emerald-900" required />
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">রসিদ / মেমো নং:</label>
              <input type="text" id="sub-receipt-ref" placeholder="যেমন: SUB-REC-015" class="w-full bg-white border border-slate-300 rounded-lg p-2 font-mono" />
            </div>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-semibold">মন্তব্য (ঐচ্ছিক):</label>
            <input type="text" id="sub-notes" placeholder="নগদ বা ডিজিটাল মাধ্যম" class="w-full bg-white border border-slate-300 rounded-lg p-2" />
          </div>

          <div class="p-3 bg-blue-50/70 border border-blue-200 rounded-xl">
            <label class="flex items-start gap-2.5 cursor-pointer select-none">
              <input type="checkbox" id="sub-send-sms-toggle" ${
                storage.getSmsSettings().monthlySubSmsEnabled ? 'checked' : ''
              } class="mt-0.5 w-4 h-4 rounded text-emerald-700 focus:ring-emerald-500" />
              <div>
                <span class="font-bold text-slate-900 block">সংশ্লিষ্ট সদস্যের মোবাইলে চাঁদা প্রাপ্তি নিশ্চিতকরণ SMS পাঠান (MRAM SMS)</span>
                <span class="text-[11px] text-slate-600 leading-relaxed block">
                  চালু রাখলে শুধুমাত্র নির্বাচিত এই সদস্যের মোবাইলে নিশ্চিতকরণ SMS পাঠানো হবে (অন্য সদস্যদের পাঠানো হবে না)।
                </span>
              </div>
            </label>
          </div>

          <div id="monthly-sub-error" class="hidden p-3 bg-rose-50 border border-rose-300 rounded-xl text-[11px] text-rose-800 font-semibold"></div>

          <div class="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-950">
            <strong>শাখা তহবিল সমন্বয়:</strong> এই এন্ট্রিটি স্বয়ংক্রিয়ভাবে নওগাঁ জেলা শাখা তহবিলের 'মাসিক চাঁদা আয়' খাতে যোগ হবে এবং অডিট ট্রেইলে সংরক্ষিত থাকবে।
          </div>

          <div class="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button type="button" id="cancel-monthly-sub-modal" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
              বাতিল
            </button>
            <button type="submit" id="submit-monthly-sub-btn" class="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow">
              চাঁদা রসিদ সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('#close-monthly-sub-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-monthly-sub-modal')?.addEventListener('click', () => modal.remove());

    const errorBox = modal.querySelector('#monthly-sub-error') as HTMLElement | null;
    const submitBtn = modal.querySelector('#submit-monthly-sub-btn') as HTMLButtonElement | null;

    modal.querySelector('#monthly-sub-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (errorBox) {
        errorBox.classList.add('hidden');
        errorBox.textContent = '';
      }

      const select = modal.querySelector('#sub-member-select') as HTMLSelectElement;
      const memberCentralId = select.value;
      const memberName = select.selectedOptions[0]?.dataset.name || '';
      const monthSelect = modal.querySelector('#sub-month-select') as HTMLSelectElement;
      const month = Number(monthSelect.value);
      const monthNameBn = monthSelect.selectedOptions[0]?.dataset.name || '';
      const year = Number((modal.querySelector('#sub-year') as HTMLInputElement).value);
      const paidAmount = Number((modal.querySelector('#sub-amount') as HTMLInputElement).value);
      const receiptRef = (modal.querySelector('#sub-receipt-ref') as HTMLInputElement).value.trim();
      const notes = (modal.querySelector('#sub-notes') as HTMLInputElement).value.trim();
      const sendSmsChecked = Boolean((modal.querySelector('#sub-send-sms-toggle') as HTMLInputElement | null)?.checked);

      if (!memberCentralId) {
        if (errorBox) {
          errorBox.textContent = 'অনুগ্রহ করে সদস্য নির্বাচন করুন।';
          errorBox.classList.remove('hidden');
        }
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = sendSmsChecked ? 'সংরক্ষণ ও SMS পাঠানো হচ্ছে...' : 'সংরক্ষণ হচ্ছে...';
      }

      const user = storage.getCurrentUser();
      const res = await storage.recordMonthlySubscription({
        memberCentralId,
        memberName,
        year,
        month,
        monthNameBn,
        amount: 200,
        paidAmount,
        isPaid: paidAmount >= 200,
        paymentDate: new Date().toISOString().split('T')[0],
        receiptRef,
        receivedBy: user?.nameBn || 'অর্থ সম্পাদক (নওগাঁ জেলা শাখা)',
        notes,
      });

      if (!res.success) {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'চাঁদা রসিদ সংরক্ষণ করুন';
        }
        if (errorBox) {
          errorBox.textContent = res.error || 'মাসিক চাঁদা সংরক্ষণ ব্যর্থ হয়েছে।';
          errorBox.classList.remove('hidden');
        }
        return;
      }

      let smsFeedback = '';
      if (sendSmsChecked) {
        const smsRes = await storage.sendMonthlySubscriptionSms({
          memberCentralId,
          monthNameBn,
          year,
          paidAmount,
          receiptRef,
        });
        if (smsRes.ok) {
          smsFeedback = ` এবং সংশ্লিষ্ট সদস্যের মোবাইলে (${smsRes.maskedMobile}) নিশ্চিতকরণ SMS পাঠানো হয়েছে।`;
        } else {
          smsFeedback = ` (তবে SMS পাঠানো যায়নি: ${smsRes.error || 'গেটওয়ে সেট করা হয়নি'})`;
        }
      }

      modal.remove();
      activeNoticeMessage = `${memberName}-এর ${monthNameBn} ${year}-এর মাসিক চাঁদা (৳ ${paidAmount.toLocaleString()}) সফলভাবে গৃহীত হয়ে নওগাঁ জেলা শাখা তহবিলে যুক্ত হয়েছে${smsFeedback}`;
      render();
    });
  }

  // --- Modal: Delete Monthly Subscription Entry ---
  function showDeleteMonthlySubscriptionModal(sub: MonthlySubscriptionRecord) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm text-slate-800';

    modal.innerHTML = `
      <div class="bg-white border border-rose-300 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-xs">
        <div class="flex items-center justify-between border-b border-rose-100 pb-3">
          <div class="flex items-center gap-2 text-rose-700">
            <span class="material-symbols-outlined">delete_forever</span>
            <h3 class="font-bold text-base text-slate-900">মাসিক চাঁদা এন্ট্রি মুছে ফেলুন</h3>
          </div>
          <button id="close-delete-sub-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
          <p><span class="text-slate-500">সদস্যের নাম:</span> <strong class="text-slate-900">${sub.memberName}</strong> (<span class="font-mono text-emerald-900">${sub.memberCentralId}</span>)</p>
          <p><span class="text-slate-500">মাস ও বছর:</span> <strong class="text-slate-900">${sub.monthNameBn} ${sub.year}</strong></p>
          <p><span class="text-slate-500">আদায়কৃত টাকা:</span> <strong class="font-mono text-base text-rose-700">৳ ${(Number(sub.paidAmount) || 0).toLocaleString()}</strong></p>
          <p><span class="text-slate-500">তারিখ ও রসিদ:</span> <span class="font-mono text-slate-700">${sub.paymentDate || '—'} • ${sub.receiptRef || 'ক্যাশ মেমো'}</span></p>
        </div>

        <form id="delete-sub-form" class="space-y-3">
          <div>
            <label class="block text-slate-800 font-semibold mb-1">মুছে ফেলার কারণ (অডিট ট্রেইলে সংরক্ষিত হবে):</label>
            <input type="text" id="delete-sub-reason" value="ভুল / দ্বৈত এন্ট্রি অপসারণ" placeholder="যেমন: ভুল বা দ্বৈত এন্ট্রি" class="w-full bg-white border border-rose-300 rounded-lg p-2.5 text-slate-900 focus:ring-2 focus:ring-rose-500" required />
          </div>

          <div id="delete-sub-error" class="hidden p-2.5 bg-rose-50 border border-rose-300 rounded-lg text-[11px] text-rose-800 font-semibold"></div>

          <p class="text-[11px] text-slate-500 leading-relaxed">
            * এন্ট্রিটি মুছে ফেললে এটি মাসিক চাঁদা লেজার এবং নওগাঁ জেলা শাখা তহবিলের মোট হিসাব থেকে বাদ পড়বে এবং অডিট ট্রেইলে রেকর্ড থাকবে।
          </p>

          <div class="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button type="button" id="cancel-delete-sub-modal" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
              বাতিল
            </button>
            <button type="submit" id="confirm-delete-sub-btn" class="px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold shadow">
              স্থায়ীভাবে মুছে ফেলুন
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('#close-delete-sub-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-delete-sub-modal')?.addEventListener('click', () => modal.remove());

    const errEl = modal.querySelector('#delete-sub-error') as HTMLElement | null;
    const confirmBtn = modal.querySelector('#confirm-delete-sub-btn') as HTMLButtonElement | null;

    modal.querySelector('#delete-sub-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (errEl) {
        errEl.classList.add('hidden');
        errEl.textContent = '';
      }
      if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'মুছে ফেলা হচ্ছে...';
      }

      const reason = (modal.querySelector('#delete-sub-reason') as HTMLInputElement).value.trim();
      const res = await storage.deleteMonthlySubscription(sub.id, reason);

      if (!res.success) {
        if (confirmBtn) {
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'স্থায়ীভাবে মুছে ফেলুন';
        }
        if (errEl) {
          errEl.textContent = res.error || 'এন্ট্রি মুছে ফেলা ব্যর্থ হয়েছে।';
          errEl.classList.remove('hidden');
        }
        return;
      }

      modal.remove();
      activeNoticeMessage = `${sub.memberName}-এর ${sub.monthNameBn} ${sub.year}-এর মাসিক চাঁদা (৳ ${(Number(sub.paidAmount) || 0).toLocaleString()}) সফলভাবে মুছে ফেলা হয়েছে এবং শাখা তহবিল হালনাগাদ হয়েছে।`;
      render();
    });
  }

  // --- Modal: Quick Edit Resolution Fee Record ---
  function showQuickFinancialEditModal(member: Member) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm';

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 text-slate-800 shadow-2xl text-xs max-h-[92vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 class="font-bold text-base text-slate-900 flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-700">currency_exchange</span>
              অর্থ সম্পাদকের রেজুলেশন ফি আপডেট প্যানেল
            </h3>
            <p class="text-[11px] text-slate-500">
              সদস্য: <strong>${member.nameBn}</strong> (${member.centralId}) • ${member.committeePosition}
            </p>
          </div>
          <button id="close-quick-finance-btn" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="quick-finance-form" class="space-y-4">
          <div class="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <label class="text-slate-800 font-semibold block">নির্ধারিত কেন্দ্রীয় রেজুলেশন ফি:</label>
            <input 
              type="text" 
              value="৳ ২০,০০০ (ফিক্সড কেন্দ্রীয় রেজুলেশন ম্যানডেট)" 
              disabled 
              class="w-full bg-slate-100 border border-slate-300 rounded-lg p-2.5 font-mono font-bold text-slate-700 cursor-not-allowed" 
            />
            <p class="text-[10px] text-slate-500">
              কেন্দ্রীয় সিদ্ধান্ত মোতাবেক প্রতি সদস্যের রেজুলেশন ফি ২০,০০০/- টাকা নির্ধারিত।
            </p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-800 mb-1 font-semibold">যাচাইকৃত পরিশোধিত টাকা (টাকা):</label>
              <input 
                type="number" 
                id="quick-paid-fee" 
                value="${member.paidResolutionFee || 0}" 
                min="0" 
                class="w-full bg-white border border-slate-300 rounded-lg p-2.5 font-mono font-bold text-emerald-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
              />
            </div>
            <div>
              <label class="block text-slate-800 mb-1 font-semibold">পেমেন্ট যাচাইয়ের অবস্থা:</label>
              <select id="quick-status" class="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                <option value="VERIFIED" ${member.paymentVerificationStatus === 'VERIFIED' ? 'selected' : ''}>যাচাইকৃত (VERIFIED)</option>
                <option value="PENDING" ${member.paymentVerificationStatus === 'PENDING' ? 'selected' : ''}>অপেক্ষমাণ / বকেয়া (PENDING)</option>
              </select>
            </div>
          </div>

          <div class="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
            <span class="text-slate-700 font-medium">হিসাবকৃত বকেয়া টাকা:</span>
            <span id="quick-due-preview" class="font-mono font-bold text-emerald-950 text-sm">
              ৳ ${Math.max(0, 20000 - (member.paidResolutionFee || 0)).toLocaleString()}
            </span>
          </div>

          <div>
            <label class="block text-slate-800 mb-1 font-semibold">হালনাগাদের কারণ / অডিট নোট:</label>
            <input 
              type="text" 
              id="quick-audit-note" 
              placeholder="যেমন: রেজুলেশন খাতার সাথে মিলকরণ বা ব্যাংক স্লিপ যাচাই" 
              class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
            />
          </div>

          <div class="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button 
              type="button" 
              id="cancel-quick-btn" 
              class="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-all border border-slate-300 text-xs"
            >
              বাতিল
            </button>
            <button 
              type="submit" 
              class="px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold transition-all shadow-md text-xs"
            >
              সংরক্ষণ করুন (Save)
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    const paidInput = modal.querySelector('#quick-paid-fee') as HTMLInputElement;
    const duePreview = modal.querySelector('#quick-due-preview') as HTMLElement;
    const statusSelect = modal.querySelector('#quick-status') as HTMLSelectElement;
    const noteInput = modal.querySelector('#quick-audit-note') as HTMLInputElement;

    paidInput?.addEventListener('input', () => {
      const paid = Number(paidInput.value) || 0;
      const due = Math.max(0, 20000 - paid);
      duePreview.textContent = `৳ ${due.toLocaleString()}`;
    });

    modal.querySelector('#close-quick-finance-btn')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-quick-btn')?.addEventListener('click', () => modal.remove());

    modal.querySelector('#quick-finance-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const paidFee = Number(paidInput.value) || 0;
      const status = statusSelect.value as PaymentVerificationStatus;
      const note = noteInput.value.trim() || 'অর্থ সম্পাদক কর্তৃক রেজুলেশন ফি ও পেমেন্ট আপডেট';

      const submitBtn = modal.querySelector('button[type="submit"]') as HTMLButtonElement | null;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'সংরক্ষণ করা হচ্ছে...';
      }

      const res = await storage.updateFinancialRecord(member.centralId, 20000, paidFee, status, note);
      if (!res.success) {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'হালনাগাদ নিশ্চিত করুন';
        }
        alert(res.error || 'হালনাগাদ ব্যর্থ হয়েছে।');
        return;
      }

      modal.remove();
      activeNoticeMessage = `${member.nameBn}-এর রেজুলেশন ফি সফলভাবে হালনাগাদ ও অডিটে সংরক্ষিত হয়েছে।`;
      render();
    });
  }

  // --- Modal: Submit Payment Receipt ---
  function showSubmitPaymentModal(allMembers: Member[]) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm';

    const defaultMember = currentUser || allMembers[0];

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 text-slate-800 shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="font-bold text-base text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">add_card</span>
            অর্থ জমা রসিদ দাখিল
          </h3>
          <button id="close-modal-btn" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="payment-form" class="space-y-3 text-xs">
          <div>
            <label class="block text-slate-700 mb-1 font-semibold">সদস্য নির্বাচন:</label>
            <select id="pay-member-id" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 font-medium">
              ${allMembers
                .map(
                  (m) => `
                <option value="${m.centralId}" ${m.centralId === defaultMember.centralId ? 'selected' : ''}>
                  ${m.nameBn} (${m.centralId})
                </option>
              `
                )
                .join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">জমাদানের খাত:</label>
              <select id="pay-type" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 font-medium">
                <option value="MONTHLY_SUBSCRIPTION">মাসিক চাঁদা (২০০/- টাকা)</option>
                <option value="RESOLUTION_FEE">কেন্দ্রীয় রেজুলেশন ফি</option>
                <option value="DONATION">বিশেষ অনুদান</option>
              </select>
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">টাকার পরিমাণ (BDT):</label>
              <input type="number" id="pay-amount" value="200" min="50" step="50" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-emerald-900 font-mono font-bold" required />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">পরিশোধের মাধ্যম:</label>
              <select id="pay-method" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 font-medium">
                <option value="CASH">ক্যাশ / নগদ হাতে গ্রহণ</option>
                <option value="BKASH">বিকাশ (bKash)</option>
                <option value="NAGAD">নগদ (Nagad)</option>
                <option value="BANK_TRANSFER">ব্যাংক ট্রান্সফার</option>
              </select>
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-semibold">ট্রানজেকশন আইডি / রসিদ নং:</label>
              <input type="text" id="pay-ref" placeholder="যেমন: BKASH-9988 বা রসিদ-১০২" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900" />
            </div>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-semibold">মন্তব্য বা নোট (ঐচ্ছিক):</label>
            <input type="text" id="pay-notes" placeholder="যেমন: অক্টোবর মাসের চাঁদা" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900" />
          </div>

          <div class="pt-2 flex justify-end gap-2">
            <button type="button" id="cancel-btn" class="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">
              বাতিল
            </button>
            <button type="submit" class="px-5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow">
              দাখিল করুন
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('#close-modal-btn')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-btn')?.addEventListener('click', () => modal.remove());

    modal.querySelector('#payment-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const memberId = (modal.querySelector('#pay-member-id') as HTMLSelectElement).value;
      const type = (modal.querySelector('#pay-type') as HTMLSelectElement).value as PaymentType;
      const amount = Number((modal.querySelector('#pay-amount') as HTMLInputElement).value);
      const paymentMethod = (modal.querySelector('#pay-method') as HTMLSelectElement).value as any;
      const transactionRef = (modal.querySelector('#pay-ref') as HTMLInputElement).value;
      const notes = (modal.querySelector('#pay-notes') as HTMLInputElement).value;

      const member = storage.getMemberById(memberId);
      if (member) {
        storage.addTransaction({
          memberCentralId: member.centralId,
          memberName: member.nameBn,
          type,
          amount,
          paymentMethod,
          transactionRef,
          date: new Date().toISOString().split('T')[0],
          notes,
        });
        modal.remove();
        activeNoticeMessage = 'অর্থ জমা রসিদ দাখিল সম্পন্ন হয়েছে। অর্থ সম্পাদকের অনুমোদনের পর চূড়ান্ত হিসেবে গণ্য হবে।';
        render();
      }
    });
  }

  function downloadDatabaseBackup() {
    const jsonStr = storage.exportDatabaseJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bdp_naogaon_database_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    activeNoticeMessage = 'ডাটাবেজের সর্বশেষ ব্যাকআপ ফাইল ডাউনলোড সম্পন্ন হয়েছে।';
    render();
  }

  render();
  return container;
}
