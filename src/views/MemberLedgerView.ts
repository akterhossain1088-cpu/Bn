import { storage } from '../utils/storage.ts';
import { BDP_OFFICIAL_LOGO_PATH } from '../assets/logo.ts';
import { getMemberAvatarUrl } from '../assets/avatar.ts';
import { renderLoginModal } from './Header.ts';

export function renderMemberLedgerView(onNavigate?: (tab: string) => void): HTMLElement {
  const container = document.createElement('div');
  container.className = 'w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto text-slate-800';

  const user = storage.getCurrentUser();
  const authState = storage.authState;

  // Case 1: Unauthenticated
  if (!authState.firebaseUser || !user) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center max-w-xl mx-auto space-y-4 shadow-sm">
        <div class="w-16 h-16 rounded-full bg-emerald-50 text-emerald-800 flex items-center justify-center mx-auto">
          <span class="material-symbols-outlined text-3xl">account_balance_wallet</span>
        </div>
        <div class="space-y-1">
          <h2 class="text-xl font-bold text-slate-900">আমার আর্থিক লেজার (Member Ledger)</h2>
          <p class="text-xs text-slate-600 leading-relaxed">
            আপনার নিজস্ব আর্থিক হিসাব, কেন্দ্রীয় রেজুলেশন ফি এবং মাসিক চাঁদার বিবরণ দেখতে অনুগ্রহ করে অনুমোদিত সদস্য একাউন্টে লগইন করুন।
          </p>
        </div>
        <button id="ledger-login-btn" class="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow inline-flex items-center gap-2 transition-all">
          <span class="material-symbols-outlined text-base">login</span>
          <span>লগইন করুন</span>
        </button>
      </div>
    `;
    container.querySelector('#ledger-login-btn')?.addEventListener('click', () => {
      renderLoginModal();
    });
    return container;
  }

  // Case 2: Pending Approval
  if (authState.isPendingApproval) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl border border-amber-300 p-8 sm:p-12 text-center max-w-xl mx-auto space-y-4 shadow-sm">
        <div class="w-16 h-16 rounded-full bg-amber-50 text-amber-800 flex items-center justify-center mx-auto">
          <span class="material-symbols-outlined text-3xl">hourglass_top</span>
        </div>
        <div class="space-y-1">
          <h2 class="text-xl font-bold text-slate-900">অ্যাকাউন্ট অনুমোদনের অপেক্ষায়</h2>
          <p class="text-xs text-slate-600 leading-relaxed">
            আপনার অ্যাকাউন্টটি বর্তমানে সভাপতি কর্তৃক যাচাই ও অনুমোদনের অপেক্ষায় রয়েছে। অনুমোদন সম্পন্ন হওয়ার পর আপনার সদস্য লেজার সক্রিয় হবে।
          </p>
        </div>
        <div class="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-950 text-left space-y-1">
          <p class="font-bold">জরুরি যোগাযোগের জন্য:</p>
          <p>সভাপতি: <strong>মোঃ আকতার হোসেন</strong> (০১৭৩৭-১০২৬০৯)</p>
        </div>
      </div>
    `;
    return container;
  }

  // Case 3: Approved Member
  const memberCentralId = user.centralId;
  const transactions = storage.getTransactions().filter((t) => t.memberCentralId === memberCentralId);
  const monthlySubscriptions = storage.getMonthlySubscriptions(memberCentralId);

  // Financial Calculations
  const assignedFee = user.assignedResolutionFee ?? 20000;
  const paidFee = user.paidResolutionFee || 0;
  const dueFee = user.dueResolutionFee ?? Math.max(0, assignedFee - paidFee);

  const totalMonthlyPaid = monthlySubscriptions
    .filter((s) => s.isPaid)
    .reduce((acc, curr) => acc + (curr.paidAmount || curr.amount || 0), 0);

  const totalMonthlyDue = monthlySubscriptions
    .filter((s) => !s.isPaid)
    .reduce((acc, curr) => acc + (curr.amount || 200), 0);

  const totalOverallPaid = paidFee + totalMonthlyPaid;
  const totalOverallDue = dueFee + totalMonthlyDue;

  container.innerHTML = `
    <!-- Top Action / Print Bar -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4 print:hidden">
      <div>
        <h2 class="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <span class="material-symbols-outlined text-emerald-700">account_balance_wallet</span>
          আমার ব্যক্তিগত আর্থিক লেজার (My Financial Ledger)
        </h2>
        <p class="text-xs text-slate-600 mt-0.5">
          বাংলাদেশ ডেন্টাল পরিষদ (BDP), নওগাঁ জেলা শাখা • কেন্দ্রীয় রেজুলেশন ফি ও মাসিক চাঁদার পূর্ণাঙ্গ হিসাব
        </p>
      </div>

      <div class="flex items-center gap-2">
        <button id="print-ledger-btn" class="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold text-xs shadow-sm transition-all">
          <span class="material-symbols-outlined text-base text-emerald-700">print</span>
          <span>বিবরণী প্রিন্ট করুন</span>
        </button>
      </div>
    </div>

    <!-- Official Printable Institutional Header -->
    <div class="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
      <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div class="flex items-center gap-4">
          <div class="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white p-1 border border-emerald-200 shadow-sm shrink-0 flex items-center justify-center">
            <img src="${getMemberAvatarUrl(user)}" alt="${user.nameBn}" class="h-full w-full object-cover rounded-xl" />
          </div>
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-lg sm:text-xl font-bold text-slate-900">${user.nameBn}</h3>
              <span class="px-2 py-0.5 rounded font-bold text-xs bg-emerald-100 text-emerald-900 font-mono">
                ${user.centralId}
              </span>
              <span class="px-2 py-0.5 rounded font-bold text-xs bg-amber-100 text-amber-900">
                ${user.committeePosition}
              </span>
            </div>
            <p class="text-xs text-slate-600">
              ${user.qualification} • ${user.affiliation}
            </p>
            <p class="text-xs text-slate-500 font-mono">
              মোবাইল: <strong class="text-slate-800">${user.mobile}</strong>
              ${user.chamberAddress ? ` • চেম্বার: ${user.chamberAddress}` : ''}
            </p>
          </div>
        </div>

        <div class="text-right sm:text-right w-full sm:w-auto">
          <div class="inline-block p-3 rounded-xl bg-slate-50 border border-slate-200 text-left sm:text-right space-y-1">
            <p class="text-[11px] text-slate-500">রেজুলেশন ফি যাচাই অবস্থা:</p>
            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
              user.paymentVerificationStatus === 'VERIFIED'
                ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                : user.paymentVerificationStatus === 'PENDING'
                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                : 'bg-slate-100 text-slate-700 border border-slate-300'
            }">
              <span class="material-symbols-outlined text-sm">
                ${
                  user.paymentVerificationStatus === 'VERIFIED'
                    ? 'verified'
                    : user.paymentVerificationStatus === 'PENDING'
                    ? 'hourglass_empty'
                    : 'help_outline'
                }
              </span>
              <span>
                ${
                  user.paymentVerificationStatus === 'VERIFIED'
                    ? 'যাচাইকৃত (VERIFIED)'
                    : user.paymentVerificationStatus === 'PENDING'
                    ? 'যাচাই প্রক্রিয়াধীন (PENDING)'
                    : 'কোনো রেকর্ড নেই (NO_RECORD)'
                }
              </span>
            </span>
          </div>
        </div>
      </div>

      <!-- Financial Metric Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div class="p-4 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 space-y-1">
          <p class="text-[11px] font-bold text-emerald-800 uppercase tracking-wide">নির্ধারিত রেজুলেশন ফি</p>
          <p class="text-xl sm:text-2xl font-extrabold text-emerald-950 font-mono">৳ ${assignedFee.toLocaleString('bn-BD')}</p>
          <p class="text-[10px] text-emerald-700">কেন্দ্রীয় কার্যনির্বাহী রেজুলেশন</p>
        </div>

        <div class="p-4 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 space-y-1">
          <p class="text-[11px] font-bold text-blue-800 uppercase tracking-wide">পরিশোধিত রেজুলেশন ফি</p>
          <p class="text-xl sm:text-2xl font-extrabold text-blue-950 font-mono">৳ ${paidFee.toLocaleString('bn-BD')}</p>
          <p class="text-[10px] text-blue-700">যাচাইকৃত পরিশোধ</p>
        </div>

        <div class="p-4 rounded-xl bg-gradient-to-br from-rose-50 to-orange-50 border border-rose-200 space-y-1">
          <p class="text-[11px] font-bold text-rose-800 uppercase tracking-wide">বকেয়া রেজুলেশন ফি</p>
          <p class="text-xl sm:text-2xl font-extrabold text-rose-950 font-mono">৳ ${dueFee.toLocaleString('bn-BD')}</p>
          <p class="text-[10px] text-rose-700">${dueFee === 0 ? 'সম্পূর্ণ পরিশোধিত ✓' : 'পরিশোধযোগ্য বকেয়া'}</p>
        </div>

        <div class="p-4 rounded-xl bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-200 space-y-1">
          <p class="text-[11px] font-bold text-amber-800 uppercase tracking-wide">মাসিক চাঁদা পরিশোধিত</p>
          <p class="text-xl sm:text-2xl font-extrabold text-amber-950 font-mono">৳ ${totalMonthlyPaid.toLocaleString('bn-BD')}</p>
          <p class="text-[10px] text-amber-700">২০০ টাকা/মাস হারে জমা</p>
        </div>
      </div>
    </div>

    <!-- Section A: Central Resolution Fee Ledger Details -->
    <div class="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
      <div class="border-b border-slate-100 pb-3 flex items-center justify-between">
        <h3 class="font-bold text-base text-slate-900 flex items-center gap-2">
          <span class="material-symbols-outlined text-emerald-700">gavel</span>
          কেন্দ্রীয় রেজুলেশন ফি বিবরণী (২০,০০০ টাকা নির্দিষ্ট)
        </h3>
        <span class="text-xs text-slate-500 font-mono">RESOLUTION_CODE: BDP-CEN-RES-20K</span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <p class="font-bold text-slate-700">রেজুলেশন ফি পলিসি:</p>
          <p class="text-slate-600 leading-relaxed text-[11px]">
            বাংলাদেশ ডেন্টাল পরিষদ কেন্দ্রীয় সংসদের সর্বসম্মত সিদ্ধান্ত অনুযায়ী প্রতিটি সদস্যের জন্য এককালীন ২০,০০০/- (বিশ হাজার) টাকা রেজুলেশন ফি বাধ্যতামূলকভাবে প্রযোজ্য।
          </p>
        </div>

        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 font-mono">
          <div class="flex justify-between text-slate-600">
            <span>নির্ধারিত পরিমাণ:</span>
            <strong class="text-slate-900">৳ ${assignedFee.toLocaleString('bn-BD')}</strong>
          </div>
          <div class="flex justify-between text-emerald-800">
            <span>পরিশোধিত জমা:</span>
            <strong>৳ ${paidFee.toLocaleString('bn-BD')}</strong>
          </div>
          <div class="flex justify-between text-rose-800 border-t border-slate-200 pt-1">
            <span>বর্তমান বকেয়া:</span>
            <strong>৳ ${dueFee.toLocaleString('bn-BD')}</strong>
          </div>
        </div>

        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <p class="font-bold text-slate-700">প্রাতিষ্ঠানিক রেকর্ড স্ট্যাটাস:</p>
          <div class="flex items-center gap-2">
            <span class="w-3 h-3 rounded-full ${paidFee >= assignedFee ? 'bg-emerald-600' : paidFee > 0 ? 'bg-amber-500' : 'bg-slate-400'}"></span>
            <span class="font-bold ${paidFee >= assignedFee ? 'text-emerald-800' : paidFee > 0 ? 'text-amber-800' : 'text-slate-600'}">
              ${paidFee >= assignedFee ? 'পরিশোধ সম্পন্ন ও কেন্দ্রীয় রেজিস্ট্রিভুক্ত' : paidFee > 0 ? 'আংশিক পরিশোধিত' : 'পরিশোধ অপরিশোধিত'}
            </span>
          </div>
          <p class="text-[11px] text-slate-500">যাচাইকরণ কর্তৃপক্ষ: সভাপতি / অর্থ সম্পাদক, নওগাঁ জেলা শাখা</p>
        </div>
      </div>
    </div>

    <!-- Section B: Monthly Subscriptions Record -->
    <div class="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
      <div class="border-b border-slate-100 pb-3 flex items-center justify-between">
        <div>
          <h3 class="font-bold text-base text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">calendar_month</span>
            মাসিক চাঁদার হিসাব বিবরণী (২০০ টাকা / মাস)
          </h3>
          <p class="text-xs text-slate-500 mt-0.5">মাসভিত্তিক নিয়মিত সাংগঠনিক চাঁদা পরিশোধের হালনাগাদ রেকর্ড</p>
        </div>
        <span class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-xs border border-emerald-200">
          মোট পরিশোধিত: ৳ ${totalMonthlyPaid.toLocaleString('bn-BD')}
        </span>
      </div>

      ${
        monthlySubscriptions.length === 0
          ? `
        <div class="p-8 text-center text-slate-500 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
          বর্তমানে কোনো মাসিক চাঁদার পৃথক রেকর্ড এন্ট্রি করা নেই। অর্থ সম্পাদক কর্তৃক চাঁদা প্রাপ্তি রেকর্ড হলে এখানে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।
        </div>
      `
          : `
        <div class="overflow-x-auto rounded-xl border border-slate-200">
          <table class="w-full text-left text-xs text-slate-700">
            <thead class="bg-slate-100 text-slate-800 font-bold border-b border-slate-200 text-[11px]">
              <tr>
                <th class="p-3">বছর</th>
                <th class="p-3">মাস</th>
                <th class="p-3">ধার্যকৃত চাঁদা</th>
                <th class="p-3">পরিশোধের অবস্থা</th>
                <th class="p-3">জমার তারিখ</th>
                <th class="p-3">রসিদ / রেফারেন্স</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${monthlySubscriptions
                .map(
                  (sub) => `
                <tr class="hover:bg-slate-50/80 transition-colors">
                  <td class="p-3 font-mono font-bold">${sub.year}</td>
                  <td class="p-3 font-semibold text-slate-900">${sub.monthNameBn || `মাস ${sub.month}`}</td>
                  <td class="p-3 font-mono">৳ ${(sub.amount || 200).toLocaleString('bn-BD')}</td>
                  <td class="p-3">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                      sub.isPaid
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : 'bg-rose-100 text-rose-900 border border-rose-300'
                    }">
                      ${sub.isPaid ? 'পরিশোধিত' : 'বকেয়া'}
                    </span>
                  </td>
                  <td class="p-3 text-slate-500 font-mono text-[11px]">${sub.paymentDate || '—'}</td>
                  <td class="p-3 font-mono text-slate-600 text-[11px]">${sub.receiptRef || 'OFFICIAL_ENTRY'}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </div>

    <!-- Section C: Official Verified Transactions -->
    <div class="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
      <div class="border-b border-slate-100 pb-3 flex items-center justify-between">
        <div>
          <h3 class="font-bold text-base text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">receipt_long</span>
            আমার অফিসিয়াল ভেরিফাইড লেনদেনের ইতিহাস (Verified Transactions)
          </h3>
          <p class="text-xs text-slate-500 mt-0.5">শাখা অর্থ সম্পাদক বা সভাপতি কর্তৃক নিশ্চিতকৃত সকল আর্থিক লেনদেন</p>
        </div>
        <span class="text-xs text-slate-500 font-bold">
          মোট লেনদেন: ${transactions.length} টি
        </span>
      </div>

      ${
        transactions.length === 0
          ? `
        <div class="p-8 text-center text-slate-500 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
          আপনার নামে এখনো কোনো অফিসিয়াল ট্রানজ্যাকশন এন্ট্রি করা হয়নি।
        </div>
      `
          : `
        <div class="overflow-x-auto rounded-xl border border-slate-200">
          <table class="w-full text-left text-xs text-slate-700">
            <thead class="bg-slate-100 text-slate-800 font-bold border-b border-slate-200 text-[11px]">
              <tr>
                <th class="p-3">ট্রানজ্যাকশন আইডি</th>
                <th class="p-3">তারিখ</th>
                <th class="p-3">লেনদেনের খাত</th>
                <th class="p-3">পরিশোধ মাধ্যম</th>
                <th class="p-3">পরিমাণ</th>
                <th class="p-3">স্ট্যাটাস</th>
                <th class="p-3">নিশ্চিতকারী কর্মকর্তা</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 font-mono">
              ${transactions
                .map(
                  (tx) => `
                <tr class="hover:bg-slate-50/80 transition-colors">
                  <td class="p-3 font-bold text-slate-900">${tx.id}</td>
                  <td class="p-3 text-slate-600">${tx.date}</td>
                  <td class="p-3 font-sans font-semibold text-slate-800">
                    ${
                      tx.type === 'RESOLUTION_FEE'
                        ? 'রেজুলেশন ফি'
                        : tx.type === 'MONTHLY_SUBSCRIPTION'
                        ? 'মাসিক চাঁদা'
                        : tx.type === 'DONATION'
                        ? 'সাংগঠনিক অনুদান'
                        : 'বিশেষ তহবিল'
                    }
                  </td>
                  <td class="p-3 font-bold text-slate-700">${tx.paymentMethod}</td>
                  <td class="p-3 font-bold text-emerald-800">৳ ${tx.amount.toLocaleString('bn-BD')}</td>
                  <td class="p-3">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                      tx.status === 'CONFIRMED'
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : tx.status === 'PENDING_CONFIRMATION'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-rose-100 text-rose-900 border border-rose-300'
                    }">
                      ${
                        tx.status === 'CONFIRMED'
                          ? 'নিশ্চিতকৃত (CONFIRMED)'
                          : tx.status === 'PENDING_CONFIRMATION'
                          ? 'যাচাই প্রক্রিয়াধীন'
                          : 'বাতিল'
                      }
                    </span>
                  </td>
                  <td class="p-3 font-sans text-slate-600 text-[11px]">${tx.confirmedBy || 'শাখা কোষাধ্যক্ষ'}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </div>

    <!-- Official Seal & Authenticity Footer for Print -->
    <div class="pt-6 border-t border-slate-200 hidden print:block text-xs text-slate-600 space-y-12">
      <div class="flex justify-between items-end pt-12">
        <div class="text-center space-y-1">
          <div class="border-t border-slate-400 w-48 mx-auto"></div>
          <p class="font-bold text-slate-800">সদস্যের স্বাক্ষর</p>
          <p class="text-[10px] text-slate-500">${user.nameBn}</p>
        </div>

        <div class="text-center space-y-1">
          <div class="border-t border-slate-400 w-48 mx-auto"></div>
          <p class="font-bold text-slate-800">অর্থ সম্পাদক / কোষাধ্যক্ষ</p>
          <p class="text-[10px] text-slate-500">নওগাঁ জেলা শাখা</p>
        </div>

        <div class="text-center space-y-1">
          <div class="border-t border-slate-400 w-48 mx-auto"></div>
          <p class="font-bold text-slate-800">সভাপতি</p>
          <p class="text-[10px] text-slate-500">বাংলাদেশ ডেন্টাল পরিষদ, নওগাঁ জেলা শাখা</p>
        </div>
      </div>
      <p class="text-center text-[10px] text-slate-400">
        এই বিবরণীটি বাংলাদেশ ডেন্টাল পরিষদ (BDP) নওগাঁ জেলা শাখার ক্লাউড ডাটাবেস হতে সংগৃহীত এবং সাংগঠনিকভাবে সংরক্ষিত।
      </p>
    </div>
  `;

  // Attach Print Handler
  container.querySelector('#print-ledger-btn')?.addEventListener('click', () => {
    window.print();
  });

  return container;
}
