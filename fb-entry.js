// Oişa uchun kerakli Firebase funksiyalari (bitta faylga yig'iladi)
export { initializeApp } from 'firebase/app';
export { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, connectAuthEmulator, EmailAuthProvider, reauthenticateWithCredential, reload } from 'firebase/auth';
export { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, doc, collection, setDoc, updateDoc, deleteDoc, serverTimestamp, getDoc, getDocs, getDocFromCache, onSnapshot, writeBatch, terminate, clearIndexedDbPersistence, disableNetwork, enableNetwork, waitForPendingWrites } from 'firebase/firestore';
