import { auth, db } from "./firebase.js";

import { collection, doc, addDoc, serverTimestamp, getDoc, getDocs, query, where, deleteDoc, updateDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";


// Post and Edit Mode Handling 

// Get the job form and check if we are in edit mode

const jobForm = document.getElementById("job-form");

const editJobId = new URLSearchParams(window.location.search).get("edit");

const formHeading = document.getElementById("form-heading");
const submitJobBtn = document.getElementById("submit-job-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");


// // Handle cancel edit button click

// if (cancelEditBtn) {
//     cancelEditBtn.addEventListener("click", () => {
//         window.location.href = "/html/employer-dashboard.html";
//     });
// }


// If in edit mode, fetch the job details and populate the form

if (jobForm && editJobId) {
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            window.location.href = "/html/login.html";
            return;
        }

        try {
            const jobRef = doc(db, "jobs", editJobId);
            const jobSnapshot = await getDoc(jobRef);

            if (!jobSnapshot.exists()) {
                throw new Error("Job not found");
                window.location.href = "/html/employer-dashboard.html";
                return;
            }

            const jobData = jobSnapshot.data();

            // Check if the logged-in user is the one who posted the job

            if (jobData.postedBy !== user.uid) {
                throw new Error("You are not authorized to edit this job");
                window.location.href = "/html/employer-dashboard.html";
                return;
            }

            formHeading.textContent = "Edit Job Vacancy";
            submitJobBtn.textContent = "Update Job";

            document.getElementById("job-title").value = jobData.jobTitle;
            document.getElementById("company-name").value = jobData.companyName;
            document.getElementById("job-location").value = jobData.jobLocation;
            document.getElementById("job-type").value = jobData.jobType;
            document.getElementById("job-description").value = jobData.jobDescription;
            document.getElementById("salary").value = jobData.salary || "";

        } catch (error) {
            console.error("Error fetching job for editing:", error);
            alert("Unable to load job details.");
        }
    });
}


// Post a new job

if (jobForm) {
    jobForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const user = auth.currentUser;

        if (!user) {
            document.getElementById("job-message").innerHTML = "<em>You must be logged in to post a job.</em>";
            return;
        }

        let jobTitle = document.getElementById("job-title").value.trim();
        let companyName = document.getElementById("company-name").value.trim();
        let companyLogo = document.getElementById("company-logo").value.trim();
        let jobLocation = document.getElementById("job-location").value.trim();
        let jobType = document.getElementById("job-type").value;
        let jobDescription = document.getElementById("job-description").value.trim();
        let salary = document.getElementById("salary").value.trim();

        let jobMessage = document.getElementById("job-message");

        const jobData = {
            jobTitle: jobTitle,
            companyName: companyName,
            companyLogo: companyLogo || null,
            jobLocation: jobLocation,
            jobType: jobType,
            jobDescription: jobDescription,
            salary: salary || null
        };

        try {
            const userDoc = await getDoc(doc(db, "users", user.uid));

            if (!userDoc.exists()) {
                throw new Error("User profile not found");
            }

            const userData = userDoc.data();

            if (userData.role !== "employer") {
                jobMessage.textContent = "Only employers can post jobs.";
                return;
            }

            if (editJobId) {
                // Update existing job
                await updateDoc(doc(db, "jobs", editJobId), {
                    ...jobData,
                    employerStatus: userData.accountStatus,
                    updatedAt: serverTimestamp()
                });

                jobMessage.textContent = "Job updated successfully!";
                jobForm.reset();
                window.location.href = "/html/employer-dashboard.html";
                return;

            } else {
                // Create new job
                await addDoc(collection(db, "jobs"), {
                    ...jobData,
                    postedBy: user.uid,
                    employerStatus: userData.accountStatus,
                    status: "Open",
                    createdAt: serverTimestamp()
                });

                jobMessage.textContent = "Job posted successfully!";
                jobForm.reset();
                window.location.href = "/html/employer-dashboard.html";
            }

        } catch (error) {
            jobMessage.textContent = error.message;
        }
    });
}

// Display jobs posted by the logged-in employer

const employerJobsContainer = document.getElementById("employer-jobs-container");

if (employerJobsContainer) {
    auth.onAuthStateChanged(async (user) => {
        if (!user) {
            window.location.href = "/html/login.html";
            return;
        }

        try {
            const jobsQuery = query(collection(db, "jobs"), where("postedBy", "==", user.uid));

            const querySnapshot = await getDocs(jobsQuery);

            // Get the employer's current account status once
            const employerDoc = await getDoc(doc(db, "users", user.uid));

            if (!employerDoc.exists()) {
                throw new Error("Employer profile not found.");
            }

            const employerStatus = employerDoc.data().accountStatus;

            if (querySnapshot.empty) {
                employerJobsContainer.innerHTML = "<p>No jobs posted yet.</p>";
                return;
            }

            employerJobsContainer.innerHTML = "";

            querySnapshot.forEach((jobDoc) => {
                const jobData = jobDoc.data();

                const jobCard = document.createElement("div");
                jobCard.classList.add("job-card");

                jobCard.innerHTML = `
                    <h2>${jobData.jobTitle}</h2>
                    <p><strong>Location:</strong> ${jobData.jobLocation}</p>
                    <p><strong>Type:</strong> ${jobData.jobType}</p>
                    <p><strong>Description:</strong> ${jobData.jobDescription}</p>
                    <p><strong>Salary:</strong> ${jobData.salary || "Not specified"}</p>
                    <p><strong>Status:</strong> ${jobData.status}</p>
                    <p><strong>Employer Status:</strong> ${employerStatus}</p>

                    <button class="view-applications-btn">View Applications</button>
                    <button class="edit-job-btn">Edit Job</button>
                    <button class="delete-job-btn">Delete Job</button>
                `;

                employerJobsContainer.appendChild(jobCard);

                // Add event listeners for delete buttons
                const deleteButtons = jobCard.querySelector(".delete-job-btn");

                deleteButtons.addEventListener("click", async () => {

                    const confirmDelete = confirm("Are you sure you want to delete this job?");
                    if (!confirmDelete) {
                        return;
                    }

                    try {
                        await deleteDoc(doc(db, "jobs", jobDoc.id));
                        jobCard.remove();
                        alert("Job deleted successfully.");

                    } catch (error) {
                        console.error("Error deleting job:", error);
                        alert("Failed to delete job. Please try again.");
                    }
                });

                // Add event listeners for edit buttons
                const editButton = jobCard.querySelector(".edit-job-btn");

                editButton.addEventListener("click", function () {
                    window.location.href = `post-job.html?edit=${jobDoc.id}`;
                });

                // Add event listeners for view applications buttons
                const viewApplicationsButton = jobCard.querySelector(".view-applications-btn");

                viewApplicationsButton.addEventListener("click", function () {
                    window.location.href = `view-applications.html?jobId=${jobDoc.id}`;
                });

            });

        } catch (error) {
            console.error("Error fetching employer jobs:", error);
        }
    });
}