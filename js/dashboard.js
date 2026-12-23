import { auth, db } from "./firebase.js";

import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";


// Check user authentication and role

const requiredRole = document.body.dataset.requiredRole;
const requiredStatus = document.body.dataset.requiredStatus;

onAuthStateChanged(auth, async (user) => {
    if (user) {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        const userData = userDoc.data();
        const role = userData.role;
        const accountStatus = userData.accountStatus;
        const applicantName = userData.fullName;
        const employerName = userData.fullName;

        const nameElement = document.getElementById("applicant-name");
        const employerNameElement = document.getElementById("employer-name");

        if (nameElement && requiredRole === "applicant") {
            nameElement.textContent = applicantName;
        }

        if (employerNameElement && requiredRole === "employer") {
            employerNameElement.textContent = employerName;
        }

        if (requiredRole === "employer") {
            const verificationElement = document.getElementById(
                "employer-verification-status"
            );

            if (verificationElement) {
                if (accountStatus === "approved") {
                    verificationElement.textContent = "Verified";
                    verificationElement.className = "verified";
                } else {
                    verificationElement.textContent = "Not Verified";
                    verificationElement.className = "not-verified";
                }
            }
        }

        if (role !== requiredRole ||
            (requiredStatus && accountStatus !== requiredStatus)
        ) {
            window.location.href = "/html/login.html";
            return;
        }

    } else {
        window.location.href = "/html/login.html";
    }
});

// Handle logout

let logoutButton = document.getElementById("logout-btn");

if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
        try {
            await signOut(auth);
            window.location.href = "/html/index.html";
        } catch (error) {
            console.error("Error signing out:", error);
        }
    });
}





