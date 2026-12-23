import { db, auth } from "/js/firebase.js";
import { collection, getDocs, getDoc, doc, query, where, addDoc, serverTimestamp, deleteDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// Fetch and display jobs for applicants

let jobListing = document.getElementById("job-listings");
const searchInput = document.getElementById("job-search");
const jobTypeFilter = document.getElementById("job-type-filter");
const locationFilter = document.getElementById("location-filter");
const sortSelect = document.getElementById("job-sort");
const clearFiltersButton = document.getElementById("clear-filters");
const resultsCount = document.getElementById("results-count");

let savedJobIds = [];   // Store saved job IDs for the current user
let appliedJobIds = []; // Store applied job IDs for the current user
let allJobs = [];   // Store all jobs for filtering and sorting

// Job Listing Functionality

// Fetch jobs from Firestore

async function fetchJobs() {
    try {
        const jobsQuery = query(collection(db, "jobs"), where("status", "==", "Open"));

        const querySnapshot = await getDocs(jobsQuery);


        allJobs = querySnapshot.docs.map(function (jobDoc) {
            return { id: jobDoc.id, ...jobDoc.data() };
        });

        const user = auth.currentUser;

        // Applications

        const applicationsQuery = query(
            collection(db, "applications"),
            where("applicantId", "==", user.uid)
        );

        const applicationsSnapshot = await getDocs(applicationsQuery);

        appliedJobIds = applicationsSnapshot.docs.map(
            applicationDoc => applicationDoc.data().jobId
        );

        // Saved Jobs

        const savedJobsQuery = query(
            collection(db, "savedJobs"),
            where("applicantId", "==", user.uid)
        );

        const savedJobsSnapshot = await getDocs(savedJobsQuery);

        savedJobIds = savedJobsSnapshot.docs.map(function (savedJobDoc) {
            return savedJobDoc.data().jobId;
        });

        // Get employer verification status for each job
        for (const job of allJobs) {
            const employerDoc = await getDoc(doc(db, "users", job.postedBy));
            const employerData = employerDoc.data();

            job.employerStatus = employerData?.accountStatus || "pending";
        }

        // Display all 6jobs
        filterAndDisplayJobs();

    } catch (error) {
        console.error("Error fetching jobs:", error);
        jobListing.innerHTML = "<p>Unable to load jobs.</p>";
    }
}

// Job card display

async function displayJobs(jobs) {
    jobListing.innerHTML = "";

    resultsCount.textContent = `${jobs.length} jobs found`;

    if (jobs.length === 0) {
        jobListing.innerHTML = "<p>No jobs match your search.</p>";
        return;
    }

    for (const jobData of jobs) {

        const jobCard = document.createElement("div");
        jobCard.classList.add("job-card");

        jobCard.innerHTML = `
            <h2>${jobData.jobTitle}</h2>
            <div class="company-info">
                <img
                    src="${jobData.companyLogo || '../images/default-logo.png'}"
                    alt="${jobData.companyName} logo"
                    class="company-logo"
                >
                <p><strong>${jobData.companyName}</strong></p>
            </div>
            <p><strong>Location:</strong> ${jobData.jobLocation}</p>
            <p><strong>Type:</strong> ${jobData.jobType}</p>
            <p><strong>Salary:</strong> ${jobData.salary || "Not specified"}</p>
            <p class="job-description"><strong>Description:</strong>
                ${(jobData.jobDescription || "").length > 150
                ? jobData.jobDescription.substring(0, 150) + "..."
                : jobData.jobDescription || "No description provided."}
            </p>
            <a href="job-details.html?id=${jobData.id}&from=applicant-dashboard" class="read-more">Read More →</a>
            <button class="apply-btn">Apply Now</button>
            <strong>${jobData.employerStatus === "approved" ? "✓ Verified" : "⚠ Not Verified"}</strong>
            <button class="save-job-btn" title="Save to favourites">♡</button>
        `;

        jobListing.appendChild(jobCard);

        // Handle Apply Now button
        const applyBtn = jobCard.querySelector(".apply-btn");

        if (appliedJobIds.includes(jobData.id)) {
            applyBtn.textContent = "Already Applied";
            applyBtn.disabled = true;
            applyBtn.style.backgroundColor = "#ccc";
        } else {
            applyBtn.addEventListener("click", async function () {
                const user = auth.currentUser;

                try {
                    const applicantDoc = await getDoc(doc(db, "users", user.uid));
                    const applicantData = applicantDoc.data();

                    const existingApplication = query(
                        collection(db, "applications"),
                        where("applicantId", "==", user.uid),
                        where("jobId", "==", jobData.id)
                    );

                    const applicationSnapshot = await getDocs(existingApplication);

                    if (!applicationSnapshot.empty) {
                        alert("You have already applied for this job.");
                        return;
                    }

                    await addDoc(collection(db, "applications"), {
                        jobId: jobData.id,
                        jobTitle: jobData.jobTitle,
                        companyName: jobData.companyName,
                        companyLogo: jobData.companyLogo,
                        applicantId: user.uid,
                        applicantName: applicantData.fullName,
                        applicantEmail: applicantData.email,
                        status: "Pending",
                        appliedAt: serverTimestamp()
                    });

                    appliedJobIds.push(jobData.id);

                    applyBtn.textContent = "Already Applied";
                    applyBtn.disabled = true;
                    applyBtn.style.backgroundColor = "#ccc";

                    alert("Your application has been submitted successfully!");

                } catch (error) {
                    console.error("Error submitting application:", error);
                    alert("Unable to submit your application.");
                }
            });
        }

        // Handle Save Job button

        const saveJobButton = jobCard.querySelector(".save-job-btn");

        if (savedJobIds.includes(jobData.id)) {
            saveJobButton.textContent = "♥";
        } else {
            saveJobButton.textContent = "♡";
        }

        saveJobButton.addEventListener("click", async function () {
            const user = auth.currentUser;

            try {
                const savedJobQuery = query(
                    collection(db, "savedJobs"),
                    where("applicantId", "==", user.uid),
                    where("jobId", "==", jobData.id)
                );

                const savedJobSnapshot = await getDocs(savedJobQuery);

                if (!savedJobSnapshot.empty) {
                    // Remove saved job
                    const savedJobDoc = savedJobSnapshot.docs[0];

                    await deleteDoc(doc(db, "savedJobs", savedJobDoc.id));

                    savedJobIds = savedJobIds.filter(
                        id => id !== jobData.id
                    );

                    saveJobButton.textContent = "♡";

                } else {
                    // Save job
                    await addDoc(collection(db, "savedJobs"), {
                        applicantId: user.uid,
                        jobId: jobData.id,
                        jobTitle: jobData.jobTitle,
                        companyName: jobData.companyName,
                        companyLogo: jobData.companyLogo || null,
                        jobLocation: jobData.jobLocation,
                        jobType: jobData.jobType,
                        salary: jobData.salary || "",
                        savedAt: serverTimestamp()
                    });

                    savedJobIds.push(jobData.id);

                    saveJobButton.textContent = "♥";
                }

            } catch (error) {
                console.error("Error updating saved job:", error);
                alert("Unable to update favourites.");
            }
        });
    }
}

// fetchJobs();

//Job Filter

function filterAndDisplayJobs() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const selectedJobType = jobTypeFilter.value.toLowerCase();
    const selectedLocation = locationFilter.value.trim().toLowerCase();

    let filteredJobs = allJobs.filter(function (job) {

        // Search by job title, company or location
        const matchesSearch =
            (job.jobTitle || "").toLowerCase().includes(searchTerm) ||
            (job.companyName || "").toLowerCase().includes(searchTerm) ||
            (job.jobLocation || "").toLowerCase().includes(searchTerm);

        // Filter by job type
        const matchesJobType =
            selectedJobType === "" ||
            (job.jobType || "").toLowerCase() === selectedJobType;

        // Filter by location
        const matchesLocation =
            selectedLocation === "" ||
            (job.jobLocation || "").toLowerCase().includes(selectedLocation);

        return matchesSearch && matchesJobType && matchesLocation;
    });

    // Sort jobs
    if (sortSelect.value === "oldest") {
        filteredJobs.sort((a, b) =>
            (a.createdAt?.toMillis() || 0) -
            (b.createdAt?.toMillis() || 0)
        );
    } else {
        filteredJobs.sort((a, b) =>
            (b.createdAt?.toMillis() || 0) -
            (a.createdAt?.toMillis() || 0)
        );
    }

    displayJobs(filteredJobs);
}

