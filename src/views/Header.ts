import { storage } from '../utils/storage.ts';
import { BDP_OFFICIAL_LOGO_PATH } from '../assets/logo.ts';
import { getMemberAvatarUrl, compressImageFile } from '../assets/avatar.ts';
import { maskEmail } from '../utils/masking.ts';

const ANDROID_APP_DOWNLOAD_URL =
  'https://drive.google.com/file/d/1EI0g5fbTOUSUzqlzS1HrIWi4al4DnkKG/view?usp=drivesdk';

export function renderHeader(
  currentTab: string,
  onNavigate: (tab: string) => void
): HTMLElement {
  const header = document.createElement('header');
  header.className =
    'bg-emerald-900 border-b border-emerald-950 shadow-md text-white select-none z-30 shrink-0 sticky top-0';

  const authState = storage.authState;
  const user = storage.getCurrentUser();

  const isPresident = authState.isPresident;
  const isTreasurer = authState.isTreasurer;
  const isGeneralSecretary = authState.isGeneralSecretary;
  const isAdmin = authState.isAdmin;
  const isLoggedIn = Boolean(authState.firebaseUser);
  const isPendingApproval = authState.isPendingApproval;
  const isOtpPending = authState.isDeviceOtpPending;

  header.innerHTML = `
    <!-- Top Institutional Banner & Status Bar -->
    <div class="bg-emerald-950 px-4 py-1 text-xs border-b border-emerald-800/60 flex justify-between items-center text-emerald-100">
      <div class="flex items-center gap-2">
        <span class="inline-block w-2 h-2 rounded-full ${
          authState.isCloudConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
        }"></span>
        <span class="font-medium tracking-wide">
          ${
            authState.isCloudConnected
              ? 'ফায়ারবেস ক্লাউড সেন্ট্রালাইজড ডাটাবেজ সংযুক্ত (Firebase Online)'
              : 'অফলাইন ক্যাশ সক্রিয়'
          }
        </span>
      </div>
      <div class="hidden md:flex items-center gap-4 text-xs">
        <span>সভাপতি: <strong>মোঃ আকতার হোসেন</strong> (০১৭৩৭-১০২৬০৯)</span>
        <span>•</span>
        <span>সাধারণ সম্পাদক: <strong>মোঃ হাসেম রেজা</strong> (০১৭২৩-০৫৭৩৯২)</span>
        <span>•</span>
        <span class="text-amber-300 font-semibold">নওগাঁ জেলা শাখা</span>
      </div>
    </div>

    <!-- Main Navigation Bar -->
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
      <!-- Logo and Titles with Original Aspect Ratio (object-fit: contain) -->
      <div class="flex items-center gap-3 cursor-pointer py-1" id="nav-brand">
        <div class="h-14 sm:h-16 w-14 sm:w-16 shrink-0 flex items-center justify-center bg-white rounded-lg p-1 shadow-sm border border-emerald-200">
          <img 
            src="${BDP_OFFICIAL_LOGO_PATH}" 
            alt="বাংলাদেশ ডেন্টাল পরিষদ (BDP) লোগো" 
            class="h-full w-full object-contain" 
            style="object-fit: contain;"
          />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h1 class="font-bold text-lg sm:text-2xl text-white tracking-wide leading-tight">
              বাংলাদেশ ডেন্টাল পরিষদ
            </h1>
            <span class="text-[11px] bg-amber-400 text-emerald-950 px-1.5 py-0.5 rounded font-bold">
              BDP
            </span>
          </div>
          <p class="text-xs sm:text-sm text-emerald-200 font-semibold flex items-center gap-1.5">
            <span>নওগাঁ জেলা শাখা</span>
            <span class="text-emerald-300/80 hidden sm:inline text-xs font-normal">• ডিপ্লোমা ইন ডেন্টাল টেকনোলজি</span>
          </p>
        </div>
      </div>

      <!-- Center Desktop Navigation Items -->
      ${
        isOtpPending
          ? `<div class="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-200 text-xs font-bold">
              <span class="material-symbols-outlined text-base">phonelink_lock</span>
              <span>নতুন ডিভাইস OTP যাচাই প্রক্রিয়াধীন</span>
            </div>`
          : `
      <nav class="hidden xl:flex items-center gap-1 text-sm font-medium">
        <button data-tab="dashboard" class="nav-btn px-3 py-1.5 rounded-lg transition-colors duration-150 ${
          currentTab === 'dashboard'
            ? 'bg-white text-emerald-900 shadow font-bold'
            : 'text-emerald-100 hover:bg-emerald-800'
        }">
          ড্যাশবোর্ড
        </button>
        <button data-tab="public" class="nav-btn px-3 py-1.5 rounded-lg transition-colors duration-150 ${
          currentTab === 'public'
            ? 'bg-white text-emerald-900 shadow font-bold'
            : 'text-emerald-100 hover:bg-emerald-800'
        }">
          পরিচিতি ও কমিটি
        </button>
        <button data-tab="members" class="nav-btn px-3 py-1.5 rounded-lg transition-colors duration-150 ${
          currentTab === 'members'
            ? 'bg-white text-emerald-900 shadow font-bold'
            : 'text-emerald-100 hover:bg-emerald-800'
        }">
          সদস্যবৃন্দ
        </button>
        <button data-tab="idcard" class="nav-btn px-3 py-1.5 rounded-lg transition-colors duration-150 ${
          currentTab === 'idcard'
            ? 'bg-white text-emerald-900 shadow font-bold'
            : 'text-emerald-100 hover:bg-emerald-800'
        }">
          ডিজিটাল আইডি
        </button>
        <button data-tab="finance" class="nav-btn px-3 py-1.5 rounded-lg transition-colors duration-150 ${
          currentTab === 'finance'
            ? 'bg-white text-emerald-900 shadow font-bold'
            : 'text-emerald-100 hover:bg-emerald-800'
        }">
          চাঁদা ও রেজুলেশন ফি
        </button>
        <button data-tab="notices" class="nav-btn px-3 py-1.5 rounded-lg transition-colors duration-150 ${
          currentTab === 'notices'
            ? 'bg-white text-emerald-900 shadow font-bold'
            : 'text-emerald-100 hover:bg-emerald-800'
        }">
          বিজ্ঞপ্তি ও ডকুমেন্টস
        </button>
        <button data-tab="assistance" class="nav-btn px-3 py-1.5 rounded-lg transition-colors duration-150 ${
          currentTab === 'assistance'
            ? 'bg-white text-emerald-900 shadow font-bold'
            : 'text-emerald-100 hover:bg-emerald-800'
        }">
          সহায়তা কেন্দ্র
        </button>
        ${
          isLoggedIn && !isPendingApproval
            ? `
          <button data-tab="my-ledger" class="nav-btn px-3 py-1.5 rounded-lg transition-colors duration-150 ${
            currentTab === 'my-ledger'
              ? 'bg-white text-emerald-900 shadow font-bold'
              : 'text-emerald-100 hover:bg-emerald-800'
          }">
            আমার লেজার
          </button>
        `
            : ''
        }
        ${
          isPresident || isAdmin
            ? `
          <button data-tab="users" class="nav-btn px-3 py-1.5 rounded-lg transition-colors duration-150 bg-amber-400 text-emerald-950 hover:bg-amber-300 font-bold shadow-sm flex items-center gap-1 ${
            currentTab === 'users' ? 'ring-2 ring-white font-extrabold' : ''
          }">
            <span class="material-symbols-outlined text-base">manage_accounts</span>
            ইউজার ও রোল
          </button>
        `
            : ''
        }
      </nav>
      `
      }

      <!-- Right Controls: Android App Download, Secure Authentication Badge & Modal Trigger -->
      <div class="flex items-center gap-2 sm:gap-3">
        <a
          href="${ANDROID_APP_DOWNLOAD_URL}"
          target="_blank"
          rel="noopener noreferrer"
          title="BDP নওগাঁ Android App ডাউনলোড করুন"
          class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500/80 font-bold text-xs transition-colors duration-150 shadow-sm shrink-0"
        >
          <span class="material-symbols-outlined text-base text-amber-300">android</span>
          <span class="hidden sm:inline">Android App</span>
        </a>
        ${
          isLoggedIn
            ? `
          <!-- Logged In User Badge -->
          <div class="relative">
            <button id="auth-user-trigger" class="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-700/90 border border-emerald-600 transition-colors duration-150 text-left shadow-sm">
              <img src="${
                user
                  ? getMemberAvatarUrl(user)
                  : authState.firebaseUser?.photoURL ||
                    'https://ui-avatars.com/api/?name=User&background=064e3b&color=fff'
              }" 
                   alt="User Avatar" 
                   class="w-8 h-8 rounded-full object-cover ring-2 ${
                     isOtpPending || isPendingApproval ? 'ring-amber-400' : 'ring-emerald-400'
                   } shrink-0 bg-slate-800" />
              <div class="hidden sm:block leading-tight">
                <p class="text-xs font-bold text-white max-w-[130px] truncate">
                  ${
                    isOtpPending
                      ? 'OTP যাচাই বাকি'
                      : isPendingApproval
                      ? 'অপেক্ষমাণ অ্যাকাউন্ট'
                      : user
                      ? user.nameBn
                      : authState.firebaseUser?.displayName || 'অনুমোদিত ব্যবহারকারী'
                  }
                </p>
                <div class="flex items-center gap-1">
                  <span class="inline-block w-1.5 h-1.5 rounded-full ${
                    isOtpPending || isPendingApproval ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
                  }"></span>
                  <p class="text-[10px] ${
                    isOtpPending || isPendingApproval ? 'text-amber-300 font-bold' : 'text-emerald-200 font-semibold'
                  } truncate max-w-[120px]">
                    ${
                      isOtpPending
                        ? 'নতুন ডিভাইস যাচাই'
                        : isPendingApproval
                        ? 'অনুমোদনের অপেক্ষায়'
                        : isPresident
                        ? 'সভাপতি (Super Admin)'
                        : isGeneralSecretary
                        ? 'সাধারণ সম্পাদক'
                        : isTreasurer
                        ? 'অর্থ সম্পাদক'
                        : 'অনুমোদিত সদস্য'
                    }
                  </p>
                </div>
              </div>
              <span class="material-symbols-outlined text-sm text-emerald-200">arrow_drop_down</span>
            </button>

            <!-- Authenticated Profile Dropdown Modal -->
            <div id="auth-dropdown" class="hidden absolute right-0 mt-2 w-84 bg-white border border-slate-200 rounded-2xl shadow-2xl p-3 z-50 text-slate-800">
              ${
                isOtpPending
                  ? `
                <div class="p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-xs space-y-1 mb-2">
                  <div class="flex items-center gap-1.5 font-bold text-amber-900">
                    <span class="material-symbols-outlined text-base text-amber-700">phonelink_lock</span>
                    <span>নতুন ডিভাইস OTP যাচাই বাকি</span>
                  </div>
                  <p class="text-[11px] leading-relaxed text-slate-600">
                    পোর্টালের তথ্য দেখতে অনুগ্রহ করে স্ক্রিনে দেখানো ৬ সংখ্যার OTP কোডটি যাচাই করুন।
                  </p>
                </div>
              `
                  : isPendingApproval
                  ? `
                <div class="p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-xs space-y-1 mb-2">
                  <div class="flex items-center gap-1.5 font-bold text-amber-900">
                    <span class="material-symbols-outlined text-base text-amber-700">hourglass_top</span>
                    <span>অ্যাকাউন্ট অনুমোদনের অপেক্ষায়</span>
                  </div>
                  <p class="text-[11px] leading-relaxed text-slate-600">
                    আপনার অ্যাকাউন্টটি বর্তমানে সভাপতি কর্তৃক অনুমোদনের অপেক্ষায় রয়েছে। অনুমোদন পাওয়ার পর সদস্য প্রোফাইল ও আইডি কার্ড দৃশ্যমান হবে।
                  </p>
                  <div class="pt-1 text-[11px] font-mono text-slate-700">
                    লগইন ইউজারনেম: <strong>${authState.userAccount?.mobile || 'অনুমোদিত সদস্য অ্যাকাউন্ট'}</strong>
                  </div>
                </div>
              `
                  : `
                <div class="p-3 border-b border-slate-100 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl mb-2">
                  <div class="flex items-center gap-2.5">
                    <img src="${
                      getMemberAvatarUrl(user)
                    }" class="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-600" />
                    <div class="overflow-hidden">
                      <p class="text-xs font-bold text-emerald-950 truncate">
                        ${user?.nameBn || 'অনুমোদিত কর্মকর্তা'}
                      </p>
                      <p class="text-[11px] text-slate-600 truncate font-mono">
                        আইডি: <strong class="text-emerald-900 font-bold">${user?.centralId || 'N/A'}</strong>
                      </p>
                      <span class="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        isPresident
                          ? 'bg-amber-400 text-emerald-950'
                          : 'bg-emerald-800 text-white'
                      } mt-1">
                        ${
                          isPresident
                            ? 'সভাপতি (প্রধান প্রশাসক)'
                            : isGeneralSecretary
                            ? 'সাধারণ সম্পাদক'
                            : isTreasurer
                            ? 'অর্থ সম্পাদক / কোষাধ্যক্ষ'
                            : user?.committeePosition || 'সাধারণ সদস্য'
                        }
                      </span>
                    </div>
                  </div>
                </div>

                <div class="space-y-1 text-xs py-1">
                  <div class="px-3 py-1 text-[11px] text-slate-600 flex justify-between">
                    <span>লগইন ইউজারনেম:</span>
                    <strong class="text-slate-900 font-mono">${user?.mobile || authState.userAccount?.mobile || 'N/A'}</strong>
                  </div>
                  <div class="px-3 py-1 text-[11px] text-slate-600 flex justify-between">
                    <span>ইমেইল অ্যাকাউন্ট:</span>
                    <strong class="text-slate-900 font-mono truncate max-w-[150px]">${maskEmail(user?.email || authState.firebaseUser?.email)}</strong>
                  </div>
                  <div class="px-3 py-1 text-[11px] text-slate-600 flex justify-between">
                    <span>অ্যাকাউন্ট স্ট্যাটাস:</span>
                    <span class="text-emerald-700 font-bold">অনুমোদিত (APPROVED)</span>
                  </div>
                </div>

                <div class="pt-2 border-t border-slate-100 space-y-1 mt-1">
                  ${
                    !isPendingApproval
                      ? `
                    <button id="open-my-ledger-dropdown-btn" class="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-950 font-bold text-xs transition-colors border border-teal-200">
                      <span class="material-symbols-outlined text-base text-teal-700">account_balance_wallet</span>
                      আমার আর্থিক লেজার (My Ledger)
                    </button>
                  `
                      : ''
                  }

                  <button id="open-my-profile-btn" class="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-xs transition-colors">
                    <span class="material-symbols-outlined text-base">badge</span>
                    আমার প্রোফাইল ও তথ্য হালনাগাদ
                  </button>

                  ${
                    isPresident || isAdmin
                      ? `
                    <button id="nav-users-mgmt-btn" class="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-xs transition-colors border border-amber-200">
                      <span class="material-symbols-outlined text-base text-amber-700">manage_accounts</span>
                      ইউজার ও রোল ব্যবস্থাপনা
                    </button>
                  `
                      : ''
                  }
                </div>
              `
              }

              <div class="border-t border-slate-100 pt-2 mt-2">
                <button id="logout-btn" class="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-colors">
                  <span class="material-symbols-outlined text-base">logout</span>
                  লগআউট করুন (Sign Out)
                </button>
              </div>
            </div>
          </div>
        `
            : `
          <!-- Unauthenticated Sign In Button -->
          <button id="open-login-btn" class="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-xs transition-colors duration-150 shadow-sm">
            <span class="material-symbols-outlined text-base">lock</span>
            <span>অ্যাডমিন / সদস্য লগইন</span>
          </button>
        `
        }

        <!-- Mobile Menu Hamburger -->
        <button id="mobile-menu-btn" class="xl:hidden p-2 rounded-lg text-emerald-100 hover:bg-emerald-800 transition-colors" aria-label="Open Navigation">
          <span class="material-symbols-outlined text-2xl">menu</span>
        </button>
      </div>
    </div>

    <!-- Mobile Drawer / Submenu -->
    <div id="mobile-drawer" class="hidden xl:hidden bg-emerald-950 border-t border-emerald-800 px-4 py-3 space-y-2">
      <div class="grid grid-cols-2 gap-2 text-xs">
        ${
          isOtpPending
            ? `
          <div class="col-span-2 p-2.5 rounded-lg bg-amber-400/20 border border-amber-400/40 text-amber-200 font-bold text-center">
            নতুন ডিভাইস OTP যাচাই প্রক্রিয়াধীন
          </div>
        `
            : `
        <button data-tab="dashboard" class="nav-btn-mobile p-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-left font-medium flex items-center gap-2 text-white">
          <span class="material-symbols-outlined text-sm text-amber-400">dashboard</span> ড্যাশবোর্ড
        </button>
        <button data-tab="public" class="nav-btn-mobile p-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-left font-medium flex items-center gap-2 text-white">
          <span class="material-symbols-outlined text-sm text-amber-400">groups</span> পরিচিতি ও কমিটি
        </button>
        <button data-tab="members" class="nav-btn-mobile p-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-left font-medium flex items-center gap-2 text-white">
          <span class="material-symbols-outlined text-sm text-amber-400">badge</span> সদস্যবৃন্দ
        </button>
        <button data-tab="idcard" class="nav-btn-mobile p-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-left font-medium flex items-center gap-2 text-white">
          <span class="material-symbols-outlined text-sm text-amber-400">contact_emergency</span> ডিজিটাল আইডি
        </button>
        <button data-tab="finance" class="nav-btn-mobile p-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-left font-medium flex items-center gap-2 text-white">
          <span class="material-symbols-outlined text-sm text-amber-400">payments</span> চাঁদা ও রেজুলেশন ফি
        </button>
        <button data-tab="notices" class="nav-btn-mobile p-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-left font-medium flex items-center gap-2 text-white">
          <span class="material-symbols-outlined text-sm text-amber-400">campaign</span> বিজ্ঞপ্তি ও ডকুমেন্টস
        </button>
        <button data-tab="assistance" class="nav-btn-mobile p-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-left font-medium flex items-center gap-2 text-white">
          <span class="material-symbols-outlined text-sm text-amber-400">support_agent</span> সহায়তা কেন্দ্র
        </button>
        ${
          isLoggedIn && !isPendingApproval
            ? `
          <button data-tab="my-ledger" class="nav-btn-mobile p-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-left font-medium flex items-center gap-2 text-white">
            <span class="material-symbols-outlined text-sm text-amber-400">account_balance_wallet</span> আমার লেজার
          </button>
        `
            : ''
        }
        ${
          isPresident || isAdmin
            ? `
          <button data-tab="users" class="nav-btn-mobile col-span-2 p-2.5 rounded-lg bg-amber-400 text-emerald-950 hover:bg-amber-300 text-left font-bold flex items-center gap-2">
            <span class="material-symbols-outlined text-sm">manage_accounts</span> ইউজার ও রোল ব্যবস্থাপনা
          </button>
        `
            : ''
        }
        `
        }
        <a
          href="${ANDROID_APP_DOWNLOAD_URL}"
          target="_blank"
          rel="noopener noreferrer"
          class="col-span-2 p-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500/80 font-bold flex items-center justify-center gap-2 transition-colors"
        >
          <span class="material-symbols-outlined text-base text-amber-300">android</span>
          <span>Android App ডাউনলোড করুন</span>
          <span class="material-symbols-outlined text-sm">download</span>
        </a>
      </div>
    </div>
  `;

  // Attach Event Handlers
  header.querySelector('#nav-brand')?.addEventListener('click', () => {
    onNavigate('dashboard');
  });

  header.querySelectorAll('.nav-btn, .nav-btn-mobile').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const target = e.currentTarget as HTMLElement;
      const tab = target.dataset.tab;
      if (tab) {
        onNavigate(tab);
        header.querySelector('#mobile-drawer')?.classList.add('hidden');
      }
    });
  });

  const mobileMenuBtn = header.querySelector('#mobile-menu-btn');
  const mobileDrawer = header.querySelector('#mobile-drawer');
  mobileMenuBtn?.addEventListener('click', () => {
    mobileDrawer?.classList.toggle('hidden');
  });

  // Profile Dropdown Toggle
  const authUserTrigger = header.querySelector('#auth-user-trigger');
  const authDropdown = header.querySelector('#auth-dropdown');
  if (authUserTrigger && authDropdown) {
    authUserTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      authDropdown.classList.toggle('hidden');
    });
    document.addEventListener('click', () => {
      authDropdown.classList.add('hidden');
    });
  }

  // Logout Handler
  header.querySelector('#logout-btn')?.addEventListener('click', async () => {
    await storage.logout();
    onNavigate('dashboard');
  });

  // Open Login Modal Handler
  header.querySelector('#open-login-btn')?.addEventListener('click', () => {
    renderLoginModal();
  });

  // Open My Ledger View
  header.querySelector('#open-my-ledger-dropdown-btn')?.addEventListener('click', () => {
    authDropdown?.classList.add('hidden');
    onNavigate('my-ledger');
  });

  // Navigate to User Management
  header.querySelector('#nav-users-mgmt-btn')?.addEventListener('click', () => {
    authDropdown?.classList.add('hidden');
    onNavigate('users');
  });

  // Open My Profile Edit Modal
  header.querySelector('#open-my-profile-btn')?.addEventListener('click', () => {
    authDropdown?.classList.add('hidden');
    renderMyProfileModal();
  });

  // Forced Password Change Modal check on startup / login
  if (authState.mustChangePassword && authState.firebaseUser) {
    setTimeout(() => {
      renderMustChangePasswordModal();
    }, 500);
  }

  return header;
}

