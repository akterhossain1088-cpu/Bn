import { storage } from './utils/storage.ts';
import { renderHeader, renderMustChangePasswordModal } from './views/Header.ts';
import { renderDashboardView } from './views/DashboardView.ts';
import { renderPublicPortalView } from './views/PublicPortalView.ts';
import { memberDirectoryView } from './views/MemberDirectoryView.ts';
import { renderDigitalIdView } from './views/DigitalIdView.ts';
import { renderFinanceView } from './views/FinanceView.ts';
import { renderNoticesMeetingsView } from './views/NoticesMeetingsView.ts';
import { renderAssistanceView } from './views/AssistanceView.ts';
import { renderMemberLedgerView } from './views/MemberLedgerView.ts';
import { adminUserManagementView } from './views/AdminUserManagementView.ts';
import { renderDentalLibraryView } from './views/DentalLibraryView.ts';

class App {
  private currentTab: string = 'dashboard';
  private appContainer: HTMLElement;

  constructor() {
    this.appContainer = document.getElementById('app')!;
    
    // Subscribe to storage changes to re-render cleanly
    storage.subscribe(() => {
      this.render();
    });

    this.render();
  }

  public navigate(tab: string) {
    this.currentTab = tab;
    this.render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private renderOtpGate(): HTMLElement {
    const authState = storage.authState;
    const wrapper = document.createElement('div');
    wrapper.className = 'max-w-md mx-auto my-10 px-4';

    const card = document.createElement('div');
    card.className = 'bg-white border border-emerald-200 rounded-2xl p-6 sm:p-8 shadow-xl space-y-5 text-slate-800';

    const maskedMobile = authState.otpMaskedMobile || 'নিবন্ধিত মোবাইল';
    const isSending = Boolean(authState.otpSending);

    card.innerHTML = `
      <div class="text-center space-y-2">
        <div class="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto shadow-inner">
          <span class="material-symbols-outlined text-3xl">phonelink_lock</span>
        </div>
        <h2 class="text-xl font-bold text-slate-900">নতুন ডিভাইস যাচাই (OTP SMS)</h2>
        <p class="text-xs text-slate-600 leading-relaxed">
          নিরাপত্তার স্বার্থে এই নতুন ডিভাইস থেকে প্রথমবার লগইন করতে আপনার নিবন্ধিত মোবাইলে (<strong class="font-mono text-emerald-900" id="otp-masked-mobile"></strong>) পাঠানো ৬ সংখ্যার OTP কোডটি লিখুন।
        </p>
      </div>

      <div id="otp-gate-error" class="hidden p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-semibold"></div>
      <div id="otp-gate-info" class="hidden p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold"></div>

      <form id="otp-verify-form" class="space-y-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1.5">৬ সংখ্যার OTP কোড:</label>
          <input
            type="text"
            id="otp-code-input"
            inputmode="numeric"
            maxlength="6"
            autocomplete="one-time-code"
            placeholder="••••••"
            class="w-full px-4 py-3 text-center text-2xl tracking-[0.4em] font-mono font-extrabold bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none text-emerald-950"
            required
          />
          <p class="text-[11px] text-slate-500 mt-1.5">একবার যাচাই হয়ে গেলে এই ডিভাইসে পরবর্তী লগইনে আর OTP লাগবে না।</p>
        </div>

        <button
          type="submit"
          id="otp-verify-submit-btn"
          class="w-full py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2"
        >
          <span class="material-symbols-outlined text-base">verified_user</span>
          <span>OTP যাচাই করে প্রবেশ করুন</span>
        </button>
      </form>

      <div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
        <button
          type="button"
          id="otp-resend-btn"
          ${isSending ? 'disabled' : ''}
          class="px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold transition disabled:opacity-50"
        >
          ${isSending ? 'OTP পাঠানো হচ্ছে...' : 'পুনরায় কোড পাঠান'}
        </button>

        <button
          type="button"
          id="otp-logout-btn"
          class="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
        >
          লগআউট করুন
        </button>
      </div>
    `;

    const maskedEl = card.querySelector('#otp-masked-mobile');
    if (maskedEl) maskedEl.textContent = maskedMobile;

    const errBox = card.querySelector('#otp-gate-error') as HTMLElement;
    const infoBox = card.querySelector('#otp-gate-info') as HTMLElement;
    if (authState.otpError) {
      errBox.textContent = authState.otpError;
      errBox.classList.remove('hidden');
    } else if (authState.otpMaskedMobile) {
      infoBox.textContent = `${authState.otpMaskedMobile} নম্বরে OTP SMS পাঠানো হয়েছে।`;
      infoBox.classList.remove('hidden');
    }

    const form = card.querySelector('#otp-verify-form') as HTMLFormElement;
    const codeInput = card.querySelector('#otp-code-input') as HTMLInputElement;
    const submitBtn = card.querySelector('#otp-verify-submit-btn') as HTMLButtonElement;

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.classList.add('hidden');
      submitBtn.disabled = true;
      submitBtn.textContent = 'যাচাই হচ্ছে...';

      const res = await storage.verifyDeviceOtp(codeInput.value);
      if (!res.ok) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<span class="material-symbols-outlined text-base">verified_user</span><span>OTP যাচাই করে প্রবেশ করুন</span>`;
        errBox.textContent = res.error || 'OTP যাচাই ব্যর্থ হয়েছে।';
        errBox.classList.remove('hidden');
      }
    });

    card.querySelector('#otp-resend-btn')?.addEventListener('click', async () => {
      errBox.classList.add('hidden');
      infoBox.classList.add('hidden');
      const res = await storage.requestDeviceOtp();
      if (!res.ok) {
        errBox.textContent = res.error || 'পুনরায় OTP পাঠানো সম্ভব হয়নি।';
        errBox.classList.remove('hidden');
      }
    });

    card.querySelector('#otp-logout-btn')?.addEventListener('click', async () => {
      await storage.logout();
    });

    wrapper.appendChild(card);
    return wrapper;
  }

  private render() {
    this.appContainer.innerHTML = '';

    // If user must change password (and OTP is already passed), enforce modal immediately
    if (
      storage.authState.mustChangePassword &&
      storage.isUserAuthenticated() &&
      !storage.authState.isPendingApproval &&
      !storage.authState.isDeviceOtpPending
    ) {
      setTimeout(() => {
        renderMustChangePasswordModal();
      }, 50);
    }

    const rootWrapper = document.createElement('div');
    rootWrapper.className = 'min-h-screen flex flex-col bg-slate-50 text-slate-800 font-sans antialiased';

    // 1. Approved Institutional Header
    const headerElement = renderHeader(this.currentTab, (tab: string) => {
      this.navigate(tab);
    });
    rootWrapper.appendChild(headerElement);

    // 2. Main Content Canvas
    const mainContent = document.createElement('main');
    mainContent.className = 'flex-1 w-full bg-slate-50 min-h-[calc(100vh-140px)]';
    mainContent.id = 'main-view-canvas';

    if (storage.isUserAuthenticated() && storage.authState.isDeviceOtpPending) {
      mainContent.appendChild(this.renderOtpGate());
    } else {
      switch (this.currentTab) {
        case 'dashboard':
          mainContent.appendChild(renderDashboardView((tab: string) => this.navigate(tab)));
          break;

        case 'public':
          mainContent.appendChild(renderPublicPortalView((tab: string) => this.navigate(tab)));
          break;

        case 'members': {
          const directoryContainer = document.createElement('div');
          memberDirectoryView.render(directoryContainer, (tab: string) => this.navigate(tab));
          mainContent.appendChild(directoryContainer);
          break;
        }

        case 'idcard':
          mainContent.appendChild(renderDigitalIdView());
          break;

        case 'finance':
          mainContent.appendChild(renderFinanceView());
          break;

        case 'notices':
          mainContent.appendChild(renderNoticesMeetingsView());
          break;

        case 'assistance':
          mainContent.appendChild(renderAssistanceView());
          break;

        case 'my-ledger':
          mainContent.appendChild(renderMemberLedgerView((tab: string) => this.navigate(tab)));
          break;

        case 'users': {
          const adminContainer = document.createElement('div');
          adminContainer.className = 'w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto text-slate-800';
          adminUserManagementView.render(adminContainer);
          mainContent.appendChild(adminContainer);
          break;
        }

        case 'library':
          mainContent.appendChild(renderDentalLibraryView());
          break;

        default:
          mainContent.appendChild(renderDashboardView((tab: string) => this.navigate(tab)));
          break;
      }
    }

    rootWrapper.appendChild(mainContent);

    // 3. Approved Institutional Footer
    const footer = document.createElement('footer');
    footer.className = 'bg-white border-t border-slate-200 py-8 px-4 text-center text-xs text-slate-600 space-y-2 mt-auto';
    footer.innerHTML = `
      <div class="max-w-7xl mx-auto space-y-2">
        <div class="flex items-center justify-center gap-2 text-sm font-bold text-emerald-950">
          <span>বাংলাদেশ ডেন্টাল পরিষদ (BDP) — নওগাঁ জেলা শাখা</span>
          <span class="text-amber-500">•</span>
          <span class="text-xs font-semibold text-emerald-800">প্রতিষ্ঠা: ১৯৭৫</span>
        </div>
        <p class="text-slate-500 max-w-2xl mx-auto leading-relaxed">
          গণপ্রজাতন্ত্রী বাংলাদেশ সরকারের স্বাস্থ্য ও পরিবার কল্যাণ মন্ত্রণালয়াধীন রাষ্ট্রীয় চিকিৎসা অনুষদ (State Medical Faculty) অনুমোদিত ৩/৪ বছর মেয়াদী ডিপ্লোমা ইন মেডিকেল টেকনোলজি, ডেন্টাল, ডিগ্রিধারী পেশাজীবীদের ঐতিহাসিক জাতীয় প্রতিষ্ঠান।
        </p>
        <div class="pt-2 text-[11px] text-slate-400 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 max-w-4xl mx-auto">
          <span>কেন্দ্রীয় কার্যালয়: ঢাকা | ওয়েবসাইট: <a href="https://www.bdpccbd.org" target="_blank" rel="noopener noreferrer" class="text-emerald-800 font-semibold hover:underline">www.bdpccbd.org</a></span>
          <span>নওগাঁ জেলা শাখা অফিশিয়াল পোর্টাল • ৫৯ জন সদস্যের সেন্ট্রাল ডাটাবেজ • সর্বস্বত্ব সংরক্ষিত ২০২৪–২০২৬</span>
        </div>
      </div>
    `;
    rootWrapper.appendChild(footer);

    this.appContainer.appendChild(rootWrapper);
  }
}

new App();
