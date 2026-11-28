import { DENTAL_RESOURCES } from '../data/mockData.ts';
import { DentalResource } from '../types/bdp.ts';

export function renderDentalLibraryView(): HTMLElement {
  const container = document.createElement('div');
  container.className = 'w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto text-slate-800';

  let selectedCategory: string = 'ALL';
  let activeResource: DentalResource | null = DENTAL_RESOURCES[0];

  function render() {
    const filtered = DENTAL_RESOURCES.filter((r) => {
      if (selectedCategory === 'ALL') return true;
      return r.category === selectedCategory;
    });

    container.innerHTML = `
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 class="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <span class="material-symbols-outlined text-emerald-700">local_library</span>
            ডেন্টাল টেকনোলজি জ্ঞানভাণ্ডার (Dental Knowledge Library)
          </h2>
          <p class="text-xs text-slate-600 mt-1">
            রাষ্ট্রীয় চিকিৎসা অনুষদ কারিকুলাম, ল্যাব টেকনিক, আধুনিক অটোক্লেভ স্টেরিলাইজেশন ও পেশাগত অধিকারের সমৃদ্ধ রেফারেন্স
          </p>
        </div>

        <span class="text-xs px-3 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 self-start sm:self-auto font-bold">
          ডিপ্লোমা ডেন্টাল টেকনোলজিস্টদের জন্য নিবেদিত
        </span>
      </div>

      <!-- Category Filter Pills -->
      <div class="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-semibold">
        <button data-cat="ALL" class="cat-pill px-3.5 py-1.5 rounded-lg transition-all ${
          selectedCategory === 'ALL' ? 'bg-emerald-800 text-white font-bold shadow' : 'bg-white border border-slate-200 text-slate-600 hover:text-emerald-800'
        }">
          সকল আর্টিকেল (${DENTAL_RESOURCES.length})
        </button>
        <button data-cat="STERILIZATION" class="cat-pill px-3.5 py-1.5 rounded-lg transition-all ${
          selectedCategory === 'STERILIZATION' ? 'bg-emerald-800 text-white font-bold shadow' : 'bg-white border border-slate-200 text-slate-600 hover:text-emerald-800'
        }">
          স্টেরিলাইজেশন ও ইনফেকশন কন্ট্রোল
        </button>
        <button data-cat="CROWN_BRIDGE" class="cat-pill px-3.5 py-1.5 rounded-lg transition-all ${
          selectedCategory === 'CROWN_BRIDGE' ? 'bg-emerald-800 text-white font-bold shadow' : 'bg-white border border-slate-200 text-slate-600 hover:text-emerald-800'
        }">
          ক্রাউন অ্যান্ড ব্রিজ ফ্যাব্রিকেশন
        </button>
        <button data-cat="PROSTHETICS" class="cat-pill px-3.5 py-1.5 rounded-lg transition-all ${
          selectedCategory === 'PROSTHETICS' ? 'bg-emerald-800 text-white font-bold shadow' : 'bg-white border border-slate-200 text-slate-600 hover:text-emerald-800'
        }">
          কমপ্লিট ও পার্শিয়াল ডেনচার
        </button>
        <button data-cat="PROFESSIONAL_RIGHTS" class="cat-pill px-3.5 py-1.5 rounded-lg transition-all ${
          selectedCategory === 'PROFESSIONAL_RIGHTS' ? 'bg-emerald-800 text-white font-bold shadow' : 'bg-white border border-slate-200 text-slate-600 hover:text-emerald-800'
        }">
          আইনি ফ্রেমওয়ার্ক ও অধিকার
        </button>
      </div>

      <!-- Main Layout: Sidebar of Articles + Reading View -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Articles List Column -->
        <div class="space-y-3">
          ${filtered
            .map(
              (res) => `
            <div data-res-id="${res.id}" class="res-card p-4 rounded-xl cursor-pointer border transition-all text-xs ${
                activeResource?.id === res.id
                  ? 'bg-emerald-50 border-emerald-500 shadow-sm ring-1 ring-emerald-400'
                  : 'bg-white border-slate-200 hover:border-emerald-300 shadow-sm'
              }">
              <div class="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                <span class="px-2 py-0.5 rounded font-bold bg-emerald-100 text-emerald-900">
                  ${
                    res.category === 'STERILIZATION'
                      ? 'জীবাণুমুক্তকরণ'
                      : res.category === 'CROWN_BRIDGE'
                      ? 'ফিক্সড প্রস্থোডনটিক্স'
                      : res.category === 'PROSTHETICS'
                      ? 'রিমুভেবল প্রস্থোডনটিক্স'
                      : 'আইনি অধিকার'
                  }
                </span>
                <span class="flex items-center gap-1 font-mono">
                  <span class="material-symbols-outlined text-xs">schedule</span> ${res.readTime}
                </span>
              </div>
              <h4 class="font-bold text-sm text-slate-900 mb-1 leading-snug">${res.title}</h4>
              <p class="text-slate-600 line-clamp-2 text-[11px] leading-relaxed">${res.description}</p>
            </div>
          `
            )
            .join('')}
        </div>

        <!-- Active Article Content View Column -->
        <div class="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
          ${
            activeResource
              ? `
            <div class="space-y-2 border-b border-slate-100 pb-4">
              <span class="text-xs px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 font-bold border border-emerald-200">
                ${activeResource.source}
              </span>
              <h3 class="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight mt-2">
                ${activeResource.title}
              </h3>
              <p class="text-xs text-emerald-800 font-medium">
                সারসংক্ষেপ: ${activeResource.description}
              </p>
            </div>

            <div class="prose max-w-none text-slate-700 text-xs sm:text-sm leading-relaxed whitespace-pre-line space-y-4 pt-2">
              ${activeResource.content}
            </div>

            <div class="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>সংকলন: বাংলাদেশ ডেন্টাল পরিষদ, নওগাঁ জেলা শিক্ষা সেল</span>
              <button id="bookmark-btn" class="flex items-center gap-1 text-emerald-800 hover:text-emerald-950 font-bold">
                <span class="material-symbols-outlined text-sm">bookmark</span> বুকমার্ক করুন
              </button>
            </div>
          `
              : `
            <div class="text-center py-16 text-slate-500 text-xs">
              বামদিকের তালিকা থেকে যেকোনো আর্টিকেল নির্বাচন করুন।
            </div>
          `
          }
        </div>
      </div>
    `;

    // Events
    container.querySelectorAll('.cat-pill').forEach((b) => {
      b.addEventListener('click', (e) => {
        selectedCategory = (e.currentTarget as HTMLElement).getAttribute('data-cat') || 'ALL';
        render();
      });
    });

    container.querySelectorAll('.res-card').forEach((b) => {
      b.addEventListener('click', (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute('data-res-id');
        const found = DENTAL_RESOURCES.find((r) => r.id === id);
        if (found) {
          activeResource = found;
          render();
        }
      });
    });

    container.querySelector('#bookmark-btn')?.addEventListener('click', () => {
      alert('আর্টিকেলটি আপনার রিডিং লিস্টে সেভ করা হয়েছে।');
    });
  }

  render();
  return container;
}
