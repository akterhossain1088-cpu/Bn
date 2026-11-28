import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import fs from 'fs';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function check() {
  console.log('Querying Firestore collection "members"...');
  try {
    const snap = await getDocs(collection(db, 'members'));
    console.log('Total members in Firestore:', snap.size);
    const members = [];
    snap.forEach(doc => {
      members.push({ id: doc.id, ...doc.data() });
    });
    console.log('Document IDs in Firestore:');
    members.forEach((m, i) => {
      console.log(`${i + 1}. [${m.id}] ${m.nameBn || m.memberNameBn || 'নাম নেই'} - ${m.committeePosition || m.designationBn || 'সাধারণ সদস্য'} (${m.mobile || '-'})`);
    });
  } catch (err) {
    console.error('Firestore Read Error:', err);
  }
  process.exit(0);
}

check();
