import { storage } from '../utils/storage.ts';
import { AssistanceRequest } from '../types/bdp.ts';
import { renderLoginModal } from './Header.ts';

export function renderAssistanceView(): HTMLElement {
  const container = document.createElement('div');
  container.className = 'w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto text-slate-800';

  const isApprovedMember = Boolean(
    storage.authState.firebaseUser && !storage.authState.isPendingApproval
  );

  if (!isApprovedMember) {
    container.innerHTML = `
      <div class="max-w-xl mx-auto my-12 p-8 bg-white border border-slate-200 rounded-2xl shadow-sm text-center space-y-4">
        <div class="w-16 h-16 rounded-full bg-rose-100 text-rose-800 flex items-center justify-center mx-auto shadow-xs">
          <span class="material-symbols-outlined text-3xl">security</span>
        </div>
        <h3 class="text-xl font-bold text-slate-900">গোপনীয় সহায়তা সেল — লগইন আবশ্যক</h3>
        <p class="text-slate-600 text-xs sm:text-sm leading-relaxed">
          ভুয়া সাংবাদিক, প্রশাসনিক হয়রানি, কর্মক্ষেত্রের নিরাপত্তা ও পেশাগত জটিলতায় পরিষদের আইনি সেল শুধুমাত্র অনুমোদিত সদস্যদের জন্য উন্মুক্ত। সহায়তা চাইতে বা দেখতে অনুগ্রহ করে লগইন করুন।
        </p>
        <button id="assistance-view-login-btn" class="px-6 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs sm:text-sm shadow inline-flex items-center gap-2 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-base">login</span>
          <span>সদস্য লগইন / সাইন-ইন করুন</span>
        </button>
      </div>
    `;
    container.querySelector('#assistance-view-login-btn')?.addEventListener('click', () => {
      renderLoginModal();
    });
    return container;
  }

  const currentUser = storage.getCurrentUser();
  const canReview = storage.canViewConfidentialComplaints(currentUser?.role);

  function render() {
    const allRequests = storage.getAssistanceRequests();

    // Confidentiality rule: President and GS see all requests; ordinary members see ONLY their own
    const visibleRequests = canReview
      ? allRequests
      : currentUser
      ? allRequests.filter((r) => r.memberCentralId === currentUser.centralId)
      : [];

    container.innerHTML = `
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <span class="material-symbols-outlined text-rose-700">security</span>
              সদস্য সহায়তা ও গোপনীয় অভিযোগ সেল (Assistance Center)
            </h2>
            <span class="px-2 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-300 text-[10px] font-bold">
              গোপনীয় ও সুরক্ষিত
            </span>
          </div>
          <p class="text-xs text-slate-600 mt-1">
            ভুয়া সাংবাদিক, প্রশাসনিক হয়রানি, কর্মক্ষেত্রের নিরাপত্তা ও পেশাগত জটিলতায় পরিষদের আইনি ও সাংগঠনিক সেল
          </p>
        </div>

        <button id="open-req-modal-btn" class="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shadow-sm transition-all self-start sm:self-auto">
          <span class="material-symbols-outlined text-base">emergency_share</span>
          জরুরি সহায়তা আবেদন দাখিল
        </button>
      </div>

      <!-- Confidentiality Banner -->
      <div class="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs leading-relaxed">
        <span class="material-symbols-outlined text-rose-700 text-xl shrink-0 mt-0.5">verified_user</span>
        <div class="space-y-1">
          <h4 class="font-bold text-rose-950">নিরাপত্তা ও গোপনীয়তা অঙ্গীকার:</h4>
          <p class="text-slate-700">
            এখানে দাখিলকৃত প্রতিটি আবেদন অত্যন্ত গোপনীয় হিসেবে সংরক্ষিত থাকে। সাধারণ সদস্যরা অন্য কারো অভিযোগ দেখতে পাবেন না। শুধুমাত্র জেলা সভাপতি ও সাধারণ সম্পাদক এই সেল পরিচালনা করেন এবং তাৎক্ষণিক প্রশাসনিক সহায়তা প্রদান নিশ্চিত করেন।
          </p>
        </div>
      </div>

      <!-- Emergency Hotline Card with Official Leadership Contacts -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
          <p class="font-bold text-emerald-950 flex items-center gap-1.5">
            <span class="material-symbols-outlined text-emerald-700 text-sm">phone_in_talk</span> সভাপতির জরুরি হটলাইন:
          </p>
          <p class="text-slate-900 font-bold">মোঃ আকতার হোসেন (সভাপতি): <a href="tel:01737102609" class="font-mono text-emerald-800 hover:underline">০১৭৩৭-১০২৬০৯</a></p>
          <p class="text-slate-600">যে কোনো অপ্রীতিকর প্রশাসনিক চাপ বা ভুয়া পরিচয়ে ব্ল্যাকমেইলের শিকার হলে সরাসরি অবহিত করুন।</p>
        </div>
        <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
          <p class="font-bold text-emerald-950 flex items-center gap-1.5">
            <span class="material-symbols-outlined text-emerald-700 text-sm">support_agent</span> সাধারণ সম্পাদকের হটলাইন:
          </p>
          <p class="text-slate-900 font-bold">মোঃ হাসেম রেজা (সাধারণ সম্পাদক): <a href="tel:01723057392" class="font-mono text-emerald-800 hover:underline">০১৭২৩-০৫৭৩৯২</a></p>
          <p class="text-slate-600">লিখিত আবেদন দাখিলের পর জেলা টিম প্রয়োজনে সরাসরি ঘটনাস্থলে প্রশাসনিক প্রতিনিধিত্ব প্রদান করবে।</p>
        </div>
      </div>

      <!-- Assistance Request List -->
      <div class="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 class="font-bold text-sm text-slate-900">
            ${canReview ? 'সকল সদস্যের দাখিলকৃত সহায়তা আবেদন ও পদক্ষেপ' : 'আপনার দাখিলকৃত সহায়তা আবেদনের অগ্রগতি'}
          </h3>
          <span class="text-xs text-slate-500 font-mono">${visibleRequests.length} টি রেকর্ড</span>
        </div>

        ${
          visibleRequests.length === 0
            ? `
          <div class="py-8 text-center text-slate-500 text-xs">
            কোনো সহায়তা আবেদন নেই। পেশাগত কোনো জটিলতা দেখা দিলে উপরের 'জরুরি সহায়তা আবেদন দাখিল' বাটনে চাপ দিন।
          </div>
        `
            : `
          <div class="space-y-4">
            ${visibleRequests
              .map(
                (req) => `
              <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="font-mono bg-white px-2 py-0.5 rounded text-[10px] text-emerald-900 border border-slate-200 font-bold">
                      ${req.id}
                    </span>
                    <span class="font-bold text-slate-900 text-sm">${req.title}</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-slate-500 font-mono text-[11px]">${req.date}</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                      req.status === 'RESOLVED'
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : req.status === 'ACTION_TAKEN'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : req.status === 'UNDER_REVIEW'
                        ? 'bg-sky-100 text-sky-900 border border-sky-300'
                        : 'bg-rose-100 text-rose-900 border border-rose-300'
                    }">
                      ${
                        req.status === 'RESOLVED'
                          ? 'সমাধানকৃত'
                          : req.status === 'ACTION_TAKEN'
                          ? 'পদক্ষেপ গৃহীত হয়েছে'
                          : req.status === 'UNDER_REVIEW'
                          ? 'পর্যালোচনাধীন'
                          : 'নতুন দাখিলকৃত'
                      }
                    </span>
                  </div>
                </div>

                <div class="p-3 rounded-lg bg-white text-slate-700 leading-relaxed border border-slate-200">
                  <span class="text-slate-500 font-medium block text-[11px] mb-1">আবেদনের বিবরণ (Member Statement):</span>
                  ${req.description}
                </div>

                ${
                  req.committeeResponse
                    ? `
                  <div class="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 leading-relaxed space-y-1">
                    <span class="text-emerald-900 font-bold flex items-center gap-1 text-[11px]">
                      <span class="material-symbols-outlined text-xs text-emerald-700">verified</span> পরিষদের গৃহীত সিদ্ধান্ত ও প্রতিক্রিয়া:
                    </span>
                    <p>${req.committeeResponse}</p>
                  </div>
                `
                    : `
                  <div class="text-[11px] text-amber-800 italic">
                    কার্যকরী পরিষদ আবেদনটি পর্যালোচনা করছে। খুব শীঘ্রই গৃহীত পদক্ষেপ এখানে লিপিবদ্ধ করা হবে।
                  </div>
                `
                }

                <div class="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-slate-600 text-[11px]">
                  <span>আবেদনকারী: <strong class="text-slate-900">${req.memberName} (${req.memberCentralId})</strong></span>
                  ${
                    canReview
                      ? `
                    <button data-req-id="${req.id}" class="update-req-status-btn px-3 py-1 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold">
                      পদক্ষেপ আপডেট করুন
                    </button>
                  `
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
    `;

    // Events
    container.querySelector('#open-req-modal-btn')?.addEventListener('click', () => {
      showSubmitRequestModal();
    });

    container.querySelectorAll('.update-req-status-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-req-id');
        if (id) showUpdateStatusModal(id);
      });
    });
  }

  function showSubmitRequestModal() {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm';

    const defaultMember = currentUser || storage.getMembers()[0];

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 text-slate-800 shadow-2xl text-xs">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="font-bold text-base text-rose-800 flex items-center gap-2">
            <span class="material-symbols-outlined text-rose-700">emergency_share</span>
            গোপনীয় সহায়তা আবেদন ফরম
          </h3>
          <button id="close-req-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="assistance-form" class="space-y-3">
          <div>
            <label class="block text-slate-700 mb-1 font-medium">আবেদনকারীর নাম ও আইডি:</label>
            <input type="text" value="${defaultMember.nameBn} (${defaultMember.centralId})" class="w-full bg-slate-100 border border-slate-300 rounded-lg p-2 text-slate-900 font-semibold" disabled />
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">সমস্যার ধরন বা ক্যাটাগরি:</label>
            <select id="req-category" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900">
              <option value="ADMINISTRATIVE_HARASSMENT">প্রশাসনিক ভুল বোঝাবুঝি বা অহেতুক চাপ</option>
              <option value="PROFESSIONAL_DIFFICULTY">ভুয়া সাংবাদিক বা বহিরাগত ব্যক্তি কর্তৃক ব্ল্যাকমেইল</option>
              <option value="WORKPLACE_ISSUE">ডেন্টাল ল্যাব পরিচালনা ও লাইসেন্স সংক্রান্ত সমস্যা</option>
              <option value="LEGAL_SUPPORT">আইনি প্রত্যয়ন ও সাংগঠনিক সহযোগিতা</option>
              <option value="OTHER">অন্যান্য পেশাগত সমস্যা</option>
            </select>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">আবেদনের বিষয়:</label>
            <input type="text" id="req-title" placeholder="সংক্ষেপে সমস্যার মূল বিষয়টি লিখুন..." class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900" required />
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">বিস্তারিত বিবরণ (ঘটনাক্রম ও সংশ্লিষ্ট ব্যক্তিদের তথ্য):</label>
            <textarea id="req-desc" rows="4" placeholder="স্থান, তারিখ এবং কীভাবে আপনাকে হয়রানি বা অপদস্ত করার চেষ্টা করা হচ্ছে তা সুস্পষ্টভাবে লিখুন..." class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 leading-relaxed" required></textarea>
          </div>

          <div class="p-3 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-900">
            জরুরি পরিস্থিতিতে সভাপতি ও সাধারণ সম্পাদক অনতিবিলম্বে আপনার সাথে টেলিফোনে যোগাযোগ করবেন।
          </div>

          <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button type="button" id="cancel-req-btn" class="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">বাতিল</button>
            <button type="submit" class="px-5 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold shadow">দাখিল করুন</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelector('#close-req-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-req-btn')?.addEventListener('click', () => modal.remove());

    modal.querySelector('#assistance-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const category = (modal.querySelector('#req-category') as HTMLSelectElement).value as any;
      const title = (modal.querySelector('#req-title') as HTMLInputElement).value;
      const description = (modal.querySelector('#req-desc') as HTMLTextAreaElement).value;

      storage.addAssistanceRequest({
        memberCentralId: defaultMember.centralId,
        memberName: defaultMember.nameBn,
        category,
        title,
        description,
        date: new Date().toISOString().split('T')[0],
        isConfidential: true,
      });

      modal.remove();
      render();
    });
  }

  function showUpdateStatusModal(reqId: string) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm';

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-4 text-slate-800 shadow-2xl text-xs">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="font-bold text-base text-slate-900">পদক্ষেপ ও স্ট্যাটাস হালনাগাদ</h3>
          <button id="close-update-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="update-form" class="space-y-3">
          <div>
            <label class="block text-slate-700 mb-1 font-medium">অগ্রগতি স্ট্যাটাস:</label>
            <select id="up-status" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900">
              <option value="UNDER_REVIEW">পর্যালোচনাধীন (Under Review)</option>
              <option value="ACTION_TAKEN">পদক্ষেপ গৃহীত হয়েছে (Action Taken)</option>
              <option value="RESOLVED">সম্পূর্ণ সমাধানকৃত (Resolved)</option>
            </select>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">পরিষদের পদক্ষেপ ও মন্তব্য:</label>
            <textarea id="up-response" rows="3" placeholder="গৃহীত আইনি বা প্রশাসনিক পদক্ষেপের বিবরণ..." class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 leading-relaxed" required></textarea>
          </div>

          <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button type="button" id="cancel-up-btn" class="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">বাতিল</button>
            <button type="submit" class="px-5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow">আপডেট করুন</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelector('#close-update-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-up-btn')?.addEventListener('click', () => modal.remove());

    modal.querySelector('#update-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const status = (modal.querySelector('#up-status') as HTMLSelectElement).value as any;
      const response = (modal.querySelector('#up-response') as HTMLTextAreaElement).value;

      storage.updateAssistanceStatus(reqId, status, response);
      modal.remove();
      render();
    });
  }

  render();
  return container;
}