/**
 * Render institutional Login Modal with Mobile Number + Password, Google Auth, and Reset options
 */
export function renderLoginModal() {
  document.getElementById('firebase-login-modal')?.remove();

  const modal = document.createElement('div');
  modal.id = 'firebase-login-modal';
  modal.className =
    'fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 text-slate-800';

  let currentTab: 'MOBILE_LOGIN' | 'REGISTER' | 'GOOGLE' = 'MOBILE_LOGIN';

  function renderModalBody() {
    modal.innerHTML = `
      <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <!-- Modal Header -->
        <div class="bg-emerald-900 text-white p-5 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
              <img src="${BDP_OFFICIAL_LOGO_PATH}" alt="BDP Logo" class="h-full w-full object-contain" />
            </div>
            <div>
              <h3 class="font-bold text-base text-white">বাংলাদেশ ডেন্টাল পরিষদ</h3>
              <p class="text-xs text-emerald-200">নওগাঁ জেলা শাখা • নিরাপদ সাইন-ইন</p>
            </div>
          </div>
          <button id="close-login-modal" class="text-emerald-300 hover:text-white p-1 rounded-lg">
            <span class="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        <!-- Mode Switcher Tabs -->
        <div class="flex border-b border-slate-200 text-xs font-bold text-slate-600 bg-slate-50">
          <button id="tab-mobile-login" class="flex-1 py-3 text-center transition-colors duration-150 ${
            currentTab === 'MOBILE_LOGIN'
              ? 'bg-white text-emerald-900 border-b-2 border-emerald-700 font-extrabold'
              : 'hover:bg-slate-100 text-slate-600'
          }">
            মোবাইল লগইন
          </button>
          <button id="tab-register" class="flex-1 py-3 text-center transition-colors duration-150 ${
            currentTab === 'REGISTER'
              ? 'bg-white text-emerald-900 border-b-2 border-emerald-700 font-extrabold'
              : 'hover:bg-slate-100 text-slate-600'
          }">
            নতুন রেজিস্ট্রেশন
          </button>
          <button id="tab-google" class="flex-1 py-3 text-center transition-colors duration-150 ${
            currentTab === 'GOOGLE'
              ? 'bg-white text-emerald-900 border-b-2 border-emerald-700 font-extrabold'
              : 'hover:bg-slate-100 text-slate-600'
          }">
            Google সাইন-ইন
          </button>
        </div>

        <!-- Modal Body Content -->
        <div class="p-6 space-y-4">
          <div id="login-error-msg" class="hidden p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium"></div>
          <div id="login-success-msg" class="hidden p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-medium"></div>

          ${
            currentTab === 'MOBILE_LOGIN'
              ? `
            <!-- 1. Mobile Number / Member ID Login Form -->
            <form id="mobile-login-form" class="space-y-3.5">
              <div class="space-y-1">
                <label class="block text-xs font-bold text-slate-700 flex items-center gap-1">
                  <span class="material-symbols-outlined text-sm text-emerald-700">badge</span>
                  <span>মোবাইল নম্বর অথবা সেন্ট্রাল মেম্বার আইডি:</span>
                </label>
                <input 
                  type="text" 
                  id="login-mobile" 
                  placeholder="যেমন: 017XXXXXXXX বা BDP-NAO-006" 
                  class="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm font-mono text-slate-900 font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
                  required 
                />
                <span class="text-[11px] text-slate-400">নিবন্ধিত মোবাইল নম্বর অথবা BDP Central ID দিয়ে প্রবেশ করুন</span>
              </div>

              <div class="space-y-1">
                <div class="flex justify-between items-center">
                  <label class="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <span class="material-symbols-outlined text-sm text-emerald-700">lock</span>
                    <span>পাসওয়ার্ড:</span>
                  </label>
                  <button type="button" id="forgot-password-link" class="text-[11px] font-semibold text-emerald-800 hover:underline">
                    পাসওয়ার্ড ভুলে গেছেন?
                  </button>
                </div>
                <input 
                  type="password" 
                  id="login-password" 
                  placeholder="আপনার পাসওয়ার্ড লিখুন (প্রাথমিক: 123456)" 
                  class="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
                  required 
                />
                <div class="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                  <span>নতুন অ্যাকাউন্টের প্রাথমিক পাসওয়ার্ড: <strong class="text-emerald-800 font-mono">123456</strong></span>
                  <span class="text-amber-700 font-semibold">• প্রথম লগইনে পরিবর্তন আবশ্যক</span>
                </div>
              </div>

              <button type="submit" id="mobile-submit-btn" class="w-full py-3 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm shadow-sm transition-colors duration-150 flex items-center justify-center gap-2">
                <span class="material-symbols-outlined text-base">login</span>
                <span>লগইন করুন</span>
              </button>
            </form>
          `
              : currentTab === 'REGISTER'
              ? `
            <!-- 2. Registration Form -->
            <form id="mobile-register-form" class="space-y-3">
              <div class="space-y-1">
                <label class="block text-xs font-bold text-slate-700">পূর্ণ নাম (বাংলায়):</label>
                <input 
                  type="text" 
                  id="reg-name" 
                  placeholder="যেমন: মোঃ হাসেম রেজা" 
                  class="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
                  required 
                />
              </div>

              <div class="space-y-1">
                <label class="block text-xs font-bold text-slate-700">মোবাইল নম্বর (১১ ডিজিট):</label>
                <input 
                  type="text" 
                  id="reg-mobile" 
                  placeholder="যেমন: 017XXXXXXXX" 
                  class="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
                  required 
                />
              </div>

              <div class="space-y-1">
                <label class="block text-xs font-bold text-slate-700">সেন্ট্রাল মেম্বারশিপ আইডি (ঐচ্ছিক):</label>
                <input 
                  type="text" 
                  id="reg-central-id" 
                  placeholder="যেমন: BDP-NAO-002" 
                  class="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-mono text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
                />
              </div>

              <div class="space-y-1">
                <label class="block text-xs font-bold text-slate-700">নতুন পাসওয়ার্ড (ন্যূনতম ৬ অক্ষর):</label>
                <input 
                  type="password" 
                  id="reg-password" 
                  placeholder="গোপন পাসওয়ার্ড দিন" 
                  class="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
                  required 
                />
              </div>

              <button type="submit" id="reg-submit-btn" class="w-full py-3 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm shadow-sm transition-colors duration-150 flex items-center justify-center gap-2 mt-2">
                <span class="material-symbols-outlined text-base">how_to_reg</span>
                <span>নিবন্ধন সম্পন্ন করুন</span>
              </button>
            </form>
          `
              : `
            <!-- 3. Google Sign-In Tab (President / Super Admin & Authorized Google Accounts) -->
            <div class="space-y-4 text-center">
              <p class="text-xs text-slate-600 leading-relaxed">
                সভাপতি (Super Admin) বা অনুমোদিত সদস্যরা তাঁদের নিজস্ব গুগল অ্যাকাউন্টের মাধ্যমে একক ক্লিকে লগইন করতে পারেন:
              </p>

              <button id="google-login-btn" class="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm shadow-sm transition-colors duration-150 hover:border-slate-400">
                <svg class="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
                Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন
              </button>

              <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950 text-left">
                <strong>প্রধান প্রশাসক নোট:</strong> সভাপতি ও প্রধান প্রশাসক অনুমোদিত Google অ্যাকাউন্ট দিয়ে সাইন-ইন করলে স্বয়ংক্রিয়ভাবে সুপার অ্যাডমিন অধিকার প্রাপ্ত হবেন।
              </div>
            </div>
          `
          }

          <!-- Institutional Security Note -->
          <div class="text-[11px] text-slate-500 text-center flex items-center justify-center gap-1 pt-2 border-t border-slate-100">
            <span class="material-symbols-outlined text-xs text-emerald-600">security</span>
            <span>সকল পাসওয়ার্ড ফায়ারবেস অথেনটিকেশনে এনক্রিপ্টেড ও সুরক্ষিত</span>
          </div>
        </div>
      </div>
    `;

    // Attach Tab Handlers
    modal.querySelector('#tab-mobile-login')?.addEventListener('click', () => {
      currentTab = 'MOBILE_LOGIN';
      renderModalBody();
    });
    modal.querySelector('#tab-register')?.addEventListener('click', () => {
      currentTab = 'REGISTER';
      renderModalBody();
    });
    modal.querySelector('#tab-google')?.addEventListener('click', () => {
      currentTab = 'GOOGLE';
      renderModalBody();
    });

    // Close Modal
    modal.querySelector('#close-login-modal')?.addEventListener('click', () => {
      modal.remove();
    });

    // Forgot Password Handler
    modal.querySelector('#forgot-password-link')?.addEventListener('click', () => {
      renderForgotPasswordModal();
    });

    // Submit Mobile Login
    const mobileForm = modal.querySelector('#mobile-login-form') as HTMLFormElement;
    if (mobileForm) {
      mobileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const mobile = (modal.querySelector('#login-mobile') as HTMLInputElement).value;
        const password = (modal.querySelector('#login-password') as HTMLInputElement).value;
        const errorEl = modal.querySelector('#login-error-msg') as HTMLElement;
        const submitBtn = modal.querySelector('#mobile-submit-btn') as HTMLButtonElement;

        errorEl.classList.add('hidden');
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
          <span class="inline-block animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></span>
          <span>যাচাই হচ্ছে...</span>
        `;

        const res = await storage.loginWithMobile(mobile, password);
        if (res.success) {
          modal.remove();
        } else {
          submitBtn.disabled = false;
          submitBtn.innerHTML = `
            <span class="material-symbols-outlined text-base">login</span>
            <span>লগইন করুন</span>
          `;
          errorEl.textContent = res.error || 'লগইন ব্যর্থ হয়েছে।';
          errorEl.classList.remove('hidden');
        }
      });
    }

    // Submit Registration Form
    const regForm = modal.querySelector('#mobile-register-form') as HTMLFormElement;
    if (regForm) {
      regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nameBn = (modal.querySelector('#reg-name') as HTMLInputElement).value;
        const mobile = (modal.querySelector('#reg-mobile') as HTMLInputElement).value;
        const centralId = (modal.querySelector('#reg-central-id') as HTMLInputElement).value;
        const password = (modal.querySelector('#reg-password') as HTMLInputElement).value;

        const errorEl = modal.querySelector('#login-error-msg') as HTMLElement;
        const successEl = modal.querySelector('#login-success-msg') as HTMLElement;
        const submitBtn = modal.querySelector('#reg-submit-btn') as HTMLButtonElement;

        errorEl.classList.add('hidden');
        successEl.classList.add('hidden');
        submitBtn.disabled = true;

        const res = await storage.registerWithMobile({
          mobile,
          password,
          nameBn,
          centralId,
        });

        if (res.success) {
          modal.remove();
        } else {
          submitBtn.disabled = false;
          errorEl.textContent = res.error || 'নিবন্ধন সম্পন্ন করা সম্ভব হয়নি।';
          errorEl.classList.remove('hidden');
        }
      });
    }

    // Google Sign-In Action
    const googleBtn = modal.querySelector('#google-login-btn') as HTMLButtonElement;
    if (googleBtn) {
      googleBtn.addEventListener('click', async () => {
        const errorEl = modal.querySelector('#login-error-msg') as HTMLElement;
        errorEl.classList.add('hidden');
        googleBtn.disabled = true;

        const res = await storage.loginWithGoogle();
        if (res.success) {
          modal.remove();
        } else {
          googleBtn.disabled = false;
          errorEl.textContent = res.error || 'সাইন-ইন সম্পন্ন করা সম্ভব হয়নি।';
          errorEl.classList.remove('hidden');
        }
      });
    }
  }

  renderModalBody();
  document.body.appendChild(modal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

/**
 * Render Forgot Password Request Modal
 */
export function renderForgotPasswordModal() {
  document.getElementById('forgot-password-modal')?.remove();

  const modal = document.createElement('div');
  modal.id = 'forgot-password-modal';
  modal.className =
    'fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 text-slate-800';

  modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-slate-200">
      <div class="bg-emerald-900 text-white p-4 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-amber-400">lock_reset</span>
          <h3 class="font-bold text-sm">পাসওয়ার্ড রিসেট অনুরোধ</h3>
        </div>
        <button id="close-reset-modal" class="text-emerald-300 hover:text-white">
          <span class="material-symbols-outlined text-lg">close</span>
        </button>
      </div>

      <div class="p-6 space-y-4 text-xs">
        <p class="text-slate-600 leading-relaxed">
          আপনার অ্যাকাউন্টে ব্যবহৃত ১১ ডিজিটের মোবাইল নম্বর অথবা সেন্ট্রাল মেম্বার আইডি লিখুন। শাখা সভাপতি যাচাই সাপেক্ষে পাসওয়ার্ড রিসেট সম্পন্ন করবেন:
        </p>

        <div id="reset-result-msg" class="hidden p-3 rounded-xl text-xs font-semibold"></div>

        <form id="reset-form" class="space-y-3">
          <div class="space-y-1">
            <label class="block font-bold text-slate-700">মোবাইল নম্বর অথবা সেন্ট্রাল আইডি:</label>
            <input 
              type="text" 
              id="reset-mobile" 
              placeholder="যেমন: 017XXXXXXXX বা BDP-NAO-006" 
              class="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono font-bold text-slate-900" 
              required 
            />
          </div>

          <div class="pt-2 flex items-center justify-end gap-2">
            <button type="button" id="cancel-reset-btn" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
              বাতিল
            </button>
            <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow">
              অনুরোধ দাখিল করুন
            </button>
          </div>
        </form>

        <div class="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-950 space-y-1">
          <p class="font-bold flex items-center gap-1">
            <span class="material-symbols-outlined text-xs text-amber-700">info</span>
            <span>অ্যাডমিন ভেরিফিকেশন নোটিশ:</span>
          </p>
          <p class="text-slate-600">
            এসএমএস গেটওয়ে সংযুক্ত না থাকায় কোনো ভুয়া ওটিপি পাঠানো হয় না। সভাপতি সরাসরি আপনার অনুরোধ পর্যালোচনা করে পাসওয়ার্ড রিসেট করবেন।
          </p>
          <p class="pt-1 text-emerald-900 font-semibold">সভাপতি: <strong>মোঃ আকতার হোসেন</strong> (০১৭৩৭-১০২৬০৯)</p>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector('#close-reset-modal')?.addEventListener('click', () => modal.remove());
  modal.querySelector('#cancel-reset-btn')?.addEventListener('click', () => modal.remove());

  modal.querySelector('#reset-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const identifier = (modal.querySelector('#reset-mobile') as HTMLInputElement).value;
    const resultMsg = modal.querySelector('#reset-result-msg') as HTMLElement;

    const res = await storage.requestPasswordReset(identifier);
    if (res.success) {
      resultMsg.className =
        'p-3 rounded-xl text-xs font-semibold bg-emerald-100 border border-emerald-300 text-emerald-950 block';
      resultMsg.textContent =
        res.message || 'আপনার পাসওয়ার্ড রিসেট অনুরোধটি রেকর্ড করা হয়েছে। সভাপতি (০১৭৩৭-১০২৬০৯)-এর সাথে যোগাযোগ করে প্রাথমিক পাসওয়ার্ড (123456) গ্রহণ করুন।';
      (modal.querySelector('#reset-form') as HTMLElement).style.display = 'none';
    } else {
      resultMsg.className =
        'p-3 rounded-xl text-xs font-semibold bg-rose-100 border border-rose-300 text-rose-950 block';
      resultMsg.textContent = res.error || 'অনুরোধ দাখিলে ত্রুটি দেখা দিয়েছে।';
    }
  });
}

/**
 * Render Mandatory First-Time Password Change Modal
 */
export function renderMustChangePasswordModal() {
  document.getElementById('must-change-password-modal')?.remove();

  const modal = document.createElement('div');
  modal.id = 'must-change-password-modal';
  modal.className =
    'fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 text-slate-800';

  modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-amber-400">
      <div class="bg-gradient-to-r from-amber-500 to-amber-600 text-emerald-950 p-4 font-bold flex items-center gap-2">
        <span class="material-symbols-outlined text-2xl">key</span>
        <div>
          <h3 class="text-sm font-extrabold leading-tight">প্রথমবার লগইন: নতুন পাসওয়ার্ড নির্ধারণ</h3>
          <p class="text-[11px] font-medium text-emerald-950/80">নিরাপত্তার স্বার্থে নতুন গোপন পাসওয়ার্ড সেট করুন</p>
        </div>
      </div>

      <div class="p-6 space-y-4 text-xs">
        <div class="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-950 leading-relaxed">
          আপনার অ্যাকাউন্টে বর্তমানে প্রাথমিক বা সাময়িক পাসওয়ার্ড নির্ধারিত রয়েছে। প্ল্যাটফর্ম ব্যবহারের পূর্বে আপনার নিজস্ব নতুন গোপন পাসওয়ার্ড সেট করুন।
        </div>

        <div id="pw-change-error" class="hidden p-3 bg-rose-50 border border-rose-300 text-rose-900 rounded-xl font-semibold"></div>

        <form id="must-change-form" class="space-y-3">
          <div class="space-y-1">
            <label class="block font-bold text-slate-700">নতুন পাসওয়ার্ড (ন্যূনতম ৬ অক্ষর):</label>
            <input 
              type="password" 
              id="new-pw-input" 
              placeholder="নতুন গোপন পাসওয়ার্ড লিখুন" 
              class="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
              required 
            />
          </div>

          <div class="space-y-1">
            <label class="block font-bold text-slate-700">নতুন পাসওয়ার্ড পুনরায় লিখুন:</label>
            <input 
              type="password" 
              id="confirm-pw-input" 
              placeholder="পাসওয়ার্ড পুনরায় লিখুন" 
              class="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
              required 
            />
          </div>

          <button type="submit" id="save-new-pw-btn" class="w-full py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-md transition-colors duration-150 mt-2">
            পাসওয়ার্ড সংরক্ষণ ও ড্যাশবোর্ডে প্রবেশ
          </button>
        </form>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector('#must-change-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const p1 = (modal.querySelector('#new-pw-input') as HTMLInputElement).value;
    const p2 = (modal.querySelector('#confirm-pw-input') as HTMLInputElement).value;
    const errEl = modal.querySelector('#pw-change-error') as HTMLElement;

    if (p1.length < 6) {
      errEl.textContent = 'পাসওয়ার্ড ন্যূনতম ৬ অক্ষরের হতে হবে।';
      errEl.classList.remove('hidden');
      return;
    }
    if (p1 !== p2) {
      errEl.textContent = 'উভয় পাসওয়ার্ড হুবহু মিলতে হবে।';
      errEl.classList.remove('hidden');
      return;
    }

    errEl.classList.add('hidden');
    const res = await storage.updatePasswordSelf(p1);
    if (res.success) {
      alert('আপনার পাসওয়ার্ড সফলভাবে সংরক্ষিত হয়েছে।');
      modal.remove();
    } else {
      errEl.textContent = res.error || 'পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে।';
      errEl.classList.remove('hidden');
    }
  });
}

/**
 * Render Member Self-Profile Update Modal
 */
export function renderMyProfileModal() {
  document.getElementById('my-profile-modal')?.remove();

  const member = storage.getCurrentMember();
  const user = storage.getCurrentUser();
  const target = member || user;
  if (!target) {
    alert('প্রোফাইল লোড করা সম্ভব হয়নি।');
    return;
  }

  const modal = document.createElement('div');
  modal.id = 'my-profile-modal';
  modal.className =
    'fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 text-slate-800';

  let currentPhoto = target.photoUrl || '';

  modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
      <div class="bg-emerald-900 text-white p-4 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-amber-400">badge</span>
          <h3 class="font-bold text-sm">আমার সদস্য প্রোফাইল হালনাগাদ</h3>
        </div>
        <button id="close-profile-modal" class="text-emerald-300 hover:text-white">
          <span class="material-symbols-outlined text-lg">close</span>
        </button>
      </div>

      <form id="profile-update-form" class="p-6 space-y-4 text-xs">
        <div class="flex items-center gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <img id="my-profile-img-preview" src="${getMemberAvatarUrl(target)}" class="w-14 h-14 rounded-full object-cover ring-2 ring-emerald-600 bg-slate-800 shrink-0" />
          <div class="overflow-hidden">
            <h4 class="font-bold text-slate-900 text-sm">${target.nameBn || target.memberNameBn || 'সদস্য'}</h4>
            <p class="text-slate-600">${target.committeePosition || 'সদস্য'} • সেন্ট্রাল আইডি: <strong class="font-mono text-emerald-900">${target.centralId || target.memberCentralId || 'BDP-NAO'}</strong></p>
            <p class="text-[10px] text-slate-500">অনুষদ: ${target.affiliation || 'রাষ্ট্রীয় চিকিৎসা অনুষদ (SMF)'}</p>
          </div>
        </div>

        <div class="space-y-1">
          <label class="block font-bold text-slate-700">মোবাইল নম্বর (লগইন ইউজারনেম):</label>
          <input 
            type="text" 
            id="profile-mobile" 
            value="${target.mobile || ''}" 
            class="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-mono font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
            required 
          />
        </div>

        <div class="space-y-1">
          <label class="block font-bold text-slate-700">ইমেইল ঠিকানা (Email Address):</label>
          <input 
            type="email" 
            id="profile-email" 
            value="${target.email || ''}" 
            placeholder="example@gmail.com" 
            class="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-mono text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
          />
          <p class="text-[10px] text-slate-500">আপনার ডিজিটাল আইডি কার্ড ও যোগাযোগ রেকর্ডে এই ইমেইল প্রদর্শিত হবে।</p>
        </div>

        <div class="space-y-1">
          <label class="block font-bold text-slate-700">প্রোফাইল ছবি পরিবর্তন (ছবি ফাইল আপলোড করুন):</label>
          <input 
            type="file" 
            id="profile-photo-file" 
            accept="image/*" 
            class="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-100 file:text-emerald-900 hover:file:bg-emerald-200 cursor-pointer" 
          />
        </div>

        <div class="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
          <button type="button" id="cancel-profile-modal" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
            বাতিল
          </button>
          <button type="submit" id="save-profile-btn" class="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow">
            সংরক্ষণ করুন
          </button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  const fileInput = modal.querySelector('#profile-photo-file') as HTMLInputElement;
  const previewImg = modal.querySelector('#my-profile-img-preview') as HTMLImageElement;

  fileInput?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) {
      try {
        const compressed = await compressImageFile(file, 400, 0.82);
        currentPhoto = compressed;
        previewImg.src = compressed;
      } catch (err: any) {
        alert(err?.message || 'ছবি প্রক্রিয়া করতে সমস্যা হয়েছে।');
      }
    }
  });

  modal.querySelector('#close-profile-modal')?.addEventListener('click', () => modal.remove());
  modal.querySelector('#cancel-profile-modal')?.addEventListener('click', () => modal.remove());

  modal.querySelector('#profile-update-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = modal.querySelector('#save-profile-btn') as HTMLButtonElement;
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = `<span class="material-symbols-outlined text-xs animate-spin">progress_activity</span> সংরক্ষণ হচ্ছে...`;
    }

    const mobile = (modal.querySelector('#profile-mobile') as HTMLInputElement).value.trim();
    const email = (modal.querySelector('#profile-email') as HTMLInputElement).value.trim();
    const targetCentralId = member?.centralId || user?.centralId || user?.memberCentralId;

    const res = await storage.updateMemberSelf(targetCentralId, {
      mobile,
      email,
      photoUrl: currentPhoto,
    });

    if (res.success) {
      alert('আপনার প্রোফাইল তথ্য সফলভাবে ক্লাউড ডাটাবেজে সংরক্ষিত হয়েছে।');
      modal.remove();
    } else {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerText = 'সংরক্ষণ করুন';
      }
      alert('হালনাগাদ ব্যর্থ হয়েছে: ' + (res.error || 'অজানা ত্রুটি'));
    }
  });
}
