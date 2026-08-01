// services/nearbyBusinessesLogger.ts
import { db } from '@/firebase/firebaseConfig';
import { collection, addDoc, serverTimestamp, query, where, getDocs, deleteDoc, doc } from 'firebase/firestore';

export async function logNearbyBusinessSimple({
  user_id,
  business_name,
  address,
}: {
  user_id: string;
  business_name: string;
  address: string;
}) {
  try {
    await addDoc(collection(db, 'nearby_businesses'), {
      user_id,
      business_name,
      address,
      created_at: serverTimestamp(),
    });
    console.log('✅ Logged nearby business:', { business_name, user_id });
  } catch (err) {
    console.error('❌ Failed to log nearby business:', err);
  }
}

export async function clearNearbyBusinessesCache(user_id: string) {
  try {
    const collRef = collection(db, 'nearby_businesses');
    const q = query(collRef, where('user_id', '==', user_id));
    const snapshot = await getDocs(q);
    const deletes = snapshot.docs.map(d => deleteDoc(doc(db, 'nearby_businesses', d.id)));
    await Promise.all(deletes);
    console.log(`✅ Cleared ${deletes.length} nearby business records for user ${user_id}`);
  } catch (err) {
    console.error('❌ Failed to clear nearby businesses cache:', err);
  }
}