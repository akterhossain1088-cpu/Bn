import { storage } from '../utils/storage.ts';
import { BDP_OFFICIAL_LOGO_PATH } from '../assets/logo.ts';
import { ACTIVITY_CAMPS } from '../data/mockData.ts';
import { renderLoginModal } from './Header.ts';

const ANDROID_APP_DOWNLOAD_URL =
  'https://drive.google.com/file/d/1EI0g5fbTOUSUzqlzS1HrIWi4al4DnkKG/view?usp=drivesdk';

export function renderPublicPortalView(onNavigate?: (tab: string) => void): HTMLElement {
  const container = document.createElement('div');
  container.className = 'w-full p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto text-slate-800';

  const isApprovedMemberOrAdmin = Boolean(
    storage.authState.firebaseUser && !storage.authState.isPendingApproval
  );
  const isAdmin = Boolean(
    storage.authState.isAdmin || storage.authState.isPresident || storage.authState.isGeneralSecretary
  );

  const publicNotices = storage
    .getNotices()
    .filter((n) => n.isPublic && !n.isArchived && n.isActive !== false);
  const publicDocuments = storage.getDocuments().filter((d) => !d.isConfidential);

  container.innerHTML = `
    <!-- 1. Hero / Organizational Profile -->
    <div class="relative overflow-hidden rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm">
      <div class="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-800 via-emerald-600 to-emerald-900"></div>

      <div class="max-w-4xl space-y-5">
        <div class="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
          <div class="h-20 w-20 sm:h-24 sm:w-24 shrink-0 bg-white rounded-xl p-1.5 border border-slate-200 shadow-sm flex items-center justify-center">
            <img 
              src="${BDP_OFFICIAL_LOGO_PATH}" 
              alt="বাংলাদেশ ডেন্টাল পরিষদ (BDP) লোগো" 
              class="h-full w-full object-contain" 
              style="object-fit: contain;" 
            />
          </div>
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                প্রতিষ্ঠা: ১৯৭৫ (ESTABLISH-1975)
              </span>
              <span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                রাষ্ট্রীয় চিকিৎসা অনুষদভুক্ত
              </span>
            </div>
            <h1 class="text-2xl sm:text-3xl font-extrabold text-emerald-950 mt-1.5 tracking-tight">
              বাংলাদেশ ডেন্টাল পরিষদ (BDP)
            </h1>
            <p class="text-emerald-800 font-bold text-base sm:text-lg">
              নওগাঁ জেলা শাখা
            </p>
            <p class="text-slate-600 text-xs sm:text-sm font-medium mt-0.5">
              (শুধুমাত্র রাষ্ট্রীয় চিকিৎসা অনুষদ কর্তৃক ডিপ্লোমাধারীদের সদস্য ভুক্তি সংরক্ষিত)
            </p>
          </div>
        </div>

        <p class="text-slate-700 text-sm sm:text-base leading-relaxed">
          বাংলাদেশ ডেন্টাল পরিষদ হলো গণপ্রজাতন্ত্রী বাংলাদেশ সরকারের স্বাস্থ্য ও পরিবার কল্যাণ মন্ত্রণালয়াধীন রাষ্ট্রীয় চিকিৎসা অনুষদ (State Medical Faculty) অনুমোদিত ৩/৪ বছর মেয়াদী ডিপ্লোমা ইন মেডিকেল টেকনোলজি, ডেন্টাল, সফলভাবে সম্পন্নকারী, দক্ষ পেশাজীবীদের প্রতিনিধিত্বকারী একমাত্র পেশাজীবী সংগঠন। ১৯৭৫ সাল থেকে এই পরিষদ ডেন্টাল ডিপ্লোমাধারীদের পেশাগত মর্যাদা ও জনস্বাস্থ্য সুরক্ষায় নিরবিচ্ছিন্নভাবে ভূমিকা পালন করে আসছে।
        </p>

        <!-- Official Institutional Contact Reference from Letterhead -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
            <div>
              <span class="text-[11px] text-emerald-800 font-bold block">সভাপতি কার্যালয়:</span>
              <span class="text-slate-900 font-bold text-sm">মোঃ আকতার হোসেন</span>
            </div>
            <a href="tel:01737102609" class="font-mono text-emerald-900 font-bold bg-white px-3 py-1 rounded-lg border border-emerald-300 hover:bg-emerald-100">
              ০১৭৩৭-১০২৬০৯
            </a>
          </div>

          <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
            <div>
              <span class="text-[11px] text-emerald-800 font-bold block">সাধারণ সম্পাদক কার্যালয়:</span>
              <span class="text-slate-900 font-bold text-sm">মোঃ হাসেম রেজা</span>
            </div>
            <a href="tel:01723057392" class="font-mono text-emerald-900 font-bold bg-white px-3 py-1 rounded-lg border border-emerald-300 hover:bg-emerald-100">
              ০১৭২৩-০৫৭৩৯২
            </a>
          </div>
        </div>

        <!-- Android App Download Action Bar -->
        <div class="pt-2">
          <div class="p-4 rounded-xl bg-gradient-to-r from-emerald-900 to-emerald-800 border border-emerald-700 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-emerald-700/80 border border-emerald-500/60 flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-2xl text-amber-300">android</span>
              </div>
              <div>
                <p class="font-bold text-sm text-white">BDP নওগাঁ অফিসিয়াল Android অ্যাপ</p>
                <p class="text-xs text-emerald-100">মোবাইলে দ্রুত ব্যবহারের জন্য অ্যান্ড্রয়েড অ্যাপ (APK) ডাউনলোড ও ইনস্টল করুন</p>
              </div>
            </div>
            <a
              href="${ANDROID_APP_DOWNLOAD_URL}"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-xs sm:text-sm shadow transition-colors shrink-0"
            >
              <span class="material-symbols-outlined text-base">download</span>
              <span>Android App ডাউনলোড</span>
            </a>
          </div>
        </div>
      </div>
    </div>

    <!-- 2. Institutional Directives & Professional Rights -->
    <div class="rounded-xl bg-emerald-50 border border-emerald-200 p-6 space-y-3 text-xs leading-relaxed">
      <div class="flex items-center gap-2 text-emerald-950 font-bold text-sm">
        <span class="material-symbols-outlined text-base text-emerald-700">verified</span>
        রাষ্ট্রীয় চিকিৎসা অনুষদভুক্ত ডিপ্লোমা ডেন্টাল টেকনোলজিস্টদের মর্যাদা ও অধিকার:
      </div>
      <p class="text-slate-700 leading-relaxed text-xs sm:text-sm">
        বাংলাদেশ ডেন্টাল পরিষদ, নওগাঁ জেলা শাখা রাষ্ট্রীয় চিকিৎসা অনুষদের অধীনে ৩/৪ বছর মেয়াদি Diploma in Medical Technology (Dental) সফলভাবে সম্পন্নকারী দক্ষ দন্ত প্রযুক্তিবিদদের পেশাগত মর্যাদা, ন্যায্য অধিকার ও কর্মক্ষেত্রের স্বীকৃতি প্রতিষ্ঠায় কাজ করে যাচ্ছে। দন্ত চিকিৎসা-সহায়ক কার্যক্রম এবং দাঁত ও মুখগহ্বরের স্বাস্থ্যসেবায় তাঁদের কারিগরি দক্ষতা ও গুরুত্বপূর্ণ অবদানকে যথাযথভাবে তুলে ধরাই আমাদের অন্যতম লক্ষ্য।
      </p>
      <div class="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold text-emerald-900">
        <span class="bg-white px-2.5 py-1 rounded-lg border border-emerald-200">✓ ৩/৪ বছর মেয়াদী ডিপ্লোমা সনদ</span>
        <span class="bg-white px-2.5 py-1 rounded-lg border border-emerald-200">✓ স্বাস্থ্য ও পরিবার কল্যাণ মন্ত্রণালয় অধিভুক্ত</span>
        <span class="bg-white px-2.5 py-1 rounded-lg border border-emerald-200">✓ স্টেট মেডিকেল ফ্যাকাল্টি কারিকুলাম</span>
      </div>
    </div>

    <!-- 3. Member Portal Access & Privacy Call-to-Action Banner (Shown to All) -->
    <div class="rounded-2xl bg-gradient-to-br from-emerald-900 via-emerald-850 to-teal-900 text-white p-6 sm:p-8 shadow-md relative overflow-hidden">
      <div class="max-w-3xl space-y-4">
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-800/80 border border-emerald-700 text-emerald-200 text-xs font-semibold">
          <span class="material-symbols-outlined text-sm text-amber-400">lock</span>
          <span>সাংগঠনিক গোপনীয়তা ও অভ্যন্তরীণ স্বচ্ছতা সুরক্ষা</span>
        </div>
        <h2 class="text-xl sm:text-2xl font-extrabold text-white">
          সদস্য ডিরেক্টরি, ডিজিটাল আইডি, বিজ্ঞপ্তি ও আর্থিক লেজার পোর্টাল
        </h2>
        <p class="text-emerald-100 text-xs sm:text-sm leading-relaxed">
          বাংলাদেশ ডেন্টাল পরিষদ (নওগাঁ জেলা শাখা)-এর প্রাতিষ্ঠানিক নীতিমালা অনুযায়ী সদস্যদের ব্যক্তিগত ফোন নম্বর, চেম্বারের ঠিকানা, কেন্দ্রীয় রেজুলেশন ফি, আনুষ্ঠানিক বিজ্ঞপ্তি এবং সমাজ কল্যাণ কার্যক্রম কেবলমাত্র অনুমোদিত সদস্যদের জন্য উন্মুক্ত।
        </p>
        ${
          !isApprovedMemberOrAdmin
            ? `
          <div class="pt-2 flex flex-wrap gap-3">
            <button id="public-login-action-btn" class="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-xs sm:text-sm shadow flex items-center gap-2 transition-all cursor-pointer">
              <span class="material-symbols-outlined text-base">login</span>
              <span>সদস্য লগইন / সাইন-ইন করুন</span>
            </button>
            <button id="public-register-action-btn" class="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold text-xs sm:text-sm transition-all flex items-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-base">person_add</span>
              <span>নতুন সদস্য নিবন্ধন আবেদন</span>
            </button>
          </div>
        `
            : `
          <div class="pt-2 flex flex-wrap gap-3">
            <span class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700/80 text-white text-xs font-bold border border-emerald-600">
              <span class="material-symbols-outlined text-sm text-amber-300">verified</span>
              <span>আপনি অনুমোদিত সদস্য হিসেবে লগইন অবস্থায় আছেন</span>
            </span>
          </div>
        `
        }
      </div>
    </div>

    <!-- 4. Member-Only Section: জনস্বার্থে প্রকাশিত আনুষ্ঠানিক বিজ্ঞপ্তি (Only for Approved Members / Admins) -->
    ${
      isApprovedMemberOrAdmin
        ? `
      <div class="space-y-4" id="member-only-notices-section">
        <div class="border-b border-slate-200 pb-2 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-700">campaign</span>
              জনস্বার্থে প্রকাশিত আনুষ্ঠানিক বিজ্ঞপ্তি
            </h2>
            <p class="text-xs text-slate-500">নওগাঁ জেলা শাখা ও কেন্দ্রীয় সংসদ কর্তৃক প্রকাশিত প্রাতিষ্ঠানিক নোটিশ</p>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold flex items-center gap-1">
              <span class="material-symbols-outlined text-xs text-emerald-700">lock_open</span> সদস্য এক্সক্লুসিভ
            </span>
            ${
              isAdmin
                ? `
              <button id="home-manage-notices-btn" class="text-xs px-3 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold flex items-center gap-1 transition-colors cursor-pointer">
                <span class="material-symbols-outlined text-xs">add_circle</span> নতুন বিজ্ঞপ্তি
              </button>
            `
                : ''
            }
          </div>
        </div>

        ${
          publicNotices.length === 0
            ? `
          <div class="text-center py-8 bg-white border border-slate-200 rounded-xl text-xs text-slate-500">
            বর্তমানে কোনো বিজ্ঞপ্তি প্রকাশিত নেই।
          </div>
        `
            : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${publicNotices
              .map(
                (notice) => `
              <div class="p-5 rounded-xl bg-white border border-slate-200 hover:border-emerald-500 shadow-sm transition-all space-y-3">
                <div class="flex items-center justify-between text-xs">
                  <span class="px-2 py-0.5 rounded font-bold text-[10px] ${
                    notice.category === 'CENTRAL'
                      ? 'bg-blue-100 text-blue-900 border border-blue-200'
                      : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                  }">
                    ${notice.category === 'CENTRAL' ? 'কেন্দ্রীয় সংসদ' : 'জেলা শাখা'}
                  </span>
                  <span class="text-slate-500 font-mono text-[11px]">${notice.date}</span>
                </div>
                <h3 class="font-bold text-sm text-slate-900 leading-snug">${notice.title}</h3>
                ${
                  notice.shortDescription
                    ? `<p class="text-xs text-slate-700 font-medium">${notice.shortDescription}</p>`
                    : ''
                }
                <p class="text-xs text-slate-600 leading-relaxed line-clamp-3">${notice.content}</p>
                ${
                  notice.externalUrl
                    ? `
                  <div class="pt-1">
                    <a 
                      href="${notice.externalUrl.replace(/"/g, '&quot;')}" 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg ${
                        notice.linkType === 'FACEBOOK'
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      } text-xs font-semibold shadow-xs transition-colors"
                    >
                      <span class="material-symbols-outlined text-sm">
                        ${notice.linkType === 'FACEBOOK' ? 'share' : notice.linkType === 'NEWS' ? 'newspaper' : 'open_in_new'}
                      </span>
                      <span>${notice.linkType === 'FACEBOOK' ? 'ফেসবুক পোস্ট দেখুন' : notice.linkType === 'NEWS' ? 'সংবাদের বিস্তারিত লিংক' : 'বিস্তারিত দেখুন'}</span>
                    </a>
                  </div>
                `
                    : ''
                }
                <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>প্রকাশক: ${notice.publishedBy}</span>
                  ${
                    notice.attachmentName
                      ? `<span class="flex items-center gap-1 text-emerald-700 font-semibold">
                          <span class="material-symbols-outlined text-xs">attach_file</span> সংযুক্ত
                        </span>`
                      : ''
                  }
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        `
        }
      </div>
    `
        : ''
    }

    <!-- 5. Approved Institutional Documents & Guidelines -->
    <div class="space-y-4">
      <div class="border-b border-slate-200 pb-2">
        <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
          <span class="material-symbols-outlined text-emerald-700">description</span>
          অনুমোদিত প্রাতিষ্ঠানিক নির্দেশিকা ও রেজুলেশন দলিল
        </h2>
        <p class="text-xs text-slate-500">সাংগঠনিক সিদ্ধান্ত, রেজুলেশন ও প্রাতিষ্ঠানিক নির্দেশনাসমূহ</p>
      </div>

      ${
        isApprovedMemberOrAdmin
          ? (publicDocuments.length > 0
              ? `
              <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                ${publicDocuments
                  .map(
                    (docItem) => `
                  <div class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm hover:border-emerald-500 transition-all space-y-2.5">
                    <div class="flex items-center gap-2 text-rose-600">
                      <span class="material-symbols-outlined text-2xl">picture_as_pdf</span>
                      <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500">${docItem.category}</span>
                    </div>
                    <h3 class="font-bold text-xs text-slate-900 line-clamp-2">${docItem.title}</h3>
                    <p class="text-[11px] text-slate-500 truncate font-mono">${docItem.fileName}</p>
                    <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span class="text-[11px] text-slate-400 font-mono">${docItem.uploadedAt}</span>
                      <a href="${docItem.fileUrl}" target="_blank" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[11px] flex items-center gap-1">
                        <span class="material-symbols-outlined text-xs">visibility</span> দেখুন
                      </a>
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>
            `
              : `
              <div class="text-center py-8 bg-white border border-slate-200 rounded-xl text-xs text-slate-500">
                বর্তমানে কোনো দলিল সংরক্ষিত নেই।
              </div>
            `)
          : `
          <div class="rounded-xl border border-amber-200 bg-amber-50/70 p-6 sm:p-8 text-center space-y-4">
            <div class="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto shadow-xs">
              <span class="material-symbols-outlined text-2xl">lock</span>
            </div>
            <div class="space-y-1.5 max-w-md mx-auto">
              <h3 class="text-sm sm:text-base font-bold text-slate-900">
                অনুমোদিত সদস্যদের জন্য সংরক্ষিত
              </h3>
              <p class="text-xs text-slate-600 leading-relaxed">
                অফিসিয়াল রেজুলেশন দলিল ও প্রাতিষ্ঠানিক নির্দেশিকা শুধুমাত্র অনুমোদিত সদস্যদের জন্য সংরক্ষিত। দেখতে অনুগ্রহ করে লগইন করুন।
              </p>
            </div>
            <button id="doc-login-action-btn" class="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm inline-flex items-center gap-2 transition-all cursor-pointer">
              <span class="material-symbols-outlined text-base">login</span>
              <span>লগইন করুন</span>
            </button>
          </div>
        `
      }
    </div>

    <!-- 6. Member-Only Section: সমাজ কল্যাণ ও ফেল কার্যক্রম (Only for Approved Members / Admins) -->
    ${
      isApprovedMemberOrAdmin
        ? `
      <div class="space-y-4" id="member-only-camps-section">
        <div class="border-b border-slate-200 pb-2 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 class="text-xl font-bold text-slate-900 flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-700">volunteer_activism</span>
              সমাজ কল্যাণ ও ফেল কার্যক্রম
            </h2>
            <p class="text-xs text-slate-500">নওগাঁ জেলায় জনস্বাস্থ্য ও সাংগঠনিক কর্মসূচি</p>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold flex items-center gap-1">
              <span class="material-symbols-outlined text-xs text-emerald-700">lock_open</span> সদস্য এক্সক্লুসিভ
            </span>
            ${
              isAdmin
                ? `
              <button id="home-manage-camps-btn" class="text-xs px-3 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold flex items-center gap-1 transition-colors cursor-pointer">
                <span class="material-symbols-outlined text-xs">add_circle</span> নতুন কর্মসূচি
              </button>
            `
                : ''
            }
          </div>
        </div>

        ${
          ACTIVITY_CAMPS.length === 0
            ? `
          <div class="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500 space-y-2">
            <div class="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
              <span class="material-symbols-outlined text-2xl">event_note</span>
            </div>
            <p class="text-xs sm:text-sm font-semibold text-slate-700">বর্তমানে কোনো নোটিশ বা কার্যক্রম প্রকাশ করা হয়নি।</p>
            <p class="text-[11px] text-slate-400 max-w-md mx-auto">শাখা সভাপতি বা সাধারণ সম্পাদক কর্তৃক অনুমোদিত সামাজিক ও স্বাস্থ্য ক্যাম্পের তথ্য এখানে প্রকাশিত হবে।</p>
          </div>
        `
            : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            ${ACTIVITY_CAMPS.map(
              (camp) => `
              <div class="rounded-xl overflow-hidden bg-white border border-slate-200 shadow-sm flex flex-col">
                <img src="${camp.imageUrl}" alt="${camp.title}" class="w-full h-44 object-cover" />
                <div class="p-4 space-y-2 flex-grow">
                  <div class="flex items-center justify-between text-xs text-emerald-800">
                    <span class="flex items-center gap-1 font-medium">
                      <span class="material-symbols-outlined text-sm">location_on</span> ${camp.location}
                    </span>
                    <span class="font-mono text-slate-500">${camp.date}</span>
                  </div>
                  <h3 class="font-bold text-base text-slate-900">${camp.title}</h3>
                  <p class="text-xs text-slate-600 leading-relaxed">${camp.description}</p>
                  <div class="pt-2 flex items-center justify-between text-xs border-t border-slate-100">
                    <span class="text-amber-800 font-bold">উপকারভোগী: ${camp.beneficiariesCount} জন</span>
                    <span class="text-slate-500 text-[11px]">${camp.teamLead}</span>
                  </div>
                </div>
              </div>
            `
            ).join('')}
          </div>
        `
        }
      </div>
    `
        : ''
    }
  `;

  // Attach event listeners for Login & Register buttons
  container.querySelector('#public-login-action-btn')?.addEventListener('click', () => {
    renderLoginModal();
  });

  container.querySelector('#public-register-action-btn')?.addEventListener('click', () => {
    renderLoginModal();
  });

  container.querySelector('#doc-login-action-btn')?.addEventListener('click', () => {
    renderLoginModal();
  });

  container.querySelector('#home-manage-notices-btn')?.addEventListener('click', () => {
    onNavigate?.('notices');
  });

  container.querySelector('#home-manage-camps-btn')?.addEventListener('click', () => {
    onNavigate?.('notices');
  });

  return container;
}
