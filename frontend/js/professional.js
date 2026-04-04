// 1. Check Login Status
const userId = sessionStorage.getItem("quickFixProId");
if (!userId) {
    window.location.href = "index.html";
}

// 2. Load Data on Page Load
window.onload = async function() {
    await loadUserProfile();
    await loadSkillGraphStats(userId); // <-- SKILLGRAPH: Load XP and animate bar
    await loadOpenJobs();
    await loadMyActiveJobs();
};

// --- Profile & Logout ---
async function loadUserProfile() {
    try {
        const response = await fetch(`http://127.0.0.1:8000/auth/user/${userId}`);
        const user = await response.json();
        document.getElementById('welcomeName').innerText = `Welcome, ${user.name}`;
        document.getElementById('welcomeEmail').innerText = user.email;
        
        // --- NEW: Set the avatar to their first initial! ---
        const avatarEl = document.getElementById('profileAvatar');
        if (avatarEl && user.name) {
            avatarEl.innerText = user.name.charAt(0).toUpperCase();
        }
    } catch (error) {
        console.error("Failed to load profile", error);
    }
}

document.getElementById('logoutBtn').addEventListener('click', () => {
    sessionStorage.removeItem("quickFixProId");
    window.location.href = "index.html";
});

// --- SKILLGRAPH UPSKILLING ENGINE LOGIC ---
async function loadSkillGraphStats(professionalId) {
    try {
        // Fetch the user's profile data which now includes 'xp' and 'level'
        const response = await fetch(`http://127.0.0.1:8000/auth/user/${professionalId}`); 
        if (!response.ok) return;

        const proData = await response.json();
        const totalXP = proData.xp || 0;
        const currentLevel = proData.level || 1;

        // The Math: Every 250 XP is a level.
        const xpForCurrentLevel = (currentLevel - 1) * 250;
        const xpTowardsNextLevel = totalXP - xpForCurrentLevel;
        const progressPercentage = (xpTowardsNextLevel / 250) * 100;

        // Dynamic Titles based on Level
        let title = "Novice";
        if (currentLevel === 2) title = "Apprentice";
        if (currentLevel === 3) title = "Journeyman";
        if (currentLevel === 4) title = "Expert";
        if (currentLevel >= 5) title = "Master";

        // Update the HTML Elements (Safeguarded in case the HTML isn't saved yet)
        const titleEl = document.getElementById("pro-title");
        const xpTextEl = document.getElementById("pro-xp-text");
        const xpNeededEl = document.getElementById("pro-xp-needed");
        const progressFillEl = document.getElementById("pro-progress-fill");

        if(titleEl) titleEl.innerText = `⭐ Level ${currentLevel}: ${title}`;
        if(xpTextEl) xpTextEl.innerText = `${totalXP} XP`;
        if(xpNeededEl) xpNeededEl.innerText = `${250 - xpTowardsNextLevel} XP to Level ${currentLevel + 1}`;
        
        // Animate the progress bar fill!
        if(progressFillEl) progressFillEl.style.width = `${progressPercentage}%`;

    } catch (error) {
        console.error("Error loading SkillGraph data:", error);
    }
}

// --- Left Panel: The Job Market (Open Jobs Only) ---
async function loadOpenJobs() {
    const container = document.getElementById('jobList');
    container.innerHTML = '<p>Loading available jobs...</p>';

    try {
        const response = await fetch('http://127.0.0.1:8000/jobs/');
        const allJobs = await response.json();

        // Only keep jobs where status is 'open'
        const openJobs = allJobs.filter(job => job.status === 'open').reverse();

        if (openJobs.length === 0) {
            container.innerHTML = '<p style="color: var(--text-muted);">No open jobs available right now.</p>';
            return;
        }

        container.innerHTML = ''; // Clear loading text

        openJobs.forEach(job => {
            const card = document.createElement('div');
            card.className = 'job-card';
            
            // Notice the location is protected here!
            card.innerHTML = `
                <div class="job-title">${job.title} <span class="status-badge status-open">Open</span></div>
                <div class="job-meta">Category: ${job.category} | 🔒 Location protected until accepted</div>
                <div style="font-size: 14px; margin-bottom: 10px;">${job.description}</div>
                
                <div class="bid-input-group">
                    <input type="number" id="bid-amount-${job.id}" placeholder="Your Offer ($)" step="0.01">
                    <button onclick="placeBid(${job.id})">Send Offer</button>
                </div>
                <div id="bid-msg-${job.id}" style="font-size: 13px; margin-top: 8px; font-weight: bold;"></div>
            `;
            container.appendChild(card);
        });

    } catch (error) {
        container.innerHTML = '<p style="color: red;">Failed to load the job market.</p>';
    }
}

