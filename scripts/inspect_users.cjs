const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');
const { getAuth, createUserWithEmailAndPassword, deleteUser, signOut } = require('firebase/auth');
const fs = require('fs');

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const auth = getAuth(app);
const db = getFirestore(app, config.firestoreDatabaseId);

async function main() {
  const tempEmail = `inspect_temp_${Date.now()}@test.org`;
  const cred = await createUserWithEmailAndPassword(auth, tempEmail, 'tempPass123!');
  console.log('Created temp user UID:', cred.user.uid);

  try {
    const snapUsers = await getDocs(collection(db, 'users'));
    console.log(`\n--- USERS COLLECTION (${snapUsers.size} docs) ---`);
    snapUsers.forEach(d => {
      const u = d.data();
      console.log(`User [${d.id}]:`);
      console.log(`  mobile: "${u.mobile}"`);
      console.log(`  memberCentralId: "${u.memberCentralId}"`);
      console.log(`  centralId: "${u.centralId}"`);
      console.log(`  nameBn: "${u.nameBn}"`);
      console.log(`  role: "${u.role}"`);
      console.log(`  status: "${u.status}"`);
      console.log(`  mustChangePassword: ${u.mustChangePassword}`);
    });

    const snapMembers = await getDocs(collection(db, 'members'));
    console.log(`\n--- MEMBERS COLLECTION (${snapMembers.size} docs) ---`);
    snapMembers.forEach(d => {
      const m = d.data();
      if (m.linkedUid) {
        console.log(`Member [${d.id}] has linkedUid: "${m.linkedUid}" (${m.nameBn}, ${m.mobile})`);
      }
    });

  } finally {
    await deleteUser(cred.user);
    console.log('Deleted temp user.');
  }
  process.exit(0);
}

main().catch(err => {
  console.error('Inspect error:', err);
  process.exit(1);
});