// Search by job title, company or location

// Check whether search controls exist on this page
if (searchInput && jobTypeFilter && locationFilter && sortSelect && clearFiltersButton) {

    // Search
    searchInput.addEventListener("input", filterAndDisplayJobs);

    // Filter by job type
    jobTypeFilter.addEventListener("change", filterAndDisplayJobs);

    // Filter by location
    locationFilter.addEventListener("input", filterAndDisplayJobs);

    // Sort jobs
    sortSelect.addEventListener("change", filterAndDisplayJobs);

    // Clear all filters
    clearFiltersButton.addEventListener("click", function () {
        searchInput.value = "";
        jobTypeFilter.value = "";
        locationFilter.value = "";
        sortSelect.value = "newest";

        filterAndDisplayJobs();
    });
}


// Bookmark job opportunities

async function fetchSavedJobs() {

    const user = auth.currentUser;

    const savedJobsContainer = document.getElementById(
        "saved-jobs-container"
    );

    try {
        const savedJobsQuery = query(
            collection(db, "savedJobs"),
            where("applicantId", "==", user.uid)
        );

        const savedJobsSnapshot = await getDocs(savedJobsQuery);

        savedJobsContainer.innerHTML = "";

        if (savedJobsSnapshot.empty) {
            savedJobsContainer.innerHTML =
                "<p>You haven't saved any jobs yet.</p>";
            return;
        }

        for (const savedJobDoc of savedJobsSnapshot.docs) {

            const savedJob = savedJobDoc.data();

            const jobCard = document.createElement("div");
            jobCard.classList.add("job-card");

            jobCard.innerHTML = `
                <h2>${savedJob.jobTitle}</h2>
                <div class="company-info">
                    <img
                        src="${savedJob.companyLogo || '../images/default-logo.png'}"
                        alt="${savedJob.companyName} logo"
                        class="company-logo"
                    >
                    <p><strong>${savedJob.companyName}</strong></p>
                </div>
                <p><strong>Location:</strong> ${savedJob.jobLocation}</p>
                <p><strong>Type:</strong> ${savedJob.jobType}</p>
                <p><strong>Salary:</strong> ${savedJob.salary || "Not specified"}</p>

                <button class="remove-saved-job-btn">♥</button>
                <button class="apply-saved-job-btn">Apply Now</button>
            `;

            savedJobsContainer.appendChild(jobCard);

            // Handle the remove saved job button click event

            const removeButton = jobCard.querySelector(".remove-saved-job-btn");

            removeButton.addEventListener("click", async function () {
                try {
                    await deleteDoc(doc(db, "savedJobs", savedJobDoc.id));
                    jobCard.remove();
                    console.log("Job removed from favourites.");

                } catch (error) {
                    console.error("Error removing saved job:", error);
                    alert("Unable to remove saved job.");
                }
            });

            // Handle the apply button click event
            const applyButton = jobCard.querySelector(".apply-saved-job-btn");

            const existingApplicationQuery = query(
                collection(db, "applications"),
                where("applicantId", "==", user.uid),
                where("jobId", "==", savedJob.jobId)
            );

            const existingApplicationSnapshot = await getDocs(
                existingApplicationQuery
            );

            if (!existingApplicationSnapshot.empty) {
                applyButton.textContent = "Already Applied";
                applyButton.disabled = true;
                applyButton.style.backgroundColor = "#ccc";
            }

            applyButton.addEventListener("click", async function () {

                const user = auth.currentUser;

                try {
                    // Check whether the applicant has already applied
                    const existingApplicationQuery = query(
                        collection(db, "applications"),
                        where("applicantId", "==", user.uid),
                        where("jobId", "==", savedJob.jobId)
                    );

                    const existingApplicationSnapshot = await getDocs(
                        existingApplicationQuery
                    );

                    if (!existingApplicationSnapshot.empty) {
                        alert("You have already applied for this job.");
                        return;
                    }

                    // Retrieve applicant information
                    const applicantDoc = await getDoc(
                        doc(db, "users", user.uid)
                    );

                    const applicantData = applicantDoc.data();

                    // Submit application
                    await addDoc(collection(db, "applications"), {
                        jobId: savedJob.jobId,
                        jobTitle: savedJob.jobTitle,
                        companyName: savedJob.companyName,

                        applicantId: user.uid,
                        applicantName: applicantData.fullName,
                        applicantEmail: applicantData.email,

                        status: "Pending",
                        appliedAt: serverTimestamp()
                    });

                    alert("Your application has been submitted successfully!");

                } catch (error) {
                    console.error("Error submitting application:", error);
                    alert("Unable to submit your application.");
                }
            });

        }

    } catch (error) {
        console.error("Error retrieving saved jobs:", error);
        savedJobsContainer.innerHTML = "<p>Unable to load saved jobs.</p>";
    }
}

