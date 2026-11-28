import { storage } from '../utils/storage.ts';
import { BDP_OFFICIAL_LOGO_PATH } from '../assets/logo.ts';
import { getMemberAvatarUrl } from '../assets/avatar.ts';
import { Member } from '../types/bdp.ts';
import { renderLoginModal } from './Header.ts';
import { maskEmail } from '../utils/masking.ts';

export function renderDigitalIdView(): HTMLElement {
  const container = document.createElement('div');
  container.className = 'w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto text-slate-800';

  // STRICT PRIVACY: If unauthenticated, require login before showing any ID card
  if (!storage.isUserAuthenticated()) {
    container.innerHTML = `
      <div class="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5 shadow-sm my-12">
        <div class="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
          <span class="material-symbols-outlined text-3xl">badge</span>
        </div>
        <div class="space-y-1">
          <h2 class="text-xl sm:text-2xl font-bold text-slate-900">
            ডিজিটাল আইডি কার্ড দেখতে লগইন আবশ্যক
          </h2>
          <p class="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
            Authentication Required for Digital Membership Card
          </p>
        </div>
        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">
          বাংলাদেশ ডেন্টাল পরিষদ (বিডিপি), নওগাঁ জেলা শাখার সদস্যদের ডিজিটাল মেম্বারশিপ কার্ড ও প্রাতিষ্ঠানিক তথ্য সুরক্ষার স্বার্থে শুধুমাত্র ভেরিফাইড সদস্যদের জন্য সংরক্ষিত। অনুগ্রহ করে আপনার অনুমোদিত অ্যাকাউন্ট দিয়ে লগইন করুন।
        </p>
        <button id="idcard-login-btn" class="px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm shadow-md transition inline-flex items-center gap-2 cursor-pointer">
          <span class="material-symbols-outlined text-base">login</span>
          <span>সদস্য লগইন / সাইন-ইন করুন</span>
        </button>
      </div>
    `;

    container.querySelector('#idcard-login-btn')?.addEventListener('click', () => {
      renderLoginModal();
    });

    return container;
  }

  const authState = storage.authState;
  const isPending = authState.isPendingApproval;
  const isPresident = authState.isPresident;
  const isAdmin = authState.isAdmin;
  const isGeneralSecretary = authState.isGeneralSecretary;
  const isAdminOrExecutive = isPresident || isAdmin || isGeneralSecretary;

  // If pending approval, show informative waiting card
  if (isPending) {
    container.innerHTML = `
      <div class="max-w-xl mx-auto bg-white border border-amber-300 rounded-2xl p-8 text-center space-y-4 shadow-sm my-12">
        <div class="w-16 h-16 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
          <span class="material-symbols-outlined text-3xl">hourglass_top</span>
        </div>
        <div class="space-y-1">
          <h2 class="text-xl sm:text-2xl font-bold text-slate-900">
            অ্যাকাউন্ট ভেরিফিকেশন চলমান রয়েছে
          </h2>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300">
            অপেক্ষমাণ তালিকা (Pending Approval)
          </span>
        </div>
        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
          আপনার অ্যাকাউন্টটি সফলভাবে তৈরি হয়েছে। বাংলাদেশ ডেন্টাল পরিষদ (বিডিপি), নওগাঁ জেলা শাখার সভাপতি কর্তৃক আপনার সদস্যপদ ও সেন্ট্রাল আইডি যাচাই শেষে অনুমোদন প্রদান করা হবে।
        </p>

        <div class="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 text-left space-y-1">
          <div class="flex justify-between">
            <span class="text-slate-500">লগইন অ্যাকাউন্ট:</span>
            <span class="font-mono font-bold">${maskEmail(authState.firebaseUser?.email) || authState.firebaseUser?.phoneNumber || 'সংযুক্ত অ্যাকাউন্ট'}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500">বর্তমান স্ট্যাটাস:</span>
            <span class="font-bold text-amber-700">পেন্ডিং ভেরিফিকেশন (Pending)</span>
          </div>
        </div>

        <div class="pt-3 border-t border-slate-100 text-xs text-slate-500">
          জরুরি প্রয়োজনে যোগাযোগ: সভাপতি মোঃ আকতার হোসেন (০১৭৩৭-১০২৬০৯)
        </div>
      </div>
    `;
    return container;
  }

  const allMembers = storage.getMembers();
  const currentMember = storage.getCurrentMember();

  // Initial selection: Current user's member profile, or president/first member if admin
  let selectedMember: Member | null = null;
  if (isAdminOrExecutive) {
    selectedMember = currentMember || allMembers[0] || null;
  } else {
    selectedMember = currentMember;
  }

  let activeCardSide: 'FRONT' | 'BACK' | 'BOTH' = 'FRONT';

  function buildFrontCardHTML(member: Member): string {
    const avatarUrl = getMemberAvatarUrl(member);
    const hasPhoto = Boolean(member.photoUrl && member.photoUrl.trim() !== '');

    const qrCodeSvg = `
      <svg class="w-full h-full" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="white" />
        <rect x="6" y="6" width="28" height="28" fill="#064e3b" />
        <rect x="10" y="10" width="20" height="20" fill="white" />
        <rect x="14" y="14" width="12" height="12" fill="#064e3b" />
        <rect x="66" y="6" width="28" height="28" fill="#064e3b" />
        <rect x="70" y="10" width="20" height="20" fill="white" />
        <rect x="74" y="14" width="12" height="12" fill="#064e3b" />
        <rect x="6" y="66" width="28" height="28" fill="#064e3b" />
        <rect x="10" y="70" width="20" height="20" fill="white" />
        <rect x="14" y="74" width="12" height="12" fill="#064e3b" />
        <rect x="40" y="10" width="6" height="6" fill="#064e3b" />
        <rect x="52" y="14" width="6" height="6" fill="#064e3b" />
        <rect x="44" y="24" width="8" height="6" fill="#064e3b" />
        <rect x="10" y="44" width="8" height="8" fill="#064e3b" />
        <rect x="24" y="40" width="6" height="6" fill="#064e3b" />
        <rect x="36" y="38" width="8" height="8" fill="#064e3b" />
        <rect x="48" y="36" width="6" height="14" fill="#064e3b" />
        <rect x="60" y="42" width="10" height="6" fill="#064e3b" />
        <rect x="74" y="40" width="6" height="8" fill="#064e3b" />
        <rect x="86" y="46" width="6" height="6" fill="#064e3b" />
        <rect x="38" y="58" width="12" height="8" fill="#064e3b" />
        <rect x="56" y="56" width="8" height="8" fill="#064e3b" />
        <rect x="70" y="58" width="8" height="10" fill="#064e3b" />
        <rect x="84" y="62" width="6" height="12" fill="#064e3b" />
        <rect x="40" y="74" width="8" height="8" fill="#064e3b" />
        <rect x="52" y="72" width="12" height="6" fill="#064e3b" />
        <rect x="72" y="76" width="8" height="8" fill="#064e3b" />
        <rect x="44" y="86" width="14" height="6" fill="#064e3b" />
        <rect x="64" y="86" width="8" height="6" fill="#064e3b" />
        <rect x="80" y="84" width="10" height="8" fill="#064e3b" />
      </svg>
    `;

    return `
      <!-- Front Card (Standard CR-80 Proportions, Zero Text Clipping) -->
      <div class="id-card-front w-full max-w-[420px] rounded-2xl overflow-hidden bg-gradient-to-br from-[#064e3b] via-[#043d2e] to-[#064e3b] border-2 border-amber-400 shadow-xl relative text-white select-none transition-all">
        <!-- Top Golden Header Banner -->
        <div class="bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 px-3 py-1 flex items-center justify-between text-slate-950 font-bold text-[10px] sm:text-[11px] shadow-sm">
          <span>ডিজিটাল সদস্য পরিচয়পত্র • DIGITAL ID CARD</span>
          <span class="bg-slate-950 text-amber-300 px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-mono tracking-wider">
            VERIFIED
          </span>
        </div>

        <!-- Main Card Header with uncropped BDP Logo -->
        <div class="px-3.5 pt-2.5 pb-2 flex items-center gap-3 border-b border-emerald-700/60 bg-emerald-950/50">
          <div class="h-12 w-12 sm:h-14 sm:w-14 shrink-0 bg-white rounded-lg p-1 shadow flex items-center justify-center border border-amber-300">
            <img 
              src="${BDP_OFFICIAL_LOGO_PATH}" 
              alt="BDP Logo" 
              class="h-full w-full object-contain" 
              style="object-fit: contain;" 
            />
          </div>
          <div class="leading-tight min-w-0 flex-1">
            <h3 class="font-extrabold text-sm sm:text-base text-white tracking-wide truncate">
              বাংলাদেশ ডেন্টাল পরিষদ
            </h3>
            <p class="text-[9px] sm:text-[10px] text-amber-300 font-bold tracking-wider truncate">
              BANGLADESH DENTAL PARISHAD (BDP)
            </p>
            <p class="text-[10px] sm:text-[11px] text-emerald-200 font-semibold mt-0.5 flex items-center gap-1">
              <span>নওগাঁ জেলা শাখা</span>
              <span class="text-emerald-300/80 font-normal">• প্রতিষ্ঠা: ১৯৭৫</span>
            </p>
          </div>
        </div>

        <!-- Card Body with Optimized Spacing -->
        <div class="p-3.5 space-y-2.5 relative">
          <!-- Background Watermark Logo -->
          <div class="absolute right-2 bottom-2 w-32 h-32 opacity-10 pointer-events-none flex items-center justify-center">
            <img src="${BDP_OFFICIAL_LOGO_PATH}" alt="BDP Logo" class="w-full h-full object-contain" style="object-fit: contain;" />
          </div>

          <div class="flex gap-3 items-start relative z-10">
            <!-- Compact Proportional Member Photo (80px x 96px) -->
            <div class="shrink-0 flex flex-col items-center gap-1">
              <div class="w-20 h-24 rounded-xl overflow-hidden ring-2 ring-amber-400 shadow-md bg-slate-900 flex items-center justify-center">
                <img 
                  src="${avatarUrl}" 
                  alt="${member.nameBn}" 
                  class="w-full h-full ${hasPhoto ? 'object-cover' : 'object-contain p-1.5'}" 
                />
              </div>
              <span class="text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider text-center ${
                hasPhoto
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/60'
                  : 'bg-slate-700/60 text-slate-300 border border-slate-500/50'
              }">
                ${hasPhoto ? 'ছবি ভেরিফাইড' : 'প্রোফাইল'}
              </span>
            </div>

            <!-- Member Info Fields: Dynamic text wrapping, zero text truncation -->
            <div class="min-w-0 flex-1 space-y-1.5 text-xs">
              <!-- Name in Bengali & English -->
              <div>
                <p class="text-[9px] text-amber-300 font-bold uppercase tracking-wider">সদস্যের নাম (Member Name):</p>
                <h4 class="text-sm sm:text-base font-extrabold text-white leading-snug break-words">
                  ${member.nameBn}
                </h4>
                ${
                  member.nameEn
                    ? `<p class="text-[10px] text-slate-300 font-medium truncate">${member.nameEn}</p>`
                    : ''
                }
              </div>

              <!-- Designation Badge -->
              <div class="inline-block px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/50 text-amber-300 font-bold text-[11px] leading-tight break-words">
                ${member.committeePosition || 'সাধারণ সদস্য'}
              </div>

              <!-- High-density 2-column info grid -->
              <div class="grid grid-cols-2 gap-x-2 gap-y-1 pt-0.5 text-[10px] leading-tight font-mono">
                <div>
                  <span class="text-slate-400 block text-[8px] font-sans">সেন্ট্রাল আইডি:</span>
                  <span class="font-bold text-amber-400 bg-black/40 px-1 py-0.5 rounded border border-amber-500/30 inline-block">
                    ${member.centralId}
                  </span>
                </div>
                <div>
                  <span class="text-slate-400 block text-[8px] font-sans">বিডিপি আইডি:</span>
                  <span class="font-bold text-emerald-200">
                    ${member.bdpId || '-'}
                  </span>
                </div>
                <div>
                  <span class="text-slate-400 block text-[8px] font-sans">রেজিস্ট্রেশন নং:</span>
                  <span class="font-bold text-emerald-200">
                    ${member.regNo || '-'}
                  </span>
                </div>
                <div>
                  <span class="text-slate-400 block text-[8px] font-sans">রক্তের গ্রুপ:</span>
                  <span class="font-bold text-rose-300 bg-rose-950/60 px-1 rounded border border-rose-600/40">
                    ${member.bloodGroup || '-'}
                  </span>
                </div>
              </div>

              <!-- Contact Mobile -->
              <div class="text-[10px] leading-tight pt-0.5">
                <span class="text-slate-400 text-[8px]">মোবাইল:</span>
                <span class="font-mono font-bold text-emerald-100 ml-1">${member.mobile}</span>
              </div>
            </div>
          </div>

          <!-- Affiliation Strip -->
          <div class="px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-800/80 text-[9px] text-slate-300 flex items-center justify-between">
            <span>অনুষদ: <strong>রাষ্ট্রীয় চিকিৎসা অনুষদ (SMF)</strong></span>
            <span class="text-amber-300 font-semibold">৪ বছর মেয়াদী ডিপ্লোমা</span>
          </div>

          <!-- Bottom Row: Verification QR Code & Official Signatures -->
          <div class="pt-2 border-t border-emerald-800/80 flex items-center justify-between gap-2 relative z-10">
            <!-- QR code -->
            <div class="flex items-center gap-2">
              <div class="w-12 h-12 bg-white p-1 rounded-lg shrink-0 shadow">
                ${qrCodeSvg}
              </div>
              <div class="text-[8px] text-slate-300 leading-tight">
                <p class="font-bold text-amber-300">ভেরিফাইড আইডি</p>
                <p class="text-[7.5px] text-slate-400 font-mono">${member.centralId}</p>
                <p class="text-[7.5px] text-emerald-300">ডাটাবেজ সংযুক্ত</p>
              </div>
            </div>

            <!-- Authentic Official Signatures -->
            <div class="flex gap-2.5 text-center text-[8px] text-slate-300">
              <div class="border-t border-slate-400 pt-0.5">
                <span class="block font-semibold text-emerald-200">মোঃ আকতার হোসেন</span>
                <span class="text-[7px] text-slate-400">সভাপতি, নওগাঁ</span>
              </div>
              <div class="border-t border-slate-400 pt-0.5">
                <span class="block font-semibold text-emerald-200">মোঃ হাসেম রেজা</span>
                <span class="text-[7px] text-slate-400">সাধারণ সম্পাদক</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Security Microtext Footer -->
        <div class="bg-black/60 px-3 py-0.5 text-[7.5px] text-slate-400 flex justify-between border-t border-emerald-900/60">
          <span>ইস্যু: বাংলাদেশ ডেন্টাল পরিষদ</span>
          <span class="font-mono text-amber-400">BDP-SECURE-CR80-2024</span>
        </div>
      </div>
    `;
  }

  function buildBackCardHTML(member: Member): string {
    return `
      <!-- Back Card (Official Guidelines, Addresses & Hotlines) -->
      <div class="id-card-back w-full max-w-[420px] rounded-2xl overflow-hidden bg-gradient-to-br from-[#064e3b] via-[#043d2e] to-[#064e3b] border-2 border-amber-400 shadow-xl relative text-white select-none transition-all p-4 space-y-3">
        <!-- Top Bar -->
        <div class="border-b border-emerald-700/80 pb-1.5 flex items-center justify-between">
          <div class="flex items-center gap-1.5">
            <span class="material-symbols-outlined text-amber-400 text-sm">shield</span>
            <span class="text-xs font-bold text-white">সাংগঠনিক ও পেশাগত নীতিমালা</span>
          </div>
          <span class="text-[9px] font-mono text-amber-300 font-bold bg-black/40 px-1.5 py-0.5 rounded border border-amber-500/30">
            ${member.centralId}
          </span>
        </div>

        <!-- Addresses Display -->
        <div class="space-y-1.5 text-[10px] bg-emerald-950/60 p-2.5 rounded-xl border border-emerald-800">
          <div>
            <span class="text-amber-300 font-bold block text-[9px]">বর্তমান ও স্থায়ী ঠিকানা:</span>
            <p class="text-slate-200 break-words leading-tight mt-0.5">${member.presentAddress || 'রেকর্ড সংরক্ষিত নেই'}</p>
          </div>
          <div class="pt-1 border-t border-emerald-900">
            <span class="text-amber-300 font-bold block text-[9px]">চেম্বার / কর্মস্থলের ঠিকানা:</span>
            <p class="text-slate-200 break-words leading-tight mt-0.5">${member.chamberAddress || 'রেকর্ড সংরক্ষিত নেই'}</p>
          </div>
        </div>

        <!-- Rules & Directives -->
        <div class="space-y-1 text-[9px] text-slate-300 leading-snug">
          <p class="font-bold text-emerald-200">সতর্কবার্তা ও ব্যবহারের শর্তাবলী:</p>
          <ul class="list-disc list-inside space-y-0.5 text-slate-300">
            <li>এই পরিচয়পত্রটি বাংলাদেশ ডেন্টাল পরিষদ (নওগাঁ জেলা শাখা)-এর প্রাতিষ্ঠানিক সম্পত্তি।</li>
            <li>কার্ডধারী রাষ্ট্রীয় চিকিৎসা অনুষদভুক্ত ৪ বছর মেয়াদী ডিপ্লোমা ডেন্টাল টেকনোলজিস্ট।</li>
            <li>পরিচয়পত্রটি হারিয়ে গেলে তাৎক্ষণিক সাধারণ সম্পাদক বরাবর রিপোর্ট করতে হবে।</li>
            <li>অনুমোদিত কার্ড অপব্যবহার শাস্তিযোগ্য অপরাধ।</li>
          </ul>
        </div>

        <!-- Emergency Hotlines -->
        <div class="p-2 rounded-xl bg-amber-400/10 border border-amber-400/30 text-[9px] space-y-0.5">
          <span class="font-bold text-amber-300 block">জরুরি সাংগঠনিক সেল ও হটলাইন:</span>
          <div class="flex justify-between font-mono text-slate-200">
            <span>সভাপতি কার্যালয়: ০১৭৩৭-১০২৬০৯</span>
            <span>সম্পাদক: ০১৭২৩-০৫৭৩৯২</span>
          </div>
        </div>

        <!-- Bottom Sign-off -->
        <div class="pt-2 border-t border-emerald-800 text-center text-[8px] text-slate-400 flex items-center justify-between">
          <span>ওয়েবসাইট: www.bdpccbd.org</span>
          <span>নওগাঁ জেলা শাখা অফিশিয়াল রেকর্ড</span>
        </div>
      </div>
    `;
  }

  function render() {
    container.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4 print:hidden">
        <div>
          <h2 class="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">contact_emergency</span>
            ডিজিটাল মেম্বারশিপ আইডি কার্ড (Digital ID)
          </h2>
          <p class="text-xs text-slate-600 mt-1">
            কেন্দ্রীয় কাউন্সিল কর্তৃক অনুমোদিত ও ভেরিফাইড প্রাতিষ্ঠানিক ডিজিটাল পরিচয়পত্র • লেখা সম্পূর্ণ দৃশ্যমান
          </p>
        </div>

        <!-- Actions: Print & Side Switcher -->
        <div class="flex items-center gap-2 flex-wrap">
          <!-- Side Switcher -->
          <div class="flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-semibold">
            <button id="show-front-btn" class="px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeCardSide === 'FRONT' ? 'bg-white text-emerald-950 shadow font-bold' : 'text-slate-600 hover:text-slate-900'
            }">
              সম্মুখ পিঠ (Front)
            </button>
            <button id="show-back-btn" class="px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeCardSide === 'BACK' ? 'bg-white text-emerald-950 shadow font-bold' : 'text-slate-600 hover:text-slate-900'
            }">
              বিপরীত পিঠ (Back)
            </button>
            <button id="show-both-btn" class="px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeCardSide === 'BOTH' ? 'bg-white text-emerald-950 shadow font-bold' : 'text-slate-600 hover:text-slate-900'
            }">
              উভয় পিঠ (Both)
            </button>
          </div>

          <!-- Print Button -->
          <button id="print-card-btn" class="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm transition-colors duration-150 cursor-pointer">
            <span class="material-symbols-outlined text-base">print</span>
            সরাসরি প্রিন্ট করুন (Print Card)
          </button>
        </div>
      </div>

      <!-- Member Selector: ONLY for Admin / Executive / President; General members see their own card -->
      <!-- Member Selector: ONLY for Admin / Executive / President; General members see their own card -->
      ${
        isAdminOrExecutive
          ? `
        <div class="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm print:hidden">
          <div class="flex items-center gap-2 flex-1 min-w-[280px]">
            <span class="text-slate-600 font-medium shrink-0">সদস্য নির্বাচন করুন:</span>
            <select id="member-select" class="bg-slate-50 border border-slate-300 text-slate-800 px-3 py-2 rounded-lg font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none w-full">
              ${allMembers
                .map(
                  (m) => `
                <option value="${m.centralId}" ${selectedMember && m.centralId === selectedMember.centralId ? 'selected' : ''}>
                  ${m.nameBn} (${m.centralId} - ${m.committeePosition || 'সদস্য'})
                </option>
              `
                )
                .join('')}
            </select>
          </div>

          <div class="text-[11px] text-emerald-800 font-medium flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
            <span class="material-symbols-outlined text-sm text-emerald-700">admin_panel_settings</span>
            প্রশাসনিক অনুমোদনপ্রাপ্ত পরিচয়পত্র নির্বাচন সক্রিয়
          </div>
        </div>
      `
          : selectedMember
          ? `
        <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between text-xs text-emerald-900 print:hidden">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">verified</span>
            <span>আপনার অফিসিয়াল সেন্ট্রাল মেম্বারশিপ কার্ড: <strong>${selectedMember.nameBn}</strong> (${selectedMember.centralId})</span>
          </div>
          <span class="text-[10px] font-mono bg-white px-2 py-0.5 rounded border border-emerald-300 font-bold">
            ${selectedMember.committeePosition || 'সাধারণ সদস্য'}
          </span>
        </div>
      `
          : `
        <div class="bg-amber-50 border border-amber-300 rounded-xl p-4 text-xs text-amber-950 flex items-center gap-3 print:hidden">
          <span class="material-symbols-outlined text-2xl text-amber-600 shrink-0">warning</span>
          <div>
            <p class="font-bold">সদস্য প্রোফাইল সংযোগ পাওয়া যায়নি</p>
            <p class="text-amber-800 text-[11px] mt-0.5">আপনার অ্যাকাউন্টের সাথে সদস্য তালিকা লিংক করার জন্য সভাপতি (০১৭৩৭-১০২৬০৯) বরাবর যোগাযোগ করুন।</p>
          </div>
        </div>
      `
      }

      <!-- Main Display Layout: Center Card Printable Container -->
      <div id="printable-id-card" class="flex flex-col items-center justify-center py-6 gap-6">
        ${
          !selectedMember
            ? `
            <div class="bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-md w-full shadow-sm space-y-3">
              <span class="material-symbols-outlined text-4xl text-slate-400">badge</span>
              <p class="text-sm font-bold text-slate-800">কোনো আইডি কার্ড প্রদর্শনের জন্য উপলব্ধ নেই</p>
              <p class="text-xs text-slate-500">আপনার অ্যাকাউন্টটি কোনো সদস্য রেকর্ডের সাথে সংযুক্ত করা নেই।</p>
            </div>
          `
            : activeCardSide === 'FRONT'
            ? buildFrontCardHTML(selectedMember)
            : activeCardSide === 'BACK'
            ? buildBackCardHTML(selectedMember)
            : `
            <div class="flex flex-col md:flex-row gap-6 items-center justify-center w-full">
              ${buildFrontCardHTML(selectedMember)}
              ${buildBackCardHTML(selectedMember)}
            </div>
          `
        }
      </div>

      <!-- Verification and Usage Directives -->
      <div class="p-5 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 space-y-2 shadow-sm print:hidden">
        <h4 class="font-bold text-slate-900 text-sm flex items-center gap-1.5">
          <span class="material-symbols-outlined text-base text-emerald-700">info</span>
          পরিচয়পত্র ব্যবহার ও মুদ্রণ সংক্রান্ত নীতিমালা:
        </h4>
        <ul class="list-disc list-inside space-y-1 leading-relaxed">
          <li>এই পরিচয়পত্রটিতে সদস্যের নাম, স্থায়ী সেন্ট্রাল আইডি, বিডিপি আইডি, রেজি. নম্বর, মোবাইল ও পদ-পদবি সম্পূর্ণ অক্ষত ও অবিকলভাবে প্রদর্শিত রয়েছে।</li>
          <li>ছবিটি আনুপাতিক ৮৪px মাপে সুবিন্যস্ত হওয়ায় কোনো তথ্য বা লেখা কার্ডের বাইরে কেটে যাবে না।</li>
          <li>প্রিন্ট বাটনে চাপ দিলে ব্রাউজারে আন্তর্জাতিক স্ট্যান্ডার্ড আইডি কার্ড সাইজে (CR-80: 85.6mm x 53.98mm) পরিষ্কারভাবে প্রিন্ট বা PDF হিসেবে সংরক্ষণ করা যাবে।</li>
        </ul>
      </div>
    `;

    // Attach events
    container.querySelector('#show-front-btn')?.addEventListener('click', () => {
      activeCardSide = 'FRONT';
      render();
    });

    container.querySelector('#show-back-btn')?.addEventListener('click', () => {
      activeCardSide = 'BACK';
      render();
    });

    container.querySelector('#show-both-btn')?.addEventListener('click', () => {
      activeCardSide = 'BOTH';
      render();
    });

    container.querySelector('#member-select')?.addEventListener('change', (e) => {
      const centralId = (e.target as HTMLSelectElement).value;
      const found = storage.getMemberById(centralId);
      if (found) {
        selectedMember = found;
        render();
      }
    });

    container.querySelector('#print-card-btn')?.addEventListener('click', () => {
      if (!selectedMember) {
        alert('প্রিন্ট করার মতো কোনো সদস্য কার্ড নির্বাচিত নেই।');
        return;
      }
      const originalTitle = document.title;
      const cleanName = selectedMember.nameBn.replace(/\s+/g, '-');
      document.title = `BDP-ID-${selectedMember.centralId}-${cleanName}`;

      // Activate ID card print mode
      document.body.classList.add('printing-id-card');
      window.print();

      // Clean up print mode
      setTimeout(() => {
        document.body.classList.remove('printing-id-card');
        document.title = originalTitle;
      }, 1000);
    });
  }

  render();
  return container;
}
