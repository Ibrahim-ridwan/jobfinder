// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore, doc, setDoc, serverTimestamp, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getAuth, createUserWithEmailAndPassword, updateProfile, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyCr-0fNbTVVUjQkWxmlMuDzBsIWZNNaUlE",
    authDomain: "mini-job-board-3bf79.firebaseapp.com",
    projectId: "mini-job-board-3bf79",
    storageBucket: "mini-job-board-3bf79.firebasestorage.app",
    messagingSenderId: "829337767509",
    appId: "1:829337767509:web:4a43c2e01b56b3d0e04edc",
    measurementId: "G-2H9RBW2CVT"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Authentication
export const auth = getAuth(app);

// Initialize Firestore
export const db = getFirestore(app);


