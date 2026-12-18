import { storage } from '../utils/storage.ts';
import { BDP_OFFICIAL_LOGO_PATH } from '../assets/logo.ts';
import { getMemberAvatarUrl } from '../assets/avatar.ts';
import { renderPublicPortalView } from './PublicPortalView.ts';

const ANDROID_APP_DOWNLOAD_URL =
  'https://drive.google.com/file/d/1EI0g5fbTOUSUzqlzS1HrIWi4al4DnkKG/view?usp=drivesdk';

export function renderDashboardView(onNavigate: (tab: string) => void): HTMLElement {
  // STRICT PUBLIC PRIVACY: If unauthenticated, show public organizational portal only
  if (!storage.isUserAuthenticated()) {
    return renderPublicPortalView(onNavigate);
  }

  const container = document.createElement('div');
  container.className = 'w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto text-slate-800';

  const user = storage.getCurrentUser();
  const members = storage.getMembers();
  const notices = storage.getNotices();
  const branchFund = storage.getBranchFundSummary();
  const totalResolutionCollected = members.reduce(
    (sum, m) => sum + (m.paidResolutionFee || 0),
    0
  );
  const totalResolutionTarget = members.length * 20000;
  const resolutionProgressPercent = Math.min(
    100,
    Math.round((totalResolutionCollected / (totalResolutionTarget || 1)) * 100)
  );

  // User-specific monthly subscription & resolution fee stats
  const userCentralId = user?.centralId || '';
  const memberSubscriptionStats = storage.getMemberSubscriptionStats(userCentralId);
  const userMember = user ? storage.getMemberById(user.centralId) : null;
  const userResolutionPaid = userMember ? userMember.paidResolutionFee : 0;
  const userResolutionDue = Math.max(0, 20000 - userResolutionPaid);

  const pendingUsersCount = storage.getUserAccounts().filter(
    (u) => u.status === 'PENDING_APPROVAL' || !u.status
  ).length;
  const pendingTxnsCount = storage.getTransactions().filter(
    (t) => t.status === 'PENDING_CONFIRMATION'
  ).length;

  const isTreasurerOrPresident = storage.canEditFinancials(user?.role);
  const isPresident = storage.authState.isPresident;
  const isLeadership =
    isTreasurerOrPresident ||
    storage.authState.isGeneralSecretary ||
    user?.role === 'GENERAL_SECRETARY';

  // Running Month Subscription Progress (including advance payments for running month)
  const MONTHS_BN = [
    'জানুয়ারি',
    'ফেব্রুয়ারি',
    'মার্চ',
    'এপ্রিল',
    'মে',
    'জুন',
    'জুলাই',
    'আগস্ট',
    'সেপ্টেম্বর',
    'অক্টোবর',
    'নভেম্বর',
    'ডিসেম্বর',
  ];
  const nowDate = new Date();
  const runningMonth = nowDate.getMonth() + 1;
  const runningYear = nowDate.getFullYear();
  const runningMonthNameBn = MONTHS_BN[runningMonth - 1] || '';

  const activeRunningPaidSubs = storage.getMonthlySubscriptions().filter(
    (s) =>
      s &&
      !(s as any).isDeleted &&
      Number(s.year) === runningYear &&
      Number(s.month) === runningMonth &&
      (s.isPaid || (Number(s.paidAmount) || 0) >= (Number(s.amount) || 200)) &&
      (Number(s.paidAmount ?? s.amount) || 0) > 0
  );

  const paidRunningMemberIds = new Set(activeRunningPaidSubs.map((s) => s.memberCentralId));
  const advanceRunningMemberIds = new Set(
    activeRunningPaidSubs
      .filter((s) => {
        if (!s.paymentDate) return false;
        const parts = s.paymentDate.split('-');
        if (parts.length < 2) return false;
        const py = Number(parts[0]);
        const pm = Number(parts[1]);
        return Number.isFinite(py) && Number.isFinite(pm) && (py < runningYear || (py === runningYear && pm < runningMonth));
      })
      .map((s) => s.memberCentralId)
  );

  const runningMonthPaidCount = members.filter((m) => paidRunningMemberIds.has(m.centralId)).length;
  const runningMonthAdvanceCount = members.filter((m) => advanceRunningMemberIds.has(m.centralId)).length;
  const runningMonthDueCount = Math.max(0, members.length - runningMonthPaidCount);
  const runningMonthProgressPercent = Math.min(
    100,
    Math.round((runningMonthPaidCount / (members.length || 1)) * 100)
  );
  const didUserPayRunningMonth = Boolean(userCentralId && paidRunningMemberIds.has(userCentralId));
  const isUserRunningAdvance = Boolean(userCentralId && advanceRunningMemberIds.has(userCentralId));

  container.innerHTML = `
    <!-- 1. Notice Announcement Bar / Ticker -->
    <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-sm">
      <div class="flex items-center gap-2.5 overflow-hidden">
        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-700 text-white text-xs font-bold shrink-0">
          <span class="material-symbols-outlined text-sm">campaign</span>
          সাংগঠনিক বিজ্ঞপ্তি
        </span>
        <p class="text-xs sm:text-sm text-emerald-950 font-medium truncate">
          ${notices.length > 0 ? notices[0].title : 'বাংলাদেশ ডেন্টাল পরিষদ (বিডিপি) নওগাঁ জেলা শাখার অভ্যন্তরীণ পোর্টাল সক্রিয়।'}
        </p>
      </div>
      <button id="view-notices-btn" class="text-xs font-bold text-emerald-800 hover:text-emerald-950 hover:underline shrink-0 flex items-center gap-1">
        সকল বিজ্ঞপ্তি দেখুন <span class="material-symbols-outlined text-sm">arrow_forward</span>
      </button>
    </div>

    <!-- Administrative Action Alerts for President & Treasurer -->
    ${
      isPresident && pendingUsersCount > 0
        ? `
      <div class="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
        <div class="flex items-center gap-3">
          <span class="material-symbols-outlined text-amber-700 text-2xl shrink-0">pending_actions</span>
          <div>
            <h4 class="font-bold text-sm text-amber-900">${pendingUsersCount} টি সদস্য রেজিস্ট্রেশন আবেদন অপেক্ষমাণ রয়েছে</h4>
            <p class="text-xs text-amber-800 mt-0.5">সেন্ট্রাল আইডি লিংক এবং মেম্বার অনুমোদন সম্পন্ন করতে ইউজার ম্যানেজমেন্টে যান।</p>
          </div>
        </div>
        <button id="goto-users-btn" class="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-emerald-950 font-bold text-xs shrink-0 shadow-sm">
          আবেদনসমূহ দেখুন
        </button>
      </div>
    `
        : ''
    }

    ${
      isTreasurerOrPresident && pendingTxnsCount > 0
        ? `
      <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
        <div class="flex items-center gap-3">
          <span class="material-symbols-outlined text-emerald-700 text-2xl shrink-0">hourglass_top</span>
          <div>
            <h4 class="font-bold text-sm text-emerald-900">${pendingTxnsCount} টি আর্থিক লেনদেন অনুমোদনের অপেক্ষায়</h4>
            <p class="text-xs text-emerald-800 mt-0.5">সদস্যদের জমাকৃত রসিদ যাচাইপূর্বক লেজারে অন্তুর্ভুক্ত করুন।</p>
          </div>
        </div>
        <button id="goto-finance-approvals-btn" class="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shrink-0 shadow-sm">
          লেনদেন অনুমোদন করুন
        </button>
      </div>
    `
        : ''
    }

    <!-- 2. Authenticated Member Welcome Hero -->
    <div class="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 text-slate-800 relative overflow-hidden">
      <div class="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-800 via-emerald-600 to-emerald-900"></div>

      <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div class="flex items-start sm:items-center gap-4 sm:gap-6">
          <div class="h-20 w-20 sm:h-24 sm:w-24 shrink-0 bg-white rounded-xl p-1.5 border border-slate-200 shadow-sm flex items-center justify-center">
            <img 
              src="${BDP_OFFICIAL_LOGO_PATH}" 
              alt="বাংলাদেশ ডেন্টাল পরিষদ (BDP) লোগো" 
              class="h-full w-full object-contain" 
              style="object-fit: contain;" 
            />
          </div>

          <div class="space-y-1">
            <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
              <span class="material-symbols-outlined text-sm text-emerald-700">verified</span>
              রাষ্ট্রীয় চিকিৎসা অনুষদ অনুমোদিত ডিপ্লোমা পেশাজীবী
            </div>
            <h1 class="text-2xl sm:text-3xl font-extrabold text-emerald-950 tracking-tight leading-tight">
              বাংলাদেশ ডেন্টাল পরিষদ (BDP)
            </h1>
            <p class="text-base sm:text-lg text-emerald-800 font-bold">
              নওগাঁ জেলা শাখা • সদস্য পোর্টাল
            </p>
          </div>
        </div>

        <!-- Member Mini Profile Box -->
        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 w-full md:w-auto min-w-[260px] flex items-center gap-3">
          <img src="${getMemberAvatarUrl(user)}" alt="Avatar" class="w-12 h-12 rounded-full object-cover ring-2 ring-emerald-600 bg-white shrink-0" />
          <div class="overflow-hidden">
            <p class="text-xs text-slate-500 font-medium">লগইন প্রোফাইল:</p>
            <h3 class="font-bold text-sm text-slate-900 truncate">${user?.nameBn || 'সম্মানিত সদস্য'}</h3>
            <p class="text-xs text-emerald-800 font-semibold truncate">${user?.committeePosition || 'সাধারণ সদস্য'}</p>
            <span class="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-mono text-[10px] font-bold mt-0.5">
              ${user?.centralId || 'ID PENDING'}
            </span>
          </div>
        </div>
      </div>

      <!-- Android App Download Bar -->
      <div class="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 text-xs text-slate-700">
          <span class="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-lg">android</span>
          </span>
          <span>
            <strong class="text-slate-900">BDP নওগাঁ অফিসিয়াল Android অ্যাপ:</strong> মোবাইলে সরাসরি ব্যবহারের জন্য অ্যাপ ডাউনলোড করুন।
          </span>
        </div>
        <a
          href="${ANDROID_APP_DOWNLOAD_URL}"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm transition-colors shrink-0"
        >
          <span class="material-symbols-outlined text-base text-amber-300">download</span>
          <span>Android App ডাউনলোড</span>
        </a>
      </div>
    </div>

    <!-- 3. Core Financial Transparency Cards: Branch Fund & Central Resolution Fee -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      
      <!-- Card A: Naogaon District Branch Fund (সম্পূর্ণ আলাদা জেলা তহবিল) -->
      <div class="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <div class="flex items-center gap-2">
            <div class="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-900 flex items-center justify-center font-bold">
              <span class="material-symbols-outlined text-lg">account_balance_wallet</span>
            </div>
            <div>
              <h3 class="font-bold text-base text-slate-900">নওগাঁ জেলা শাখা তহবিল</h3>
              <p class="text-[11px] text-slate-500">মাসিক চাঁদা ও স্থানীয় আয়-ব্যয়ের সংরক্ষিত হিসাব</p>
            </div>
          </div>
          <span class="px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 text-xs font-bold font-mono">
            DISTRICT FUND
          </span>
        </div>

        <div class="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
          <div>
            <span class="text-xs text-emerald-900 font-semibold block">বর্তমান শাখা ফান্ড ব্যালেন্স:</span>
            <span class="text-3xl font-extrabold text-emerald-950 font-mono">৳ ${branchFund.currentBalance.toLocaleString()}</span>
          </div>
          <button id="view-branch-fund-btn" class="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm transition-colors duration-150 flex items-center gap-1">
            <span>লেজার দেখুন</span>
            <span class="material-symbols-outlined text-xs">arrow_forward</span>
          </button>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
            <span class="text-slate-500 text-[10px] block">প্রারম্ভিক স্থিতি:</span>
            <span class="font-bold text-slate-800 font-mono">৳ ${branchFund.openingBalance.toLocaleString()}</span>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
            <span class="text-slate-500 text-[10px] block">সদস্য চাঁদা আদায়:</span>
            <span class="font-bold text-emerald-700 font-mono">৳ ${branchFund.subscriptionIncome.toLocaleString()}</span>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
            <span class="text-slate-500 text-[10px] block">অন্যান্য আয়:</span>
            <span class="font-bold text-emerald-700 font-mono">৳ ${branchFund.otherIncome.toLocaleString()}</span>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
            <span class="text-slate-500 text-[10px] block">মোট শাখা ব্যয়:</span>
            <span class="font-bold text-rose-700 font-mono">৳ ${branchFund.totalExpenses.toLocaleString()}</span>
          </div>
        </div>
      </div>

      <!-- Card B: Central Resolution Fee (নির্দিষ্ট ২০,০০০ টাকা ফিক্সড) -->
      <div class="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <div class="flex items-center gap-2">
            <div class="w-9 h-9 rounded-xl bg-blue-100 text-blue-900 flex items-center justify-center font-bold">
              <span class="material-symbols-outlined text-lg">policy</span>
            </div>
            <div>
              <h3 class="font-bold text-base text-slate-900">কেন্দ্রীয় রেজুলেশন ফি</h3>
              <p class="text-[11px] text-slate-500">নির্দিষ্ট ২০,০০০/- টাকা (কেন্দ্রীয় সিদ্ধান্ত অনুযায়ী)</p>
            </div>
          </div>
          <span class="px-2.5 py-1 rounded bg-blue-100 text-blue-900 text-xs font-bold font-mono">
            FIXED 20,000 BDT
          </span>
        </div>

        <div class="p-4 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center justify-between">
          <div>
            <span class="text-xs text-blue-900 font-semibold block">আপনার ব্যক্তিগত রেজুলেশন ফি:</span>
            <div class="flex items-baseline gap-2 mt-0.5">
              <span class="text-2xl font-extrabold text-blue-950 font-mono">৳ ${userResolutionPaid.toLocaleString()}</span>
              <span class="text-xs text-slate-500 font-mono font-medium">(পরিশোধিত)</span>
            </div>
          </div>
          <div class="text-right">
            <span class="text-xs text-amber-900 font-semibold block">বকেয়া ফি:</span>
            <span class="text-xl font-extrabold ${userResolutionDue > 0 ? 'text-amber-700' : 'text-emerald-700'} font-mono">
              ৳ ${userResolutionDue.toLocaleString()}
            </span>
          </div>
        </div>

        <div class="space-y-1.5 pt-1">
          <div class="flex justify-between text-xs font-medium text-slate-600">
            <span>জেলা শাখার মোট আদায় অগ্রগতি (${totalResolutionCollected.toLocaleString()} / ${(totalResolutionTarget).toLocaleString()} ৳):</span>
            <span class="font-bold text-blue-950 font-mono">${resolutionProgressPercent}%</span>
          </div>
          <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
            <div class="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full" style="width: ${resolutionProgressPercent}%;"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- 3.5 Running Month Subscription Transparency Banner -->
    <div class="rounded-2xl bg-white border border-emerald-200 shadow-sm p-5 space-y-3">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div class="space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-xs font-bold">
              <span class="material-symbols-outlined text-sm text-emerald-700">calendar_month</span>
              চলতি মাস: ${runningMonthNameBn} ${runningYear}
            </span>
            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold ${
              isUserRunningAdvance
                ? 'bg-blue-100 text-blue-900 border border-blue-200'
                : didUserPayRunningMonth
                ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                : 'bg-amber-100 text-amber-900 border border-amber-200'
            }">
              ${
                isUserRunningAdvance
                  ? 'আপনার চলতি মাস: অগ্রিম পরিশোধিত ✓'
                  : didUserPayRunningMonth
                  ? 'আপনার চলতি মাস: পরিশোধিত ✓'
                  : 'আপনার চলতি মাস: বকেয়া'
              }
            </span>
          </div>
          <h3 class="font-bold text-base text-slate-900">
            চলতি মাসের চাঁদা আদায় অগ্রগতি: <span class="text-emerald-800 font-extrabold">${runningMonthPaidCount} / ${members.length} জন</span> পরিশোধ করেছেন${
              runningMonthAdvanceCount > 0 ? ` <span class="text-xs font-semibold text-blue-800">(অগ্রিম ${runningMonthAdvanceCount} জনসহ)</span>` : ''
            }
          </h3>
          <p class="text-xs text-slate-500">
            বাকি রয়েছেন ${runningMonthDueCount} জন সদস্য • সকল অনুমোদিত সদস্য চলতি মাসের আদায় তালিকা দেখতে ও প্রিন্ট করতে পারবেন।
          </p>
        </div>

        <button id="view-running-month-btn" class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm transition-colors shrink-0">
          <span class="material-symbols-outlined text-base">print</span>
          <span>${isLeadership ? 'মাসিক ও ফাইনাল শিট / প্রিন্ট' : 'চলতি মাসের তালিকা ও প্রিন্ট দেখুন'}</span>
        </button>
      </div>

      <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
        <div class="h-full bg-gradient-to-r from-emerald-600 to-teal-600 rounded-full" style="width: ${runningMonthProgressPercent}%;"></div>
      </div>
    </div>

    <!-- 4. Monthly Subscription Overview & Member Quick Actions -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      
      <!-- Monthly Subscription (২০০ টাকা) Card -->
      <div class="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-600">মাসিক চাঁদা হিসাব</span>
          <span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">২০০৳ / মাস</span>
        </div>
        <div>
          <span class="text-xs text-slate-500 block">পরিশোধিত মাস:</span>
          <span class="text-2xl font-extrabold text-emerald-800 font-mono">${memberSubscriptionStats.totalPaidMonths} মাস</span>
          <span class="text-xs text-slate-500 font-mono"> (৳ ${memberSubscriptionStats.totalPaidAmount.toLocaleString()})</span>
        </div>
        <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
          <span class="text-slate-600">বকেয়া মাস:</span>
          <span class="font-bold ${memberSubscriptionStats.totalDueMonths > 0 ? 'text-amber-700' : 'text-emerald-700'} font-mono">
            ${memberSubscriptionStats.totalDueMonths} মাস (৳ ${memberSubscriptionStats.totalDueAmount.toLocaleString()})
          </span>
        </div>
      </div>

      <!-- Quick Action Cards (2 Columns) -->
      <div class="md:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button id="qa-members-btn" class="p-4 rounded-xl bg-white border border-slate-200 hover:border-emerald-600 hover:shadow-md transition-colors duration-150 flex flex-col items-center justify-center text-center space-y-2 group shadow-sm">
          <div class="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center group-hover:bg-emerald-800 group-hover:text-white transition-colors duration-150">
            <span class="material-symbols-outlined text-xl">groups</span>
          </div>
          <span class="text-xs font-bold text-slate-800">সদস্য ডিরেক্টরি</span>
          <span class="text-[10px] text-slate-500">${members.length} জন সদস্য</span>
        </button>

        <button id="qa-finance-btn" class="p-4 rounded-xl bg-white border border-slate-200 hover:border-emerald-600 hover:shadow-md transition-colors duration-150 flex flex-col items-center justify-center text-center space-y-2 group shadow-sm">
          <div class="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center group-hover:bg-emerald-800 group-hover:text-white transition-colors duration-150">
            <span class="material-symbols-outlined text-xl">payments</span>
          </div>
          <span class="text-xs font-bold text-slate-800">লেজার ও চাঁদা</span>
          <span class="text-[10px] text-slate-500">স্বচ্ছ হিসাব</span>
        </button>

        <button id="qa-idcard-btn" class="p-4 rounded-xl bg-white border border-slate-200 hover:border-emerald-600 hover:shadow-md transition-colors duration-150 flex flex-col items-center justify-center text-center space-y-2 group shadow-sm">
          <div class="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center group-hover:bg-emerald-800 group-hover:text-white transition-colors duration-150">
            <span class="material-symbols-outlined text-xl">badge</span>
          </div>
          <span class="text-xs font-bold text-slate-800">ডিজিটাল আইডি</span>
          <span class="text-[10px] text-slate-500">অনলাইন কার্ড</span>
        </button>

        <button id="qa-notices-btn" class="p-4 rounded-xl bg-white border border-slate-200 hover:border-emerald-600 hover:shadow-md transition-colors duration-150 flex flex-col items-center justify-center text-center space-y-2 group shadow-sm">
          <div class="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center group-hover:bg-emerald-800 group-hover:text-white transition-colors duration-150">
            <span class="material-symbols-outlined text-xl">description</span>
          </div>
          <span class="text-xs font-bold text-slate-800">বিজ্ঞপ্তি ও দলিল</span>
          <span class="text-[10px] text-slate-500">রেজুলেশন স্ক্যান</span>
        </button>
      </div>
    </div>
  `;

  // Attach event listeners
  container.querySelector('#view-notices-btn')?.addEventListener('click', () => onNavigate('notices'));
  container.querySelector('#view-branch-fund-btn')?.addEventListener('click', () => onNavigate('finance'));
  container.querySelector('#view-running-month-btn')?.addEventListener('click', () => {
    try {
      sessionStorage.setItem('bdp_finance_initial_tab', 'MONTHLY');
    } catch {}
    onNavigate('finance');
  });
  container.querySelector('#goto-users-btn')?.addEventListener('click', () => onNavigate('users'));
  container.querySelector('#goto-finance-approvals-btn')?.addEventListener('click', () => onNavigate('finance'));
  container.querySelector('#qa-members-btn')?.addEventListener('click', () => onNavigate('members'));
  container.querySelector('#qa-finance-btn')?.addEventListener('click', () => onNavigate('finance'));
  container.querySelector('#qa-idcard-btn')?.addEventListener('click', () => onNavigate('idcard'));
  container.querySelector('#qa-notices-btn')?.addEventListener('click', () => onNavigate('notices'));

  return container;
}
