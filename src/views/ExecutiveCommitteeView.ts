import storage from '../utils/storage.ts';
import { CommitteeMember } from '../types/bdp.ts';

export class ExecutiveCommitteeView {
  private activeTab: 'EXECUTIVE' | 'ADVISORY' = 'EXECUTIVE';

  public render(container: HTMLElement) {
    const committee = storage.getCommittee();
    const execList = committee.filter((m) => m.category === 'EXECUTIVE').sort((a, b) => a.serial - b.serial);
    const advList = committee.filter((m) => m.category === 'ADVISORY').sort((a, b) => a.serial - b.serial);

    const currentList = this.activeTab === 'EXECUTIVE' ? execList : advList;

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Header Banner -->
        <div class="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
          <div class="max-w-2xl">
            <span class="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 mb-3">
              <i class="fa-solid fa-sitemap"></i> অফিশিয়াল পরিচালনা পর্ষদ
            </span>
            <h1 class="text-2xl sm:text-3xl font-bold tracking-tight">উপদেষ্টা ও কার্যনির্বাহী পরিষদ</h1>
            <p class="mt-2 text-sm text-emerald-100/90 leading-relaxed">
              বাংলাদেশ ডেন্টাল পরিষদ (BDP), নওগাঁ জেলা শাখার সম্মানিত উপদেষ্টা মণ্ডলী (৪ জন) এবং কার্যনির্বাহী পরিষদ (৩১ জন)-এর অফিশিয়াল বিবরণী।
            </p>
          </div>

          <!-- Switcher Tabs -->
          <div class="flex gap-2 mt-6">
            <button
              class="comm-tab px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 ${this.activeTab === 'EXECUTIVE' ? 'bg-emerald-600 text-white shadow' : 'bg-white/10 text-white/80 hover:bg-white/20'}"
              data-tab="EXECUTIVE"
            >
              <i class="fa-solid fa-users"></i> কার্যনির্বাহী পরিষদ (${execList.length} জন)
            </button>
            <button
              class="comm-tab px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 ${this.activeTab === 'ADVISORY' ? 'bg-purple-600 text-white shadow' : 'bg-white/10 text-white/80 hover:bg-white/20'}"
              data-tab="ADVISORY"
            >
              <i class="fa-solid fa-user-tie"></i> উপদেষ্টামণ্ডলী (${advList.length} জন)
            </button>
          </div>
        </div>

        <!-- Committee Member Cards Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${currentList.map((m) => this.renderCard(m)).join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('.comm-tab').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const tab = (e.currentTarget as HTMLElement).dataset.tab as 'EXECUTIVE' | 'ADVISORY';
        this.activeTab = tab;
        this.render(container);
      });
    });
  }

  private renderCard(m: CommitteeMember): string {
    const isTopLeader = m.serial <= 5;
    return `
      <div class="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition p-5 flex flex-col justify-between relative overflow-hidden ${isTopLeader ? 'ring-1 ring-emerald-500/30' : ''}">
        ${isTopLeader ? `
          <div class="absolute top-0 right-0 w-16 h-16 pointer-events-none">
            <div class="absolute transform rotate-45 bg-emerald-600 text-white text-[9px] font-bold py-0.5 right-[-35px] top-[18px] w-[120px] text-center shadow-sm">
              শীর্ষ নেতৃত্ব
            </div>
          </div>
        ` : ''}

        <div class="space-y-4">
          <div class="flex items-start gap-3.5">
            <div class="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 overflow-hidden shrink-0 shadow-inner">
              ${m.photoUrl ? `
                <img src="${m.photoUrl}" alt="${m.nameBn}" class="w-full h-full object-cover" />
              ` : `
                <i class="fa-solid fa-user text-2xl text-slate-300"></i>
              `}
            </div>
            <div class="flex-1 min-w-0 pr-6">
              <span class="text-xs font-mono font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                ক্রমিক #${m.serial}
              </span>
              <h3 class="text-base font-bold text-slate-900 mt-1 truncate">${m.nameBn}</h3>
              <div class="text-xs font-semibold text-emerald-800 font-sans mt-0.5">
                ${m.designationBn}
              </div>
            </div>
          </div>

          <div class="bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs space-y-1.5 text-slate-600">
            <div class="flex justify-between">
              <span class="text-slate-400">BDP ID:</span>
              <span class="font-mono font-semibold text-slate-700">${m.bdpId || '-'}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">রেজিস্ট্রেশন নং:</span>
              <span class="font-mono font-semibold text-slate-700">${m.regNo || '-'}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">মোবাইল:</span>
              <a href="tel:${m.phone}" class="font-mono text-emerald-600 hover:underline">
                <i class="fa-solid fa-phone text-[10px] mr-1"></i>${m.phone}
              </a>
            </div>
            ${m.presentAddress ? `
              <div class="pt-1 border-t border-slate-200/60 text-slate-500 line-clamp-2">
                <i class="fa-solid fa-location-dot text-slate-400 mr-1"></i>${m.presentAddress}
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }
}
