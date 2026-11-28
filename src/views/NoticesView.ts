import storage from '../utils/storage.ts';
import { Notice } from '../types/bdp.ts';

export class NoticesView {
  public render(container: HTMLElement) {
    const notices = storage.getNotices();

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Header Banner -->
        <div class="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-700/60 text-emerald-200 border border-emerald-500/30 mb-2">
            <i class="fa-solid fa-bullhorn"></i> অফিশিয়াল নোটিশ বোর্ড
          </span>
          <h1 class="text-2xl sm:text-3xl font-bold">বিজ্ঞপ্তি ও সার্কুলার</h1>
          <p class="text-xs sm:text-sm text-emerald-100/90 mt-1">
            বাংলাদেশ ডেন্টাল পরিষদ, নওগাঁ জেলা শাখার সকল প্রশাসনিক সিদ্ধান্ত, জরুরি নোটিশ ও রেজুলেশন নির্দেশিকা।
          </p>
        </div>

        <!-- Notices List -->
        <div class="space-y-4">
          ${notices.map((n) => `
            <div class="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-3 hover:shadow-md transition">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${n.category === 'CENTRAL' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">
                  ${n.category === 'CENTRAL' ? 'কেন্দ্রীয় সার্কুলার' : 'জেলা বিজ্ঞপ্তি'}
                </span>
                <span class="text-xs font-mono text-slate-400">
                  <i class="fa-regular fa-calendar mr-1"></i>${n.date}
                </span>
              </div>

              <h2 class="text-lg font-bold text-slate-800 leading-snug">${n.title}</h2>
              <p class="text-sm text-slate-600 leading-relaxed whitespace-pre-line">${n.content}</p>

              <div class="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div>
                  <span class="text-slate-400">প্রকাশক:</span> <span class="font-medium text-slate-700">${n.publishedBy}</span>
                </div>
                ${n.attachmentName ? `
                  <span class="text-emerald-700 font-medium inline-flex items-center gap-1">
                    <i class="fa-solid fa-paperclip"></i> ${n.attachmentName}
                  </span>
                ` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }
}
