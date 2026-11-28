import storage from '../utils/storage.ts';

export class LegalAssistanceView {
  public render(container: HTMLElement) {
    container.innerHTML = `
      <div class="space-y-6">
        <div class="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-700/60 text-emerald-200 border border-emerald-500/30 mb-2">
            <i class="fa-solid fa-gavel"></i> আইন ও পেশাগত সুরক্ষা সেল
          </span>
          <h1 class="text-2xl sm:text-3xl font-bold">পেশাগত আইনি সহায়তা সেল</h1>
          <p class="text-xs sm:text-sm text-emerald-100/90 mt-1">
            রাষ্ট্রীয় চিকিৎসা অনুষদ কর্তৃক ৪ বছর মেয়াদী ডিপ্লোমা ইন ডেন্টাল টেকনোলজিস্টদের প্রশাসনিক হয়রানি প্রতিরোধ ও অধিকার সুরক্ষা।
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div class="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg">
              <i class="fa-solid fa-scale-unbalanced"></i>
            </div>
            <h2 class="text-base font-bold text-slate-800">আইন ও অধিকার সেল হেল্পলাইন</h2>
            <p class="text-xs text-slate-600 leading-relaxed">
              চেম্বার পরিচালনা বা পেশাগত দায়িত্ব পালনে কোনো অসাধু ব্যক্তি বা প্রশাসনিক হয়রানির শিকার হলে অবিলম্বে নওগাঁ জেলা শাখার আইন ও অধিকার বিষয়ক সম্পাদকের সাথে যোগাযোগ করুন।
            </p>
            <div class="pt-2 text-xs font-semibold text-emerald-700">
              <i class="fa-solid fa-phone mr-1"></i> ০১৭২১-৫১৩২৮৮ (মোঃ খোরশেদ আলম, সম্পাদক)
            </div>
          </div>

          <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div class="w-10 h-10 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center text-lg">
              <i class="fa-solid fa-file-shield"></i>
            </div>
            <h2 class="text-base font-bold text-slate-800">হাইকোর্টের স্থগিতাদেশ ও অধিকার সনদ</h2>
            <p class="text-xs text-slate-600 leading-relaxed">
              ডিপ্লোমা ডেন্টাল প্র্যাকটিশনারদের অধিকার রক্ষার্থে মহামান্য হাইকোর্টের রুল ও দিকনির্দেশনা সর্বদা প্রস্তুত রয়েছে। প্রতিটি সদস্যের রেজিস্ট্রেশন সনদ সার্বক্ষণিক চেম্বারে প্রদর্শনের অনুরোধ করা হলো।
            </p>
          </div>
        </div>
      </div>
    `;
  }
}
