/**
 * Official Bangladesh Dental Parishad (BDP) Logo Asset
 * User supplied original central logo: WhatsApp_Image_2026-09-10_at_12.18.43_PM_8ceb368b.jpeg
 */

export const BDP_OFFICIAL_LOGO_PATH =
  '/assets/aistudio/WhatsApp_Image_2026-09-10_at_12.18.43_PM_8ceb368b.jpeg';

export function renderBdpLogo(className = 'h-14 sm:h-16 w-auto object-contain'): string {
  return `<img src="${BDP_OFFICIAL_LOGO_PATH}" alt="বাংলাদেশ ডেন্টাল পরিষদ (BDP) লোগো" class="${className}" style="object-fit: contain;" />`;
}
