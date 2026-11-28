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

  private render() {
    this.appContainer.innerHTML = '';

    // If user must change password, enforce modal immediately
    if (storage.authState.mustChangePassword && storage.isUserAuthenticated() && !storage.authState.isPendingApproval) {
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
