import storage from '../utils/storage.ts';

export class FinancialDashboardView {
  public render(container: HTMLElement) {
    const committee = storage.getCommittee();
    const transactions = storage.getTransactions();

    const totalAssignedResolution = committee.reduce((acc, m) => acc + (m.assignedResolutionFee || 0), 0);
    const totalPaidResolution = committee.reduce((acc, m) => acc + (m.paidResolutionFee || 0), 0);
    const totalDueResolution = committee.reduce((acc, m) => acc + (m.dueResolutionFee || 0), 0);

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Header -->
        <div class="bg-gradient-to-r from-emerald-900 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-700/60 text-emerald-200 border border-emerald-500/30 mb-2">
            <i class="fa-solid fa-scale-balanced"></i> আর্থিক স্বচ্ছতা ও রেজুলেশন ফি লেজার
          </span>
          <h1 class="text-2xl sm:text-3xl font-bold">আর্থিক ড্যাশবোর্ড ও রেজুলেশন হিসাব</h1>
          <p class="text-xs sm:text-sm text-emerald-100/90 mt-1">
            শাখার কেন্দ্রীয় রেজুলেশন ফি (২০,০০০/- টাকা) এবং সদস্যভিত্তিক ব্যক্তিগত আর্থিক লেজারের সংরক্ষিত বিবরণী।
          </p>
        </div>

        <!-- Metrics Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div class="text-xs font-semibold text-slate-500">মোট নির্ধারিত রেজুলেশন ফি</div>
            <div class="text-2xl font-bold text-slate-900 mt-1 font-mono">৳ ${totalAssignedResolution.toLocaleString('en-BD')}</div>
            <div class="text-[11px] text-slate-400 mt-0.5">রেজুলেশন দলিল অনুযায়ী ৩৫ সদস্যের ধার্য</div>
          </div>
          <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div class="text-xs font-semibold text-emerald-600">মোট আদায়কৃত ফি</div>
            <div class="text-2xl font-bold text-emerald-700 mt-1 font-mono">৳ ${totalPaidResolution.toLocaleString('en-BD')}</div>
            <div class="text-[11px] text-emerald-600 mt-0.5">ব্যাংক ও রসিদ মারফত সংরক্ষিত</div>
          </div>
          <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div class="text-xs font-semibold text-amber-600">অবশিষ্ট বকেয়া ফি</div>
            <div class="text-2xl font-bold text-amber-700 mt-1 font-mono">৳ ${totalDueResolution.toLocaleString('en-BD')}</div>
            <div class="text-[11px] text-amber-600 mt-0.5">পরিশোধ প্রক্রিয়াধীন</div>
          </div>
        </div>

        <!-- Committee Financial Table -->
        <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="p-4 border-b border-slate-200 font-bold text-sm text-slate-800 flex items-center justify-between">
            <span>কমিটি সদস্যদের রেজুলেশন ফি লেজার (৩৫ জন)</span>
            <span class="text-xs font-normal text-slate-400 font-mono">অফিশিয়াল রেজুলেশন অনুযায়ী সংরক্ষিত</span>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead class="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                <tr>
                  <th class="py-3 px-4">ক্র:</th>
                  <th class="py-3 px-4">আইডি</th>
                  <th class="py-3 px-4">সদস্যের নাম</th>
                  <th class="py-3 px-4">পদবি</th>
                  <th class="py-3 px-4 text-right">নির্ধারিত ফি</th>
                  <th class="py-3 px-4 text-right">পরিশোধিত</th>
                  <th class="py-3 px-4 text-right">বকেয়া</th>
                  <th class="py-3 px-4 text-center">স্ট্যাটাস</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 font-mono">
                ${committee.map((m) => `
                  <tr class="hover:bg-slate-50 transition">
                    <td class="py-3 px-4 text-slate-400 font-sans">${m.serial}</td>
                    <td class="py-3 px-4 font-bold text-slate-700">${m.id}</td>
                    <td class="py-3 px-4 font-sans font-bold text-slate-900">${m.nameBn}</td>
                    <td class="py-3 px-4 font-sans text-emerald-800">${m.designationBn}</td>
                    <td class="py-3 px-4 text-right font-bold text-slate-700">
                      ${m.assignedResolutionFee !== null ? `৳ ${m.assignedResolutionFee.toLocaleString('en-BD')}` : '<span class="font-sans text-slate-400">ফাঁকা</span>'}
                    </td>
                    <td class="py-3 px-4 text-right font-bold text-emerald-600">
                      ৳ ${m.paidResolutionFee.toLocaleString('en-BD')}
                    </td>
                    <td class="py-3 px-4 text-right font-bold text-amber-600">
                      ${m.dueResolutionFee !== null ? `৳ ${m.dueResolutionFee.toLocaleString('en-BD')}` : '-'}
                    </td>
                    <td class="py-3 px-4 text-center font-sans">
                      <span class="px-2 py-0.5 rounded text-[10px] font-bold ${m.paidResolutionFee >= (m.assignedResolutionFee || 0) && (m.assignedResolutionFee || 0) > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                        ${m.paymentVerificationStatus === 'VERIFIED' ? 'পরিশোধিত' : 'প্রক্রিয়াধীন'}
                      </span>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }
}
