import storage from '../utils/storage.ts';

export class MeetingsView {
  public render(container: HTMLElement) {
    const meetings = storage.getMeetings();

    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-700/60 text-emerald-200 border border-emerald-500/30 mb-2">
            <i class="fa-solid fa-calendar-check"></i> সাধারণ সভা ও অধিবেশন
          </span>
          <h1 class="text-2xl sm:text-3xl font-bold">সভা ও কার্যবিবরণী</h1>
          <p class="text-xs sm:text-sm text-emerald-100/90 mt-1">
            নওগাঁ জেলা শাখার সাধারণ সভা, কার্যনির্বাহী পরিষদের বৈঠক ও কার্যবিবরণীর বিবরণ।
          </p>
        </div>

        <div class="space-y-4">
          ${meetings.map((m) => `
            <div class="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4 hover:shadow-md transition">
              <div class="flex items-center justify-between">
                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${m.status === 'UPCOMING' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}">
                  ${m.status === 'UPCOMING' ? 'আসন্ন সভা' : 'সম্পন্ন'}
                </span>
                <span class="text-xs font-mono text-slate-400">${m.date} | ${m.time}</span>
              </div>

              <h2 class="text-lg font-bold text-slate-800">${m.title}</h2>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-100">
                <div>
                  <span class="text-slate-400">স্থান:</span>
                  <div class="font-medium text-slate-700">${m.venue}</div>
                </div>
                <div>
                  <span class="text-slate-400">সভাপতি:</span>
                  <div class="font-medium text-slate-700">${m.presidedBy}</div>
                </div>
              </div>

              <div>
                <h3 class="text-xs font-bold text-slate-700 mb-2">আলোচ্যসূচি (Agendas):</h3>
                <ul class="space-y-1 text-xs text-slate-600 list-disc list-inside">
                  ${m.agenda.map((ag) => `<li>${ag}</li>`).join('')}
                </ul>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }
}
