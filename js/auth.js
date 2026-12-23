import { auth, db } from "./firebase.js";

import { doc, setDoc, serverTimestamp, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { createUserWithEmailAndPassword, updateProfile, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";


// Handle user signup

let signupForm = document.getElementById("signup-form");

if (signupForm) {
    signupForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        let name = document.getElementById("signup-name").value;
        let email = document.getElementById("signup-email").value;
        let password = document.getElementById("signup-password").value;
        let role = document.querySelector('input[name="role"]:checked').value;

        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);

            const user = userCredential.user;

            // Save the user's name in their Firebase profile
            await updateProfile(user, {
                displayName: name
            });

            // Save additional user information to Firestore
            await setDoc(doc(db, "users", user.uid), {
                fullName: name,
                email: user.email,
                role: role,
                accountStatus: role === "applicant" ? "active" : "pending",
                createdAt: serverTimestamp()
            });

            document.getElementById("auth-message").innerHTML = "<em>Account created successfully! Redirecting to login page...</em>";

            signupForm.reset();

            console.log("User created and profile updated:", user);

            // Redirect to login page after a short delay
            setTimeout(() => {
                window.location.href = "login.html";
            }, 2000);

        } catch (error) {
            if (error.message === "Firebase: Error (auth/email-already-in-use).") {
                document.getElementById("auth-message").innerHTML = "<em>Email already in use. Sign up with a different email.</em>";
            }
        }
    })
}

// Handle user login

let loginForm = document.getElementById("login-form");

if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        let email = document.getElementById("login-email").value;
        let password = document.getElementById("login-password").value;

        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            const userDoc = await getDoc(doc(db, "users", user.uid));
            const userData = userDoc.data();
            const role = userData.role;

            const authMessage = document.getElementById("auth-message");

            authMessage.textContent = "Login successful! Redirecting...";
            authMessage.className = "success";

            loginForm.reset();

            console.log("User logged in and profile updated:", user);

            // Redirect to appropriate dashboard after successful login

            if (role === "applicant" && userData.accountStatus === "active") {
                window.location.href = "applicant-dashboard.html";
            } else if (role === "employer" && userData.accountStatus === "pending") {
                window.location.href = "employer-pending.html";
            } else if (role === "employer" && userData.accountStatus === "approved") {
                window.location.href = "employer-dashboard.html";
            }

        } catch (error) {
            const authMessage = document.getElementById("auth-message");

            if (
                error.code === "auth/invalid-credential" ||
                error.code === "auth/wrong-password" ||
                error.code === "auth/user-not-found"
            ) {
                authMessage.textContent = "Incorrect email or password.";
                authMessage.className = "error";
            } else {
                authMessage.textContent = "Login failed. Please try again.";
                authMessage.className = "error";
                console.error("Login error:", error);
            }
        }
    })
}
