import { db, auth } from "@/firebase/firebaseConfig";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";

export async function submitReview({
    businessId,
    rating,
    reviewText,
    name
}: {
    businessId: string;
    rating: number;
    reviewText: string;
    name?: string; 
}) {
    try {
        const uid = auth.currentUser?.uid;
        if (!uid) throw new Error("User not logged in");

        const trimmed = reviewText.trim();

        // --- 1️⃣ WRITE TO BUSINESS-LEVEL REVIEWS (existing!) ---
        const businessRef = doc(db, "reviews", businessId, "userReviews", uid);
        await setDoc(
            businessRef,
            {
                rating,
                text: trimmed,
                userId: uid,
                userName: auth.currentUser?.email ?? "Anonymous",
                createdAt: serverTimestamp(),
            },
            { merge: true }
        );

        // --- 2️⃣ NEW: WRITE TO USER-LEVEL REVIEW HISTORY ---
        const userReviewRef = doc(db, "user_reviews", uid, "reviews", businessId);
        await setDoc(
            userReviewRef,
            {
                businessId,
                businessName: name ?? "",
                rating,
                text: trimmed,
                createdAt: serverTimestamp(),
            },
            { merge: true }
        );

        console.log("🔥 Review saved to BOTH databases:", {
            businessId,
            userId: uid,
        });

        return true;
    } catch (err) {
        console.error("Review save FAILED:", err);
        return false;
    }
}
