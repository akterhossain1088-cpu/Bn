import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
import fs from 'fs';
import { INITIAL_MEMBERS } from '../src/data/mockData.ts';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

function sanitizePayload(obj: Record<string, any>) {
  const result: any = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      result[key] = sanitizePayload(val);
    } else {
      result[key] = val;
    }
  }
  return result;
}

async function runSync() {
  console.log(`Starting Firestore synchronization for ${INITIAL_MEMBERS.length} members...`);

  let addedCount = 0;
  let updatedCount = 0;

  for (const member of INITIAL_MEMBERS) {
    if (!member.centralId) {
      console.warn('Skipping member without centralId:', member.nameBn);
      continue;
    }

    const docRef = doc(db, 'members', member.centralId);
    const snap = await getDoc(docRef);

    if (snap.exists()) {
      const existingData = snap.data();
      // Preserve committee financial balances, transactions, linkedUid, photoUrl
      const merged = {
        ...member,
        assignedResolutionFee: existingData.assignedResolutionFee ?? member.assignedResolutionFee,
        paidResolutionFee: existingData.paidResolutionFee ?? member.paidResolutionFee,
        dueResolutionFee: existingData.dueResolutionFee ?? member.dueResolutionFee,
        paymentVerificationStatus: existingData.paymentVerificationStatus ?? member.paymentVerificationStatus,
        linkedUid: existingData.linkedUid || member.linkedUid,
        photoUrl: existingData.photoUrl || member.photoUrl,
        hasVerifiedPhoto: existingData.hasVerifiedPhoto || member.hasVerifiedPhoto,
        totalMonthlyDues: existingData.totalMonthlyDues ?? member.totalMonthlyDues,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(docRef, sanitizePayload(merged), { merge: true });
      updatedCount++;
      console.log(`Updated [${member.centralId}] ${member.nameBn} (${member.category}) - ${member.verificationStatus}`);
    } else {
      const newRecord = {
        ...member,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await setDoc(docRef, sanitizePayload(newRecord), { merge: true });
      addedCount++;
      console.log(`Created [${member.centralId}] ${member.nameBn} (${member.category}) - ${member.verificationStatus}`);
    }
  }

  // Remove ghost duplicate documents that were created by earlier bug (where document ID was bdpId instead of centralId)
  const ghostBugDocIds = [
    '197509231708',
    'BDP-197503241763',
    'BDP-197504251824',
    'BDP-197505231216',
    'BDP-197508231679',
    'BDP-197509261940'
  ];

  let cleanedGhostCount = 0;
  for (const ghostId of ghostBugDocIds) {
    try {
      const gRef = doc(db, 'members', ghostId);
      const gSnap = await getDoc(gRef);
      if (gSnap.exists()) {
        await deleteDoc(gRef);
        console.log(`Cleaned up ghost duplicate bug record: [${ghostId}]`);
        cleanedGhostCount++;
      }
    } catch (e: any) {
      console.warn(`Could not delete ghost doc ${ghostId}:`, e.message);
    }
  }

  // Final verification check
  const finalSnap = await getDocs(collection(db, 'members'));
  console.log(`\n==================================================`);
  console.log(`Firestore Sync Complete!`);
  console.log(`Total Members in Firestore: ${finalSnap.size}`);
  console.log(`Added: ${addedCount}, Merged/Updated: ${updatedCount}, Cleaned Ghost Records: ${cleanedGhostCount}`);
  console.log(`==================================================`);

  const breakdown: Record<string, number> = { EXECUTIVE: 0, ADVISORY: 0, GENERAL: 0, OTHER: 0 };
  const verificationCounts: Record<string, number> = { VERIFIED: 0, PENDING_VERIFICATION: 0, POSSIBLE_DUPLICATE: 0, OTHER: 0 };

  finalSnap.forEach((d) => {
    const data = d.data();
    const cat = data.category || 'OTHER';
    breakdown[cat] = (breakdown[cat] || 0) + 1;

    const vStat = data.verificationStatus || 'OTHER';
    verificationCounts[vStat] = (verificationCounts[vStat] || 0) + 1;
  });

  console.log('Category Breakdown:', breakdown);
  console.log('Verification Status Breakdown:', verificationCounts);

  process.exit(0);
}

runSync().catch((err) => {
  console.error('Sync Error:', err);
  process.exit(1);
});
