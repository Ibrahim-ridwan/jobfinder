import { db, auth } from "/js/firebase.js";
import { collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// Fetch and display the user's job applications

const applicationsContainer = document.getElementById("applications-container");

onAuthStateChanged(auth, async function (user) {

    if (!user) {
        window.location.href = "login.html";
        return;
    }

    try {

        const applicationsQuery = query(
            collection(db, "applications"),
            where("applicantId", "==", user.uid)
        );

        const querySnapshot = await getDocs(applicationsQuery);

        if (querySnapshot.empty) {
            applicationsContainer.innerHTML = "<p>You haven't applied for any jobs yet.</p>";
            return;
        }

        // console.log("My applications:", querySnapshot.docs.map(
        //     applicationDoc => applicationDoc.data()
        // ));

        applicationsContainer.innerHTML = "";

        querySnapshot.forEach(function (applicationDoc) {

            const application = applicationDoc.data();

            const applicationCard = document.createElement("div");

            applicationCard.classList.add("application-card");

            applicationCard.innerHTML = `
                <h3>${application.jobTitle}</h3>
                <p><strong>Company:</strong> ${application.companyName}</p>
                <p><strong>Date Applied:</strong> ${application.appliedAt
                    ? application.appliedAt.toDate().toLocaleDateString()
                    : "Date unavailable"
                }</p>

                <p><strong>Status:</strong> ${application.status}</p>
            `;

            applicationsContainer.appendChild(applicationCard);

        });

    } catch (error) {
        console.error("Error retrieving applications:", error);
        applicationsContainer.innerHTML =
            "<p>Unable to load your applications.</p>";
    }

});