//Dashboards: Applicants & Employers

async function loadDashboardStats(user) {
    try {
        // Count available jobs
        const jobsQuery = query(
            collection(db, "jobs"),
            where("status", "==", "Open")
        );

        // Count applicant's applications
        const applicationsQuery = query(
            collection(db, "applications"),
            where("applicantId", "==", user.uid)
        );

        // Count applicant's saved jobs
        const savedJobsQuery = query(
            collection(db, "savedJobs"),
            where("applicantId", "==", user.uid)
        );

        const [jobsSnapshot, applicationsSnapshot, savedJobsSnapshot] =
            await Promise.all([
                getDocs(jobsQuery),
                getDocs(applicationsQuery),
                getDocs(savedJobsQuery)
            ]);

        document.getElementById("available-jobs-count").textContent =
            jobsSnapshot.size;

        document.getElementById("my-applications-count").textContent =
            applicationsSnapshot.size;

        document.getElementById("saved-jobs-count").textContent =
            savedJobsSnapshot.size;

    } catch (error) {
        console.error("Error loading dashboard statistics:", error);
    }
}

async function loadEmployerStats(user) {
    try {
        // Get jobs posted by this employer
        const jobsQuery = query(
            collection(db, "jobs"),
            where("postedBy", "==", user.uid)
        );

        const jobsSnapshot = await getDocs(jobsQuery);

        const jobIds = jobsSnapshot.docs.map(doc => doc.id);

        // Count total jobs
        document.getElementById("jobs-posted-count").textContent =
            jobsSnapshot.size;

        // Count open jobs
        const openJobs = jobsSnapshot.docs.filter(
            jobDoc => jobDoc.data().status === "Open"
        );

        document.getElementById("open-jobs-count").textContent =
            openJobs.length;

        // If employer has no jobs, stop here
        if (jobIds.length === 0) {
            document.getElementById("applications-received-count").textContent = 0;
            document.getElementById("pending-reviews-count").textContent = 0;
            return;
        }

        // Get applications for the employer's jobs
        const applicationsQuery = query(
            collection(db, "applications"),
            where("jobId", "in", jobIds)
        );

        const applicationsSnapshot = await getDocs(applicationsQuery);

        // Count all applications
        document.getElementById("applications-received-count").textContent =
            applicationsSnapshot.size;

        // Count pending reviews
        const pendingReviews = applicationsSnapshot.docs.filter(
            applicationDoc => applicationDoc.data().status === "Pending"
        );

        document.getElementById("pending-reviews-count").textContent =
            pendingReviews.length;

    } catch (error) {
        console.error("Error loading employer statistics:", error);
    }
}


onAuthStateChanged(auth, function (user) {

    if (!user) {
        window.location.href = "login.html";
        return;
    }

    if (document.getElementById("job-listings")) {
        // Fetch and display jobs for applicants
        fetchJobs();
    }

    if (document.getElementById("saved-jobs-container")) {
        // Fetch and display saved jobs for applicants
        fetchSavedJobs();
    }

    // Applicant dashboard
    if (document.getElementById("available-jobs-count")) {
        loadDashboardStats(user);
    }

    // Employer dashboard
    if (document.getElementById("jobs-posted-count")) {
        loadEmployerStats(user);
    }

});