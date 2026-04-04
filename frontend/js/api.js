// --- Form Toggling Logic ---
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const showLoginBtn = document.getElementById('showLoginBtn');
const showRegisterBtn = document.getElementById('showRegisterBtn');
const formTitle = document.getElementById('formTitle');
const messageDiv = document.getElementById('message');

showLoginBtn.addEventListener('click', () => {
    loginForm.style.display = 'block';
    registerForm.style.display = 'none';
    showLoginBtn.style.backgroundColor = 'var(--primary)';
    showRegisterBtn.style.backgroundColor = 'var(--text-muted)';
    formTitle.innerText = "Login to Quick Fix";
    messageDiv.innerText = "";
});

showRegisterBtn.addEventListener('click', () => {
    loginForm.style.display = 'none';
    registerForm.style.display = 'block';
    showLoginBtn.style.backgroundColor = 'var(--text-muted)';
    showRegisterBtn.style.backgroundColor = 'var(--primary)';
    formTitle.innerText = "Join Quick Fix";
    messageDiv.innerText = "";
});


// --- Login Logic ---
loginForm.addEventListener('submit', async function(event) {
    event.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    messageDiv.innerText = "Logging in...";
    messageDiv.style.color = "var(--primary)";

    try {
        const response = await fetch('http://127.0.0.1:8000/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email, password: password })
        });

        const data = await response.json();

        if (response.ok) {
            messageDiv.innerText = "Success! Redirecting...";
            messageDiv.style.color = "var(--success)";
            
            // NEW LOGIC: Save the ID into separate sessionStorage buckets based on their role!
            // This allows you to have a Pro and a Customer logged in on different tabs at the same time.
            if (data.role === 'customer') {
                sessionStorage.setItem("quickFixCustomerId", data.id);
                setTimeout(() => window.location.href = 'customer.html', 800);
            } else if (data.role === 'professional') {
                sessionStorage.setItem("quickFixProId", data.id);
                setTimeout(() => window.location.href = 'professional.html', 800);
            }
            
        } else {
            messageDiv.innerText = `Error: ${data.detail}`;
            messageDiv.style.color = "red";
        }
    } catch (error) {
        messageDiv.innerText = "Failed to connect to the server.";
        messageDiv.style.color = "red";
    }
});


// --- Registration Logic ---
registerForm.addEventListener('submit', async function(event) {
    event.preventDefault();

    const name = document.getElementById('name').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const role = document.getElementById('role').value;

    messageDiv.innerText = "Registering...";
    messageDiv.style.color = "var(--primary)";

    try {
        const response = await fetch('http://127.0.0.1:8000/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name, email: email, password: password, role: role })
        });

        const data = await response.json();

        if (response.ok) {
            messageDiv.innerText = `Success! Account created. Please click Login.`;
            messageDiv.style.color = "var(--success)";
            registerForm.reset();
        } else {
            messageDiv.innerText = `Error: ${data.detail}`;
            messageDiv.style.color = "red";
        }
    } catch (error) {
        messageDiv.innerText = "Failed to connect to the server.";
        messageDiv.style.color = "red";
    }
});