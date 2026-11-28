import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import fs from 'fs';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function inspect() {
  const ids = ['197509231708', 'BDP-197505231216', 'BDP-NAO-001', 'BDP-NAO-037'];
  for (const id of ids) {
    const snap = await getDoc(doc(db, 'members', id));
    if (snap.exists()) {
      console.log(`\n--- DOC [${id}] ---`);
      console.log(JSON.stringify(snap.data(), null, 2));
    } else {
      console.log(`Doc [${id}] not found`);
    }
  }
  process.exit(0);
}

inspect();
