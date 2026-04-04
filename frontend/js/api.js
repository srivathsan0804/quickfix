// ==========================================
// 1. CUSTOMER LOGIN LOGIC
// ==========================================
const customerLoginForm = document.getElementById('customerLoginForm');

if (customerLoginForm) {
    customerLoginForm.addEventListener('submit', async function(event) {
        event.preventDefault(); // Stop page refresh
        
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        const submitBtn = customerLoginForm.querySelector('button');

        // Visual feedback
        submitBtn.innerText = "Authenticating...";

        try {
            const response = await fetch('http://127.0.0.1:8000/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email, password: password })
            });

            const data = await response.json();

            if (response.ok) {
                // Security Check: Make sure a Pro doesn't log into the Customer side
                if (data.role === 'customer') {
                    submitBtn.innerText = "Success! Redirecting...";
                    submitBtn.classList.replace('btn-primary', 'btn-success'); // Turn button green
                    
                    sessionStorage.setItem("quickFixCustomerId", data.id);
                    setTimeout(() => window.location.href = 'customer.html', 800);
                } else {
                    alert("Error: This email belongs to a Professional account. Please use the Pro Portal.");
                    submitBtn.innerText = "Login as Customer";
                }
            } else {
                alert(`Error: ${data.detail}`);
                submitBtn.innerText = "Login as Customer";
            }
        } catch (error) {
            alert("Failed to connect to the server. Is your Python backend running?");
            submitBtn.innerText = "Login as Customer";
        }
    });
}


// ==========================================
// 2. PROFESSIONAL LOGIN LOGIC
// ==========================================
const proLoginForm = document.getElementById('proLoginForm');

if (proLoginForm) {
    proLoginForm.addEventListener('submit', async function(event) {
        event.preventDefault(); // Stop page refresh
        
        const email = document.getElementById('proLoginEmail').value;
        const password = document.getElementById('proLoginPassword').value;
        const submitBtn = proLoginForm.querySelector('button');

        // Visual feedback
        submitBtn.innerText = "Authenticating...";

        try {
            const response = await fetch('http://127.0.0.1:8000/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email, password: password })
            });

            const data = await response.json();

            if (response.ok) {
                // Security Check: Make sure a Customer doesn't log into the Pro side
                if (data.role === 'professional') {
                    submitBtn.innerText = "Success! Redirecting...";
                    
                    sessionStorage.setItem("quickFixProId", data.id);
                    setTimeout(() => window.location.href = 'professional.html', 800);
                } else {
                    alert("Error: This email belongs to a Customer account. Please use the Customer Portal.");
                    submitBtn.innerText = "Login as Professional";
                }
            } else {
                alert(`Error: ${data.detail}`);
                submitBtn.innerText = "Login as Professional";
            }
        } catch (error) {
            alert("Failed to connect to the server. Is your Python backend running?");
            submitBtn.innerText = "Login as Professional";
        }
    });
}


// ==========================================
// 3. REGISTRATION LOGIC (MODAL)
// ==========================================
const registerForm = document.getElementById('registerForm');

if (registerForm) {
    registerForm.addEventListener('submit', async function(event) {
        event.preventDefault(); // Stop page refresh

        const name = document.getElementById('regName').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        const role = document.getElementById('regRole').value;
        
        const submitBtn = registerForm.querySelector('button[type="submit"]');
        const messageDiv = document.getElementById('regMessage');

        // Visual feedback
        submitBtn.innerText = "Creating Account...";
        messageDiv.innerText = "";

        try {
            const response = await fetch('http://127.0.0.1:8000/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: name, email: email, password: password, role: role })
            });

            const data = await response.json();

            if (response.ok) {
                messageDiv.innerText = "🎉 Account created successfully! You can now log in.";
                messageDiv.style.color = "#198754"; // Bootstrap success green
                submitBtn.innerText = "Create Account";
                registerForm.reset();
                
                // Automatically close the modal after 2 seconds
                setTimeout(() => {
                    const modalElement = document.getElementById('registerModal');
                    const modalInstance = bootstrap.Modal.getInstance(modalElement);
                    if (modalInstance) {
                        modalInstance.hide();
                    }
                    messageDiv.innerText = ""; // Clear message for next time
                }, 2000);

            } else {
                messageDiv.innerText = `❌ Error: ${data.detail}`;
                messageDiv.style.color = "#dc3545"; // Bootstrap danger red
                submitBtn.innerText = "Create Account";
            }
        } catch (error) {
            messageDiv.innerText = "❌ Failed to connect to the server.";
            messageDiv.style.color = "#dc3545";
            submitBtn.innerText = "Create Account";
        }
    });
}