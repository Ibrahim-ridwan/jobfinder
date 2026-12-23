import { db, auth } from "./firebase.js";
import { collection, getDocs, getDoc, doc, addDoc, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

let jobsContainer = document.getElementById("jobs-container");
let jobDetailsContainer = document.getElementById("job-details-container");
let searchInput = document.getElementById("search-input");
let jobFilter = document.getElementById("job-filter");
let locationFilter = document.getElementById("location-filter");
let jobCount = document.getElementById("job-count");
let resetButton = document.getElementById("reset-button");

let jobs = [];

// Fetch job 

async function fetchJobs() {
    try {
        const jobsRef = collection(db, "jobs");

        const querySnapshot = await getDocs(jobsRef);

        jobs = querySnapshot.docs.map(function (jobDoc) {
            return { id: jobDoc.id, ...jobDoc.data() };
        });

        // console.log("Retrieved jobs:", jobs);

        displayJobs(jobs);

    } catch (error) {
        console.error("Error fetching jobs:", error);
        jobsContainer.innerHTML = "<p>Unable to load jobs. Please try again later.</p>";
    }
}

// Job Display

function displayJobs(jobList) {
    jobsContainer.innerHTML = "";
    jobCount.textContent = `${jobList.length} jobs found`;

    if (jobList.length === 0) {
        jobsContainer.innerHTML = `
            <p class="no-results">No jobs found. Try another search.</p>
        `;
        return;
    }

    jobList.forEach(function (job) {

        const description = job.jobDescription || "No description provided.";

        const shortDescription = description.length > 150
            ? description.substring(0, 150) + "..."
            : description;

        // console.log(job.companyName, job.companyLogo);

        jobsContainer.innerHTML += `
            <div class="job-card">
                <h3>${job.jobTitle}</h3>
                <p class="job-type">－ ${job.jobType}</p>
                <br>
                <div class="company-info">
                    <img
                        src="${job.companyLogo || '/images/default-logo.png'}"
                        alt="${job.companyName} logo"
                        class="company-logo"
                    >
                    <p>${job.companyName}</p>
                </div>
                <p><span style="margin: 0 7px">𐤟</span> ${job.jobLocation}</p>
                <p><span style="margin: 0 7px">𐤟</span> ${job.salary || "Not specified"}</p>

                <p class="job-description">
                    ${shortDescription}
                </p>

                <p><strong>Status:</strong> ${job.status || "Not specified"}</p>
                <br>
                <button class="view-details" data-id="${job.id}">View Details</button>
            </div>
        `;
    });
}

if (jobsContainer) {
    fetchJobs();
}

if (jobDetailsContainer) {
    fetchJobDetails();
}

async function fetchJobDetails() {

    const urlParams = new URLSearchParams(window.location.search);

    const jobId = urlParams.get("id");
    const from = urlParams.get("from");

    const backToJobs = document.getElementById("back-to-jobs");

    if (backToJobs && from === "applicant-dashboard") {
        backToJobs.href = "applicant-dashboard.html";
    }

    try {
        if (!jobId) {
            jobDetailsContainer.innerHTML = "<p>No job selected.</p>";
            return;
        }

        const jobRef = doc(db, "jobs", jobId);
        const jobSnap = await getDoc(jobRef);

        if (!jobSnap.exists()) {
            jobDetailsContainer.innerHTML = "<p>Job not found.</p>";
            return;
        }

        const job = jobSnap.data();

        jobDetailsContainer.innerHTML = `
            <div class="job-details-card">

                <div class="job-details-header">
                    <h1>${job.jobTitle}</h1>

                    <div class="company-info">
                        <img
                            src="${job.companyLogo || '/images/default-logo.png'}"
                            alt="${job.companyName} logo"
                            class="company-logo"
                        >
                        <p class="company-name">${job.companyName}</p>
                    </div>

                    <span class="job-status ${job.status === "Open" ? "open" : "closed"}">
                        ${job.status}
                    </span>
                </div>

                <hr>

                <div class="job-information">
                    <div>
                        <strong>Location</strong>
                        <p>${job.jobLocation}</p>
                    </div>

                    <div>
                        <strong>Job Type</strong>
                        <p>${job.jobType}</p>
                    </div>

                    <div>
                        <strong>Salary</strong>
                        <p>${job.salary || "Not specified"}</p>
                    </div>
                </div>

                <hr>

                <div class="job-description">
                    <h3>Job Description</h3>
                    <p>${job.jobDescription || "No description provided."}</p>
                </div>

                <div class="job-details-actions">
                    ${job.status === "Open"
                ? `<button id="apply-job-btn">Apply Now</button>`
                : `<button disabled>Application Closed</button>`
            }
                </div>

            </div>
        `;

        const applyJobBtn = jobDetailsContainer.querySelector("#apply-job-btn");

        if (applyJobBtn) {
            applyJobBtn.addEventListener("click", async function () {
                const user = auth.currentUser;

                if (!user) {
                    window.location.href = `signup.html?jobId=${jobId}`;
                    return;
                }

                try {
                    // Get the applicant's information
                    const applicantDoc = await getDoc(doc(db, "users", user.uid));

                    if (!applicantDoc.exists()) {
                        alert("User account not found.");
                        return;
                    }

                    const applicantData = applicantDoc.data();

                    // Check user role
                    if (applicantData.role !== "applicant") {
                        alert("Only applicants can apply for jobs.");
                        return;
                    }

                    // Check for existing application
                    const existingApplication = query(
                        collection(db, "applications"),
                        where("applicantId", "==", user.uid),
                        where("jobId", "==", jobId)
                    );

                    const applicationSnapshot = await getDocs(existingApplication);

                    if (!applicationSnapshot.empty) {
                        alert("You have already applied for this job.");
                        return;
                    }

                    // Submit application
                    await addDoc(collection(db, "applications"), {
                        jobId: jobId,
                        jobTitle: job.jobTitle,
                        companyName: job.companyName,
                        applicantId: user.uid,
                        applicantName: applicantData.fullName,
                        applicantEmail: applicantData.email,
                        status: "Pending",
                        appliedAt: serverTimestamp()
                    });

                    alert("Your application has been submitted successfully!");

                    applyJobBtn.textContent = "Already Applied";
                    applyJobBtn.disabled = true;

                } catch (error) {
                    console.error("Error submitting application:", error);
                    alert("Unable to submit your application.");
                }
            });
        }

    } catch (error) {
        console.error("Error fetching job details:", error);
        jobDetailsContainer.innerHTML = "<p>Unable to load job details.</p>";
    }
}

if (jobsContainer) {
    jobsContainer.addEventListener("click", function (event) {
        if (event.target.classList.contains("view-details")) {
            let jobId = event.target.dataset.id;

            window.location.href = `job-details.html?id=${jobId}`;
        }
    });
}


// Function to filter jobs based on search input, job type, and location

function filterJobs() {
    let searchValue = searchInput.value.toLowerCase().trim();
    let selectedType = jobFilter.value;
    let selectedLocation = locationFilter.value;

    let filteredJobs = jobs.filter(function (job) {

        let matchesSearch =
            job.jobTitle.toLowerCase().includes(searchValue) ||
            job.companyName.toLowerCase().includes(searchValue);

        let matchesType = selectedType === "" || job.jobType.toLowerCase() === selectedType.toLowerCase();

        let matchesLocation =
            selectedLocation === "" ||
            (job.jobLocation || "").toLowerCase().includes(selectedLocation.toLowerCase());

        return matchesSearch && matchesType && matchesLocation;
    });

    displayJobs(filteredJobs);
}

// Event listeners for job search, filter and reset button

if (searchInput && jobFilter && locationFilter) {
    searchInput.addEventListener("input", filterJobs);
    jobFilter.addEventListener("change", filterJobs);
    locationFilter.addEventListener("change", filterJobs);
}
if (resetButton) {
    resetButton.addEventListener("click", function () {
        searchInput.value = "";
        jobFilter.value = "";
        locationFilter.value = "";
        displayJobs(jobs);
    });
}

onAuthStateChanged(auth, async function (user) {

    const navbar = document.querySelector(".navbar-nav");

    if (!navbar) return;

    if (!user) {
        return;
    }

    const userDoc = await getDoc(doc(db, "users", user.uid));

    if (!userDoc.exists()) return;

    const userData = userDoc.data();

    if (userData.role === "applicant") {

        navbar.innerHTML = `
            <li class="nav-item">
                <a class="nav-link active" href="../index.html">Home</a>
            </li>

            <li class="nav-item">
                <a class="nav-link" href="applicant-dashboard.html">Dashboard</a>
            </li>
            
            <li class="nav-item">
                <a class="nav-link" href="#jobs-section">Find Jobs</a>
            </li>

            <li class="nav-item">
                <button class="nav-link" id="logout-btn">Logout</button>
            </li>
        `;

    } else if (userData.role === "employer") {

        navbar.innerHTML = `
            <li class="nav-item">
                <a class="nav-link active" href="../index.html">Home</a>
            </li>

            <li class="nav-item">
                <a class="nav-link" href="employer-dashboard.html">Dashboard</a>
            </li>

            <li class="nav-item">
                <a class="nav-link" href="post-job.html">Post a Job</a>
            </li>

            <li class="nav-item">
                <button class="nav-link" id="logout-btn">Logout</button>
            </li>
        `;
    }

    const logoutBtn = document.getElementById("logout-btn");

    if (logoutBtn) {
        logoutBtn.addEventListener("click", async function () {
            await signOut(auth);
            window.location.href = "../index.html";
        });
    }
});