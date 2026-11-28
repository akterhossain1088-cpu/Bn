import { Member, MemberVerificationStatus } from '../types/bdp.ts';
import storage from '../utils/storage.ts';
import { getMemberAvatarUrl } from '../assets/avatar.ts';
import { compressImageFile } from '../utils/imageUtils.ts';

const STANDARD_COMMITTEE_POSITIONS = [
  'সভাপতি',
  'সিনিয়র সহ-সভাপতি',
  'সহ-সভাপতি',
  'সাধারণ সম্পাদক',
  'যুগ্ম সাধারণ সম্পাদক',
  'সহ-সাধারণ সম্পাদক',
  'সাংগঠনিক সম্পাদক',
  'সহ-সাংগঠনিক সম্পাদক',
  'অর্থ সম্পাদক / কোষাধ্যক্ষ',
  'দপ্তর সম্পাদক',
  'সহ-দপ্তর সম্পাদক',
  'প্রচার ও প্রকাশনা সম্পাদক',
  'সমাজকল্যাণ ও আন্তর্জাতিক বিষয়ক সম্পাদক',
  'ক্রীড়া ও সাংস্কৃতিক সম্পাদক',
  'মহিলা বিষয়ক সম্পাদক',
  'স্বাস্থ্য ও জনসংখ্যা বিষয়ক সম্পাদক',
  'বিজ্ঞান ও তথ্য প্রযুক্তি বিষয়ক সম্পাদক',
  'কার্যকরী সদস্য',
  'নির্বাহী সদস্য',
  'প্রধান উপদেষ্টা',
  'উপদেষ্টা',
  'সাধারণ সদস্য',
];

export class MemberDirectoryView {
  private activeCategory: string = 'ALL';
  private searchQuery: string = '';
  private editingMember: Member | null = null;
  private deletingMember: Member | null = null;
  private deleteReason: string = '';
  private isSaving: boolean = false;
  private successNotice: string | null = null;
  private stagedPhotoBase64: string | null = null;

