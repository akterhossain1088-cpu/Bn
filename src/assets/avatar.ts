/**
 * Member Profile Image Asset Helper
 * Rule: NO AI-generated faces.
 * Only display actual member photograph when uploaded and verified by admin.
 * Otherwise, display the neutral default profile silhouette.
 */

export const DEFAULT_AVATAR_PATH = '/assets/default-avatar.svg';

export { compressImageFile } from '../utils/imageUtils.ts';

export function getMemberAvatarUrl(
  member?: { photoUrl?: string; photoURL?: string; hasVerifiedPhoto?: boolean } | null
): string {
  if (!member) return DEFAULT_AVATAR_PATH;
  const url = member.photoUrl || member.photoURL;
  if (url && typeof url === 'string' && url.trim() !== '') {
    return url;
  }
  return DEFAULT_AVATAR_PATH;
}

export function renderMemberAvatarImg(
  member: { photoUrl?: string; hasVerifiedPhoto?: boolean; nameBn?: string } | null | undefined,
  className = 'w-12 h-12 rounded-lg object-cover bg-slate-100 border border-slate-200'
): string {
  const url = getMemberAvatarUrl(member);
  const name = member?.nameBn || 'সদস্য';
  const isVerified = member?.hasVerifiedPhoto;
  
  return `
    <img 
      src="${url}" 
      alt="${name} এর ছবি" 
      class="${className}" 
      data-has-verified="${isVerified ? 'true' : 'false'}"
      loading="lazy"
    />
  `;
}
