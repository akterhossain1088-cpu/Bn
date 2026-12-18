import storage from '../utils/storage.ts';
import { Member, MemberVerificationStatus, Role, UserAccount } from '../types/bdp.ts';
import { getMemberAvatarUrl } from '../assets/avatar.ts';
import { compressImageFile } from '../utils/imageUtils.ts';
import { maskEmail } from '../utils/masking.ts';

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

export class AdminUserManagementView {
  private activeSectionTab: 'MEMBERS' | 'USERS' | 'AUDIT' | 'SMS' = 'MEMBERS';
  private searchQuery: string = '';
  private filterCategory: string = 'ALL';
  private editingMember: Member | null = null;
  private isCreatingUserModalOpen: boolean = false;
  private isSyncing: boolean = false;
  private isSaving: boolean = false;
  private successNotice: string | null = null;
  private errorNotice: string | null = null;
  private stagedPhotoBase64: string | null = null;
  private smsGatewayChecked: boolean = false;
  private smsGatewayConfigured: boolean = false;
  private smsTestFeedback: { type: 'success' | 'error'; text: string } | null = null;

  public render(container: HTMLElement) {
    const allMembers = storage.getMembers();
    const allUsers = storage.getUserAccounts();
    const auditLogs = storage.getFinancialAuditLogs();
    const resetRequests = storage.getResetRequests();
    const pendingResetRequests = resetRequests.filter((r) => r.status === 'PENDING');

    const pendingUsers = allUsers.filter((u) => u.status === 'PENDING_APPROVAL');
    const approvedUsers = allUsers.filter((u) => u.status !== 'PENDING_APPROVAL');

    // Filter members
    const filteredMembers = allMembers.filter((m) => {
      if (this.filterCategory === 'EXECUTIVE' && m.category !== 'EXECUTIVE') return false;
      if (this.filterCategory === 'ADVISORY' && m.category !== 'ADVISORY') return false;
      if (this.filterCategory === 'GENERAL' && m.category !== 'GENERAL') return false;
      if (this.filterCategory === 'POSSIBLE_DUPLICATE' && m.verificationStatus !== 'POSSIBLE_DUPLICATE') return false;

      if (this.searchQuery.trim()) {
        const q = this.searchQuery.trim().toLowerCase();
        return (
          m.nameBn.toLowerCase().includes(q) ||
          (m.nameEn || '').toLowerCase().includes(q) ||
          m.mobile.includes(q) ||
          (m.bdpId || '').includes(q) ||
          (m.regNo || '').includes(q) ||
          (m.committeePosition || '').toLowerCase().includes(q) ||
          (m.presentAddress || '').toLowerCase().includes(q) ||
          (m.chamberAddress || '').toLowerCase().includes(q) ||
          (m.centralId || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    const duplicateCount = allMembers.filter((m) => m.verificationStatus === 'POSSIBLE_DUPLICATE').length;

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Success Alert Notification -->
        ${
          this.successNotice
            ? `
          <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex items-center justify-between gap-3 shadow-sm animate-in fade-in duration-200">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-emerald-700 text-2xl shrink-0">check_circle</span>
              <p class="text-xs sm:text-sm font-semibold">${this.successNotice}</p>
            </div>
            <button id="dismiss-admin-notice-btn" class="text-emerald-700 hover:text-emerald-900 p-1">
              <span class="material-symbols-outlined text-base">close</span>
            </button>
          </div>
        `
            : ''
        }

        <!-- Error Alert Notification -->
        ${
          this.errorNotice
            ? `
          <div class="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 flex items-center justify-between gap-3 shadow-sm animate-in fade-in duration-200">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-rose-700 text-2xl shrink-0">error</span>
              <p class="text-xs sm:text-sm font-semibold">${this.errorNotice}</p>
            </div>
            <button id="dismiss-admin-error-btn" class="text-rose-700 hover:text-rose-900 p-1">
              <span class="material-symbols-outlined text-base">close</span>
            </button>
          </div>
        `
            : ''
        }

        <!-- Admin Panel Header -->
        <div class="bg-slate-900 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div class="flex items-center gap-2 mb-2">
              <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                <span class="material-symbols-outlined text-xs align-middle">shield</span> কেন্দ্রীয় অ্যাডমিন কনসোল
              </span>
              <span class="text-xs text-slate-400 font-mono">আইডি সুরক্ষা • রোল ম্যানেজমেন্ট • অডিট ট্রেইল</span>
            </div>
            <h1 class="text-2xl font-bold">ইউজার, মেম্বার ও ডাটাবেজ প্রশাসন</h1>
            <p class="text-xs sm:text-sm text-slate-300 mt-1">
              সদস্য প্রোফাইল সম্পাদনা, পদবি হালনাগাদ, ছবি আপলোড, মোবাইল লগইন অ্যাকাউন্ট সৃষ্টি এবং রেজিস্ট্রেশন অনুমোদন।
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              id="open-create-user-modal-btn"
              class="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-emerald-950 rounded-xl text-xs sm:text-sm font-bold shadow-md transition flex items-center gap-2"
            >
              <span class="material-symbols-outlined text-sm">person_add</span>
              <span>+ নতুন সদস্য লগইন তৈরি</span>
            </button>

            <button
              id="sync-firestore-btn"
              class="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow transition flex items-center gap-2 ${
                this.isSyncing ? 'opacity-50 pointer-events-none' : ''
              }"
            >
              ${
                this.isSyncing
                  ? `<span class="material-symbols-outlined text-sm animate-spin">progress_activity</span> সিঙ্ক হচ্ছে...`
                  : `<span class="material-symbols-outlined text-sm">cloud_sync</span> ফায়ারস্টোর রি-সিঙ্ক`
              }
            </button>
          </div>
        </div>

        <!-- Top Section Tabs (Member Records vs User Accounts vs Audit Logs) -->
        <div class="flex border-b border-slate-200 gap-2 font-bold text-xs sm:text-sm">
          <button
            class="section-tab-btn py-3 px-4 border-b-2 transition flex items-center gap-2 ${
              this.activeSectionTab === 'MEMBERS'
                ? 'border-emerald-800 text-emerald-900 bg-emerald-50/60 rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }"
            data-tab="MEMBERS"
          >
            <span class="material-symbols-outlined text-base">groups</span>
            <span>১. সদস্য ডাটাবেজ (${allMembers.length} জন)</span>
          </button>

          <button
            class="section-tab-btn py-3 px-4 border-b-2 transition flex items-center gap-2 relative ${
              this.activeSectionTab === 'USERS'
                ? 'border-emerald-800 text-emerald-900 bg-emerald-50/60 rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }"
            data-tab="USERS"
          >
            <span class="material-symbols-outlined text-base">manage_accounts</span>
            <span>২. ইউজার লগইন ও অনুমোদন (${allUsers.length})</span>
            ${
              pendingUsers.length + pendingResetRequests.length > 0
                ? `<span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold animate-pulse">${pendingUsers.length + pendingResetRequests.length} বাকি</span>`
                : ''
            }
          </button>

          <button
            class="section-tab-btn py-3 px-4 border-b-2 transition flex items-center gap-2 ${
              this.activeSectionTab === 'AUDIT'
                ? 'border-emerald-800 text-emerald-900 bg-emerald-50/60 rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }"
            data-tab="AUDIT"
          >
            <span class="material-symbols-outlined text-base">history</span>
            <span>৩. অডিট ট্রেইল ও লগ (${auditLogs.length})</span>
          </button>

          <button
            class="section-tab-btn py-3 px-4 border-b-2 transition flex items-center gap-2 ${
              this.activeSectionTab === 'SMS'
                ? 'border-emerald-800 text-emerald-900 bg-emerald-50/60 rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }"
            data-tab="SMS"
          >
            <span class="material-symbols-outlined text-base">sms</span>
            <span>৪. SMS ও OTP সেটিংস</span>
          </button>
        </div>

        <!-- Metrics Overview -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div class="text-xs text-slate-500">মোট সদস্য এন্ট্রি</div>
            <div class="text-2xl font-bold text-slate-800">${allMembers.length} জন</div>
            <div class="text-[11px] text-emerald-700 mt-0.5">সবগুলো স্থায়ী সেন্ট্রাল ID যুক্ত</div>
          </div>
          <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div class="text-xs text-slate-500">সক্রিয় ইউজার অ্যাকাউন্ট</div>
            <div class="text-2xl font-bold text-slate-800">${approvedUsers.length} টি</div>
            <div class="text-[11px] text-emerald-600 mt-0.5">মোবাইল + পাসওয়ার্ড লগইন</div>
          </div>
          <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div class="text-xs text-slate-500">অনুমোদনের অপেক্ষায়</div>
            <div class="text-2xl font-bold ${pendingUsers.length > 0 ? 'text-rose-600' : 'text-slate-800'}">
              ${pendingUsers.length} জন
            </div>
            <div class="text-[11px] text-slate-500 mt-0.5">অ্যাডমিন অনুমোদন আবশ্যক</div>
          </div>
          <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div class="text-xs text-slate-500">সম্ভাব্য ডুপ্লিকেট</div>
            <div class="text-2xl font-bold text-amber-600">${duplicateCount} টি</div>
            <div class="text-[11px] text-amber-600 mt-0.5">তথ্য সংরক্ষিত ও সুরক্ষিত</div>
          </div>
        </div>

        <!-- TAB 1: MEMBERS MANAGEMENT TABLE -->
        ${
          this.activeSectionTab === 'MEMBERS'
            ? `
          <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <!-- Table Controls -->
            <div class="p-4 border-b border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div class="relative w-full sm:w-80">
                <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">search</span>
                <input
                  type="text"
                  id="admin-search-input"
                  value="${this.searchQuery}"
                  placeholder="নাম, মোবাইল বা BDP ID দিয়ে খুঁজুন..."
                  class="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div class="flex gap-1.5 text-xs w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0 font-medium">
                <button class="admin-tab px-3 py-1 rounded-md transition ${
                  this.filterCategory === 'ALL' ? 'bg-slate-800 text-white font-bold' : 'bg-slate-100 text-slate-600'
                }" data-cat="ALL">সব (${allMembers.length})</button>
                <button class="admin-tab px-3 py-1 rounded-md transition ${
                  this.filterCategory === 'EXECUTIVE' ? 'bg-slate-800 text-white font-bold' : 'bg-slate-100 text-slate-600'
                }" data-cat="EXECUTIVE">কার্যনির্বাহী (৩১)</button>
                <button class="admin-tab px-3 py-1 rounded-md transition ${
                  this.filterCategory === 'ADVISORY' ? 'bg-slate-800 text-white font-bold' : 'bg-slate-100 text-slate-600'
                }" data-cat="ADVISORY">উপদেষ্টা (৪)</button>
                <button class="admin-tab px-3 py-1 rounded-md transition ${
                  this.filterCategory === 'GENERAL' ? 'bg-slate-800 text-white font-bold' : 'bg-slate-100 text-slate-600'
                }" data-cat="GENERAL">সাধারণ (২৪)</button>
                ${
                  duplicateCount > 0
                    ? `
                  <button class="admin-tab px-3 py-1 rounded-md transition ${
                    this.filterCategory === 'POSSIBLE_DUPLICATE' ? 'bg-rose-600 text-white font-bold' : 'bg-rose-50 text-rose-700'
                  }" data-cat="POSSIBLE_DUPLICATE">ডুপ্লিকেট (${duplicateCount})</button>
                `
                    : ''
                }
              </div>
            </div>

            <!-- Table -->
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs border-collapse">
                <thead class="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                  <tr>
                    <th class="py-3 px-4">ছবি</th>
                    <th class="py-3 px-4">কেন্দ্রীয় ID</th>
                    <th class="py-3 px-4">নাম (বাংলা ও ইংরেজি)</th>
                    <th class="py-3 px-4">পদবি ও ক্যাটাগরি</th>
                    <th class="py-3 px-4">BDP ID / রেজি:</th>
                    <th class="py-3 px-4">মোবাইল নম্বর</th>
                    <th class="py-3 px-4">ঠিকানা</th>
                    <th class="py-3 px-4">স্ট্যাটাস</th>
                    <th class="py-3 px-4 text-right">পদক্ষেপ</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${filteredMembers
                    .map(
                      (m) => `
                    <tr class="hover:bg-slate-50 transition">
                      <td class="py-2.5 px-4">
                        <img
                          src="${getMemberAvatarUrl(m)}"
                          alt="${m.nameBn}"
                          class="w-9 h-9 rounded-full object-cover border border-slate-200 shadow-inner"
                          onerror="this.src='/assets/default-avatar.svg'"
                        />
                      </td>
                      <td class="py-3 px-4 font-mono font-bold text-slate-700">${m.centralId}</td>
                      <td class="py-3 px-4">
                        <div class="font-bold text-slate-900">${m.nameBn}</div>
                        ${m.nameEn ? `<div class="text-[11px] text-slate-400">${m.nameEn}</div>` : ''}
                      </td>
                      <td class="py-3 px-4">
                        <div class="font-bold text-emerald-800">${m.committeePosition}</div>
                        <div class="text-[10px] text-slate-400 font-medium">${m.category} #${m.serial}</div>
                      </td>
                      <td class="py-3 px-4 font-mono">
                        <div class="text-slate-800 font-bold">${m.bdpId || '-'}</div>
                        <div class="text-[10px] text-slate-400">রেজি: ${m.regNo || '-'}</div>
                      </td>
                      <td class="py-3 px-4 font-mono text-slate-700 font-semibold">${m.mobile}</td>
                      <td class="py-3 px-4 text-[11px] text-slate-500 max-w-xs truncate">
                        ${m.presentAddress || m.chamberAddress || '-'}
                      </td>
                      <td class="py-3 px-4">
                        ${
                          m.verificationStatus === 'VERIFIED'
                            ? `<span class="px-2 py-0.5 rounded text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">যাচাইকৃত</span>`
                            : m.verificationStatus === 'POSSIBLE_DUPLICATE'
                            ? `<span class="px-2 py-0.5 rounded text-[11px] bg-rose-50 text-rose-700 border border-rose-200 font-semibold">সম্ভাব্য ডুপ্লিকেট</span>`
                            : `<span class="px-2 py-0.5 rounded text-[11px] bg-amber-50 text-amber-700 border border-amber-200 font-semibold">যাচাই বাকি</span>`
                        }
                      </td>
                      <td class="py-3 px-4 text-right space-x-1">
                        <button class="admin-edit-btn px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-bold text-xs inline-flex items-center gap-1 transition" data-id="${
                          m.centralId
                        }" title="সম্পাদনা">
                          <span class="material-symbols-outlined text-sm">edit</span> এডিট
                        </button>
                      </td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
            : ''
        }

        <!-- TAB 2: USER LOGIN ACCOUNTS & APPROVALS -->
        ${
          this.activeSectionTab === 'USERS'
            ? `
          <div class="space-y-6">
            <!-- Pending Approvals Box -->
            <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div class="p-4 bg-amber-50/60 border-b border-amber-200 flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-amber-700">hourglass_top</span>
                  <h3 class="text-sm font-bold text-amber-950">
                    রেজিস্ট্রেশন অনুমোদনের অপেক্ষমাণ তালিকা (${pendingUsers.length} জন)
                  </h3>
                </div>
                <span class="text-xs text-amber-800">অ্যাডমিন কর্তৃক অনুমোদন দিলে তবেই সদস্য ডিরেক্টরি ও আইডি কার্ড অ্যাক্সেস পাবেন</span>
              </div>

              ${
                pendingUsers.length === 0
                  ? `
                <div class="p-8 text-center text-slate-500 text-xs space-y-1">
                  <span class="material-symbols-outlined text-3xl text-emerald-600">check_circle</span>
                  <p class="font-bold text-slate-700 text-sm">কোনো পেন্ডিং রেজিস্ট্রেশন নেই</p>
                  <p>সকল সদস্য অ্যাকাউন্ট অনুমোদিত ও কার্যকর রয়েছে।</p>
                </div>
              `
                  : `
                <div class="overflow-x-auto">
                  <table class="w-full text-left text-xs border-collapse">
                    <thead class="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                      <tr>
                        <th class="py-3 px-4">আবেদনকারীর নাম</th>
                        <th class="py-3 px-4">সেন্ট্রাল ID</th>
                        <th class="py-3 px-4">মোবাইল (লগইন আইডি)</th>
                        <th class="py-3 px-4">ইমেইল</th>
                        <th class="py-3 px-4">রেজিস্ট্রেশনের সময়</th>
                        <th class="py-3 px-4 text-right">সিদ্ধান্ত</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      ${pendingUsers
                        .map(
                          (u) => `
                        <tr class="hover:bg-amber-50/30 transition">
                          <td class="py-3 px-4 font-bold text-slate-900">${u.nameBn || u.memberNameBn || 'নামবিহীন'}</td>
                          <td class="py-3 px-4 font-mono font-bold text-emerald-800">${u.memberCentralId || u.centralId || '-'}</td>
                          <td class="py-3 px-4 font-mono font-bold text-slate-800">${u.mobile}</td>
                          <td class="py-3 px-4 text-slate-500 font-mono text-[11px]">${maskEmail(u.email || '')}</td>
                          <td class="py-3 px-4 text-slate-400 text-[11px]">${u.createdAt ? new Date(u.createdAt).toLocaleDateString('bn-BD') : '-'}</td>
                          <td class="py-3 px-4 text-right space-x-2">
                            <button
                              class="approve-user-btn px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs inline-flex items-center gap-1 shadow-sm transition"
                              data-uid="${u.uid}"
                            >
                              <span class="material-symbols-outlined text-xs">check</span> অনুমোদন করুন
                            </button>
                            <button
                              class="reject-user-btn px-3 py-1.5 rounded-lg border border-rose-300 hover:bg-rose-50 text-rose-700 font-bold text-xs inline-flex items-center gap-1 transition"
                              data-uid="${u.uid}"
                            >
                              <span class="material-symbols-outlined text-xs">close</span> বাতিল
                            </button>
                          </td>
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

            <!-- Password Reset Requests Box -->
            <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div class="p-4 bg-amber-50/70 border-b border-amber-200 flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-amber-700">lock_reset</span>
                  <h3 class="text-sm font-bold text-amber-950">
                    পাসওয়ার্ড রিসেট অনুরোধসমূহ (${pendingResetRequests.length} টি অপেক্ষমাণ)
                  </h3>
                </div>
                <span class="text-xs text-amber-800">লগইন স্ক্রিন থেকে সদস্যদের দাখিলকৃত পাসওয়ার্ড রিসেট আবেদন</span>
              </div>

              ${
                pendingResetRequests.length === 0
                  ? `
                <div class="p-6 text-center text-slate-500 text-xs">
                  <span class="material-symbols-outlined text-3xl text-emerald-600 block mb-1">lock_open</span>
                  <p class="font-bold text-slate-700 text-sm">কোনো পেন্ডিং পাসওয়ার্ড রিসেট অনুরোধ নেই</p>
                  <p class="text-slate-400 mt-0.5">সদস্যরা লগইনের "পাসওয়ার্ড ভুলে গেছেন?" অপশন থেকে অনুরোধ করলে তা এখানে অনুমোদনের জন্য প্রদর্শিত হবে।</p>
                </div>
              `
                  : `
                <div class="overflow-x-auto">
                  <table class="w-full text-left text-xs border-collapse">
                    <thead class="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                      <tr>
                        <th class="py-3 px-4">অনুরোধের সময়</th>
                        <th class="py-3 px-4">মোবাইল নম্বর</th>
                        <th class="py-3 px-4">সদস্যের নাম ও সেন্ট্রাল ID</th>
                        <th class="py-3 px-4">স্ট্যাটাস</th>
                        <th class="py-3 px-4 text-right">পদক্ষেপ</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      ${pendingResetRequests
                        .map((r) => {
                          const cleanMob = storage.normalizeMobileNumber(r.mobile);
                          const matchingMember = allMembers.find(
                            (m) => storage.normalizeMobileNumber(m.mobile) === cleanMob || m.centralId === r.mobile
                          );
                          const matchingUser = allUsers.find(
                            (u) => storage.normalizeMobileNumber(u.mobile) === cleanMob || u.memberCentralId === r.mobile
                          );
                          const memberName = matchingMember?.nameBn || matchingUser?.nameBn || 'অজ্ঞাত সদস্য';
                          const centralId = matchingMember?.centralId || matchingUser?.memberCentralId || '-';
                          const uid = matchingUser?.uid || '';

                          return `
                            <tr class="hover:bg-amber-50/30 transition">
                              <td class="py-3 px-4 text-slate-500 font-mono text-[11px]">
                                ${r.requestedAt ? new Date(r.requestedAt).toLocaleString('bn-BD') : '-'}
                              </td>
                              <td class="py-3 px-4 font-mono font-bold text-slate-800">${r.mobile}</td>
                              <td class="py-3 px-4">
                                <div class="font-bold text-slate-900">${memberName}</div>
                                <div class="text-[10px] text-slate-400 font-mono">${centralId}</div>
                              </td>
                              <td class="py-3 px-4">
                                <span class="px-2 py-0.5 rounded text-[10px] bg-amber-100 text-amber-900 font-bold border border-amber-300">
                                  অপেক্ষমাণ (PENDING)
                                </span>
                              </td>
                              <td class="py-3 px-4 text-right">
                                <button
                                  class="admin-resolve-reset-request-btn px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs inline-flex items-center gap-1 shadow-sm transition"
                                  data-uid="${uid}"
                                  data-reqid="${r.id}"
                                  data-mobile="${r.mobile}"
                                  data-name="${memberName}"
                                  data-cid="${centralId}"
                                >
                                  <span class="material-symbols-outlined text-xs">check_circle</span>
                                  অনুমোদন ও প্রাথমিক পাসওয়ার্ড (123456) দিন
                                </button>
                              </td>
                            </tr>
                          `;
                        })
                        .join('')}
                    </tbody>
                  </table>
                </div>
              `
              }
            </div>

            <!-- Approved User Accounts List -->
            <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div class="p-4 border-b border-slate-200 flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-emerald-700">verified_user</span>
                  <h3 class="text-sm font-bold text-slate-900">
                    কার্যকর ও অনুমোদিত ইউজার লগইন অ্যাকাউন্টসমূহ (${approvedUsers.length} টি)
                  </h3>
                </div>
                <button
                  id="open-create-user-modal-btn-2"
                  class="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-sm"
                >
                  <span class="material-symbols-outlined text-xs">add</span> নতুন অ্যাকাউন্ট তৈরি
                </button>
              </div>

              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs border-collapse">
                  <thead class="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                    <tr>
                      <th class="py-3 px-4">নাম</th>
                      <th class="py-3 px-4">সংযুক্ত সেন্ট্রাল ID</th>
                      <th class="py-3 px-4">মোবাইল (ইউজার আইডি)</th>
                      <th class="py-3 px-4">অ্যাসাইন্ড রোল</th>
                      <th class="py-3 px-4">স্ট্যাটাস</th>
                      <th class="py-3 px-4">অনুমোদনের তারিখ</th>
                      <th class="py-3 px-4">লগইন মেথড</th>
                      <th class="py-3 px-4 text-right">পদক্ষেপ</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    ${approvedUsers
                      .map(
                        (u) => `
                      <tr class="hover:bg-slate-50 transition">
                        <td class="py-3 px-4 font-bold text-slate-900">
                          ${u.nameBn || u.memberNameBn || 'ইউজার'}
                        </td>
                        <td class="py-3 px-4 font-mono font-bold text-emerald-800">
                          ${u.memberCentralId || u.centralId || 'N/A'}
                        </td>
                        <td class="py-3 px-4 font-mono font-bold text-slate-800">${u.mobile}</td>
                        <td class="py-3 px-4">
                          <span class="px-2 py-0.5 rounded text-[11px] font-bold ${
                            u.role === 'PRESIDENT'
                              ? 'bg-amber-100 text-amber-950 border border-amber-300'
                              : u.role === 'GENERAL_SECRETARY'
                              ? 'bg-purple-100 text-purple-950 border border-purple-300'
                              : u.role === 'TREASURER'
                              ? 'bg-teal-100 text-teal-950 border border-teal-300'
                              : 'bg-slate-100 text-slate-800 border border-slate-300'
                          }">
                            ${
                              u.role === 'PRESIDENT'
                                ? 'সভাপতি'
                                : u.role === 'GENERAL_SECRETARY'
                                ? 'সাধারণ সম্পাদক'
                                : u.role === 'TREASURER'
                                ? 'অর্থ সম্পাদক'
                                : u.role === 'DELEGATED_ADMIN'
                                ? 'অ্যাডমিন'
                                : 'সদস্য'
                            }
                          </span>
                        </td>
                        <td class="py-3 px-4">
                          ${
                            u.status === 'APPROVED'
                              ? `<span class="px-2 py-0.5 rounded text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> সক্রিয় (ACTIVE)</span>`
                              : u.status === 'SUSPENDED'
                              ? `<span class="px-2 py-0.5 rounded text-[11px] bg-rose-50 text-rose-700 border border-rose-300 font-bold inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span> স্থগিত (SUSPENDED)</span>`
                              : u.status === 'DEACTIVATED'
                              ? `<span class="px-2 py-0.5 rounded text-[11px] bg-slate-100 text-slate-700 border border-slate-300 font-bold inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span> নিষ্ক্রিয় (DEACTIVATED)</span>`
                              : `<span class="px-2 py-0.5 rounded text-[11px] bg-amber-50 text-amber-800 border border-amber-300 font-bold">${u.status}</span>`
                          }
                        </td>
                        <td class="py-3 px-4 text-slate-400 text-[11px]">
                          ${u.approvedAt ? new Date(u.approvedAt).toLocaleDateString('bn-BD') : '-'}
                        </td>
                        <td class="py-3 px-4 text-slate-500 font-mono text-[11px]">
                          ${u.authProvider === 'google' ? 'Google Auth' : 'Mobile + Password'}
                        </td>
                        <td class="py-3 px-4 text-right space-x-1">
                          <button
                            class="admin-reset-pw-btn px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs inline-flex items-center gap-1 transition shadow-sm"
                            data-uid="${u.uid}"
                            data-name="${u.nameBn || u.memberNameBn || u.mobile}"
                            data-cid="${u.memberCentralId || u.centralId || ''}"
                            title="পাসওয়ার্ড রিসেট (123456)"
                          >
                            <span class="material-symbols-outlined text-xs">lock_reset</span> রিসেট
                          </button>
                          ${
                            u.status === 'SUSPENDED'
                              ? `
                            <button
                              class="admin-reactivate-user-btn px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs inline-flex items-center gap-1 transition shadow-sm"
                              data-uid="${u.uid}"
                              data-name="${u.nameBn || u.memberNameBn || u.mobile}"
                              title="অ্যাকাউন্ট পুনরায় সক্রিয় করুন"
                            >
                              <span class="material-symbols-outlined text-xs">check_circle</span> সক্রিয়
                            </button>
                          `
                              : u.status === 'DEACTIVATED'
                              ? `
                            <button
                              class="admin-reactivate-user-btn px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 font-bold text-xs inline-flex items-center gap-1 transition shadow-sm"
                              data-uid="${u.uid}"
                              data-name="${u.nameBn || u.memberNameBn || u.mobile}"
                              title="অ্যাকাউন্ট পুনরায় সক্রিয় করুন"
                            >
                              <span class="material-symbols-outlined text-xs">replay</span> পুনঃসক্রিয়
                            </button>
                          `
                              : `
                            <button
                              class="admin-suspend-user-btn px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold text-xs inline-flex items-center gap-0.5 transition shadow-sm"
                              data-uid="${u.uid}"
                              data-name="${u.nameBn || u.memberNameBn || u.mobile}"
                              title="অ্যাকাউন্ট স্থগিত করুন"
                            >
                              <span class="material-symbols-outlined text-xs">pause_circle</span> স্থগিত
                            </button>
                            <button
                              class="admin-deactivate-user-btn px-2 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs inline-flex items-center gap-0.5 transition shadow-sm"
                              data-uid="${u.uid}"
                              data-name="${u.nameBn || u.memberNameBn || u.mobile}"
                              title="লগইন অ্যাক্সেস প্রত্যাহার / নিষ্ক্রিয় করুন"
                            >
                              <span class="material-symbols-outlined text-xs">block</span> নিষ্ক্রিয়
                            </button>
                          `
                          }
                        </td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        `
            : ''
        }

        <!-- TAB 3: AUDIT TRAIL LOG -->
        ${
          this.activeSectionTab === 'AUDIT'
            ? `
          <div class="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div class="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 class="text-sm font-bold text-slate-800 flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-600 text-lg">history</span> অডিট লগ ও কেন্দ্রীয় ডাটাবেজ অ্যাক্টিভিটি ট্রেইল
              </h3>
              <span class="text-xs text-slate-400 font-medium">${auditLogs.length} টি রেকর্ড সংরক্ষিত</span>
            </div>

            <div class="space-y-2 max-h-96 overflow-y-auto text-xs">
              ${
                auditLogs.length === 0
                  ? `<p class="text-slate-400 text-center py-6">কোনো অডিট লগ রেকর্ড নেই।</p>`
                  : auditLogs
                      .map(
                        (log) => `
                <div class="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-start justify-between gap-3">
                  <div>
                    <span class="font-bold text-slate-800">${log.fieldNameBn}</span>
                    <span class="text-slate-400 font-mono">(${log.memberCentralId})</span>
                    <div class="text-slate-600 mt-1">${log.note || ''}</div>
                    ${
                      log.previousValue && log.newValue
                        ? `
                      <div class="text-[11px] text-slate-500 mt-1 font-mono">পূর্বের: ${log.previousValue} ➔ নতুন: ${log.newValue}</div>
                    `
                        : ''
                    }
                  </div>
                  <div class="text-right shrink-0">
                    <div class="font-mono text-slate-400 text-[10px]">${log.timestamp}</div>
                    <div class="text-[11px] text-emerald-700 font-medium">${log.adminName}</div>
                  </div>
                </div>
              `
                      )
                      .join('')
              }
            </div>
          </div>
        `
            : ''
        }

        <!-- TAB 4: MRAM SMS & OTP SETTINGS -->
        ${this.activeSectionTab === 'SMS' ? this.renderSmsSettingsTab() : ''}
      </div>

      <!-- Admin Member Edit Modal -->
      ${this.editingMember && !this.isSaving ? this.renderAdminEditModal() : ''}

      <!-- Admin Create User Modal -->
      ${this.isCreatingUserModalOpen ? this.renderCreateUserModal(allMembers) : ''}
    `;

    this.attachEvents(container);

    if (this.activeSectionTab === 'SMS' && !this.smsGatewayChecked) {
      this.smsGatewayChecked = true;
      storage.getSmsGatewayStatus().then((status) => {
        this.smsGatewayConfigured = Boolean(status.ok && status.configured);
        this.render(container);
      });
    }
  }

  private renderSmsSettingsTab(): string {
    const smsSettings = storage.getSmsSettings();
    const currentMemberMobile = storage.authState.linkedMember?.mobile || '01737102609';

    return `
      <div class="space-y-5">
        <!-- Gateway Status Banner -->
        <div class="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 class="text-base font-bold text-slate-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-700">cell_tower</span>
                MRAM Bulk SMS গেটওয়ে ও OTP নিয়ন্ত্রণ কেন্দ্র
              </h3>
              <p class="text-xs text-slate-500 mt-0.5">
                গোপন API Key ও Sender ID সুরক্ষিতভাবে সার্ভার এনভায়রনমেন্টে (Secrets) সংরক্ষিত থাকে — কোনো পাসওয়ার্ড বা কী ব্রাউজারে আসে না।
              </p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              ${
                this.smsGatewayConfigured
                  ? `<span class="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold inline-flex items-center gap-1.5">
                      <span class="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
                      MRAM SMS গেটওয়ে সংযুক্ত
                    </span>`
                  : `<span class="px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold inline-flex items-center gap-1.5">
                      <span class="w-2 h-2 rounded-full bg-amber-600"></span>
                      API Key কনফিগার বাকি
                    </span>`
              }
              <button
                type="button"
                id="refresh-sms-gw-btn"
                class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300"
              >
                রিফ্রেশ
              </button>
            </div>
          </div>

          ${
            !this.smsGatewayConfigured
              ? `
            <div class="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2 leading-relaxed">
              <div class="font-bold flex items-center gap-1.5 text-amber-900">
                <span class="material-symbols-outlined text-base">vpn_key</span>
                <span>MRAM SMS চালু করার ধাপ (একবার করলেই যথেষ্ট):</span>
              </div>
              <ol class="list-decimal list-inside space-y-1 text-slate-700">
                <li>আপনার MRAM SMS অ্যাকাউন্ট (<span class="font-mono font-semibold">mram.com.bd</span>) থেকে <strong>API Key</strong> এবং অনুমোদিত <strong>Sender ID</strong> সংগ্রহ করুন।</li>
                <li>AI Studio-এর <strong>Settings → Secrets</strong> (অথবা Environment Variables)-এ গিয়ে দুটি ভ্যারিয়েবল যোগ করুন:
                  <code class="px-1.5 py-0.5 bg-white border border-amber-200 rounded font-mono text-emerald-900">MRAM_SMS_API_KEY</code> ও
                  <code class="px-1.5 py-0.5 bg-white border border-amber-200 rounded font-mono text-emerald-900">MRAM_SMS_SENDER_ID</code>
                </li>
                <li>অ্যাপটি পুনরায় Publish/Deploy করুন (Android APK আপডেট করার প্রয়োজন নেই)।</li>
              </ol>
            </div>
          `
              : ''
          }

          <!-- Three On/Off Toggle Cards -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <!-- 1. New Device OTP -->
            <div class="p-4 rounded-xl border ${
              smsSettings.otpEnabled ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/60'
            } flex flex-col justify-between gap-4">
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="inline-flex items-center gap-1.5 font-bold text-sm text-slate-900">
                    <span class="material-symbols-outlined text-emerald-700 text-lg">phonelink_lock</span>
                    নতুন ডিভাইস OTP SMS
                  </span>
                  <span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${
                    smsSettings.otpEnabled
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }">
                    ${smsSettings.otpEnabled ? 'চালু (ON)' : 'বন্ধ (OFF)'}
                  </span>
                </div>
                <p class="text-xs text-slate-600 leading-relaxed">
                  নতুন ব্রাউজার বা অচেনা ডিভাইস থেকে প্রথমবার লগইন করলে সদস্যের নিবন্ধিত মোবাইলে ৬ সংখ্যার OTP SMS যাবে। একবার যাচাই হলে ওই ডিভাইস বিশ্বস্ত হিসেবে সংরক্ষিত থাকবে।
                </p>
              </div>
              <button
                type="button"
                data-sms-toggle="otpEnabled"
                data-next-val="${!smsSettings.otpEnabled}"
                class="sms-setting-toggle-btn w-full py-2 px-3 rounded-xl font-bold text-xs transition shadow-sm ${
                  smsSettings.otpEnabled
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300'
                    : 'bg-emerald-800 hover:bg-emerald-900 text-white'
                }"
              >
                ${smsSettings.otpEnabled ? 'OTP যাচাই বন্ধ (OFF) করুন' : 'OTP যাচাই চালু (ON) করুন'}
              </button>
            </div>

            <!-- 2. Notice Publication Bulk SMS -->
            <div class="p-4 rounded-xl border ${
              smsSettings.noticeSmsEnabled ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/60'
            } flex flex-col justify-between gap-4">
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="inline-flex items-center gap-1.5 font-bold text-sm text-slate-900">
                    <span class="material-symbols-outlined text-emerald-700 text-lg">campaign</span>
                    বিজ্ঞপ্তিতে Bulk SMS
                  </span>
                  <span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${
                    smsSettings.noticeSmsEnabled
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }">
                    ${smsSettings.noticeSmsEnabled ? 'চালু (ON)' : 'বন্ধ (OFF)'}
                  </span>
                </div>
                <p class="text-xs text-slate-600 leading-relaxed">
                  নতুন বিজ্ঞপ্তি প্রকাশ করার সময় ডিফল্টভাবে সকল সক্রিয় সদস্যের মোবাইলে Bulk SMS পাঠানোর অপশন চালু রাখবে। বিজ্ঞপ্তি লেখার সময়ও ইচ্ছেমতো অন/অফ করা যাবে।
                </p>
              </div>
              <button
                type="button"
                data-sms-toggle="noticeSmsEnabled"
                data-next-val="${!smsSettings.noticeSmsEnabled}"
                class="sms-setting-toggle-btn w-full py-2 px-3 rounded-xl font-bold text-xs transition shadow-sm ${
                  smsSettings.noticeSmsEnabled
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300'
                    : 'bg-emerald-800 hover:bg-emerald-900 text-white'
                }"
              >
                ${smsSettings.noticeSmsEnabled ? 'ডিফল্ট বন্ধ (OFF) করুন' : 'ডিফল্ট চালু (ON) করুন'}
              </button>
            </div>

            <!-- 3. Monthly Subscription SMS (Only Target Member) -->
            <div class="p-4 rounded-xl border ${
              smsSettings.monthlySubSmsEnabled ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/60'
            } flex flex-col justify-between gap-4">
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="inline-flex items-center gap-1.5 font-bold text-sm text-slate-900">
                    <span class="material-symbols-outlined text-emerald-700 text-lg">receipt_long</span>
                    মাসিক চাঁদা SMS
                  </span>
                  <span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${
                    smsSettings.monthlySubSmsEnabled
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }">
                    ${smsSettings.monthlySubSmsEnabled ? 'চালু (ON)' : 'বন্ধ (OFF)'}
                  </span>
                </div>
                <p class="text-xs text-slate-600 leading-relaxed">
                  মাসিক চাঁদা আদায়ের সময় <strong>শুধুমাত্র চাঁদাদানকারী সংশ্লিষ্ট সদস্যের</strong> মোবাইলে রসিদ নিশ্চিতকরণ SMS পাঠাবে। চাঁদা এন্ট্রি ফর্মেও অন/অফ অপশন থাকবে।
                </p>
              </div>
              <button
                type="button"
                data-sms-toggle="monthlySubSmsEnabled"
                data-next-val="${!smsSettings.monthlySubSmsEnabled}"
                class="sms-setting-toggle-btn w-full py-2 px-3 rounded-xl font-bold text-xs transition shadow-sm ${
                  smsSettings.monthlySubSmsEnabled
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300'
                    : 'bg-emerald-800 hover:bg-emerald-900 text-white'
                }"
              >
                ${smsSettings.monthlySubSmsEnabled ? 'ডিফল্ট বন্ধ (OFF) করুন' : 'ডিফল্ট চালু (ON) করুন'}
              </button>
            </div>
          </div>
        </div>

        <!-- Test SMS & Trusted Device Reset Tools -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h4 class="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span class="material-symbols-outlined text-emerald-700">send</span>
              MRAM SMS সংযোগ পরীক্ষা (Test SMS)
            </h4>
            <p class="text-xs text-slate-500">
              API Key ও Sender ID সঠিকভাবে কাজ করছে কিনা যাচাই করতে একটি সচল মোবাইল নম্বরে টেস্ট SMS পাঠান।
            </p>
            <form id="admin-test-sms-form" class="flex items-center gap-2">
              <input
                type="text"
                id="admin-test-sms-mobile"
                value="${currentMemberMobile}"
                placeholder="017XXXXXXXX"
                class="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                required
              />
              <button
                type="submit"
                id="admin-test-sms-btn"
                class="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow transition shrink-0"
              >
                টেস্ট SMS পাঠান
              </button>
            </form>
            ${
              this.smsTestFeedback
                ? `<div id="admin-test-sms-feedback" class="p-2.5 rounded-lg text-xs font-semibold border ${
                    this.smsTestFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-rose-50 border-rose-300 text-rose-800'
                  }"></div>`
                : ''
            }
          </div>

          <div class="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3 flex flex-col justify-between">
            <div class="space-y-2">
              <h4 class="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-amber-600">devices</span>
                আমার বিশ্বস্ত ডিভাইস তালিকা রিসেট
              </h4>
              <p class="text-xs text-slate-600 leading-relaxed">
                OTP চালু থাকা অবস্থায় আপনার নিজের অ্যাকাউন্টে নতুন ডিভাইস OTP স্ক্রিন পরীক্ষা করতে চাইলে বা নিরাপত্তার কারণে সব পুরোনো ব্রাউজার সেশন মুছতে নিচের বোতামে ক্লিক করুন।
              </p>
            </div>
            <div>
              <button
                type="button"
                id="reset-trusted-devices-btn"
                class="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs transition inline-flex items-center gap-1.5"
              >
                <span class="material-symbols-outlined text-sm">restart_alt</span>
                <span>বিশ্বস্ত ডিভাইস তালিকা রিসেট করুন</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private renderAdminEditModal(): string {
    const m = this.editingMember!;
    const isCustomPosition = !STANDARD_COMMITTEE_POSITIONS.includes(m.committeePosition || '');
    const currentPhoto = this.stagedPhotoBase64 || getMemberAvatarUrl(m);

    return `
      <div id="admin-edit-modal-overlay" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
        <div class="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
          <div class="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-amber-400">edit_note</span>
              <div>
                <h3 class="font-bold text-base">প্রশাসনিক সদস্য তথ্য, পদবি ও ছবি সম্পাদনা</h3>
                <span class="text-xs text-slate-300 font-mono">সেন্ট্রাল আইডি: ${m.centralId} (অপরিবর্তনীয়)</span>
              </div>
            </div>
            <button id="admin-close-edit-btn" type="button" class="text-white/80 hover:text-white p-1 rounded">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <form id="admin-edit-form" class="p-6 space-y-4 overflow-y-auto flex-1 text-xs sm:text-sm">
            <!-- Central ID (Strictly Read-Only) -->
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
              <div class="flex items-center justify-between">
                <label class="block font-bold text-slate-700">
                  সেন্ট্রাল মেম্বার আইডি (Central ID — অপরিবর্তনীয়)
                </label>
                <span class="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold font-mono">
                  Read Only
                </span>
              </div>
              <input
                type="text"
                value="${m.centralId}"
                readonly
                disabled
                class="w-full px-3 py-2 rounded-lg bg-slate-100 border border-slate-300 font-mono font-bold text-slate-500 cursor-not-allowed select-none"
              />
            </div>

            <!-- Native File Explorer Photo Upload -->
            <div class="bg-emerald-50/50 border border-emerald-200 rounded-xl p-4 space-y-3">
              <label class="block font-bold text-slate-800">
                সদস্যের ছবি (ডিভাইস / ফাইল এক্সপ্লোরার থেকে নির্বাচন)
              </label>
              
              <div class="flex items-center gap-4">
                <div class="relative w-20 h-24 rounded-xl overflow-hidden bg-slate-100 border-2 border-emerald-600 shadow-sm shrink-0 flex items-center justify-center">
                  <img
                    id="admin-photo-preview"
                    src="${currentPhoto}"
                    alt="প্রোফাইল ছবি"
                    class="w-full h-full object-cover"
                    onerror="this.src='/assets/default-avatar.svg'"
                  />
                </div>

                <div class="space-y-2 flex-1">
                  <input
                    type="file"
                    id="admin-photo-file-input"
                    accept="image/jpeg,image/png,image/webp,image/jpg"
                    class="hidden"
                  />
                  <input
                    type="hidden"
                    name="photoUrl"
                    id="admin-photo-base64-hidden"
                    value="${this.stagedPhotoBase64 || m.photoUrl || ''}"
                  />

                  <div class="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      id="admin-trigger-upload-btn"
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
                        id="admin-clear-photo-btn"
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
                    JPG/PNG ফাইল নির্বাচন করুন। এটি সংকুচিত হয়ে স্বয়ংক্রিয়ভাবে কার্ডে সংযুক্ত হবে।
                  </p>
                </div>
              </div>
            </div>

            <!-- Committee Position Dropdown + Custom Field -->
            <div class="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <label class="block font-bold text-slate-800">
                কমিটি পদবি / পদমর্যাদা (Committee Position) <span class="text-rose-500">*</span>
              </label>
              
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <select
                    id="admin-position-select"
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
                    id="admin-position-custom-input"
                    name="committeePosition"
                    value="${m.committeePosition || ''}"
                    placeholder="কাস্টম পদবি লিখুন..."
                    class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-medium ${isCustomPosition ? '' : 'hidden'}"
                    required
                  />
                </div>
              </div>
            </div>

            <!-- Bengali Name -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">বাংলা নাম *</label>
              <input type="text" name="nameBn" value="${m.nameBn || ''}" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none" />
            </div>

            <!-- Mobile & BDP ID -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-800 mb-1">মোবাইল নম্বর *</label>
                <input type="text" name="mobile" value="${m.mobile || ''}" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono" />
              </div>
              <div>
                <label class="block font-bold text-slate-800 mb-1">BDP ID</label>
                <input type="text" name="bdpId" value="${m.bdpId || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono" />
              </div>
            </div>

            <!-- Reg No & Status -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-bold text-slate-800 mb-1">রেজিস্ট্রেশন নং</label>
                <input type="text" name="regNo" value="${m.regNo || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono" />
              </div>
              <div>
                <label class="block font-bold text-slate-800 mb-1">ভেরিফিকেশন স্ট্যাটাস</label>
                <select name="verificationStatus" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-semibold">
                  <option value="VERIFIED" ${m.verificationStatus === 'VERIFIED' ? 'selected' : ''}>যাচাইকৃত (VERIFIED)</option>
                  <option value="PENDING_VERIFICATION" ${m.verificationStatus === 'PENDING_VERIFICATION' ? 'selected' : ''}>যাচাই বাকি (PENDING)</option>
                  <option value="POSSIBLE_DUPLICATE" ${m.verificationStatus === 'POSSIBLE_DUPLICATE' ? 'selected' : ''}>সম্ভাব্য ডুপ্লিকেট (POSSIBLE_DUPLICATE)</option>
                </select>
              </div>
            </div>

            <!-- Present Address -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">বর্তমান ও স্থায়ী ঠিকানা</label>
              <textarea name="presentAddress" rows="2" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none">${m.presentAddress || ''}</textarea>
            </div>

            <!-- Chamber Address -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">চেম্বার / কর্মস্থলের ঠিকানা</label>
              <textarea name="chamberAddress" rows="2" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none">${m.chamberAddress || ''}</textarea>
            </div>

            <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <button type="button" id="admin-cancel-edit-btn" class="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold">বাতিল</button>
              <button type="submit" id="admin-save-btn" class="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow flex items-center gap-2">
                <span class="material-symbols-outlined text-sm">save</span> সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  private renderCreateUserModal(allMembers: Member[]): string {
    return `
      <div id="create-user-modal-overlay" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
        <div class="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
          <div class="px-6 py-4 bg-emerald-900 text-white flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-amber-400">person_add</span>
              <h3 class="font-bold text-base">সদস্যের জন্য সরাসরি লগইন অ্যাকাউন্ট তৈরি</h3>
            </div>
            <button id="close-create-user-modal-btn" type="button" class="text-white/80 hover:text-white p-1 rounded">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <form id="create-user-form" class="p-6 space-y-4 text-xs sm:text-sm">
            <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950">
              <strong>অ্যাডমিন নির্দেশিকা:</strong> ডাটাবেজের ৫৯ জন সদস্যের মধ্য থেকে একজনকে নির্বাচন করুন। তাদের মোবাইল নম্বর ও একটি প্রাথমিক পাসওয়ার্ড দিলে স্বয়ংক্রিয়ভাবে ফায়ারবেস অথেনটিকেশনে অনুমোদিত অ্যাকাউন্ট তৈরি হবে।
            </div>

            <!-- Member Dropdown -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">
                অফিশিয়াল সদস্য নির্বাচন করুন <span class="text-rose-500">*</span>
              </label>
              <select
                id="create-user-member-select"
                required
                class="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-medium"
              >
                <option value="">- সদস্য বেছে নিন -</option>
                ${allMembers
                  .map(
                    (m) => `
                  <option value="${m.centralId}" data-mobile="${m.mobile}" data-pos="${m.committeePosition}">
                    ${m.centralId} — ${m.nameBn} (${m.committeePosition} • ${m.mobile})
                  </option>
                `
                  )
                  .join('')}
              </select>
            </div>

            <!-- Mobile Number -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">
                মোবাইল নম্বর (ইউজার আইডি) <span class="text-rose-500">*</span>
              </label>
              <input
                type="text"
                id="create-user-mobile"
                placeholder="যেমন: 01718787208"
                required
                class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono font-bold"
              />
            </div>

            <!-- Initial Password -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">
                প্রাথমিক পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) <span class="text-rose-500">*</span>
              </label>
              <input
                type="text"
                id="create-user-password"
                placeholder="যেমন: 123456"
                required
                minlength="6"
                value="123456"
                class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono font-bold text-emerald-900"
              />
              <span class="text-[11px] text-slate-500">প্রাথমিক ডিফল্ট পাসওয়ার্ড: 123456 (লগইনের পর প্রথমবার নতুন গোপন পাসওয়ার্ড সেট করা বাধ্যতামূলক)</span>
            </div>

            <!-- Role Selection -->
            <div>
              <label class="block font-bold text-slate-800 mb-1">ব্যবহারকারীর রোল (Access Role)</label>
              <select
                id="create-user-role"
                class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none font-semibold text-slate-800"
              >
                <option value="MEMBER">সাধারণ সদস্য (MEMBER)</option>
                <option value="PRESIDENT">সভাপতি / প্রধান প্রশাসক (PRESIDENT)</option>
                <option value="GENERAL_SECRETARY">সাধারণ সম্পাদক (GENERAL_SECRETARY)</option>
                <option value="TREASURER">অর্থ সম্পাদক / কোষাধ্যক্ষ (TREASURER)</option>
                <option value="DELEGATED_ADMIN">ডেলিগেটেড অ্যাডমিন (DELEGATED_ADMIN)</option>
              </select>
            </div>

            <div class="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                id="cancel-create-user-btn"
                class="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold"
              >
                বাতিল
              </button>
              <button
                type="submit"
                id="submit-create-user-btn"
                class="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow flex items-center gap-2"
              >
                <span class="material-symbols-outlined text-sm">person_add</span>
                <span>অ্যাকাউন্ট তৈরি করুন</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  private attachEvents(container: HTMLElement) {
    // Dismiss Notices
    container.querySelector('#dismiss-admin-notice-btn')?.addEventListener('click', () => {
      this.successNotice = null;
      this.render(container);
    });
    container.querySelector('#dismiss-admin-error-btn')?.addEventListener('click', () => {
      this.errorNotice = null;
      this.render(container);
    });

    // Section Tab Switching
    container.querySelectorAll('.section-tab-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const tab = (e.currentTarget as HTMLElement).dataset.tab as 'MEMBERS' | 'USERS' | 'AUDIT' | 'SMS';
        if (tab) {
          this.activeSectionTab = tab;
          if (tab === 'SMS') {
            this.smsGatewayChecked = false;
          }
          this.render(container);
        }
      });
    });

    // SMS Test Feedback XSS-safe textContent assignment
    const testFeedbackEl = container.querySelector('#admin-test-sms-feedback');
    if (testFeedbackEl && this.smsTestFeedback) {
      testFeedbackEl.textContent = this.smsTestFeedback.text;
    }

    // Refresh MRAM SMS Gateway Status
    container.querySelector('#refresh-sms-gw-btn')?.addEventListener('click', async () => {
      this.smsGatewayChecked = true;
      const status = await storage.getSmsGatewayStatus();
      this.smsGatewayConfigured = Boolean(status.ok && status.configured);
      this.render(container);
    });

    // SMS On/Off Toggles
    container.querySelectorAll('.sms-setting-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const el = e.currentTarget as HTMLButtonElement;
        const field = el.dataset.smsToggle as 'otpEnabled' | 'noticeSmsEnabled' | 'monthlySubSmsEnabled' | undefined;
        const nextVal = el.dataset.nextVal === 'true';
        if (!field) return;

        el.disabled = true;
        const res = await storage.updateSmsSettings({ [field]: nextVal });
        if (res.success) {
          this.successNotice = 'SMS ও OTP সেটিংস সফলভাবে হালনাগাদ হয়েছে।';
        } else {
          this.errorNotice = res.error || 'সেটিংস সংরক্ষণ ব্যর্থ হয়েছে।';
        }
        this.render(container);
      });
    });

    // Send Test SMS
    container.querySelector('#admin-test-sms-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const mobileInput = container.querySelector('#admin-test-sms-mobile') as HTMLInputElement | null;
      const submitBtn = container.querySelector('#admin-test-sms-btn') as HTMLButtonElement | null;
      const mobile = mobileInput?.value.trim() || '';
      if (!mobile) return;

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'পাঠানো হচ্ছে...';
      }
      const res = await storage.sendTestSms(mobile);
      if (res.ok) {
        this.smsTestFeedback = {
          type: 'success',
          text: `${res.maskedMobile} নম্বরে টেস্ট SMS সফলভাবে পাঠানো হয়েছে।`,
        };
      } else {
        this.smsTestFeedback = {
          type: 'error',
          text: res.error || 'টেস্ট SMS পাঠানো ব্যর্থ হয়েছে।',
        };
      }
      this.render(container);
    });

    // Reset Trusted Devices
    container.querySelector('#reset-trusted-devices-btn')?.addEventListener('click', async () => {
      if (!confirm('আপনি কি আপনার অ্যাকাউন্টের সকল বিশ্বস্ত ডিভাইস তালিকা মুছতে চান? এরপর নতুন লগইনে OTP চাইবে (যদি OTP চালু থাকে)।')) {
        return;
      }
      const res = await storage.resetMyTrustedDevices();
      if (res.success) {
        this.successNotice = 'আপনার অ্যাকাউন্টের বিশ্বস্ত ডিভাইস তালিকা সফলভাবে রিসেট করা হয়েছে।';
      } else {
        this.errorNotice = res.error || 'রিসেট ব্যর্থ হয়েছে।';
      }
      this.render(container);
    });

    // Search Member
    const searchInput = container.querySelector('#admin-search-input') as HTMLInputElement;
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = (e.target as HTMLInputElement).value;
        this.render(container);
      });
    }

    // Category Tabs in Member view
    container.querySelectorAll('.admin-tab').forEach((tab) => {
      tab.addEventListener('click', (e) => {
        this.filterCategory = (e.currentTarget as HTMLElement).dataset.cat || 'ALL';
        this.render(container);
      });
    });

    // Open Create User Modal
    container.querySelector('#open-create-user-modal-btn')?.addEventListener('click', () => {
      this.isCreatingUserModalOpen = true;
      this.render(container);
    });
    container.querySelector('#open-create-user-modal-btn-2')?.addEventListener('click', () => {
      this.isCreatingUserModalOpen = true;
      this.render(container);
    });

    container.querySelector('#close-create-user-modal-btn')?.addEventListener('click', () => {
      document.getElementById('create-user-modal-overlay')?.remove();
      this.isCreatingUserModalOpen = false;
      this.render(container);
    });
    container.querySelector('#cancel-create-user-btn')?.addEventListener('click', () => {
      document.getElementById('create-user-modal-overlay')?.remove();
      this.isCreatingUserModalOpen = false;
      this.render(container);
    });

    // Auto-fill mobile when selecting member in Create User modal
    const userMemberSelect = container.querySelector('#create-user-member-select') as HTMLSelectElement;
    const userMobileInput = container.querySelector('#create-user-mobile') as HTMLInputElement;
    if (userMemberSelect && userMobileInput) {
      userMemberSelect.addEventListener('change', () => {
        const selectedOpt = userMemberSelect.selectedOptions[0];
        if (selectedOpt && selectedOpt.dataset.mobile) {
          userMobileInput.value = selectedOpt.dataset.mobile;
        }
      });
    }

    // Submit Create User Form
    const createUserForm = container.querySelector('#create-user-form') as HTMLFormElement;
    if (createUserForm) {
      createUserForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const memberCentralId = (container.querySelector('#create-user-member-select') as HTMLSelectElement)?.value;
        const mobile = (container.querySelector('#create-user-mobile') as HTMLInputElement)?.value.trim();
        const temporaryPassword = (container.querySelector('#create-user-password') as HTMLInputElement)?.value;
        const role = ((container.querySelector('#create-user-role') as HTMLSelectElement)?.value || 'MEMBER') as Role;

        if (!memberCentralId || !mobile || !temporaryPassword) {
          alert('দয়া করে সকল প্রয়োজনীয় তথ্য পূরণ করুন।');
          return;
        }

        const submitBtn = createUserForm.querySelector('#submit-create-user-btn') as HTMLButtonElement;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = `<span class="material-symbols-outlined text-sm animate-spin">progress_activity</span> তৈরি হচ্ছে...`;
        }

        const res = await storage.adminCreateMemberAccount({
          memberCentralId,
          mobile,
          temporaryPassword,
          role,
        });

        if (res.success) {
          document.getElementById('create-user-modal-overlay')?.remove();
          this.isCreatingUserModalOpen = false;
          this.successNotice = `সদস্য (${memberCentralId}) এর জন্য সফলভাবে লগইন অ্যাকাউন্ট তৈরি সম্পন্ন হয়েছে! মোবাইল: ${mobile}, পাসওয়ার্ড: ${temporaryPassword}`;
          this.activeSectionTab = 'USERS';
          this.render(container);
        } else {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `অ্যাকাউন্ট তৈরি করুন`;
          }
          this.errorNotice = res.error || 'অ্যাকাউন্ট তৈরিতে ব্যর্থ হয়েছে।';
          alert('ত্রুটি: ' + (res.error || 'অ্যাকাউন্ট তৈরি ব্যর্থ হয়েছে।'));
        }
      });
    }

    // Approve User Button
    container.querySelectorAll('.approve-user-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const uid = (e.currentTarget as HTMLElement).dataset.uid;
        if (!uid) return;

        (e.currentTarget as HTMLButtonElement).disabled = true;
        (e.currentTarget as HTMLButtonElement).innerText = 'অনুমোদন হচ্ছে...';

        const res = await storage.approveUserAccount(uid);
        if (res.success) {
          this.successNotice = 'ব্যবহারকারীর অ্যাকাউন্ট সফলভাবে অনুমোদিত হয়েছে।';
        } else {
          this.errorNotice = 'অনুমোদন ত্রুটি: ' + res.error;
        }
        this.render(container);
      });
    });

    // Reject User Button
    container.querySelectorAll('.reject-user-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const uid = (e.currentTarget as HTMLElement).dataset.uid;
        if (!uid) return;

        if (!confirm('আপনি কি নিশ্চিত যে এই আবেদনটি বাতিল করতে চান?')) return;

        const res = await storage.rejectUserAccount(uid);
        if (res.success) {
          this.successNotice = 'আবেদনটি সফলভাবে বাতিল করা হয়েছে।';
        } else {
          this.errorNotice = 'বাতিল ত্রুটি: ' + res.error;
        }
        this.render(container);
      });
    });

    // Admin Reset Password Button (From Approved Users Table)
    container.querySelectorAll('.admin-reset-pw-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const target = e.currentTarget as HTMLElement;
        const uid = target.dataset.uid;
        const name = target.dataset.name || 'সদস্য';
        const cid = target.dataset.cid || '';
        if (!uid) return;

        if (
          !confirm(
            `আপনি কি "${name}" (${cid})-এর পাসওয়ার্ড প্রাথমিক ডিফল্ট পাসওয়ার্ড "123456"-এ রিসেট করতে চান?\n\nরিসেটের পর সদস্য প্রথম লগইনে নতুন গোপন পাসওয়ার্ড সেট করতে বাধ্য হবেন।`
          )
        ) {
          return;
        }

        (target as HTMLButtonElement).disabled = true;
        target.innerHTML = `<span class="material-symbols-outlined text-xs animate-spin">progress_activity</span> রিসেট হচ্ছে...`;

        const res = await storage.adminResetUserPassword(uid, '123456');
        if (res.success) {
          this.successNotice = `"${name}" (${cid})-এর পাসওয়ার্ড সফলভাবে "123456"-এ রিসেট করা হয়েছে এবং প্রথম লগইনে পাসওয়ার্ড পরিবর্তন বাধ্যতামূলক করা হয়েছে।`;
        } else {
          this.errorNotice = 'পাসওয়ার্ড রিসেট ব্যর্থ: ' + res.error;
        }
        this.render(container);
      });
    });

    // Suspend User Account Button
    container.querySelectorAll('.admin-suspend-user-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const target = e.currentTarget as HTMLElement;
        const uid = target.dataset.uid;
        const name = target.dataset.name || 'সদস্য';
        if (!uid) return;

        const reason = prompt(`"${name}"-এর অ্যাকাউন্ট সাময়িকভাবে স্থগিত (SUSPEND) করার কারণ লিখুন:`, 'সাংগঠনিক শৃঙ্খলাজনিত কারণে সাময়িক স্থগিত');
        if (reason === null) return;

        (target as HTMLButtonElement).disabled = true;
        const res = await storage.suspendUserAccount(uid, reason);
        if (res.success) {
          this.successNotice = `"${name}"-এর অ্যাকাউন্ট সফলভাবে স্থগিত (SUSPENDED) করা হয়েছে।`;
        } else {
          this.errorNotice = 'স্থগিতকরণ ব্যর্থ: ' + res.error;
        }
        this.render(container);
      });
    });

    // Reactivate User Account Button
    container.querySelectorAll('.admin-reactivate-user-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const target = e.currentTarget as HTMLElement;
        const uid = target.dataset.uid;
        const name = target.dataset.name || 'সদস্য';
        if (!uid) return;

        if (!confirm(`আপনি কি "${name}"-এর অ্যাকাউন্ট পুনরায় সক্রিয় (ACTIVE) করতে চান?`)) return;

        (target as HTMLButtonElement).disabled = true;
        const res = await storage.reactivateUserAccount(uid);
        if (res.success) {
          this.successNotice = `"${name}"-এর অ্যাকাউন্ট সফলভাবে পুনরায় সক্রিয় করা হয়েছে।`;
        } else {
          this.errorNotice = 'সক্রিয়করণ ব্যর্থ: ' + res.error;
        }
        this.render(container);
      });
    });

    // Deactivate User Account Button
    container.querySelectorAll('.admin-deactivate-user-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const target = e.currentTarget as HTMLElement;
        const uid = target.dataset.uid;
        const name = target.dataset.name || 'সদস্য';
        if (!uid) return;

        const reason = prompt(`"${name}"-এর লগইন অ্যাক্সেস নিষ্ক্রিয় (DEACTIVATE) করার কারণ লিখুন:`, 'অফিশিয়াল অ্যাক্সেস প্রত্যাহার');
        if (reason === null) return;

        (target as HTMLButtonElement).disabled = true;
        const res = await storage.deactivateUserAccount(uid, reason);
        if (res.success) {
          this.successNotice = `"${name}"-এর লগইন অ্যাক্সেস সফলভাবে নিষ্ক্রিয় (DEACTIVATED) করা হয়েছে।`;
        } else {
          this.errorNotice = 'নিষ্ক্রিয়করণ ব্যর্থ: ' + res.error;
        }
        this.render(container);
      });
    });

    // Admin Resolve Reset Request Button (From Reset Requests Table)
    container.querySelectorAll('.admin-resolve-reset-request-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const target = e.currentTarget as HTMLElement;
        const uid = target.dataset.uid;
        const mobile = target.dataset.mobile || '';
        const name = target.dataset.name || 'সদস্য';
        const cid = target.dataset.cid || '';

        // If user document uid is missing, search matching user by mobile
        let targetUid = uid;
        if (!targetUid && mobile) {
          const cleanMob = storage.normalizeMobileNumber(mobile);
          const found = storage.getUserAccounts().find(
            (u) => storage.normalizeMobileNumber(u.mobile) === cleanMob || u.memberCentralId === mobile
          );
          if (found) targetUid = found.uid;
        }

        if (!targetUid) {
          alert(`"${name}" (${mobile})-এর জন্য কোনো সক্রিয় ইউজার অ্যাকাউন্ট পাওয়া যায়নি। অনুগ্রহ করে "নতুন অ্যাকাউন্ট তৈরি" বোতামে চাপ দিয়ে অ্যাকাউন্ট তৈরি করুন।`);
          return;
        }

        if (
          !confirm(
            `"${name}" (${cid || mobile})-এর পাসওয়ার্ড রিসেট অনুরোধটি অনুমোদন করে প্রাথমিক পাসওয়ার্ড "123456" সেট করবেন?\n\nলগইন করার পর সদস্যকে নতুন পাসওয়ার্ড সেট করতে বলা হবে।`
          )
        ) {
          return;
        }

        (target as HTMLButtonElement).disabled = true;
        target.innerHTML = `<span class="material-symbols-outlined text-xs animate-spin">progress_activity</span> প্রসেসিং...`;

        const res = await storage.adminResetUserPassword(targetUid, '123456');
        if (res.success) {
          this.successNotice = `অনুরোধ অনুমোদন সম্পন্ন! "${name}"-এর পাসওয়ার্ড "123456" হিসেবে রিসেট করা হয়েছে।`;
        } else {
          this.errorNotice = 'রিসেট ব্যর্থ: ' + res.error;
        }
        this.render(container);
      });
    });

    // Admin Edit Member Buttons
    container.querySelectorAll('.admin-edit-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).dataset.id;
        if (id) {
          const m = storage.getMemberById(id);
          if (m) {
            this.editingMember = { ...m };
            this.stagedPhotoBase64 = null;
            this.render(container);
          }
        }
      });
    });

    // Close / Cancel Edit Modal
    container.querySelector('#admin-close-edit-btn')?.addEventListener('click', () => {
      document.getElementById('admin-edit-modal-overlay')?.remove();
      this.editingMember = null;
      this.stagedPhotoBase64 = null;
      this.render(container);
    });
    container.querySelector('#admin-cancel-edit-btn')?.addEventListener('click', () => {
      document.getElementById('admin-edit-modal-overlay')?.remove();
      this.editingMember = null;
      this.stagedPhotoBase64 = null;
      this.render(container);
    });

    // Position Select / Custom Input Sync in Admin Modal
    const adminPosSelect = container.querySelector('#admin-position-select') as HTMLSelectElement;
    const adminPosCustomInput = container.querySelector('#admin-position-custom-input') as HTMLInputElement;
    if (adminPosSelect && adminPosCustomInput) {
      adminPosSelect.addEventListener('change', () => {
        if (adminPosSelect.value === 'CUSTOM') {
          adminPosCustomInput.classList.remove('hidden');
          adminPosCustomInput.value = '';
          adminPosCustomInput.focus();
        } else {
          adminPosCustomInput.classList.add('hidden');
          adminPosCustomInput.value = adminPosSelect.value;
        }
      });
    }

    // Photo Upload File Input Trigger & Canvas Compression in Admin Modal
    const adminFileInput = container.querySelector('#admin-photo-file-input') as HTMLInputElement;
    const adminTriggerUploadBtn = container.querySelector('#admin-trigger-upload-btn');
    const adminPhotoPreviewImg = container.querySelector('#admin-photo-preview') as HTMLImageElement;
    const adminHiddenPhotoInput = container.querySelector('#admin-photo-base64-hidden') as HTMLInputElement;
    const adminClearPhotoBtn = container.querySelector('#admin-clear-photo-btn');

    if (adminTriggerUploadBtn && adminFileInput) {
      adminTriggerUploadBtn.addEventListener('click', () => {
        adminFileInput.click();
      });

      adminFileInput.addEventListener('change', async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;

        try {
          const compressed = await compressImageFile(file, 400, 0.85);
          this.stagedPhotoBase64 = compressed;
          if (adminPhotoPreviewImg) adminPhotoPreviewImg.src = compressed;
          if (adminHiddenPhotoInput) adminHiddenPhotoInput.value = compressed;
        } catch (err: any) {
          alert('ছবি প্রক্রিয়াকরণে সমস্যা: ' + err.message);
        }
      });
    }

    if (adminClearPhotoBtn) {
      adminClearPhotoBtn.addEventListener('click', () => {
        this.stagedPhotoBase64 = '';
        if (adminPhotoPreviewImg) adminPhotoPreviewImg.src = '/assets/default-avatar.svg';
        if (adminHiddenPhotoInput) adminHiddenPhotoInput.value = '';
      });
    }

    // Admin Member Form Submit Handler
    const adminForm = container.querySelector('#admin-edit-form') as HTMLFormElement;
    if (adminForm && this.editingMember) {
      adminForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = new FormData(adminForm);
        const targetId = this.editingMember!.centralId;

        const finalPosition =
          adminPosSelect && adminPosSelect.value === 'CUSTOM'
            ? (adminPosCustomInput?.value || '').trim() || 'সাধারণ সদস্য'
            : adminPosSelect?.value || adminPosCustomInput?.value || this.editingMember!.committeePosition;

        const photoVal =
          this.stagedPhotoBase64 !== null
            ? this.stagedPhotoBase64
            : (formData.get('photoUrl') as string || this.editingMember!.photoUrl || '').trim();

        const updates: Partial<Member> = {
          nameBn: (formData.get('nameBn') as string || '').trim(),
          committeePosition: finalPosition,
          mobile: (formData.get('mobile') as string || '').trim(),
          bdpId: (formData.get('bdpId') as string || '').trim(),
          nationalBdpId: (formData.get('bdpId') as string || '').trim(),
          regNo: (formData.get('regNo') as string || '').trim(),
          smfRegNo: (formData.get('regNo') as string || '').trim(),
          verificationStatus: formData.get('verificationStatus') as MemberVerificationStatus,
          presentAddress: (formData.get('presentAddress') as string || '').trim(),
          chamberAddress: (formData.get('chamberAddress') as string || '').trim(),
          photoUrl: photoVal,
          hasVerifiedPhoto: Boolean(photoVal && photoVal.trim() !== ''),
        };

        const saveBtn = adminForm.querySelector('#admin-save-btn') as HTMLButtonElement;
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.innerHTML = `<span class="material-symbols-outlined text-sm animate-spin">progress_activity</span> সংরক্ষণ হচ্ছে...`;
        }
        this.isSaving = true;

        const res = await storage.updateMember(targetId, updates);
        this.isSaving = false;

        if (res.success) {
          document.getElementById('admin-edit-modal-overlay')?.remove();
          this.editingMember = null;
          this.stagedPhotoBase64 = null;
          this.successNotice = `সদস্য "${updates.nameBn}" (${targetId})-এর তথ্য ও পদবি সফলভাবে ফায়ারস্টোরে সংরক্ষিত হয়েছে।`;
          this.render(container);
        } else {
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = `সংরক্ষণ করুন`;
          }
          this.errorNotice = 'সংরক্ষণ ত্রুটি: ' + res.error;
          alert('সংরক্ষণ ত্রুটি: ' + res.error);
        }
      });
    }

    // Firestore Re-Sync Button
    const syncBtn = container.querySelector('#sync-firestore-btn');
    if (syncBtn) {
      syncBtn.addEventListener('click', async () => {
        this.isSyncing = true;
        this.render(container);
        const res = await storage.performInitialMigration();
        this.isSyncing = false;
        if (res.success) {
          this.successNotice = `সফলভাবে ফায়ারস্টোরে ${res.count} জন সদস্যের তথ্য সিঙ্ক ও সংরক্ষণ করা হয়েছে।`;
        } else {
          this.errorNotice = 'সিঙ্ক নোটিশ: ' + (res.error || 'ব্যর্থ হয়েছে');
        }
        this.render(container);
      });
    }
  }
}

export const adminUserManagementView = new AdminUserManagementView();
export default adminUserManagementView;