  public render(container: HTMLElement, onNavigate?: (tab: string) => void) {
    const authState = storage.getAuthState();
    const currentUser = storage.getCurrentUser();
    const allMembers = storage.getMembers();
    const isAdmin = authState.isAdmin;
    const isAuthenticated = storage.isUserAuthenticated();
    const isPending = authState.isPendingApproval;

    // --- 1. MEMBER-ONLY AUTHENTICATION GUARD ---
    if (!isAuthenticated || isPending) {
      container.innerHTML = `
        <div class="w-full p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto text-slate-800">
          <div class="bg-white rounded-3xl border border-slate-200 shadow-xl p-8 sm:p-12 text-center space-y-6">
            <div class="w-20 h-20 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center mx-auto shadow-inner">
              <span class="material-symbols-outlined text-4xl">lock</span>
            </div>

            <div class="space-y-2 max-w-xl mx-auto">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold">
                <span class="material-symbols-outlined text-xs text-amber-700">security</span>
                সদস্য-অনলি অ্যাক্সেস নিয়ন্ত্রণ
              </span>
              <h2 class="text-2xl sm:text-3xl font-extrabold text-slate-900">
                সদস্য পরিচিতি ও সেন্ট্রাল ডিরেক্টরি
              </h2>
              <p class="text-xs sm:text-sm text-slate-600 leading-relaxed pt-1">
                বাংলাদেশ ডেন্টাল পরিষদ (BDP), নওগাঁ জেলা শাখার সদস্যদের পেশাগত তথ্য ও ব্যক্তিগত মোবাইল নম্বরের নিরাপত্তা ও গোপনীয়তা রক্ষার স্বার্থে এই তালিকাটি শুধুমাত্র অনুমোদিত সদস্যদের জন্য উন্মুক্ত।
              </p>
            </div>

            ${
              isPending
                ? `
              <div class="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs text-left max-w-lg mx-auto flex items-start gap-3">
                <span class="material-symbols-outlined text-amber-700 text-2xl shrink-0">hourglass_top</span>
                <div>
                  <h4 class="font-bold text-amber-900 text-sm">আপনার অ্যাকাউন্ট অনুমোদনের অপেক্ষায় রয়েছে</h4>
                  <p class="mt-1 text-slate-600">
                    সভাপতি (মোঃ আকতার হোসেন) কর্তৃক অনুমোদন পাওয়ার সাথে সাথে আপনি এই ডিরেক্টরি, ডিজিটাল আইডি কার্ড ও নিজস্ব লেজার দেখার পূর্ণ অ্যাক্সেস পাবেন।
                  </p>
                </div>
              </div>
            `
                : `
              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 max-w-md mx-auto space-y-3">
                <p class="font-medium text-slate-700">
                  আপনার মোবাইল নম্বর ও পাসওয়ার্ড অথবা অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন-ইন করুন:
                </p>
                <div class="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    id="directory-login-btn"
                    class="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-2"
                  >
                    <span class="material-symbols-outlined text-base">login</span>
                    <span>সদস্য লগইন করুন</span>
                  </button>
                  <button
                    id="directory-public-portal-btn"
                    class="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-white text-slate-700 font-bold text-xs transition flex items-center justify-center gap-1.5"
                  >
                    <span class="material-symbols-outlined text-base text-slate-500">groups</span>
                    <span>পাবলিক কমিটি তালিকা দেখুন</span>
                  </button>
                </div>
              </div>
            `
            }

            <div class="pt-6 border-t border-slate-100 text-[11px] text-slate-400">
              জরুরি প্রয়োজনে যোগাযোগ: সভাপতি — ০১৭৩৭-১০২৬০৯ | সাধারণ সম্পাদক — ০১৭২৩-০৫৭৩৯২
            </div>
          </div>
        </div>
      `;

      container.querySelector('#directory-login-btn')?.addEventListener('click', () => {
        document.getElementById('open-login-btn')?.click();
      });

      container.querySelector('#directory-public-portal-btn')?.addEventListener('click', () => {
        if (onNavigate) onNavigate('public');
      });

      return;
    }

    // --- 2. AUTHENTICATED MEMBER VIEW ---
    const filtered = allMembers.filter((m) => {
      // Category / Status Filter
      if (this.activeCategory === 'EXECUTIVE' && m.category !== 'EXECUTIVE') return false;
      if (this.activeCategory === 'ADVISORY' && m.category !== 'ADVISORY') return false;
      if (this.activeCategory === 'GENERAL' && m.category !== 'GENERAL') return false;
      if (this.activeCategory === 'VERIFIED' && m.verificationStatus !== 'VERIFIED') return false;
      if (this.activeCategory === 'POSSIBLE_DUPLICATE' && m.verificationStatus !== 'POSSIBLE_DUPLICATE') return false;

      // Search Query Filter
      if (this.searchQuery.trim()) {
        const q = this.searchQuery.trim().toLowerCase();
        const matchesNameBn = (m.nameBn || '').toLowerCase().includes(q);
        const matchesNameEn = (m.nameEn || '').toLowerCase().includes(q);
        const matchesMobile = (m.mobile || '').toLowerCase().includes(q);
        const matchesBdpId = (m.bdpId || '').toLowerCase().includes(q);
        const matchesReg = (m.regNo || '').toLowerCase().includes(q);
        const matchesPos = (m.committeePosition || '').toLowerCase().includes(q);
        const matchesPresentAddr = (m.presentAddress || '').toLowerCase().includes(q);
        const matchesChamberAddr = (m.chamberAddress || '').toLowerCase().includes(q);
        const matchesCentralId = (m.centralId || '').toLowerCase().includes(q);
        const matchesBlood = (m.bloodGroup || '').toLowerCase().includes(q);

        return (
          matchesNameBn ||
          matchesNameEn ||
          matchesMobile ||
          matchesBdpId ||
          matchesReg ||
          matchesPos ||
          matchesPresentAddr ||
          matchesChamberAddr ||
          matchesCentralId ||
          matchesBlood
        );
      }

      return true;
    });

    const execMembers = filtered.filter((m) => m.category === 'EXECUTIVE').sort((a, b) => a.serial - b.serial);
    const advMembers = filtered.filter((m) => m.category === 'ADVISORY').sort((a, b) => a.serial - b.serial);
    const genMembers = filtered.filter((m) => m.category === 'GENERAL').sort((a, b) => a.serial - b.serial);

    const totalExec = allMembers.filter((m) => m.category === 'EXECUTIVE').length;
    const totalAdv = allMembers.filter((m) => m.category === 'ADVISORY').length;
    const totalGen = allMembers.filter((m) => m.category === 'GENERAL').length;
    const totalDuplicates = allMembers.filter((m) => m.verificationStatus === 'POSSIBLE_DUPLICATE').length;

    container.innerHTML = `
      <div class="w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto text-slate-800">
        <!-- Success Alert Notification -->
        ${this.successNotice ? `
          <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex items-center justify-between gap-3 shadow-sm animate-in fade-in duration-200">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-emerald-700 text-2xl shrink-0">check_circle</span>
              <p class="text-xs sm:text-sm font-semibold">${this.successNotice}</p>
            </div>
            <button id="dismiss-notice-btn" class="text-emerald-700 hover:text-emerald-900 p-1">
              <span class="material-symbols-outlined text-base">close</span>
            </button>
          </div>
        ` : ''}

        <!-- Institutional Header (Restored Approved Design) -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div class="flex items-center gap-2">
              <h2 class="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-700">groups</span>
                সদস্য পরিচিতি ও সেন্ট্রাল ডিরেক্টরি (মোট ৫৯ জন)
              </h2>
              <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-bold">
                অফিশিয়াল ডাটাবেজ
              </span>
            </div>
            <p class="text-xs text-slate-600 mt-1">
              বাংলাদেশ ডেন্টাল পরিষদ (BDP), নওগাঁ জেলা শাখার সম্মানিত উপদেষ্টা (৪), কার্যনির্বাহী পরিষদ (৩১) ও সাধারণ সদস্যবৃন্দ (২৪)
            </p>
          </div>

          <div class="flex items-center gap-2 text-xs">
            <span class="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold shadow-sm">
              কার্যনির্বাহী: <strong class="text-emerald-900">${totalExec}</strong> জন
            </span>
            <span class="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold shadow-sm">
              উপদেষ্টা: <strong class="text-purple-900">${totalAdv}</strong> জন
            </span>
            <span class="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold shadow-sm">
              সাধারণ: <strong class="text-slate-900">${totalGen}</strong> জন
            </span>
          </div>
        </div>

        <!-- Controls: Search & Category Tabs -->
        <div class="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-4">
          <!-- Search Bar -->
          <div class="relative">
            <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-lg">search</span>
            <input
              type="text"
              id="member-search-input"
              value="${this.searchQuery}"
              placeholder="বাংলা নাম, ইংরেজি নাম, মোবাইল নম্বর, BDP ID, রেজি নং বা উপজেলা দিয়ে খুঁজুন..."
              class="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-xs sm:text-sm font-medium"
            />
            ${this.searchQuery ? `
              <button id="clear-search-btn" class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <span class="material-symbols-outlined text-base">close</span>
              </button>
            ` : ''}
          </div>

          <!-- Category Filter Tabs -->
          <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <button class="filter-tab px-3.5 py-2 rounded-lg transition-all ${this.activeCategory === 'ALL' ? 'bg-emerald-900 text-white shadow font-bold' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}" data-category="ALL">
              সকল সদস্য (${allMembers.length})
            </button>
            <button class="filter-tab px-3.5 py-2 rounded-lg transition-all ${this.activeCategory === 'EXECUTIVE' ? 'bg-emerald-900 text-white shadow font-bold' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}" data-category="EXECUTIVE">
              কার্যনির্বাহী পরিষদ (${totalExec})
            </button>
            <button class="filter-tab px-3.5 py-2 rounded-lg transition-all ${this.activeCategory === 'ADVISORY' ? 'bg-purple-900 text-white shadow font-bold' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}" data-category="ADVISORY">
              উপদেষ্টামণ্ডলী (${totalAdv})
            </button>
            <button class="filter-tab px-3.5 py-2 rounded-lg transition-all ${this.activeCategory === 'GENERAL' ? 'bg-emerald-800 text-white shadow font-bold' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}" data-category="GENERAL">
              সাধারণ সদস্য (${totalGen})
            </button>
            ${totalDuplicates > 0 ? `
              <button class="filter-tab px-3.5 py-2 rounded-lg transition-all ${this.activeCategory === 'POSSIBLE_DUPLICATE' ? 'bg-rose-700 text-white shadow font-bold' : 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'}" data-category="POSSIBLE_DUPLICATE">
                সম্ভাব্য ডুপ্লিকেট (${totalDuplicates})
              </button>
            ` : ''}
          </div>
        </div>

        <!-- 3-Tier Structured Member Presentation -->
        ${filtered.length === 0 ? `
          <div class="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3 shadow-sm">
            <span class="material-symbols-outlined text-4xl text-slate-300">person_search</span>
            <h3 class="text-base font-bold text-slate-800">কোনো সদস্য পাওয়া যায়নি</h3>
            <p class="text-xs text-slate-500">অনুসন্ধান বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।</p>
          </div>
        ` : `
          <div class="space-y-8">
            <!-- 1. Executive Committee Section (31 Members in Rank Order) -->
            ${(this.activeCategory === 'ALL' || this.activeCategory === 'EXECUTIVE') && execMembers.length > 0 ? `
              <div class="space-y-4">
                <div class="flex items-center justify-between border-b-2 border-emerald-800 pb-2">
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-emerald-800 text-xl">account_balance</span>
                    <h3 class="text-lg font-bold text-emerald-950">
                      ১. কার্যনির্বাহী পরিষদ (Executive Committee — ${execMembers.length} জন)
                    </h3>
                  </div>
                  <span class="text-xs text-emerald-800 font-semibold bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                    পদমর্যাদা ক্রম ১ থেকে ৩১
                  </span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  ${execMembers.map((m) => this.renderMemberCard(m, isAdmin, currentUser, onNavigate)).join('')}
                </div>
              </div>
            ` : ''}

            <!-- 2. Advisory Council Section (4 Members) -->
            ${(this.activeCategory === 'ALL' || this.activeCategory === 'ADVISORY') && advMembers.length > 0 ? `
              <div class="space-y-4">
                <div class="flex items-center justify-between border-b-2 border-purple-800 pb-2">
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-purple-800 text-xl">military_tech</span>
                    <h3 class="text-lg font-bold text-purple-950">
                      ২. উপদেষ্টামণ্ডলী (Advisory Council — ${advMembers.length} জন)
                    </h3>
                  </div>
                  <span class="text-xs text-purple-800 font-semibold bg-purple-50 px-2.5 py-0.5 rounded border border-purple-200">
                    সম্মানিত উপদেষ্টা পরিষদ
                  </span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  ${advMembers.map((m) => this.renderMemberCard(m, isAdmin, currentUser, onNavigate)).join('')}
                </div>
              </div>
            ` : ''}

            <!-- 3. General Members Section (24 Members) -->
            ${(this.activeCategory === 'ALL' || this.activeCategory === 'GENERAL') && genMembers.length > 0 ? `
              <div class="space-y-4">
                <div class="flex items-center justify-between border-b-2 border-slate-700 pb-2">
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-slate-700 text-xl">badge</span>
                    <h3 class="text-lg font-bold text-slate-900">
                      ৩. সাধারণ সদস্যবৃন্দ (General Members — ${genMembers.length} জন)
                    </h3>
                  </div>
                  <span class="text-xs text-slate-700 font-semibold bg-slate-100 px-2.5 py-0.5 rounded border border-slate-300">
                    ক্রমিক ১ থেকে ২৪
                  </span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  ${genMembers.map((m) => this.renderMemberCard(m, isAdmin, currentUser, onNavigate)).join('')}
                </div>
              </div>
            ` : ''}

            <!-- 4. Possible Duplicates Section if filtered specifically -->
            ${this.activeCategory === 'POSSIBLE_DUPLICATE' && filtered.length > 0 ? `
              <div class="space-y-4">
                <div class="flex items-center justify-between border-b-2 border-rose-600 pb-2">
                  <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-rose-600 text-xl">warning</span>
                    <h3 class="text-lg font-bold text-rose-950">
                      সম্ভাব্য ডুপ্লিকেট এন্ট্রি (${filtered.length} জন)
                    </h3>
                  </div>
                  <span class="text-xs text-rose-700 font-semibold bg-rose-50 px-2.5 py-0.5 rounded border border-rose-200">
                    পর্যালোচনা ও যাচাইকরণ আবশ্যক
                  </span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  ${filtered.map((m) => this.renderMemberCard(m, isAdmin, currentUser, onNavigate)).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        `}
      </div>

      <!-- Edit Member Modal -->
      ${this.editingMember && !this.isSaving ? this.renderEditModal() : ''}

      <!-- Delete Member Confirmation Modal -->
      ${this.deletingMember ? this.renderDeleteModal() : ''}
    `;

    this.attachEventListeners(container, onNavigate);
  }

  private renderMemberCard(m: Member, isAdmin: boolean, currentUser: any, onNavigate?: (tab: string) => void): string {
    const isExec = m.category === 'EXECUTIVE';
    const isAdv = m.category === 'ADVISORY';
    const isOwner = currentUser && (currentUser.centralId === m.centralId || currentUser.linkedUid === m.linkedUid);
    const canEdit = isAdmin || isOwner;

    const statusBadge =
      m.verificationStatus === 'VERIFIED'
        ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200"><span class="material-symbols-outlined text-xs">verified</span> যাচাইকৃত</span>`
        : m.verificationStatus === 'POSSIBLE_DUPLICATE'
        ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200"><span class="material-symbols-outlined text-xs">warning</span> সম্ভাব্য ডুপ্লিকেট</span>`
        : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"><span class="material-symbols-outlined text-xs">schedule</span> যাচাই বাকি</span>`;

    const categoryBadge = isExec
      ? `<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">কার্যনির্বাহী #${m.serial}</span>`
      : isAdv
      ? `<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-100 text-purple-900 border border-purple-200">উপদেষ্টা #${m.serial}</span>`
      : `<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-300">সাধারণ #${m.serial}</span>`;

    return `
      <div class="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between overflow-hidden">
        <div class="p-5 space-y-3.5">
          <!-- Top Row: Badge & Central ID -->
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5">
              ${categoryBadge}
              <span class="text-[11px] font-mono font-bold text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">${m.centralId}</span>
            </div>
            ${statusBadge}
          </div>

          <!-- Member Avatar & Name Block -->
          <div class="flex items-start gap-3.5 pt-1">
            <div class="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
              <img 
                src="${getMemberAvatarUrl(m)}" 
                alt="${m.nameBn}" 
                class="w-full h-full object-cover"
                onerror="this.src='/assets/default-avatar.svg'"
              />
            </div>
            <div class="flex-1 min-w-0">
              <h3 class="text-base font-bold text-slate-900 truncate leading-snug">${m.nameBn}</h3>
              ${m.nameEn ? `<div class="text-xs text-slate-500 truncate font-medium">${m.nameEn}</div>` : ''}
              <div class="inline-block mt-1 text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                ${m.committeePosition}
              </div>
            </div>
          </div>

          <!-- Key Information Details Table -->
          <div class="space-y-1.5 text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div class="flex items-center justify-between">
              <span class="text-slate-500 font-medium">BDP ID:</span>
              <span class="font-mono font-bold text-slate-900">${m.bdpId || '-'}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500 font-medium">রেজিস্ট্রেশন নং:</span>
              <span class="font-mono font-bold text-slate-900">${m.regNo || '-'}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500 font-medium">রক্তের গ্রুপ:</span>
              <span class="font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">${m.bloodGroup || '-'}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500 font-medium">মোবাইল নম্বর:</span>
              <a href="tel:${m.mobile}" class="font-mono font-bold text-emerald-800 hover:text-emerald-950 hover:underline">
                ${m.mobile}
              </a>
            </div>
            ${m.presentAddress ? `
              <div class="pt-1.5 border-t border-slate-200 flex items-start gap-1.5 text-slate-600">
                <span class="material-symbols-outlined text-xs text-slate-400 mt-0.5 shrink-0">location_on</span>
                <span class="line-clamp-2"><strong class="text-slate-700">বর্তমান:</strong> ${m.presentAddress}</span>
              </div>
            ` : ''}
            ${m.chamberAddress ? `
              <div class="pt-1 border-t border-slate-200 flex items-start gap-1.5 text-slate-600">
                <span class="material-symbols-outlined text-xs text-emerald-700 mt-0.5 shrink-0">medical_services</span>
                <span class="line-clamp-2"><strong class="text-emerald-900">চেম্বার:</strong> ${m.chamberAddress}</span>
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Card Footer Actions -->
        <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
          ${canEdit ? `
            <button
              class="edit-member-btn text-emerald-800 hover:text-emerald-950 font-bold hover:bg-emerald-100/60 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5"
              data-id="${m.centralId}"
            >
              <span class="material-symbols-outlined text-sm">edit</span> তথ্য সম্পাদনা
            </button>
          ` : `
            <span class="text-[11px] text-slate-400 font-mono">আইডি: ${m.centralId}</span>
          `}

          ${isAdmin ? `
            <button
              class="delete-member-btn text-rose-600 hover:text-rose-800 font-semibold hover:bg-rose-50 px-2.5 py-1.5 rounded-lg transition flex items-center gap-1"
              data-id="${m.centralId}"
              title="রেকর্ড অপসারণ"
            >
              <span class="material-symbols-outlined text-sm">delete</span> মুছুন
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }

  private renderEditModal(): string {
    const m = this.editingMember!;
    const isCustomPosition = !STANDARD_COMMITTEE_POSITIONS.includes(m.committeePosition || '');
    const currentPhoto = this.stagedPhotoBase64 || getMemberAvatarUrl(m);

    return `
      <div id="edit-member-modal-overlay" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
        <div class="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
          <!-- Modal Header -->
          <div class="px-6 py-4 bg-emerald-900 text-white flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-amber-400">badge</span>
              <div>
                <h3 class="font-bold text-base">সদস্য প্রোফাইল ও পদবি সম্পাদনা</h3>
                <span class="text-xs text-emerald-200 font-mono">সেন্ট্রাল আইডি: ${m.centralId} (স্থায়ী ও অপরিবর্তনীয়)</span>
              </div>
            </div>
            <button id="close-edit-modal-btn" type="button" class="text-white/80 hover:text-white p-1 rounded">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <!-- Modal Body Form -->
          <form id="edit-member-form" class="p-6 space-y-4 overflow-y-auto flex-1 text-xs sm:text-sm">
            <!-- Central ID (Strictly Read-Only & Protected) -->
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
              <div class="flex items-center justify-between">
                <label class="block font-bold text-slate-700">
                  সেন্ট্রাল মেম্বার আইডি (Central ID — অপরিবর্তনীয়)
                </label>
                <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                  Immutable Key
                </span>
              </div>
              <input
                type="text"
                value="${m.centralId}"
                readonly
                disabled
                class="w-full px-3 py-2 rounded-lg bg-slate-100 border border-slate-300 font-mono font-bold text-slate-500 cursor-not-allowed select-none"
              />
              <span class="text-[11px] text-slate-400">
                এই আইডিটি সিস্টেমের অনন্য পরিচিতি এবং ফায়ারস্টোর ডাটাবেজের অপরিবর্তনীয় প্রাইমারি কি।
              </span>
            </div>

            <!-- Native File Explorer Photo Upload with Live Preview & Compression -->
            <div class="bg-emerald-50/50 border border-emerald-200 rounded-xl p-4 space-y-3">
              <label class="block font-bold text-slate-800">
                সদস্যের ছবি (ডিভাইস থেকে ফাইল নির্বাচন করুন)
              </label>
              
              <div class="flex items-center gap-4">
                <!-- Image Preview Avatar -->
                <div class="relative w-20 h-24 rounded-xl overflow-hidden bg-slate-100 border-2 border-emerald-600 shadow-sm shrink-0 flex items-center justify-center">
                  <img
                    id="member-photo-preview"
                    src="${currentPhoto}"
                    alt="প্রোফাইল ছবি"
                    class="w-full h-full object-cover"
                    onerror="this.src='/assets/default-avatar.svg'"
                  />
                </div>

                <div class="space-y-2 flex-1">
                  <!-- Native File Explorer Input -->
                  <input
                    type="file"
                    id="member-photo-file-input"
                    accept="image/jpeg,image/png,image/webp,image/jpg"
                    class="hidden"
                  />
                  <input
                    type="hidden"
                    name="photoUrl"
                    id="member-photo-base64-hidden"
                    value="${this.stagedPhotoBase64 || m.photoUrl || ''}"
                  />

                  <div class="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      id="trigger-photo-upload-btn"
                      class="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-sm transition flex items-center gap-1.5"
                    >
                      <span class="material-symbols-outlined text-sm">photo_camera</span>
                      <span>ফাইল নির্বাচন করুন</span>
                    </button>
                    ${
                      m.photoUrl || this.stagedPhotoBase64
                        ? `
                      <button
                        type="button"
                        id="clear-photo-btn"
                        class="px-3 py-2 rounded-xl border border-rose-300 hover:bg-rose-50 text-rose-700 font-bold text-xs transition flex items-center gap-1"
                      >
                        <span class="material-symbols-outlined text-sm">delete</span>
                        <span>ছবি মুছুন</span>
                      </button>
                    `
                        : ''
                    }
                  </div>
                  <p class="text-[11px] text-slate-500">
                    JPG, PNG বা WebP ফরম্যাট। স্বয়ংক্রিয়ভাবে কম্প্রেস হয়ে ফায়ারস্টোরে সংরক্ষিত হবে।
                  </p>
                </div>
              </div>
            </div>

            <!-- Committee Position (পদ-পদবি) Dropdown + Custom Field -->
            <div class="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <label class="block font-bold text-slate-800">
                কমিটি পদবি / পদমর্যাদা (Committee Position) <span class="text-rose-500">*</span>
              </label>
              
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <select
                    id="committee-position-select"
                    class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-semibold text-slate-800"
                  >
                    ${STANDARD_COMMITTEE_POSITIONS.map(
                      (pos) => `
                      <option value="${pos}" ${!isCustomPosition && m.committeePosition === pos ? 'selected' : ''}>
                        ${pos}
                      </option>
                    `
                    ).join('')}
                    <option value="CUSTOM" ${isCustomPosition ? 'selected' : ''}>অন্যান্য (কাস্টম পদবি লিখুন)</option>
                  </select>
                </div>

                <div>
                  <input
                    type="text"
                    id="committee-position-custom-input"
                    name="committeePosition"
                    value="${m.committeePosition || ''}"
                    placeholder="কাস্টম পদবি লিখুন..."
                    class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-medium ${isCustomPosition ? '' : 'hidden'}"
                    required
                  />
                </div>
              </div>
              <span class="text-[11px] text-slate-500">
                তালিকা থেকে পদবি সিলেক্ট করুন অথবা নিজস্ব পদবি লিখুন। এটি ডিজিটাল আইডি কার্ডে দৃশ্যমান হবে।
              </span>
            </div>

            <!-- Bengali Name -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">
                বাংলা নাম <span class="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="nameBn"
                value="${m.nameBn || ''}"
                required
                class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-medium"
              />
            </div>

            <!-- English Name -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">ইংরেজি নাম (রেফারেন্স)</label>
              <input
                type="text"
                name="nameEn"
                value="${m.nameEn || ''}"
                class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              />
            </div>

            <!-- Two Columns: BDP ID & Reg No -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-800 mb-1">জাতীয় BDP ID</label>
                <input
                  type="text"
                  name="bdpId"
                  value="${m.bdpId || ''}"
                  class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono"
                />
              </div>
              <div>
                <label class="block font-bold text-slate-800 mb-1">রেজিস্ট্রেশন নম্বর</label>
                <input
                  type="text"
                  name="regNo"
                  value="${m.regNo || ''}"
                  class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono"
                />
              </div>
            </div>

            <!-- Two Columns: Mobile & Email -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-800 mb-1">
                  মোবাইল নম্বর <span class="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="mobile"
                  value="${m.mobile || ''}"
                  required
                  class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono font-bold"
                />
              </div>
              <div>
                <label class="block font-bold text-slate-800 mb-1">ইমেইল ঠিকানা</label>
                <input
                  type="email"
                  name="email"
                  value="${m.email || ''}"
                  class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <!-- Two Columns: Blood Group & Verification Status -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-800 mb-1">রক্তের গ্রুপ</label>
                <select name="bloodGroup" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none">
                  <option value="" ${!m.bloodGroup ? 'selected' : ''}>- নির্বাচন করুন -</option>
                  <option value="A+" ${m.bloodGroup === 'A+' ? 'selected' : ''}>A+</option>
                  <option value="A-" ${m.bloodGroup === 'A-' ? 'selected' : ''}>A-</option>
                  <option value="B+" ${m.bloodGroup === 'B+' ? 'selected' : ''}>B+</option>
                  <option value="B-" ${m.bloodGroup === 'B-' ? 'selected' : ''}>B-</option>
                  <option value="O+" ${m.bloodGroup === 'O+' ? 'selected' : ''}>O+</option>
                  <option value="O-" ${m.bloodGroup === 'O-' ? 'selected' : ''}>O-</option>
                  <option value="AB+" ${m.bloodGroup === 'AB+' ? 'selected' : ''}>AB+</option>
                  <option value="AB-" ${m.bloodGroup === 'AB-' ? 'selected' : ''}>AB-</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-800 mb-1">যাচাইকরণ স্ট্যাটাস</label>
                <select name="verificationStatus" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-semibold">
                  <option value="VERIFIED" ${m.verificationStatus === 'VERIFIED' ? 'selected' : ''}>যাচাইকৃত (Verified)</option>
                  <option value="PENDING_VERIFICATION" ${m.verificationStatus === 'PENDING_VERIFICATION' ? 'selected' : ''}>যাচাই বাকি (Pending)</option>
                  <option value="POSSIBLE_DUPLICATE" ${m.verificationStatus === 'POSSIBLE_DUPLICATE' ? 'selected' : ''}>সম্ভাব্য ডুপ্লিকেট (Possible Duplicate)</option>
                </select>
              </div>
            </div>

            <!-- Present Address (Editable) -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">
                বর্তমান ও স্থায়ী ঠিকানা (গ্রাম/মহল্লা, ডাকঘর, উপজেলা, জেলা)
              </label>
              <textarea
                name="presentAddress"
                rows="2"
                placeholder="যেমন: দাঐল, ফেটগ্রাম, মান্দা, নওগাঁ"
                class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              >${m.presentAddress || ''}</textarea>
            </div>

            <!-- Chamber Address (Editable) -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">
                চেম্বার / কর্মস্থলের ঠিকানা (ক্লিনিক বা চেম্বারের নাম ও বাজার/রোড)
              </label>
              <textarea
                name="chamberAddress"
                rows="2"
                placeholder="যেমন: তানিয়া ডেন্টাল কেয়ার, ডিষ্ট্রিক্ট গেট রোড, নওগাঁ সদর"
                class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              >${m.chamberAddress || ''}</textarea>
            </div>

            <!-- Modal Footer -->
            <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                id="cancel-edit-btn"
                class="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold transition"
              >
                বাতিল
              </button>
              <button
                type="submit"
                id="submit-edit-btn"
                class="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow transition flex items-center gap-2"
                ${this.isSaving ? 'disabled' : ''}
              >
                ${this.isSaving ? `<span class="material-symbols-outlined text-sm animate-spin">progress_activity</span> সংরক্ষণ হচ্ছে...` : `<span class="material-symbols-outlined text-sm">save</span> সংরক্ষণ করুন`}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  private renderDeleteModal(): string {
    const m = this.deletingMember!;
    return `
      <div id="delete-member-modal-overlay" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-rose-300 animate-in fade-in zoom-in-95 duration-150">
          <div class="w-12 h-12 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-xl mx-auto">
            <span class="material-symbols-outlined text-2xl">warning</span>
          </div>
          <div class="text-center">
            <h3 class="text-lg font-bold text-slate-900">সদস্য রেকর্ড অপসারণ নিশ্চিতকরণ</h3>
            <p class="text-xs text-slate-600 mt-1">
              আপনি কি নিশ্চিত যে আপনি <span class="font-bold text-slate-900">${m.nameBn}</span> (${m.centralId})-এর সদস্য রেকর্ডটি স্থায়ীভাবে মুছে ফেলতে চান?
            </p>
          </div>

          <div class="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-1 text-slate-700">
            <div class="flex justify-between">
              <span class="text-slate-500">পদবি:</span>
              <span class="font-bold text-slate-800">${m.committeePosition}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">BDP ID:</span>
              <span class="font-mono font-bold text-slate-800">${m.bdpId || '-'}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">মোবাইল:</span>
              <span class="font-mono font-bold text-slate-800">${m.mobile}</span>
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-800 mb-1">মুছে ফেলার কারণ (অডিট ট্রেইল)</label>
            <input
              type="text"
              id="delete-reason-input"
              value="${this.deleteReason}"
              placeholder="যেমন: ডুপ্লিকেট এন্ট্রি বা ভুল রেকর্ড..."
              class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div class="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              id="cancel-delete-btn"
              class="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs transition"
            >
              বাতিল
            </button>
            <button
              type="button"
              id="confirm-delete-btn"
              class="px-5 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shadow transition flex items-center gap-1.5"
            >
              <span class="material-symbols-outlined text-sm">delete</span> হ্যাঁ, মুছে ফেলুন
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private attachEventListeners(container: HTMLElement, onNavigate?: (tab: string) => void) {
    // Dismiss success notice
    container.querySelector('#dismiss-notice-btn')?.addEventListener('click', () => {
      this.successNotice = null;
      this.render(container, onNavigate);
    });

    // Search Input
    const searchInput = container.querySelector('#member-search-input') as HTMLInputElement;
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = (e.target as HTMLInputElement).value;
        this.render(container, onNavigate);
      });
    }

    const clearSearch = container.querySelector('#clear-search-btn');
    if (clearSearch) {
      clearSearch.addEventListener('click', () => {
        this.searchQuery = '';
        this.render(container, onNavigate);
      });
    }

    // Category Tabs
    container.querySelectorAll('.filter-tab').forEach((tab) => {
      tab.addEventListener('click', (e) => {
        const cat = (e.currentTarget as HTMLElement).dataset.category || 'ALL';
        this.activeCategory = cat;
        this.render(container, onNavigate);
      });
    });

    // Edit Member Buttons
    container.querySelectorAll('.edit-member-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).dataset.id;
        if (id) {
          const m = storage.getMemberById(id);
          if (m) {
            this.editingMember = { ...m };
            this.stagedPhotoBase64 = null;
            this.render(container, onNavigate);
          }
        }
      });
    });

    // Close / Cancel Edit Modal
    container.querySelector('#close-edit-modal-btn')?.addEventListener('click', () => {
      document.getElementById('edit-member-modal-overlay')?.remove();
      this.editingMember = null;
      this.stagedPhotoBase64 = null;
      this.render(container, onNavigate);
    });
    container.querySelector('#cancel-edit-btn')?.addEventListener('click', () => {
      document.getElementById('edit-member-modal-overlay')?.remove();
      this.editingMember = null;
      this.stagedPhotoBase64 = null;
      this.render(container, onNavigate);
    });

    // Position Select / Custom Input Sync
    const posSelect = container.querySelector('#committee-position-select') as HTMLSelectElement;
    const posCustomInput = container.querySelector('#committee-position-custom-input') as HTMLInputElement;
    if (posSelect && posCustomInput) {
      posSelect.addEventListener('change', () => {
        if (posSelect.value === 'CUSTOM') {
          posCustomInput.classList.remove('hidden');
          posCustomInput.value = '';
          posCustomInput.focus();
        } else {
          posCustomInput.classList.add('hidden');
          posCustomInput.value = posSelect.value;
        }
      });
    }

    // Photo Upload File Input Trigger & Canvas Compression
    const fileInput = container.querySelector('#member-photo-file-input') as HTMLInputElement;
    const triggerUploadBtn = container.querySelector('#trigger-photo-upload-btn');
    const photoPreviewImg = container.querySelector('#member-photo-preview') as HTMLImageElement;
    const hiddenPhotoInput = container.querySelector('#member-photo-base64-hidden') as HTMLInputElement;
    const clearPhotoBtn = container.querySelector('#clear-photo-btn');

    if (triggerUploadBtn && fileInput) {
      triggerUploadBtn.addEventListener('click', () => {
        fileInput.click();
      });

      fileInput.addEventListener('change', async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;

        try {
          // Native file compression using HTML5 Canvas
          const compressed = await compressImageFile(file, 400, 0.85);
          this.stagedPhotoBase64 = compressed;
          if (photoPreviewImg) photoPreviewImg.src = compressed;
          if (hiddenPhotoInput) hiddenPhotoInput.value = compressed;
        } catch (err: any) {
          alert('ছবি প্রক্রিয়াকরণে সমস্যা: ' + err.message);
        }
      });
    }

    if (clearPhotoBtn) {
      clearPhotoBtn.addEventListener('click', () => {
        this.stagedPhotoBase64 = '';
        if (photoPreviewImg) photoPreviewImg.src = '/assets/default-avatar.svg';
        if (hiddenPhotoInput) hiddenPhotoInput.value = '';
      });
    }

    // Form Submit Handler (PREVENT DOM DETACHMENT & PREVENT MEMBER DISAPPEARING)
    const editForm = container.querySelector('#edit-member-form') as HTMLFormElement;
    if (editForm && this.editingMember) {
      editForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        // 1. EXTRACT DATA FIRST BEFORE TOUCHING DOM
        const formData = new FormData(editForm);
        const targetCentralId = this.editingMember!.centralId;
        const targetCategory = this.editingMember!.category;

        // Position logic: custom input or select
        const finalPosition =
          posSelect && posSelect.value === 'CUSTOM'
            ? (posCustomInput?.value || '').trim() || 'সাধারণ সদস্য'
            : posSelect?.value || posCustomInput?.value || this.editingMember!.committeePosition;

        const photoVal = this.stagedPhotoBase64 !== null
          ? this.stagedPhotoBase64
          : (formData.get('photoUrl') as string || this.editingMember!.photoUrl || '').trim();

        const updates: Partial<Member> = {
          nameBn: (formData.get('nameBn') as string || '').trim(),
          nameEn: (formData.get('nameEn') as string || '').trim(),
          committeePosition: finalPosition,
          bdpId: (formData.get('bdpId') as string || '').trim(),
          nationalBdpId: (formData.get('bdpId') as string || '').trim(),
          regNo: (formData.get('regNo') as string || '').trim(),
          smfRegNo: (formData.get('regNo') as string || '').trim(),
          mobile: (formData.get('mobile') as string || '').trim(),
          email: (formData.get('email') as string || '').trim(),
          bloodGroup: formData.get('bloodGroup') as string || '',
          verificationStatus: formData.get('verificationStatus') as MemberVerificationStatus,
          presentAddress: (formData.get('presentAddress') as string || '').trim(),
          chamberAddress: (formData.get('chamberAddress') as string || '').trim(),
          photoUrl: photoVal,
          hasVerifiedPhoto: Boolean(photoVal && photoVal.trim() !== ''),
        };

        // 2. SHOW SPINNER IN SUBMIT BUTTON WITHOUT WIPING DOM
        const submitBtn = editForm.querySelector('#submit-edit-btn') as HTMLButtonElement;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = `<span class="material-symbols-outlined text-sm animate-spin">progress_activity</span> সংরক্ষণ হচ্ছে...`;
        }
        this.isSaving = true;

        // 3. SAFE PERSISTENCE VIA STORAGE MANAGER
        const res = await storage.updateMember(targetCentralId, updates);
        this.isSaving = false;

        if (res.success) {
          // 4. CLEANLY CLOSE MODAL ON SUCCESS
          document.getElementById('edit-member-modal-overlay')?.remove();
          this.editingMember = null;
          this.stagedPhotoBase64 = null;
          this.successNotice = `সদস্য "${updates.nameBn}" (${targetCentralId})-এর তথ্য ফায়ারস্টোর ও লোকাল স্টোরেজে সফলভাবে সংরক্ষিত হয়েছে।`;
          if (this.activeCategory === 'POSSIBLE_DUPLICATE' && updates.verificationStatus !== 'POSSIBLE_DUPLICATE') {
            this.activeCategory = targetCategory || 'ALL';
          }
          this.render(container, onNavigate);
        } else {
          // On failure: keep modal open so user inputs are preserved
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `সংরক্ষণ করুন`;
          }
          alert('সংরক্ষণ ত্রুটি: ' + res.error);
        }
      });
    }

    // Delete Member Buttons
    container.querySelectorAll('.delete-member-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).dataset.id;
        if (id) {
          const m = storage.getMemberById(id);
          if (m) {
            this.deletingMember = m;
            this.deleteReason = '';
            this.render(container, onNavigate);
          }
        }
      });
    });

    container.querySelector('#cancel-delete-btn')?.addEventListener('click', () => {
      document.getElementById('delete-member-modal-overlay')?.remove();
      this.deletingMember = null;
      this.render(container, onNavigate);
    });

    container.querySelector('#confirm-delete-btn')?.addEventListener('click', async () => {
      const reasonInput = container.querySelector('#delete-reason-input') as HTMLInputElement;
      const reason = reasonInput ? reasonInput.value : '';
      const id = this.deletingMember!.centralId;
      await storage.deleteMember(id, reason);
      document.getElementById('delete-member-modal-overlay')?.remove();
      this.deletingMember = null;
      this.successNotice = `সদস্য রেকর্ড (${id}) সফলভাবে অপসারণ করা হয়েছে।`;
      this.render(container, onNavigate);
    });
  }
}

export const memberDirectoryView = new MemberDirectoryView();
export default memberDirectoryView;
