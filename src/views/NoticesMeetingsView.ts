import { storage } from '../utils/storage.ts';
import { Notice, Meeting, DocumentItem, DocumentCategory } from '../types/bdp.ts';
import { renderLoginModal } from './Header.ts';

export function renderNoticesMeetingsView(): HTMLElement {
  const container = document.createElement('div');
  container.className = 'w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto text-slate-800';

  const isApprovedMember = Boolean(
    storage.authState.firebaseUser && !storage.authState.isPendingApproval
  );

  if (!isApprovedMember) {
    container.innerHTML = `
      <div class="max-w-xl mx-auto my-12 p-8 bg-white border border-slate-200 rounded-2xl shadow-sm text-center space-y-4">
        <div class="w-16 h-16 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto shadow-xs">
          <span class="material-symbols-outlined text-3xl">lock</span>
        </div>
        <h3 class="text-xl font-bold text-slate-900">লগইন আবশ্যক — সদস্য একচেটিয়া পোর্টাল</h3>
        <p class="text-slate-600 text-xs sm:text-sm leading-relaxed">
          বাংলাদেশ ডেন্টাল পরিষদ (নওগাঁ জেলা শাখা)-এর আনুষ্ঠানিক বিজ্ঞপ্তি, সভা কার্যবিবরণী ও প্রাতিষ্ঠানিক ডকুমেন্টস শুধুমাত্র অনুমোদিত সদস্যদের জন্য সংরক্ষিত। তথ্য দেখতে অনুগ্রহ করে লগইন করুন।
        </p>
        <button id="notices-view-login-btn" class="px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm shadow inline-flex items-center gap-2 transition-all cursor-pointer">
          <span class="material-symbols-outlined text-base">login</span>
          <span>সদস্য লগইন / সাইন-ইন করুন</span>
        </button>
      </div>
    `;
    container.querySelector('#notices-view-login-btn')?.addEventListener('click', () => {
      renderLoginModal();
    });
    return container;
  }

  const currentUser = storage.getCurrentUser();
  const canPublish = storage.canManageAdministration(storage.authState.role);

  let activeMainTab: 'notices' | 'meetings' | 'documents' = 'notices';
  let currentCategory = 'ALL';
  let showArchived = false;
  let smsDeliveryBanner: { type: 'success' | 'warning'; text: string } | null = null;

  function render() {
    const rawNotices = storage.getNotices();
    const rawMeetings = storage.getMeetings();
    const rawDocuments = storage.getDocuments();

    // Separate active and archived
    const activeNotices = rawNotices.filter((n) => !n.isArchived);
    const archivedNotices = rawNotices.filter((n) => n.isArchived);
    const displayedNotices = (showArchived ? archivedNotices : activeNotices).filter((n) => {
      if (currentCategory === 'ALL') return true;
      return n.category === currentCategory;
    });

    const activeMeetings = rawMeetings.filter((m) => !m.isArchived);
    const archivedMeetings = rawMeetings.filter((m) => m.isArchived);
    const displayedMeetings = showArchived ? archivedMeetings : activeMeetings;

    const activeDocuments = rawDocuments.filter((d) => !d.isArchived);
    const archivedDocuments = rawDocuments.filter((d) => d.isArchived);
    const displayedDocuments = showArchived ? archivedDocuments : activeDocuments;

    container.innerHTML = `
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 class="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">campaign</span>
            বিজ্ঞপ্তি, সভা ও প্রাতিষ্ঠানিক ডকুমেন্টস
          </h2>
          <p class="text-xs text-slate-600 mt-1">
            কেন্দ্রীয় নির্দেশিকা, নওগাঁ জেলা শাখার আদেশ, সভা রেজুলেশন এবং ক্লাউড ডকুমেন্টস সংগ্রহশালা
          </p>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <!-- Archive / Active View Toggle -->
          <button id="toggle-archive-btn" class="flex items-center gap-1.5 px-3 py-2 rounded-xl border ${
            showArchived
              ? 'bg-amber-100 border-amber-300 text-amber-900 font-bold'
              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 font-medium'
          } text-xs shadow-sm transition-all">
            <span class="material-symbols-outlined text-base ${showArchived ? 'text-amber-700' : 'text-slate-500'}">
              ${showArchived ? 'unarchive' : 'inventory_2'}
            </span>
            <span>${showArchived ? 'আর্কাইভকৃত ফাইল দেখাচ্ছে' : 'আর্কাইভ ভিউ'}</span>
          </button>

          ${
            canPublish
              ? `
            <button id="add-notice-btn" class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm transition-all">
              <span class="material-symbols-outlined text-base">post_add</span>
              বিজ্ঞপ্তি প্রকাশ
            </button>
            <button id="add-meeting-btn" class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-emerald-900 font-bold text-xs shadow-sm transition-all border border-emerald-300">
              <span class="material-symbols-outlined text-base text-emerald-700">event_note</span>
              সভা রেকর্ড
            </button>
            <button id="upload-doc-btn" class="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-sm transition-all">
              <span class="material-symbols-outlined text-base">cloud_upload</span>
              ডকুমেন্ট আপলোড
            </button>
          `
              : ''
          }
        </div>
      </div>

      ${
        smsDeliveryBanner
          ? `
        <div id="notice-sms-banner" class="p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
            smsDeliveryBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-lg ${smsDeliveryBanner.type === 'success' ? 'text-emerald-700' : 'text-amber-700'}">
              ${smsDeliveryBanner.type === 'success' ? 'sms' : 'warning'}
            </span>
            <span id="notice-sms-banner-text" class="font-semibold"></span>
          </div>
          <button id="dismiss-notice-sms-banner" class="p-1 text-slate-500 hover:text-slate-800">
            <span class="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      `
          : ''
      }

      <!-- Main Navigation Tabs -->
      <div class="flex items-center gap-2 border-b border-slate-200 text-xs font-bold">
        <button id="tab-notices" class="main-tab-btn flex items-center gap-1.5 pb-2.5 px-3 border-b-2 transition-all ${
          activeMainTab === 'notices'
            ? 'border-emerald-700 text-emerald-900 font-bold'
            : 'border-transparent text-slate-500 hover:text-slate-800'
        }">
          <span class="material-symbols-outlined text-base">article</span>
          অফিসিয়াল বিজ্ঞপ্তি (${showArchived ? archivedNotices.length : activeNotices.length})
        </button>
        <button id="tab-meetings" class="main-tab-btn flex items-center gap-1.5 pb-2.5 px-3 border-b-2 transition-all ${
          activeMainTab === 'meetings'
            ? 'border-emerald-700 text-emerald-900 font-bold'
            : 'border-transparent text-slate-500 hover:text-slate-800'
        }">
          <span class="material-symbols-outlined text-base">groups</span>
          সভা ও রেজুলেশন লিপি (${showArchived ? archivedMeetings.length : activeMeetings.length})
        </button>
        <button id="tab-documents" class="main-tab-btn flex items-center gap-1.5 pb-2.5 px-3 border-b-2 transition-all ${
          activeMainTab === 'documents'
            ? 'border-emerald-700 text-emerald-900 font-bold'
            : 'border-transparent text-slate-500 hover:text-slate-800'
        }">
          <span class="material-symbols-outlined text-base">cloud_download</span>
          ক্লাউড ডকুমেন্টস ও ফাইল আর্কাইভ (${showArchived ? archivedDocuments.length : activeDocuments.length})
        </button>
      </div>

      <!-- Archive Notification Banner if viewing archived -->
      ${
        showArchived
          ? `
        <div class="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-amber-600">inventory_2</span>
            <span>আপনি বর্তমানে <strong>আর্কাইভকৃত (সংরক্ষিত)</strong> তালিকা দেখছেন। প্রয়োজন অনুযায়ী যেকোনো আইটেম সক্রিয় তালিকায় পুনরুদ্ধার করতে পারেন।</span>
          </div>
          <button id="exit-archive-btn" class="px-2.5 py-1 rounded bg-amber-200 hover:bg-amber-300 font-bold text-[11px] text-amber-950">
            সক্রিয় তালিকায় ফিরুন
          </button>
        </div>
      `
          : ''
      }

      <!-- Tab Content 1: Notices -->
      ${
        activeMainTab === 'notices'
          ? `
        <!-- Filter Category Tabs -->
        <div class="flex items-center gap-2 pb-1 text-xs font-semibold overflow-x-auto">
          <button data-cat="ALL" class="cat-btn px-3 py-1.5 rounded-lg transition-all ${
            currentCategory === 'ALL' ? 'bg-emerald-800 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:text-emerald-800'
          }">
            সকল (${(showArchived ? archivedNotices : activeNotices).length})
          </button>
          <button data-cat="CENTRAL" class="cat-btn px-3 py-1.5 rounded-lg transition-all ${
            currentCategory === 'CENTRAL' ? 'bg-emerald-800 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:text-emerald-800'
          }">
            কেন্দ্রীয় পরিষদ
          </button>
          <button data-cat="DISTRICT" class="cat-btn px-3 py-1.5 rounded-lg transition-all ${
            currentCategory === 'DISTRICT' ? 'bg-emerald-800 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:text-emerald-800'
          }">
            নওগাঁ জেলা শাখা
          </button>
          <button data-cat="EMERGENCY" class="cat-btn px-3 py-1.5 rounded-lg transition-all ${
            currentCategory === 'EMERGENCY' ? 'bg-emerald-800 text-white font-bold' : 'bg-slate-100 text-slate-600 hover:text-emerald-800'
          }">
            জরুরি সতর্কতা
          </button>
        </div>

        ${
          displayedNotices.length === 0
            ? `
          <div class="p-10 rounded-2xl bg-white border border-slate-200 text-center space-y-2 text-slate-500">
            <span class="material-symbols-outlined text-4xl text-slate-300">article</span>
            <p class="text-sm font-semibold">কোনো বিজ্ঞপ্তি পাওয়া যায়নি।</p>
          </div>
        `
            : `
          <div class="space-y-3">
            ${displayedNotices
              .map(
                (n) => `
              <div class="p-5 rounded-xl bg-white border ${
                n.isArchived ? 'border-amber-200 bg-amber-50/20' : 'border-slate-200'
              } hover:border-emerald-500 hover:shadow-md transition-all space-y-2.5 shadow-sm">
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div class="flex items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded font-bold text-[10px] ${
                      n.category === 'CENTRAL'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : n.category === 'EMERGENCY'
                        ? 'bg-rose-100 text-rose-900 border border-rose-300'
                        : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    }">
                      ${n.category === 'CENTRAL' ? 'কেন্দ্রীয় পরিষদ' : n.category === 'EMERGENCY' ? 'জরুরি পেশাগত নিরাপত্তা' : 'নওগাঁ জেলা শাখা'}
                    </span>
                    ${
                      n.isArchived
                        ? `<span class="px-2 py-0.5 rounded bg-amber-200 text-amber-950 font-bold text-[10px]">আর্কাইভকৃত</span>`
                        : ''
                    }
                  </div>
                  <div class="flex items-center gap-3">
                    <span class="text-slate-500 font-mono text-[11px] flex items-center gap-1">
                      <span class="material-symbols-outlined text-xs">calendar_today</span> ${n.date}
                    </span>
                    ${
                      canPublish
                        ? `
                      <div class="flex items-center gap-1">
                        <button data-edit-notice-id="${n.id}" class="edit-notice-btn p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-50 transition-colors" title="বিজ্ঞপ্তি সম্পাদনা">
                          <span class="material-symbols-outlined text-base">edit</span>
                        </button>
                        ${
                          n.isArchived
                            ? `
                          <button data-restore-notice-id="${n.id}" class="restore-notice-btn p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 transition-colors" title="বিজ্ঞপ্তি পুনরুদ্ধার">
                            <span class="material-symbols-outlined text-base">unarchive</span>
                          </button>
                        `
                            : `
                          <button data-archive-notice-id="${n.id}" class="archive-notice-btn p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 transition-colors" title="বিজ্ঞপ্তি আর্কাইভ করুন">
                            <span class="material-symbols-outlined text-base">archive</span>
                          </button>
                        `
                        }
                        <button data-delete-notice-id="${n.id}" class="delete-notice-btn p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors" title="বিজ্ঞপ্তি মুছুন">
                          <span class="material-symbols-outlined text-base">delete</span>
                        </button>
                      </div>
                    `
                        : ''
                    }
                  </div>
                </div>

                <h4 class="font-bold text-base text-slate-900 leading-snug">${n.title}</h4>
                ${
                  n.shortDescription
                    ? `<p class="text-xs text-slate-700 font-medium bg-slate-50 p-2 rounded border border-slate-100">${n.shortDescription}</p>`
                    : ''
                }
                <p class="text-xs text-slate-600 leading-relaxed whitespace-pre-line">${n.content}</p>

                ${
                  n.externalUrl
                    ? `
                  <div class="pt-1">
                    <a 
                      href="${n.externalUrl.replace(/"/g, '&quot;')}" 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg ${
                        n.linkType === 'FACEBOOK'
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      } text-xs font-semibold shadow-xs transition-colors"
                    >
                      <span class="material-symbols-outlined text-sm">
                        ${n.linkType === 'FACEBOOK' ? 'share' : n.linkType === 'NEWS' ? 'newspaper' : 'open_in_new'}
                      </span>
                      <span>${n.linkType === 'FACEBOOK' ? 'ফেসবুক পোস্ট দেখুন' : n.linkType === 'NEWS' ? 'সংবাদের বিস্তারিত লিংক' : 'বাহ্যিক লিংক দেখুন'}</span>
                    </a>
                  </div>
                `
                    : ''
                }

                <div class="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div class="flex items-center gap-2">
                    <span class="text-[11px] text-slate-500">প্রকাশক: <strong class="text-emerald-900">${n.publishedBy}</strong></span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                      n.isActive !== false ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-600'
                    }">
                      ${n.isActive !== false ? 'সক্রিয় (Active)' : 'নিষ্ক্রিয় (Inactive)'}
                    </span>
                  </div>
                  ${
                    n.attachmentName
                      ? `
                    <span class="flex items-center gap-1 text-emerald-800 font-bold text-xs bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200">
                      <span class="material-symbols-outlined text-sm">picture_as_pdf</span>
                      সংযুক্তি: ${n.attachmentName}
                    </span>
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
      `
          : ''
      }

      <!-- Tab Content 2: Meetings -->
      ${
        activeMainTab === 'meetings'
          ? displayedMeetings.length === 0
            ? `
          <div class="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4 shadow-sm">
            <div class="w-16 h-16 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <span class="material-symbols-outlined text-3xl">event_busy</span>
            </div>
            <div class="space-y-1">
              <h3 class="text-base sm:text-lg font-bold text-slate-900">
                ${showArchived ? 'কোনো আর্কাইভকৃত সভা রেকর্ড নেই' : 'বর্তমানে কোনো নির্ধারিত সভা নেই'}
              </h3>
              <p class="text-xs text-slate-500 max-w-md mx-auto">
                পরবর্তী জেলা কার্যনির্বাহী বা সাধারণ সভার তারিখ ও আলোচ্যসূচি নির্ধারিত হলে সভাপতি বা সাধারণ সম্পাদক কর্তৃক এখানে প্রকাশ করা হবে।
              </p>
            </div>
          </div>
        `
            : `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${displayedMeetings
            .map(
              (m) => `
            <div class="p-5 rounded-xl bg-white border ${
              m.isArchived ? 'border-amber-200 bg-amber-50/20' : 'border-slate-200'
            } flex flex-col justify-between space-y-3 shadow-sm hover:shadow-md transition-shadow">
              <div class="space-y-2">
                <div class="flex items-center justify-between text-xs">
                  <div class="flex items-center gap-2">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                      m.status === 'UPCOMING'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    }">
                      ${m.status === 'UPCOMING' ? 'আসন্ন সভা' : 'সম্পন্ন সভা ও রেজুলেশন'}
                    </span>
                    ${
                      m.isArchived
                        ? `<span class="px-2 py-0.5 rounded bg-amber-200 text-amber-950 font-bold text-[10px]">আর্কাইভকৃত</span>`
                        : ''
                    }
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-slate-500 font-mono text-[11px]">${m.date}</span>
                    ${
                      canPublish
                        ? `
                      <div class="flex items-center gap-1">
                        <button data-edit-meeting-id="${m.id}" class="edit-meeting-btn p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-50 transition-colors" title="সভা সম্পাদনা">
                          <span class="material-symbols-outlined text-base">edit</span>
                        </button>
                        ${
                          m.isArchived
                            ? `
                          <button data-restore-meeting-id="${m.id}" class="restore-meeting-btn p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 transition-colors" title="সভা পুনরুদ্ধার">
                            <span class="material-symbols-outlined text-base">unarchive</span>
                          </button>
                        `
                            : `
                          <button data-archive-meeting-id="${m.id}" class="archive-meeting-btn p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 transition-colors" title="সভা আর্কাইভ করুন">
                            <span class="material-symbols-outlined text-base">archive</span>
                          </button>
                        `
                        }
                        <button data-delete-meeting-id="${m.id}" class="delete-meeting-btn p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors" title="সভা মুছুন">
                          <span class="material-symbols-outlined text-base">delete</span>
                        </button>
                      </div>
                    `
                        : ''
                    }
                  </div>
                </div>

                <h4 class="font-bold text-base text-slate-900">${m.title}</h4>
                <p class="text-xs text-slate-600">সভাপতিত্বে: <span class="text-emerald-900 font-semibold">${m.presidedBy}</span></p>
                <p class="text-[11px] text-slate-500">স্থান: ${m.venue} • সময়: ${m.time}</p>

                <!-- Agenda -->
                <div class="pt-2">
                  <p class="text-[11px] font-bold text-slate-800 mb-1">আলোচ্যসূচি (Agenda):</p>
                  <ul class="list-disc list-inside space-y-0.5 text-xs text-slate-600">
                    ${m.agenda.map((ag) => `<li>${ag}</li>`).join('')}
                  </ul>
                </div>

                <!-- Resolutions if completed -->
                ${
                  m.resolutions && m.resolutions.length > 0
                    ? `
                  <div class="pt-2 border-t border-slate-100">
                    <p class="text-[11px] font-bold text-emerald-900 mb-1">গৃহীত সিদ্ধান্তসমূহ (Resolutions):</p>
                    <ul class="list-disc list-inside space-y-0.5 text-xs text-emerald-800">
                      ${m.resolutions.map((res) => `<li>${res}</li>`).join('')}
                    </ul>
                  </div>
                `
                    : ''
                }
              </div>

              <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>উপস্থিতি: ${m.attendanceCount > 0 ? `${m.attendanceCount} জন সদস্য` : 'নির্ধারিতব্য'}</span>
                <span class="text-emerald-900 font-bold font-mono text-[10px]">RECORDED_ID: ${m.id}</span>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `
          : ''
      }

      <!-- Tab Content 3: Document Storage (Firebase Storage & Firestore) -->
      ${
        activeMainTab === 'documents'
          ? `
        <div class="space-y-4">
          <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-emerald-950">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-2xl text-emerald-700">cloud_done</span>
              <div>
                <p class="font-bold text-sm">ফায়ারবেস ক্লাউড স্টোরেজ আর্কাইভ ও রেজুলেশন সংগ্রহশালা</p>
                <p class="text-[11px] text-emerald-800">অফিসিয়াল রেজুলেশন কপি, নীতিমালা ও অডিট রিপোর্টের মূল PDF/ডকুমেন্ট ফাইলসমূহ এখানে সরাসরি সংরক্ষিত ও ডাউনলোডযোগ্য।</p>
              </div>
            </div>
            ${
              canPublish
                ? `
              <button id="upload-doc-btn-alt" class="shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shadow-sm">
                <span class="material-symbols-outlined text-sm">upload_file</span>
                নতুন ফাইল আপলোড
              </button>
            `
                : ''
            }
          </div>

          ${
            displayedDocuments.length === 0
              ? `
            <div class="p-10 rounded-2xl bg-white border border-slate-200 text-center space-y-2 text-slate-500">
              <span class="material-symbols-outlined text-4xl text-slate-300">folder_open</span>
              <p class="text-sm font-semibold">কোনো সংরক্ষিত ডকুমেন্ট পাওয়া যায়নি।</p>
            </div>
          `
              : `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              ${displayedDocuments
                .map(
                  (doc) => `
                <div class="p-5 rounded-2xl bg-white border ${
                  doc.isArchived ? 'border-amber-200 bg-amber-50/20' : 'border-slate-200'
                } flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow space-y-3">
                  <div class="space-y-2">
                    <div class="flex items-center justify-between text-[11px]">
                      <div class="flex items-center gap-1.5">
                        <span class="px-2 py-0.5 rounded font-bold ${
                          doc.category === 'RESOLUTION'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : doc.category === 'FINANCIAL_REPORT'
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : 'bg-slate-100 text-slate-800 border border-slate-300'
                        }">
                          ${
                            doc.category === 'RESOLUTION'
                              ? 'রেজুলেশন লিপি'
                              : doc.category === 'FINANCIAL_REPORT'
                              ? 'আর্থিক প্রতিবেদন'
                              : 'অফিসিয়াল নথি'
                          }
                        </span>
                        ${
                          doc.isArchived
                            ? `<span class="px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 font-bold text-[10px]">আর্কাইভকৃত</span>`
                            : ''
                        }
                      </div>
                      <span class="font-mono text-slate-500">${doc.uploadedAt}</span>
                    </div>

                    <div class="flex items-start gap-2.5 pt-1">
                      <span class="material-symbols-outlined text-3xl ${
                        doc.fileType.includes('pdf') ? 'text-rose-600' : 'text-blue-600'
                      }">
                        ${doc.fileType.includes('pdf') ? 'picture_as_pdf' : 'description'}
                      </span>
                      <div class="overflow-hidden">
                        <h4 class="font-bold text-sm text-slate-900 leading-snug">${doc.title}</h4>
                        <p class="text-[11px] text-slate-500 font-mono truncate max-w-[200px]">${doc.fileName}</p>
                      </div>
                    </div>

                    ${
                      doc.description
                        ? `<p class="text-xs text-slate-600 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100">${doc.description}</p>`
                        : ''
                    }
                  </div>

                  <div class="pt-3 border-t border-slate-100 space-y-2">
                    <div class="flex items-center justify-between text-[11px] text-slate-500">
                      <span>সাইজ: <strong>${(doc.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB</strong></span>
                      <span>আপলোডার: <strong class="text-emerald-900">${doc.uploadedBy}</strong></span>
                    </div>

                    <div class="flex items-center gap-2 pt-1">
                      <a href="${doc.fileUrl}" target="_blank" rel="noopener noreferrer" class="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs transition-colors shadow-sm">
                        <span class="material-symbols-outlined text-base">download</span>
                        ডাউনলোড
                      </a>

                      ${
                        canPublish
                          ? `
                        <button data-edit-doc-id="${doc.id}" class="edit-doc-btn p-2 rounded-xl text-emerald-800 hover:bg-emerald-50 border border-emerald-200 transition-colors" title="ডকুমেন্ট সম্পাদনা">
                          <span class="material-symbols-outlined text-base">edit</span>
                        </button>
                        ${
                          doc.isArchived
                            ? `
                          <button data-restore-doc-id="${doc.id}" class="restore-doc-btn p-2 rounded-xl text-blue-700 hover:bg-blue-50 border border-blue-200 transition-colors" title="ডকুমেন্ট পুনরুদ্ধার">
                            <span class="material-symbols-outlined text-base">unarchive</span>
                          </button>
                        `
                            : `
                          <button data-archive-doc-id="${doc.id}" class="archive-doc-btn p-2 rounded-xl text-amber-700 hover:bg-amber-50 border border-amber-200 transition-colors" title="ডকুমেন্ট আর্কাইভ করুন">
                            <span class="material-symbols-outlined text-base">archive</span>
                          </button>
                        `
                        }
                        <button data-delete-doc-id="${doc.id}" class="delete-doc-btn p-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors" title="ডকুমেন্ট মুছুন">
                          <span class="material-symbols-outlined text-base">delete</span>
                        </button>
                      `
                          : ''
                      }
                    </div>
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
    `;

    // SMS Banner Text & Dismiss Handler (XSS-safe textContent assignment)
    const smsBannerTextEl = container.querySelector('#notice-sms-banner-text');
    if (smsBannerTextEl && smsDeliveryBanner) {
      smsBannerTextEl.textContent = smsDeliveryBanner.text;
    }
    container.querySelector('#dismiss-notice-sms-banner')?.addEventListener('click', () => {
      smsDeliveryBanner = null;
      render();
    });

    // Attach Event Handlers
    container.querySelector('#tab-notices')?.addEventListener('click', () => {
      activeMainTab = 'notices';
      render();
    });
    container.querySelector('#tab-meetings')?.addEventListener('click', () => {
      activeMainTab = 'meetings';
      render();
    });
    container.querySelector('#tab-documents')?.addEventListener('click', () => {
      activeMainTab = 'documents';
      render();
    });

    container.querySelector('#toggle-archive-btn')?.addEventListener('click', () => {
      showArchived = !showArchived;
      render();
    });
    container.querySelector('#exit-archive-btn')?.addEventListener('click', () => {
      showArchived = false;
      render();
    });

    container.querySelectorAll('.cat-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        currentCategory = (e.currentTarget as HTMLElement).getAttribute('data-cat') || 'ALL';
        render();
      });
    });

    // Modals triggers
    container.querySelector('#add-notice-btn')?.addEventListener('click', () => showNoticeModal());
    container.querySelector('#add-meeting-btn')?.addEventListener('click', () => showMeetingModal());
    container.querySelector('#upload-doc-btn')?.addEventListener('click', () => showUploadDocumentModal());
    container.querySelector('#upload-doc-btn-alt')?.addEventListener('click', () => showUploadDocumentModal());

    // Notice Action Listeners
    container.querySelectorAll('.edit-notice-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-edit-notice-id');
        const notice = rawNotices.find((n) => n.id === id);
        if (notice) showNoticeModal(notice);
      });
    });

    container.querySelectorAll('.archive-notice-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-archive-notice-id');
        if (id) {
          showConfirmModal('বিজ্ঞপ্তি আর্কাইভ', 'আপনি কি এই বিজ্ঞপ্তিটি আর্কাইভ করতে চান?', async () => {
            await storage.archiveNotice(id);
            render();
          });
        }
      });
    });

    container.querySelectorAll('.restore-notice-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-restore-notice-id');
        if (id) {
          await storage.restoreNotice(id);
          render();
        }
      });
    });

    container.querySelectorAll('.delete-notice-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-delete-notice-id');
        if (id) {
          showConfirmModal(
            'বিজ্ঞপ্তি স্থায়ীভাবে মুছে ফেলা',
            'আপনি কি নিশ্চিতভাবে এই বিজ্ঞপ্তিটি মুছে ফেলতে চান? এটি স্থায়ীভাবে মুছে যাবে।',
            async () => {
              await storage.deleteNotice(id);
              render();
            },
            true
          );
        }
      });
    });

    // Meeting Action Listeners
    container.querySelectorAll('.edit-meeting-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-edit-meeting-id');
        const meeting = rawMeetings.find((m) => m.id === id);
        if (meeting) showMeetingModal(meeting);
      });
    });

    container.querySelectorAll('.archive-meeting-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-archive-meeting-id');
        if (id) {
          showConfirmModal('সভা আর্কাইভ', 'আপনি কি এই সভার রেকর্ডটি আর্কাইভ করতে চান?', async () => {
            await storage.archiveMeeting(id);
            render();
          });
        }
      });
    });

    container.querySelectorAll('.restore-meeting-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-restore-meeting-id');
        if (id) {
          await storage.restoreMeeting(id);
          render();
        }
      });
    });

    container.querySelectorAll('.delete-meeting-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-delete-meeting-id');
        if (id) {
          showConfirmModal(
            'সভা রেকর্ড স্থায়ীভাবে মুছে ফেলা',
            'আপনি কি নিশ্চিতভাবে এই সভার বিবরণ ও রেজুলেশন লিপি মুছে ফেলতে চান?',
            async () => {
              await storage.deleteMeeting(id);
              render();
            },
            true
          );
        }
      });
    });

    // Document Action Listeners
    container.querySelectorAll('.edit-doc-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-edit-doc-id');
        const doc = rawDocuments.find((d) => d.id === id);
        if (doc) showEditDocumentModal(doc);
      });
    });

    container.querySelectorAll('.archive-doc-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-archive-doc-id');
        if (id) {
          showConfirmModal('ডকুমেন্ট আর্কাইভ', 'আপনি কি এই ডকুমেন্টটি সংরক্ষণাগারে (আর্কাইভে) স্থানান্তর করতে চান?', async () => {
            await storage.archiveDocument(id);
            render();
          });
        }
      });
    });

    container.querySelectorAll('.restore-doc-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-restore-doc-id');
        if (id) {
          await storage.restoreDocument(id);
          render();
        }
      });
    });

    container.querySelectorAll('.delete-doc-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-delete-doc-id');
        if (id) {
          showConfirmModal(
            'ডকুমেন্ট মুছে ফেলা',
            'আপনি কি নিশ্চিতভাবে এই ডকুমেন্টটি ক্লাউড রেকর্ড থেকে মুছে ফেলতে চান? মনে রাখবেন, সংশ্লিষ্ট কোনো আর্থিক লেনদেন বা রেজুলেশন ফি প্রভাবিত হবে না।',
            async () => {
              await storage.deleteDocument(id);
              render();
            },
            true
          );
        }
      });
    });
  }

  // --- Modal Helpers ---

  // Custom Confirmation Modal (No window.confirm)
  function showConfirmModal(
    title: string,
    message: string,
    onConfirm: () => Promise<void> | void,
    isDanger = false
  ) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm text-slate-800';

    modal.innerHTML = `
      <div class="bg-white rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl border border-slate-200">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-full ${
            isDanger ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
          } flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-xl">${isDanger ? 'warning' : 'help'}</span>
          </div>
          <div>
            <h3 class="font-bold text-sm text-slate-900">${title}</h3>
            <p class="text-xs text-slate-500">বাংলাদেশ ডেন্টাল পরিষদ (নওগাঁ)</p>
          </div>
        </div>

        <p class="text-xs text-slate-600 leading-relaxed">${message}</p>

        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button id="cancel-confirm-btn" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs">
            বাতিল
          </button>
          <button id="do-confirm-btn" class="px-4 py-2 rounded-xl ${
            isDanger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-800 hover:bg-emerald-900'
          } text-white font-bold text-xs shadow-sm">
            নিশ্চিত করুন
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('#cancel-confirm-btn')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#do-confirm-btn')?.addEventListener('click', async () => {
      const btn = modal.querySelector('#do-confirm-btn') as HTMLButtonElement;
      btn.disabled = true;
      btn.textContent = 'প্রক্রিয়াধীন...';
      try {
        await onConfirm();
      } finally {
        modal.remove();
      }
    });
  }

  // Notice Create / Edit Modal
  function showNoticeModal(existingNotice?: Notice) {
    const isEdit = Boolean(existingNotice);
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm text-slate-800';

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl text-xs">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="font-bold text-base text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">${isEdit ? 'edit_note' : 'post_add'}</span>
            ${isEdit ? 'সাংগঠনিক বিজ্ঞপ্তি সম্পাদনা' : 'নতুন সাংগঠনিক বিজ্ঞপ্তি প্রকাশ'}
          </h3>
          <button id="close-notice-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="notice-form" class="space-y-3">
          <div id="notice-modal-err" class="hidden p-2 rounded-lg bg-rose-50 text-rose-800 text-xs font-semibold"></div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">বিজ্ঞপ্তির শিরোনাম <span class="text-rose-600">*</span>:</label>
            <input type="text" id="not-title" value="${existingNotice?.title || ''}" placeholder="যেমন: নওগাঁ জেলা শাখার বার্ষিক সাধারণ সভা" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 font-semibold" required />
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">সংক্ষিপ্ত বিবরণ (Short Description):</label>
            <input type="text" id="not-short-desc" value="${existingNotice?.shortDescription || ''}" placeholder="বিজ্ঞপ্তির মূল অংশ এক বা দুই লাইনে..." class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900" />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-medium">ক্যাটাগরি:</label>
              <select id="not-category" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 font-semibold">
                <option value="DISTRICT" ${existingNotice?.category === 'DISTRICT' ? 'selected' : ''}>নওগাঁ জেলা শাখা নোটিশ</option>
                <option value="CENTRAL" ${existingNotice?.category === 'CENTRAL' ? 'selected' : ''}>কেন্দ্রীয় পরিষদ নোটিশ</option>
                <option value="EMERGENCY" ${existingNotice?.category === 'EMERGENCY' ? 'selected' : ''}>জরুরি নিরাপত্তা বিজ্ঞপ্তি</option>
                <option value="EVENT" ${existingNotice?.category === 'EVENT' ? 'selected' : ''}>সাংগঠনিক অনুষ্ঠান / ইভেন্ট</option>
              </select>
            </div>

            <div>
              <label class="block text-slate-700 mb-1 font-medium">বিজ্ঞপ্তি স্ট্যাটাস:</label>
              <select id="not-status" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 font-semibold">
                <option value="active" ${existingNotice?.isActive !== false ? 'selected' : ''}>সক্রিয় (Active)</option>
                <option value="inactive" ${existingNotice?.isActive === false ? 'selected' : ''}>নিষ্ক্রিয় (Inactive)</option>
              </select>
            </div>
          </div>

          <!-- External Link Section -->
          <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            <span class="font-bold text-slate-800 text-xs block">এক্সটার্নাল নিউজ বা ফেসবুক লিংক (ঐচ্ছিক):</span>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div class="sm:col-span-1">
                <label class="block text-[11px] text-slate-600 mb-0.5">লিংকের ধরন:</label>
                <select id="not-link-type" class="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 text-xs">
                  <option value="NEWS" ${(existingNotice?.linkType || 'NEWS') === 'NEWS' ? 'selected' : ''}>অনলাইন নিউজ (News)</option>
                  <option value="FACEBOOK" ${existingNotice?.linkType === 'FACEBOOK' ? 'selected' : ''}>ফেসবুক লিংক (Facebook)</option>
                  <option value="OTHER" ${existingNotice?.linkType === 'OTHER' ? 'selected' : ''}>অন্যান্য বাহ্যিক লিংক (Other)</option>
                </select>
              </div>
              <div class="sm:col-span-2">
                <label class="block text-[11px] text-slate-600 mb-0.5">এক্সটার্নাল ইউআরএল (URL):</label>
                <input 
                  type="url" 
                  id="not-external-url" 
                  value="${existingNotice?.externalUrl || ''}" 
                  placeholder="https://example.com/news বা https://facebook.com/..." 
                  class="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 font-mono text-xs" 
                />
              </div>
            </div>
            <p class="text-[10px] text-slate-500">নিরাপত্তার স্বার্থে শুধুমাত্র http:// অথবা https:// লিংক গ্রহণযোগ্য।</p>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">বিজ্ঞপ্তির পূর্ণ বিবরণ <span class="text-rose-600">*</span>:</label>
            <textarea id="not-content" rows="4" placeholder="বিজ্ঞপ্তির পূর্ণ বিবরণ লিখুন..." class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 leading-relaxed font-normal" required>${existingNotice?.content || ''}</textarea>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">সংযুক্তি ফাইল নাম (ঐচ্ছিক):</label>
            <input type="text" id="not-attachment" value="${existingNotice?.attachmentName || ''}" placeholder="Official_Notice.pdf" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900" />
          </div>

          ${
            !isEdit
              ? `
            <div class="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
              <label class="flex items-start gap-2.5 cursor-pointer select-none">
                <input type="checkbox" id="not-send-sms-toggle" ${
                  storage.getSmsSettings().noticeSmsEnabled ? 'checked' : ''
                } class="mt-0.5 w-4 h-4 rounded text-emerald-700 focus:ring-emerald-500" />
                <div>
                  <span class="font-bold text-emerald-950 block">সকল সদস্যের মোবাইলে Bulk SMS নোটিফিকেশন পাঠান (MRAM SMS)</span>
                  <span class="text-[11px] text-slate-600 leading-relaxed block">
                    চালু রাখলে বিজ্ঞপ্তি প্রকাশের সাথে সাথে নিবন্ধিত সকল সদস্যের মোবাইলে SMS পাঠানো হবে। প্রয়োজনে টিক চিহ্ন তুলে বন্ধ রাখতে পারেন।
                  </span>
                </div>
              </label>
            </div>
          `
              : ''
          }

          <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button type="button" id="cancel-not-btn" class="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">বাতিল</button>
            <button type="submit" id="submit-notice-btn" class="px-5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow">
              ${isEdit ? 'হালনাগাদ সংরক্ষণ করুন' : 'বিজ্ঞপ্তি প্রকাশ করুন'}
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelector('#close-notice-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-not-btn')?.addEventListener('click', () => modal.remove());

    modal.querySelector('#notice-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBanner = modal.querySelector('#notice-modal-err') as HTMLElement;
      const submitBtn = modal.querySelector('#submit-notice-btn') as HTMLButtonElement | null;
      errBanner.classList.add('hidden');
      errBanner.textContent = '';

      const title = (modal.querySelector('#not-title') as HTMLInputElement).value.trim();
      const shortDescription = (modal.querySelector('#not-short-desc') as HTMLInputElement).value.trim();
      const category = (modal.querySelector('#not-category') as HTMLSelectElement).value as any;
      const statusValue = (modal.querySelector('#not-status') as HTMLSelectElement).value;
      const isActive = statusValue === 'active';
      const linkType = (modal.querySelector('#not-link-type') as HTMLSelectElement).value as 'NEWS' | 'FACEBOOK' | 'OTHER';
      const externalUrlRaw = (modal.querySelector('#not-external-url') as HTMLInputElement).value.trim();
      const attachmentName = (modal.querySelector('#not-attachment') as HTMLInputElement).value.trim();
      const content = (modal.querySelector('#not-content') as HTMLTextAreaElement).value.trim();
      const sendBulkSms = !isEdit && Boolean((modal.querySelector('#not-send-sms-toggle') as HTMLInputElement | null)?.checked);

      // Validate URL if provided
      let externalUrl: string | undefined = undefined;
      if (externalUrlRaw) {
        if (!/^https?:\/\//i.test(externalUrlRaw)) {
          errBanner.textContent = 'এক্সটার্নাল ইউআরএল অবশ্যই http:// বা https:// দিয়ে শুরু হতে হবে।';
          errBanner.classList.remove('hidden');
          return;
        }
        if (/^javascript:/i.test(externalUrlRaw)) {
          errBanner.textContent = 'নিরাপত্তার স্বার্থে এই ধরনের লিংক গ্রহণযোগ্য নয়।';
          errBanner.classList.remove('hidden');
          return;
        }
        externalUrl = externalUrlRaw;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = sendBulkSms ? 'বিজ্ঞপ্তি ও SMS পাঠানো হচ্ছে...' : 'সংরক্ষণ হচ্ছে...';
      }

      if (isEdit && existingNotice) {
        await storage.updateNotice(existingNotice.id, {
          title,
          shortDescription: shortDescription || undefined,
          category,
          isActive,
          linkType: externalUrl ? linkType : undefined,
          externalUrl: externalUrl || undefined,
          attachmentName: attachmentName || undefined,
          content,
        });
      } else {
        await storage.addNotice({
          title,
          shortDescription: shortDescription || undefined,
          category,
          isActive,
          linkType: externalUrl ? linkType : undefined,
          externalUrl: externalUrl || undefined,
          date: new Date().toISOString().split('T')[0],
          publishedBy: `${currentUser?.committeePosition || 'সাধারণ সম্পাদক'}, নওগাঁ জেলা শাখা`,
          content,
          attachmentName: attachmentName || undefined,
          isPublic: true,
        });

        if (sendBulkSms) {
          const catLabels: Record<string, string> = {
            DISTRICT: 'জেলা শাখা নোটিশ',
            CENTRAL: 'কেন্দ্রীয় নোটিশ',
            EMERGENCY: 'জরুরি বিজ্ঞপ্তি',
            EVENT: 'সাংগঠনিক অনুষ্ঠান',
          };
          const smsRes = await storage.sendNoticeBulkSms({
            noticeTitle: title,
            categoryLabel: catLabels[category] || 'বিজ্ঞপ্তি',
          });
          if (smsRes.ok) {
            smsDeliveryBanner = {
              type: 'success',
              text: `বিজ্ঞপ্তি প্রকাশিত হয়েছে এবং ${smsRes.successCount || smsRes.recipientCount || 0} জন সদস্যের মোবাইলে Bulk SMS পাঠানো হয়েছে।`,
            };
          } else {
            smsDeliveryBanner = {
              type: 'warning',
              text: `বিজ্ঞপ্তি প্রকাশিত হয়েছে, তবে Bulk SMS পাঠানো যায়নি: ${smsRes.error || 'গেটওয়ে সেট করা হয়নি।'}`,
            };
          }
        }
      }

      modal.remove();
      render();
    });
  }

  // Meeting Create / Edit Modal
  function showMeetingModal(existingMeeting?: Meeting) {
    const isEdit = Boolean(existingMeeting);
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm text-slate-800';

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl text-xs">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="font-bold text-base text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">event_note</span>
            ${isEdit ? 'সভা ও রেজুলেশন সম্পাদনা' : 'নতুন সভা ও রেজুলেশন রেকর্ড করুন'}
          </h3>
          <button id="close-mtg-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="mtg-form" class="space-y-3">
          <div>
            <label class="block text-slate-700 mb-1 font-medium">সভার শিরোনাম:</label>
            <input type="text" id="mtg-title" value="${existingMeeting?.title || ''}" placeholder="যেমন: নওগাঁ জেলা শাখার মাসিক সমন্বয় সভা" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 font-semibold" required />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-medium">তারিখ:</label>
              <input type="date" id="mtg-date" value="${existingMeeting?.date || new Date().toISOString().split('T')[0]}" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 font-mono" required />
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-medium">সময়:</label>
              <input type="text" id="mtg-time" value="${existingMeeting?.time || 'সকাল ১১:০০ ঘটিকা'}" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900" required />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-medium">স্থান:</label>
              <input type="text" id="mtg-venue" value="${existingMeeting?.venue || 'শাখা কার্যালয়, নওগাঁ সদর'}" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900" required />
            </div>
            <div>
              <label class="block text-slate-700 mb-1 font-medium">সভাপতিত্বে:</label>
              <input type="text" id="mtg-presided" value="${existingMeeting?.presidedBy || 'মোঃ আকতার হোসেন (সভাপতি)'}" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900" required />
            </div>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">গৃহীত সিদ্ধান্ত / রেজুলেশনসমূহ (প্রতি লাইনে একটি):</label>
            <textarea id="mtg-resolutions" rows="3" placeholder="১. সদস্য তালিকা হালনাগাদ করা হবে...&#10;২. উপজেলা কমিটি পুনর্গঠন..." class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 leading-relaxed font-normal">${
              existingMeeting?.resolutions ? existingMeeting.resolutions.join('\n') : ''
            }</textarea>
          </div>

          <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button type="button" id="cancel-mtg-btn" class="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">বাতিল</button>
            <button type="submit" class="px-5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow">
              ${isEdit ? 'হালনাগাদ সংরক্ষণ' : 'রেকর্ড সংরক্ষণ'}
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelector('#close-mtg-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-mtg-btn')?.addEventListener('click', () => modal.remove());

    modal.querySelector('#mtg-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = (modal.querySelector('#mtg-title') as HTMLInputElement).value.trim();
      const date = (modal.querySelector('#mtg-date') as HTMLInputElement).value;
      const time = (modal.querySelector('#mtg-time') as HTMLInputElement).value.trim();
      const venue = (modal.querySelector('#mtg-venue') as HTMLInputElement).value.trim();
      const presidedBy = (modal.querySelector('#mtg-presided') as HTMLInputElement).value.trim();
      const resolutionsRaw = (modal.querySelector('#mtg-resolutions') as HTMLTextAreaElement).value;

      const resolutions = resolutionsRaw
        .split('\n')
        .map((r) => r.trim())
        .filter((r) => r.length > 0);

      if (isEdit && existingMeeting) {
        await storage.updateMeeting(existingMeeting.id, {
          title,
          date,
          time,
          venue,
          presidedBy,
          resolutions,
          status: resolutions.length > 0 ? 'COMPLETED' : 'UPCOMING',
        });
      } else {
        await storage.addMeeting({
          title,
          date,
          time,
          venue,
          presidedBy,
          status: resolutions.length > 0 ? 'COMPLETED' : 'UPCOMING',
          agenda: ['সাংগঠনিক কার্যক্রম পর্যালোচনা', 'পেশাগত সমস্যা ও সমাধান'],
          resolutions,
          attendanceCount: resolutions.length > 0 ? 30 : 0,
        });
      }

      modal.remove();
      render();
    });
  }

  // Edit Document Metadata Modal
  function showEditDocumentModal(docItem: DocumentItem) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm text-slate-800';

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-xs">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="font-bold text-base text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">edit_document</span>
            ডকুমেন্ট তথ্য হালনাগাদ
          </h3>
          <button id="close-edit-doc-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="edit-doc-form" class="space-y-3">
          <div>
            <label class="block text-slate-700 mb-1 font-medium">ডকুমেন্টের শিরোনাম (Title):</label>
            <input type="text" id="edit-doc-title" value="${docItem.title}" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 font-semibold" required />
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">ক্যাটাগরি:</label>
            <select id="edit-doc-cat" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 font-semibold">
              <option value="RESOLUTION" ${docItem.category === 'RESOLUTION' ? 'selected' : ''}>রেজুলেশন লিপি (Resolution)</option>
              <option value="FINANCIAL_REPORT" ${docItem.category === 'FINANCIAL_REPORT' ? 'selected' : ''}>আর্থিক প্রতিবেদন (Financial)</option>
              <option value="CONSTITUTION" ${docItem.category === 'CONSTITUTION' ? 'selected' : ''}>গঠনতন্ত্র ও নীতিমালা</option>
              <option value="NOTICE" ${docItem.category === 'NOTICE' ? 'selected' : ''}>অফিসিয়াল আদেশ ও বিজ্ঞপ্তি</option>
              <option value="ID_TEMPLATE" ${docItem.category === 'ID_TEMPLATE' ? 'selected' : ''}>আইডি কার্ড ও প্রশংসাপত্র</option>
              <option value="OTHER" ${docItem.category === 'OTHER' ? 'selected' : ''}>অন্যান্য প্রাতিষ্ঠানিক নথি</option>
            </select>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">বিবরণ / সারসংক্ষেপ:</label>
            <textarea id="edit-doc-desc" rows="3" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 leading-relaxed font-normal">${docItem.description || ''}</textarea>
          </div>

          <div class="flex items-center pt-1">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" id="edit-doc-confidential" ${docItem.isConfidential ? 'checked' : ''} class="rounded text-emerald-700 focus:ring-emerald-500" />
              <span class="text-slate-700 font-medium">গোপনীয় নথি (শুধুমাত্র সদস্যদের জন্য সংরক্ষিত)</span>
            </label>
          </div>

          <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button type="button" id="cancel-edit-doc-btn" class="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">বাতিল</button>
            <button type="submit" class="px-5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow">
              সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelector('#close-edit-doc-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-edit-doc-btn')?.addEventListener('click', () => modal.remove());

    modal.querySelector('#edit-doc-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = (modal.querySelector('#edit-doc-title') as HTMLInputElement).value.trim();
      const category = (modal.querySelector('#edit-doc-cat') as HTMLSelectElement).value as DocumentCategory;
      const description = (modal.querySelector('#edit-doc-desc') as HTMLTextAreaElement).value.trim();
      const isConfidential = (modal.querySelector('#edit-doc-confidential') as HTMLInputElement).checked;

      await storage.updateDocument(docItem.id, {
        title,
        category,
        description,
        isConfidential,
      });

      modal.remove();
      render();
    });
  }

  // Robust Document Upload Modal (No window.alert, visible error banner, timeout & cancel support)
  function showUploadDocumentModal() {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm text-slate-800';

    modal.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-xs">
        <div class="flex items-center justify-between border-b border-slate-200 pb-3">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700 text-xl">cloud_upload</span>
            <h3 class="font-bold text-base text-slate-900">ফায়ারবেস ক্লাউড স্টোরেজে ফাইল আপলোড</h3>
          </div>
          <button id="close-upload-modal" class="text-slate-400 hover:text-slate-700">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <!-- Visible Error Banner -->
        <div id="upload-error-banner" class="hidden p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 text-xs space-y-1.5 leading-relaxed">
          <div class="flex items-center gap-1.5 font-bold text-rose-950">
            <span class="material-symbols-outlined text-base text-rose-700">error</span>
            <span>আপলোড সম্পন্ন হয়নি</span>
          </div>
          <p id="upload-error-text" class="text-[11px] text-slate-700"></p>
        </div>

        <!-- Upload Progress Area -->
        <div id="upload-status-area" class="hidden p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
          <div class="flex items-center justify-between text-xs text-emerald-950">
            <span id="upload-status-text" class="font-bold flex items-center gap-1.5">
              <span class="inline-block animate-spin w-3.5 h-3.5 border-2 border-emerald-700 border-t-transparent rounded-full"></span>
              <span>ফাইল ক্লাউডে আপলোড হচ্ছে...</span>
            </span>
            <span id="upload-percentage" class="font-mono font-bold text-emerald-800">0%</span>
          </div>
          <div class="w-full bg-emerald-200 rounded-full h-2.5 overflow-hidden">
            <div id="upload-progress-bar" class="bg-emerald-700 h-full rounded-full transition-all duration-200" style="width: 0%"></div>
          </div>
          <p class="text-[10px] text-slate-500">অনুগ্রহ করে পৃষ্ঠাটি রিলোড বা বন্ধ করবেন না।</p>
        </div>

        <form id="doc-upload-form" class="space-y-3">
          <div>
            <label class="block text-slate-700 mb-1 font-medium">ডকুমেন্ট ফাইল নির্বাচন করুন (PDF অথবা ইমেজ, সর্বোচ্চ ১৫ MB):</label>
            <input type="file" id="doc-file-input" accept=".pdf,.jpg,.jpeg,.png,.webp" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900" required />
            <p class="text-[10px] text-slate-400 mt-0.5">গৃহীত ফরম্যাট: PDF, JPG, PNG, WEBP</p>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">ডকুমেন্টের শিরোনাম (Title):</label>
            <input type="text" id="doc-title-input" placeholder="যেমন: নওগাঁ জেলা শাখা বার্ষিক অডিট রেজুলেশন ২০২৪" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 font-semibold" required />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-slate-700 mb-1 font-medium">ক্যাটাগরি:</label>
              <select id="doc-cat-input" class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 font-semibold">
                <option value="RESOLUTION">রেজুলেশন লিপি (Resolution)</option>
                <option value="FINANCIAL_REPORT">আর্থিক প্রতিবেদন (Financial)</option>
                <option value="CONSTITUTION">গঠনতন্ত্র ও নীতিমালা</option>
                <option value="NOTICE">অফিসিয়াল আদেশ ও বিজ্ঞপ্তি</option>
                <option value="ID_TEMPLATE">আইডি কার্ড ও প্রশংসাপত্র</option>
                <option value="OTHER">অন্যান্য প্রাতিষ্ঠানিক নথি</option>
              </select>
            </div>
            <div class="flex items-center pt-5">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" id="doc-confidential-input" class="rounded text-emerald-700 focus:ring-emerald-500" />
                <span class="text-slate-700 font-medium">গোপনীয় নথি (Restricted)</span>
              </label>
            </div>
          </div>

          <div>
            <label class="block text-slate-700 mb-1 font-medium">সংক্ষিপ্ত বিবরণ বা প্রেক্ষাপট (ঐচ্ছিক):</label>
            <textarea id="doc-desc-input" rows="2" placeholder="ডকুমেন্টের প্রেক্ষাপট ও প্রয়োজনীয় তথ্য..." class="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900 font-normal leading-relaxed"></textarea>
          </div>

          <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button type="button" id="cancel-upload-btn" class="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">বাতিল</button>
            <button type="submit" id="submit-upload-btn" class="px-5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold shadow flex items-center gap-1.5">
              <span class="material-symbols-outlined text-sm">cloud_upload</span>
              ফাইল আপলোড করুন
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('#close-upload-modal')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#cancel-upload-btn')?.addEventListener('click', () => modal.remove());

    const form = modal.querySelector('#doc-upload-form') as HTMLFormElement;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const fileInput = modal.querySelector('#doc-file-input') as HTMLInputElement;
      const titleInput = modal.querySelector('#doc-title-input') as HTMLInputElement;
      const catInput = modal.querySelector('#doc-cat-input') as HTMLSelectElement;
      const confInput = modal.querySelector('#doc-confidential-input') as HTMLInputElement;
      const descInput = modal.querySelector('#doc-desc-input') as HTMLTextAreaElement;

      const submitBtn = modal.querySelector('#submit-upload-btn') as HTMLButtonElement;
      const cancelBtn = modal.querySelector('#cancel-upload-btn') as HTMLButtonElement;
      const statusArea = modal.querySelector('#upload-status-area') as HTMLElement;
      const progressBar = modal.querySelector('#upload-progress-bar') as HTMLElement;
      const percentText = modal.querySelector('#upload-percentage') as HTMLElement;
      const errorBanner = modal.querySelector('#upload-error-banner') as HTMLElement;
      const errorText = modal.querySelector('#upload-error-text') as HTMLElement;

      const file = fileInput.files?.[0];
      if (!file) return;

      errorBanner.classList.add('hidden');
      submitBtn.disabled = true;
      cancelBtn.disabled = true;
      statusArea.classList.remove('hidden');

      const res = await storage.uploadDocument(
        file,
        {
          title: titleInput.value.trim(),
          category: catInput.value as DocumentCategory,
          isConfidential: confInput.checked,
          description: descInput.value.trim(),
        },
        (percent: number) => {
          progressBar.style.width = `${percent}%`;
          percentText.textContent = `${percent}%`;
        }
      );

      if (res.success) {
        modal.remove();
        activeMainTab = 'documents';
        render();
      } else {
        submitBtn.disabled = false;
        cancelBtn.disabled = false;
        statusArea.classList.add('hidden');
        errorText.textContent = res.error || 'ফাইল আপলোড সম্পন্ন করা যায়নি।';
        errorBanner.classList.remove('hidden');
      }
    });
  }

  render();
  return container;
}
