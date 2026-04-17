function togglePasswordVisibility(inputId, iconId) {
    const passwordInput = document.getElementById(inputId);
    const toggleIcon = document.getElementById(iconId);

    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        toggleIcon.classList.remove('fa-eye');
        toggleIcon.classList.add('fa-eye-slash');
    } else {
        passwordInput.type = 'password';
        toggleIcon.classList.remove('fa-eye-slash');
        toggleIcon.classList.add('fa-eye');
    }
}

function checkPasswordStrength() {
    const password = document.getElementById('registerPassword').value;
    const strengthBar = document.getElementById('passwordStrengthBar');

    strengthBar.className = 'password-strength-bar';

    if (password.length === 0) {
        strengthBar.style.width = '0%';
        return;
    }

    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);

    const strength = [hasUpperCase, hasLowerCase, hasNumbers].filter(Boolean).length;

    if (password.length < 8) {
        strengthBar.classList.add('weak');
    } else if (strength < 3) {
        strengthBar.classList.add('weak');
    } else if (password.length >= 8 && strength >= 3) {
        strengthBar.classList.add('strong');
    }
}

function checkPasswordMatch() {
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;
    const hint = document.getElementById('confirmPasswordHint');

    if (confirmPassword.length === 0) {
        hint.textContent = '';
        return;
    }

    if (password === confirmPassword) {
        hint.textContent = '✓ Passwords match';
        hint.style.color = '#27ae60';
    } else {
        hint.textContent = '✗ Passwords do not match';
        hint.style.color = '#e74c3c';
    }
}

async function handleRegister(event) {
    event.preventDefault();

    const fullName = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const phone = document.getElementById('registerPhone').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;

    const registerBtn = document.getElementById('registerBtn');
    const registerError = document.getElementById('registerError');
    const errorMessage = document.getElementById('errorMessage');
    const registerSuccess = document.getElementById('registerSuccess');
    const successMessage = document.getElementById('successMessage');

    registerError.classList.remove('show');
    registerSuccess.classList.remove('show');

    if (password !== confirmPassword) {
        registerError.classList.add('show');
        errorMessage.textContent = 'Passwords do not match!';
        return;
    }

    if (password.length < 8) {
        registerError.classList.add('show');
        errorMessage.textContent = 'Password must be at least 8 characters with uppercase, lowercase, and numbers!';
        return;
    }

    registerBtn.disabled = true;
    registerBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating account...';

    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ fullName, email, phone, password, confirmPassword })
        });

        const data = await response.json();

        if (data.success) {
            registerSuccess.classList.add('show');
            successMessage.textContent = data.message || 'Registration successful!';

            document.getElementById('registerForm').reset();

            registerBtn.innerHTML = '<i class="fas fa-check"></i> Account Created!';
            registerBtn.style.background = '#27ae60';

            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
        } else {
            registerError.classList.add('show');
            errorMessage.textContent = data.message || 'Registration failed. Please try again.';
            registerBtn.disabled = false;
            registerBtn.innerHTML = '<i class="fas fa-user-plus"></i> Create Account';
        }
    } catch (error) {
        console.error('Registration error:', error);
        registerError.classList.add('show');
        errorMessage.textContent = 'Connection error. Please check your internet and try again.';
        registerBtn.disabled = false;
        registerBtn.innerHTML = '<i class="fas fa-user-plus"></i> Create Account';
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('registerForm');
    if (form) {
        form.addEventListener('submit', handleRegister);
    }

    const passwordInput = document.getElementById('registerPassword');
    if (passwordInput) {
        passwordInput.addEventListener('input', checkPasswordStrength);
    }

    const confirmPasswordInput = document.getElementById('registerConfirmPassword');
    if (confirmPasswordInput) {
        confirmPasswordInput.addEventListener('input', checkPasswordMatch);
    }

    const togglePasswordBtn = document.getElementById('togglePasswordBtn');
    if (togglePasswordBtn) {
        togglePasswordBtn.addEventListener('click', function() {
            togglePasswordVisibility('registerPassword', 'passwordToggleIcon');
        });
    }

    const toggleConfirmPasswordBtn = document.getElementById('toggleConfirmPasswordBtn');
    if (toggleConfirmPasswordBtn) {
        toggleConfirmPasswordBtn.addEventListener('click', function() {
            togglePasswordVisibility('registerConfirmPassword', 'confirmPasswordToggleIcon');
        });
    }
});