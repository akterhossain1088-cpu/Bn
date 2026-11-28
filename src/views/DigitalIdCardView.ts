import storage from '../utils/storage.ts';
import { Member } from '../types/bdp.ts';

export class DigitalIdCardView {
  private selectedMemberId: string = 'BDP-NAO-001';

  public render(container: HTMLElement) {
    const allMembers = storage.getMembers();
    const currentMember = allMembers.find((m) => m.centralId === this.selectedMemberId) || allMembers[0];

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Header -->
        <div class="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-2xl p-6 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-700/60 text-emerald-200 border border-emerald-500/30 mb-2">
              <i class="fa-solid fa-id-card"></i> ডিজিটাল স্মার্ট কার্ড
            </span>
            <h1 class="text-2xl font-bold">ডিজিটাল সদস্য পরিচয়পত্র</h1>
            <p class="text-xs sm:text-sm text-emerald-100/90 mt-1">
              যেকোনো সদস্যের স্মার্ট ডিজিটাল আইডি কার্ড নির্বাচন করুন এবং সরাসরি প্রিন্ট করুন।
            </p>
          </div>

          <div class="flex items-center gap-2">
            <button
              id="print-card-btn"
              class="px-5 py-2.5 bg-white text-emerald-900 hover:bg-emerald-50 font-bold rounded-xl shadow-lg transition flex items-center gap-2 text-sm"
            >
              <i class="fa-solid fa-print"></i> সরাসরি প্রিন্ট করুন
            </button>
          </div>
        </div>

        <!-- Member Selector Bar -->
        <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-3">
          <label class="text-xs font-bold text-slate-700 shrink-0">সদস্য নির্বাচন করুন:</label>
          <select id="member-select" class="w-full sm:w-auto flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500">
            ${allMembers.map((m) => `
              <option value="${m.centralId}" ${m.centralId === currentMember.centralId ? 'selected' : ''}>
                ${m.nameBn} (${m.committeePosition}) - ${m.centralId}
              </option>
            `).join('')}
          </select>
        </div>

        <!-- ID Card Display Container -->
        <div class="flex justify-center py-6">
          <div id="printable-id-card" class="w-[380px] sm:w-[420px] rounded-2xl overflow-hidden shadow-2xl border-2 border-emerald-600 bg-white relative flex flex-col">
            <!-- Top Band -->
            <div class="bg-emerald-800 text-white p-4 text-center relative border-b-2 border-emerald-500">
              <div class="text-[11px] font-semibold text-emerald-200 tracking-wider">BANGLADESH DENTAL PARISHAD</div>
              <h2 class="text-base font-bold tracking-tight">বাংলাদেশ ডেন্টাল পরিষদ</h2>
              <div class="text-xs text-emerald-100 font-medium">নওগাঁ জেলা শাখা</div>
              <div class="mt-1 text-[10px] text-emerald-300 font-mono">কেবিনেট রেজিস্টার্ড ও অনুমোদিত শাখা</div>
            </div>

            <!-- Card Body -->
            <div class="p-6 flex flex-col items-center text-center space-y-4 relative bg-gradient-to-b from-emerald-50/40 via-white to-slate-50">
              <!-- Watermark -->
              <div class="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04]">
                <i class="fa-solid fa-tooth text-[160px] text-emerald-900"></i>
              </div>

              <!-- Photo with Frame -->
              <div class="w-24 h-24 rounded-full border-4 border-emerald-600 shadow-md overflow-hidden bg-slate-100 flex items-center justify-center z-10">
                ${currentMember.photoUrl ? `
                  <img src="${currentMember.photoUrl}" alt="${currentMember.nameBn}" class="w-full h-full object-cover" />
                ` : `
                  <i class="fa-solid fa-user text-4xl text-slate-300"></i>
                `}
              </div>

              <!-- Name & Title -->
              <div class="z-10">
                <h3 class="text-xl font-bold text-slate-900">${currentMember.nameBn}</h3>
                ${currentMember.nameEn ? `<div class="text-xs text-slate-500">${currentMember.nameEn}</div>` : ''}
                <div class="mt-1.5 inline-block px-3 py-1 bg-emerald-700 text-white font-bold text-xs rounded-full shadow-sm">
                  ${currentMember.committeePosition}
                </div>
              </div>

              <!-- Details Grid -->
              <div class="w-full z-10 bg-white/90 backdrop-blur rounded-xl p-3 border border-slate-200/80 text-xs space-y-1.5 text-left font-sans">
                <div class="flex justify-between">
                  <span class="text-slate-500">কেন্দ্রীয় আইডি:</span>
                  <span class="font-mono font-bold text-emerald-800">${currentMember.centralId}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">জাতীয় BDP ID:</span>
                  <span class="font-mono font-bold text-slate-800">${currentMember.bdpId || '-'}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">রেজিস্ট্রেশন নং:</span>
                  <span class="font-mono font-bold text-slate-800">${currentMember.regNo || '-'}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">রক্তের গ্রুপ:</span>
                  <span class="font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">${currentMember.bloodGroup || '-'}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-500">মোবাইল:</span>
                  <span class="font-mono text-slate-700">${currentMember.mobile}</span>
                </div>
                ${currentMember.presentAddress ? `
                  <div class="pt-1 border-t border-slate-100 text-[11px] text-slate-500">
                    <span class="font-medium text-slate-600">ঠিকানা:</span> ${currentMember.presentAddress}
                  </div>
                ` : ''}
              </div>

              <!-- Verification Seal -->
              <div class="z-10 flex items-center justify-between w-full pt-2 text-[10px] text-slate-400 border-t border-slate-200">
                <div class="flex items-center gap-1 text-emerald-700 font-semibold">
                  <i class="fa-solid fa-circle-check text-xs"></i> ভেরিফাইড আইডি কার্ড
                </div>
                <div class="text-right">
                  সভাপতি / সাধারণ সম্পাদক
                </div>
              </div>
            </div>

            <!-- Card Bottom Strip -->
            <div class="bg-slate-900 text-white text-[10px] py-2 px-4 text-center font-mono">
              www.bdpccbd.org • নওগাঁ জেলা শাখা
            </div>
          </div>
        </div>
      </div>
    `;

    // Event listener for dropdown select
    const select = container.querySelector('#member-select') as HTMLSelectElement;
    if (select) {
      select.addEventListener('change', (e) => {
        this.selectedMemberId = (e.target as HTMLSelectElement).value;
        this.render(container);
      });
    }

    // Print button
    const printBtn = container.querySelector('#print-card-btn');
    if (printBtn) {
      printBtn.addEventListener('click', () => {
        window.print();
      });
    }
  }
}