// Inline Bid Submission
async function placeBid(jobId) {
    const amountInput = document.getElementById(`bid-amount-${jobId}`);
    const msgDiv = document.getElementById(`bid-msg-${jobId}`);
    const amount = parseFloat(amountInput.value);

    if (!amount || amount <= 0) {
        msgDiv.innerText = "Please enter a valid amount.";
        msgDiv.style.color = "red";
        return;
    }

    msgDiv.innerText = "Submitting offer...";
    msgDiv.style.color = "var(--primary)";

    try {
        const response = await fetch('http://127.0.0.1:8000/bids/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                job_id: jobId,
                professional_id: parseInt(userId), // Uses sessionStorage!
                amount: amount
            })
        });

        if (response.ok) {
            msgDiv.innerText = "Offer sent successfully!";
            msgDiv.style.color = "green";
            amountInput.value = ''; // Clear the box
        } else {
            const data = await response.json();
            msgDiv.innerText = `Error: ${data.detail}`;
            msgDiv.style.color = "red";
        }
    } catch (error) {
        msgDiv.innerText = "Failed to connect to server.";
        msgDiv.style.color = "red";
    }
}

// --- Right Panel: My Active Jobs ---
// --- Right Panel: My Active Jobs ---
async function loadMyActiveJobs() {
    const container = document.getElementById('myActiveJobs');
    container.innerHTML = '<p>Loading your assigned work...</p>';

    try {
        const response = await fetch(`http://127.0.0.1:8000/jobs/professional/${userId}`);
        const myJobs = await response.json();

        if (myJobs.length === 0) {
            container.innerHTML = '<p style="color: var(--text-muted);">You have no active jobs assigned to you yet.</p>';
            return;
        }

        container.innerHTML = ''; // Clear loading text

        for (const job of myJobs) {
            const card = document.createElement('div');
            card.className = 'job-card';
            
            // --- NEW: DYNAMIC STATUS & STYLING ---
            let statusBg = "#D1FAE5";
            let statusColor = "#059669";
            let statusText = "In Progress";
            card.style.borderColor = "var(--success)"; // Green border for active

            if (job.status === 'completed') {
                statusBg = "#F1F5F9"; // Gray out the badge
                statusColor = "#64748B";
                statusText = "Completed ✅";
                card.style.borderColor = "#CBD5E1"; // Gray border for finished jobs
                card.style.opacity = "0.8"; // Slightly fade completed jobs
            }

            // Fetch the customer's contact info for this specific job
            let customerHtml = '<div style="font-size: 12px; color: gray;">Loading customer info...</div>';
            try {
                const custRes = await fetch(`http://127.0.0.1:8000/auth/user/${job.customer_id}`);
                if (custRes.ok) {
                    const cust = await custRes.json();
                    customerHtml = `
                        <div class="customer-card">
                            <div style="font-weight: bold; font-size: 14px;">Customer: ${cust.name}</div>
                            <div style="font-size: 13px; color: var(--text-muted); margin-top: 3px;">Contact: ${cust.email}</div>
                        </div>
                    `;
                }
            } catch(e) { console.error("Could not load customer info"); }

            // --- NEW: SHOW THE CUSTOMER'S REVIEW IF COMPLETED ---
            let reviewHtml = "";
            if (job.status === 'completed' && job.rating) {
                let stars = '⭐'.repeat(job.rating);
                reviewHtml = `
                    <div style="margin-top: 15px; padding: 12px; background: #FFFBEB; border-radius: 6px; border-left: 3px solid #F59E0B;">
                        <div style="font-size: 14px; margin-bottom: 4px;">${stars}</div>
                        <div style="font-size: 13px; color: #475569; font-style: italic;">"${job.review}"</div>
                    </div>
                `;
            }

            // Render the card
            card.innerHTML = `
                <div class="job-title" style="display: flex; justify-content: space-between;">
                    ${job.title} 
                    <span class="status-badge" style="background: ${statusBg}; color: ${statusColor};">${statusText}</span>
                </div>
                <div class="job-meta">Category: ${job.category}</div>
                <div style="font-size: 14px; margin-bottom: 10px;">${job.description}</div>
                
                <div style="margin-bottom: 15px; padding: 10px; background: #E0E7FF; border-radius: 5px; font-size: 13px;">
                    <strong>📍 Job Address:</strong><br>
                    <a href="https://maps.google.com/?q=${encodeURIComponent(job.location)}" target="_blank" style="color: var(--primary); text-decoration: none; font-weight: bold;">
                        ${job.location} (Click for Directions)
                    </a>
                </div>

                ${customerHtml}
                ${reviewHtml}
            `;
            container.appendChild(card);
        }
    } catch (error) {
        container.innerHTML = '<p style="color: red;">Failed to load your active jobs.</p>';
    }
}

