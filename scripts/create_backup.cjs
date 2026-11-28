const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');
const { getAuth, createUserWithEmailAndPassword, deleteUser } = require('firebase/auth');
const fs = require('fs');
const path = require('path');

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const auth = getAuth(app);
const db = getFirestore(app, config.firestoreDatabaseId);

const collectionsToBackup = [
  'members',
  'users',
  'branch_fund',
  'monthly_subscriptions',
  'transactions',
  'notices',
  'meetings',
  'audit_logs',
  'assistance',
  'reset_requests'
];

async function backup() {
  console.log('Initiating Firebase Firestore Snapshot Backup...');
  const tempEmail = `backup_admin_${Date.now()}@test.org`;
  const cred = await createUserWithEmailAndPassword(auth, tempEmail, 'BackupPass123!');
  console.log('Authenticated temporary session UID:', cred.user.uid);

  const backupData = {
    timestamp: new Date().toISOString(),
    projectId: config.projectId,
    databaseId: config.firestoreDatabaseId,
    collections: {}
  };

  try {
    for (const colName of collectionsToBackup) {
      try {
        const snap = await getDocs(collection(db, colName));
        backupData.collections[colName] = [];
        snap.forEach(doc => {
          backupData.collections[colName].push({
            _documentId: doc.id,
            ...doc.data()
          });
        });
        console.log(`[Backup] Collection "${colName}": ${snap.size} documents secured.`);
      } catch (err) {
        console.error(`[Backup Warning] Collection "${colName}" error:`, err.message);
        backupData.collections[colName] = { error: err.message };
      }
    }

    const backupDir = path.join(__dirname, 'backups');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    const backupPath = path.join(backupDir, `firestore_backup_${Date.now()}.json`);
    fs.writeFileSync(backupPath, JSON.stringify(backupData, null, 2), 'utf8');
    console.log(`\nSUCCESS: Complete Firestore Backup saved to: ${backupPath}`);
    console.log(`Summary of backed up collections:`);
    for (const [col, data] of Object.entries(backupData.collections)) {
      console.log(` - ${col}: ${Array.isArray(data) ? data.length + ' records' : 'skipped/error'}`);
    }
  } finally {
    await deleteUser(cred.user);
    console.log('Temporary auth session cleaned up.');
  }
}

backup().catch(err => {
  console.error('Backup Fatal Error:', err);
  process.exit(1);
});
