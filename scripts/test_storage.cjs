const { initializeApp } = require('firebase/app');
const { getStorage, ref, uploadString, getDownloadURL } = require('firebase/storage');
const { getAuth, createUserWithEmailAndPassword, deleteUser } = require('firebase/auth');
const fs = require('fs');

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const auth = getAuth(app);
const storage = getStorage(app);

async function testStorage() {
  console.log('Testing Firebase Storage with bucket:', config.storageBucket);
  const cred = await createUserWithEmailAndPassword(auth, `test_storage_${Date.now()}@test.org`, 'Pass123!');
  try {
    const testRef = ref(storage, `test_uploads/sample_${Date.now()}.txt`);
    await uploadString(testRef, 'Hello BDP Storage Test', 'raw');
    const url = await getDownloadURL(testRef);
    console.log('SUCCESS: Storage upload worked! Download URL:', url);
  } catch (err) {
    console.error('Storage Error:', err.code, err.message);
  } finally {
    await deleteUser(cred.user);
    console.log('Cleaned up temp user.');
  }
}
testStorage();
