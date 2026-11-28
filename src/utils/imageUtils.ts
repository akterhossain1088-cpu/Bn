/**
 * Image Utilities for BDP Naogaon
 * Ensures all profile photos are compressed and resized before saving to Firestore.
 * Prevents exceeding Firestore's 1MB document size limit and avoids bandwidth waste.
 */

export async function compressImageFile(
  file: File,
  maxDimension = 400,
  quality = 0.82
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('অনুগ্রহ করে শুধুমাত্র ছবি ফাইল (JPG, PNG, WebP) নির্বাচন করুন।');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ছবি পড়তে সমস্যা হয়েছে।'));
    reader.onload = (e) => {
      const src = e.target?.result as string;
      if (!src) {
        return reject(new Error('ছবির তথ্য পড়া সম্ভব হয়নি।'));
      }

      const img = new Image();
      img.onerror = () => reject(new Error('ছবির ডাটা প্রক্রিয়াকরণ করা যায়নি।'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          // Fallback to original if canvas not available
          return resolve(src);
        }

        // Fill white background for transparent PNGs converted to JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);

        ctx.drawImage(img, 0, 0, width, height);

        // Convert to high-quality compressed JPEG (typically ~20KB - 50KB)
        const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedBase64);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
