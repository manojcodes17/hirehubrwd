/**********************
  COMMON HELPERS
**********************/
function getJobs() {
  return JSON.parse(localStorage.getItem("jobs")) || [];
}
function saveJobs(jobs) {
  localStorage.setItem("jobs", JSON.stringify(jobs));
}
function getApps() {
  return JSON.parse(localStorage.getItem("applications")) || [];
}
function saveApps(apps) {
  localStorage.setItem("applications", JSON.stringify(apps));
}

/**********************
  LOGIN
**********************/
function loginSeeker() {
  const name = document.getElementById("seekerName").value;
  if (!name) return alert("Enter name");
  localStorage.setItem("seekerName", name);
  location.href = "dashboardseeker.html";
}

function loginRecruiter() {
  const name = document.getElementById("recruiterName").value;
  if (!name) return alert("Enter recruiter name");
  localStorage.setItem("recruiterName", name);
  location.href = "dashboardrec.html";
}

function universalLogin() {
  const role = document.getElementById("loginRole").value;
  if (role === "seeker") location.href = "loginseeker.html";
  if (role === "recruiter") location.href = "loginrec.html";
  if (role === "admin") location.href = "dashboardadmin.html";
}

function logout() {
  localStorage.removeItem("seekerName");
  localStorage.removeItem("recruiterName");
  location.href = "index.html";
}

/**********************
  RECRUITER
**********************/
function postJob() {
  const title = document.getElementById("jobTitle").value;
  const salary = Number(document.getElementById("jobSalary").value);

  if (!title || !salary) {
    alert("Fill all fields");
    return;
  }

  const jobs = getJobs();
  jobs.push({
    id: Date.now(),
    title,
    salary,
    recruiter: localStorage.getItem("recruiterName")
  });

  saveJobs(jobs);

  document.getElementById("jobTitle").value = "";
  document.getElementById("jobSalary").value = "";

  alert("Job posted successfully!");
  loadRecruiterDashboard();
}

function loadRecruiterDashboard() {
  const apps = getApps();
  const recruiter = localStorage.getItem("recruiterName");
  const container = document.getElementById("applicantsList");

  if (!container) return;

  container.innerHTML = "";

  const filteredApps = apps.filter(app => app.recruiter === recruiter);

  if (filteredApps.length === 0) {
    container.innerHTML = "<p>No applicants yet</p>";
    return;
  }

  filteredApps.forEach((app, index) => {
    container.innerHTML += `
      <div class="job-card">
        <strong>${app.seeker}</strong><br>
        Job: ${app.jobTitle}<br>
        Salary: ${app.salary} LPA<br>
        Status: <b>${app.status}</b><br><br>

        <button onclick="updateStatus(${index}, 'Reviewed')">Review</button>
        <button onclick="updateStatus(${index}, 'Accepted')">Accept</button>
        <button onclick="updateStatus(${index}, 'Rejected')">Reject</button>
      </div>
    `;
  });
}


function updateStatus(index, newStatus) {
  const apps = getApps();

  if (!apps[index]) return;

  apps[index].status = newStatus;
  saveApps(apps);

  // 🔁 Reload recruiter UI after update
  loadRecruiterDashboard();

  // 🔁 Reload admin analytics if open
  if (document.getElementById("jobChart")) {
    loadAdminDashboard();
  }
}


/**********************
  JOB SEEKER
**********************/
function loadSeekerDashboard() {
  const jobs = getJobs();
  const jobList = document.getElementById("jobList");
  if (!jobList) return;

  jobList.innerHTML = "";

  jobs.forEach(job => {
    jobList.innerHTML += `
      <div class="job-card">
        <h4>${job.title}</h4>
        <p>Salary: ${job.salary} LPA</p>
        <button onclick="applyJob(${job.id})">Apply</button>
      </div>
    `;
  });

  loadMyApplications();
}

function applyJob(jobId) {
  const jobs = getJobs();
  const job = jobs.find(j => j.id === jobId);
  if (!job) return;

  const apps = getApps();
  apps.push({
    jobId: job.id,
    jobTitle: job.title,
    salary: job.salary,
    recruiter: job.recruiter,
    seeker: localStorage.getItem("seekerName"),
    status: "Applied"
  });

  saveApps(apps);
  alert("Applied successfully!");
  loadMyApplications();
}

function loadMyApplications() {
  const list = document.getElementById("applicationsList");
  if (!list) return;

  const seeker = localStorage.getItem("seekerName");
  list.innerHTML = "";

  getApps()
    .filter(app => app.seeker === seeker)
    .forEach(app => {
      list.innerHTML += `<li>${app.jobTitle} — ${app.status}</li>`;
    });
}

/**********************
  ADMIN ANALYTICS
**********************/
let jobChart;

function loadAdminDashboard() {
  const jobs = getJobs();
  const apps = getApps();

  document.getElementById("totalJobs").innerText = jobs.length;
  document.getElementById("totalApplications").innerText = apps.length;

  const jobCount = {};
  const salaryMap = {};
  const statusCount = {
    Applied: 0,
    Reviewed: 0,
    Accepted: 0,
    Rejected: 0
  };

  apps.forEach(app => {
    jobCount[app.jobTitle] = (jobCount[app.jobTitle] || 0) + 1;
    salaryMap[app.jobTitle] = app.salary;
    statusCount[app.status]++;
  });

  // TOP JOB
  let topJob = "—";
  let maxApps = 0;
  for (let job in jobCount) {
    if (jobCount[job] > maxApps) {
      maxApps = jobCount[job];
      topJob = job;
    }
  }
  document.getElementById("topJob").innerText =
    topJob !== "—" ? `${topJob} (${maxApps})` : "—";

  // HIGHEST SALARY
  let highestSalary = 0;
  let highestJob = "—";
  apps.forEach(app => {
    if (app.salary > highestSalary) {
      highestSalary = app.salary;
      highestJob = app.jobTitle;
    }
  });
  document.getElementById("highestSalary").innerText =
    highestJob !== "—" ? `${highestJob} (${highestSalary} LPA)` : "—";

  document.getElementById("appliedCount").innerText = statusCount.Applied;
  document.getElementById("reviewedCount").innerText = statusCount.Reviewed;
  document.getElementById("acceptedCount").innerText = statusCount.Accepted;
  document.getElementById("rejectedCount").innerText = statusCount.Rejected;

  drawChart(jobCount, salaryMap);
}

function drawChart(jobCount, salaryMap) {
  const canvas = document.getElementById("jobChart");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (jobChart) jobChart.destroy();

  const labels = Object.keys(jobCount);
  const data = Object.values(jobCount);

  const colors = labels.map(job => {
    const sal = salaryMap[job] || 0;
    if (sal >= 50) return "#ef4444"; // High salary
    if (sal >= 30) return "#facc15"; // Medium
    return "#38bdf8";                // Low
  });

  jobChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label: "Applications per Job",
        data,
        backgroundColor: colors
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true }
      }
    }
  });
}

/**********************
  ADMIN MODAL
**********************/
function openAdminLogin() {
  document.getElementById("adminModal").classList.remove("hidden");
}
function closeAdminLogin() {
  document.getElementById("adminModal").classList.add("hidden");
}
function adminLogin() {
  if (adminName.value === "admin" && adminPassword.value === "admin123") {
    location.href = "dashboardadmin.html";
  } else {
    alert("Invalid admin credentials");
  }
}