// ==========================================
// --- LEETCODE PROFILE MODAL LOGIC ---
// ==========================================
const profileModal = document.getElementById("profileModal");
const profileAvatarBtn = document.getElementById("profileAvatar"); 
const closeProfileBtn = document.getElementById("closeProfileModal");

if (profileAvatarBtn) {
    profileAvatarBtn.onclick = async function() {
        profileModal.style.display = "flex"; 
        await loadLeetCodeProfile();
    }
}

if (closeProfileBtn) {
    closeProfileBtn.onclick = function() {
        profileModal.style.display = "none";
    }
}

async function loadLeetCodeProfile() {
    const container = document.getElementById('profileBadgesContainer');
    container.innerHTML = '<p style="color: #94A3B8;">Loading badges...</p>';

    try {
        // Fetch Global Stats
        const userRes = await fetch(`http://127.0.0.1:8000/auth/user/${userId}`);
        const userData = await userRes.json();
        
        document.getElementById('modalProName').innerText = userData.name;
        document.getElementById('modalProTitle').innerText = `⭐ Level ${userData.level || 1}`;
        document.getElementById('modalProXP').innerText = `${userData.xp || 0} XP`;

        // Fetch Specific Badges
        const skillsRes = await fetch(`http://127.0.0.1:8000/auth/user/${userId}/skills`);
        const skills = await skillsRes.json();
        
        if (skills.length === 0) {
            container.innerHTML = '<div style="color: #94A3B8; font-style: italic;">No badges earned yet.</div>';
            return;
        }

        container.innerHTML = ''; 
        skills.forEach(skill => {
            // Assign Emoji
            let icon = "🏅";
            const cat = skill.category.toLowerCase();
            if(cat.includes("plumb")) icon = "🚰";
            if(cat.includes("electric")) icon = "⚡";
            if(cat.includes("clean")) icon = "🧹";

            container.innerHTML += `
                <div style="background: #1E293B; padding: 15px; border-radius: 8px; border: 1px solid #334155; display: flex; align-items: center;">
                    <div style="font-size: 30px; margin-right: 15px;">${icon}</div>
                    <div>
                        <div style="font-weight: bold; font-size: 14px; color: white;">${skill.category}</div>
                        <div style="font-size: 12px; color: #38BDF8;">Lv. ${skill.level} (${skill.xp} XP)</div>
                    </div>
                </div>
            `;
        });
    } catch (error) {
        container.innerHTML = '<p style="color: red;">Failed to load profile data.</p>';
    }
}