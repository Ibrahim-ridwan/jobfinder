import { db, auth } from "/js/firebase.js";

import { collection, getDoc, getDocs, doc, query, where, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const applicationsContainer = document.getElementById(
    "job-applications-container",
);


const jobId = new URLSearchParams(window.location.search).get("jobId");

onAuthStateChanged(auth, async function (user) {
    if (!user) {
        window.location.href = "login.html";
        return;
    }

    try {
        let jobIds = [];

        // If a specific Job ID is provided
        if (jobId) {
            const jobSnapshot = await getDoc(doc(db, "jobs", jobId));

            if (!jobSnapshot.exists()) {
                applicationsContainer.textContent = "Job not found.";
                return;
            }

            const jobData = jobSnapshot.data();

            if (jobData.postedBy !== user.uid) {
                applicationsContainer.textContent =
                    "You are not authorized to view these applications.";
                return;
            }

            jobIds.push(jobId);

        } else {
            // Retrieve all jobs posted by this employer
            const jobsQuery = query(
                collection(db, "jobs"),
                where("postedBy", "==", user.uid)
            );

            const jobsSnapshot = await getDocs(jobsQuery);

            jobIds = jobsSnapshot.docs.map(jobDoc => jobDoc.id);
        }

        if (jobIds.length === 0) {
            applicationsContainer.innerHTML =
                "<p>You haven't posted any jobs yet.</p>";
            return;
        }

        // Retrieve applications for the selected job(s)
        const applicationQueries = jobIds.map(id =>
            getDocs(
                query(
                    collection(db, "applications"),
                    where("jobId", "==", id)
                )
            )
        );

        const applicationSnapshots = await Promise.all(applicationQueries);

        const applications = applicationSnapshots.flatMap(snapshot =>
            snapshot.docs.map(applicationDoc => ({
                id: applicationDoc.id,
                data: applicationDoc.data()
            }))
        );

        // Calculate application statistics
        const totalApplications = applications.length;

        const pendingApplications = applications.filter(
            app => app.data.status === "Pending"
        ).length;

        const shortlistedApplications = applications.filter(
            app => app.data.status === "Shortlisted"
        ).length;

        const rejectedApplications = applications.filter(
            app => app.data.status === "Rejected"
        ).length;

        // Display statistics
        document.getElementById("total-applications").textContent = totalApplications;

        document.getElementById("pending-applications").textContent = pendingApplications;

        document.getElementById("shortlisted-applications").textContent = shortlistedApplications;

        document.getElementById("rejected-applications").textContent = rejectedApplications;

        // Check if there are applications
        if (applications.length === 0) {
            applicationsContainer.innerHTML =
                "<p>No applications received yet.</p>";
            return;
        }

        applicationsContainer.innerHTML = "";

        applications.forEach(({ id, data: application }) => {

            const applicationCard = document.createElement("div");

            applicationCard.classList.add("application-card");

            applicationCard.innerHTML = `
                <h3>${application.applicantName}</h3>
                <p>Email: ${application.applicantEmail}</p>
                <p>Applied for: ${application.jobTitle}</p>

                <label>Application Status:</label>

                <select class="application-status">
                    <option value="Pending">Pending</option>
                    <option value="Reviewed">Reviewed</option>
                    <option value="Shortlisted">Shortlisted</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Accepted">Accepted</option>
                </select>

                <p>Date Applied: ${application.appliedAt
                    ? application.appliedAt.toDate().toLocaleDateString()
                    : "Date unavailable"
                }</p>
            `;

            const statusSelect = applicationCard.querySelector(
                ".application-status"
            );

            statusSelect.value = application.status;

            statusSelect.addEventListener("change", async function () {

                const previousStatus = application.status;
                const newStatus = statusSelect.value;

                try {
                    await updateDoc(
                        doc(db, "applications", id),
                        {
                            status: newStatus,
                            updatedAt: serverTimestamp()
                        }
                    );

                    application.status = newStatus;

                    console.log("Application status updated successfully!");

                } catch (error) {
                    console.error("Error updating application status:", error);
                    alert("Unable to update application status.");

                    statusSelect.value = previousStatus;
                }

            });

            applicationsContainer.appendChild(applicationCard);
        });

    } catch (error) {
        console.error("Error retrieving job applications:", error);
        applicationsContainer.innerHTML =
            "<p>Unable to load applications.</p>";
    }
});
