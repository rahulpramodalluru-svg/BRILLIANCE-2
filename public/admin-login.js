// Admin Login JavaScript - external file to comply with CSP

function togglePasswordVisibility() {
  const passwordInput = document.getElementById("adminPassword");
  const toggleIcon = document.getElementById("passwordToggleIcon");

  if (passwordInput.type === "password") {
    passwordInput.type = "text";
    toggleIcon.classList.remove("fa-eye");
    toggleIcon.classList.add("fa-eye-slash");
  } else {
    passwordInput.type = "password";
    toggleIcon.classList.remove("fa-eye-slash");
    toggleIcon.classList.add("fa-eye");
  }
}

async function handleAdminLogin(event) {
  event.preventDefault();

  const username = document.getElementById("adminUsername").value;
  const password = document.getElementById("adminPassword").value;
  const loginBtn = document.getElementById("loginBtn");
  const loginError = document.getElementById("loginError");
  const errorMessage = document.getElementById("errorMessage");

  // Hide any previous error
  loginError.style.display = "none";

  // Show loading state
  loginBtn.disabled = true;
  loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing in...';

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username, password }),
    });

    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      throw new Error("Invalid response from server");
    }

    const data = await response.json();

    if (data.success) {
      // Redirect to admin dashboard
      window.location.href = "/admin.html";
    } else {
      // Show error
      loginError.style.display = "flex";
      errorMessage.textContent = data.message || "Invalid credentials";
      loginBtn.disabled = false;
      loginBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Sign In';
    }
  } catch (error) {
    console.error("Login error:", error);
    const errorText = error.message || "Unknown error";
    loginError.style.display = "flex";
    errorMessage.textContent = errorText.includes("JSON") 
      ? "Server error. Please try again later." 
      : "Connection error. Please try again.";
    loginBtn.disabled = false;
    loginBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Sign In';
  }
}

// Initialize event listeners when DOM is ready
document.addEventListener("DOMContentLoaded", function () {
  // Find the login form and attach submit handler
  const loginForm = document.querySelector("form");
  if (loginForm) {
    loginForm.addEventListener("submit", handleAdminLogin);
  }

  // Find password toggle button and attach click handler
  const toggleBtn = document.getElementById("passwordToggle");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", togglePasswordVisibility);
  }
});
