/* =========================================
   BRILLIANCE ACADEMY - JavaScript Functions
   ========================================= */

// =========================================
// Slider Functionality
// =========================================
let currentSlide = 0;
let slides = [];
let dots = [];
let slideInterval;

// Auto slide function
function autoSlide() {
  if (slides.length === 0) return;
  slideInterval = setInterval(() => {
    changeSlide(1);
  }, 5000);
}

// Change slide function
function changeSlide(direction) {
  if (slides.length === 0 || dots.length === 0) return;
  slides[currentSlide]?.classList.remove("active");
  dots[currentSlide]?.classList.remove("active");

  currentSlide += direction;

  if (currentSlide >= slides.length) {
    currentSlide = 0;
  } else if (currentSlide < 0) {
    currentSlide = slides.length - 1;
  }

  slides[currentSlide]?.classList.add("active");
  dots[currentSlide]?.classList.add("active");
}

// Go to specific slide
function goToSlide(index) {
  if (slides.length === 0 || dots.length === 0) return;
  slides[currentSlide]?.classList.remove("active");
  dots[currentSlide]?.classList.remove("active");

  currentSlide = index;

  slides[currentSlide]?.classList.add("active");
  dots[currentSlide]?.classList.add("active");

  // Reset auto slide timer
  clearInterval(slideInterval);
  autoSlide();
}

// Initialize slider
function initSlider() {
  slides = document.querySelectorAll(".slide");
  dots = document.querySelectorAll(".dot");
  if (slides.length > 0) {
    slides[0]?.classList.add("active");
    dots[0]?.classList.add("active");
    autoSlide();
  }
}

// =========================================
// Navigation Functionality
// =========================================

// Go to home function (refresh page)
function goHome() {
  window.location.href = "#home";
  // Optional: reload the page
  // window.location.reload();
}

// Toggle mobile menu
function toggleMobileMenu() {
  const mobileNav = document.getElementById("mobileNav");
  mobileNav.classList.toggle("active");
}

// Handle navigation clicks
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener("click", function (e) {
    const href = this.getAttribute("href");
    const targetId = href.substring(1);

    if (targetId) {
      const targetElement = document.getElementById(targetId);
      if (targetElement) {
        e.preventDefault();
        targetElement.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });

        // Close mobile menu if open
        const mobileNav = document.getElementById("mobileNav");
        if (mobileNav) mobileNav.classList.remove("active");

        // Update active nav item
        document.querySelectorAll(".nav > ul > li > a").forEach((item) => {
          item.classList.remove("active");
        });

        // Find and activate the correct nav item
        const navItem = document.querySelector(
          `.nav > ul > li > a[href="${href}"]`,
        );
        if (navItem) {
          navItem.classList.add("active");
        }
      }
    }
  });
});

// Mobile dropdown toggle
document.querySelectorAll(".mobile-dropdown > a").forEach((item) => {
  item.addEventListener("click", function (e) {
    const submenu = this.nextElementSibling;
    if (submenu && submenu.classList.contains("mobile-submenu")) {
      e.preventDefault();
      submenu.classList.toggle("active");
      const icon = this.querySelector("i");
      if (icon) {
        icon.classList.toggle("fa-chevron-down");
        icon.classList.toggle("fa-chevron-up");
      }
    }
  });
});

// =========================================
// Achievements Tabs
// =========================================
function showAchievementTab(tab) {
  // Update buttons
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.remove("active");
  });
  event.target.classList.add("active");

  // Update content
  document.querySelectorAll(".achievement-content").forEach((content) => {
    content.classList.remove("active");
  });

  if (tab === "academic") {
    document.getElementById("academic-achievements").classList.add("active");
  } else {
    document.getElementById("sports-achievements").classList.add("active");
  }
}

// =========================================
// Members Section (Login/Register)
// =========================================
function showMemberTab(tab) {
  // Update tabs
  document.querySelectorAll(".member-tab").forEach((tabBtn) => {
    tabBtn.classList.remove("active");
  });

  // Update forms
  document.querySelectorAll(".member-form").forEach((form) => {
    form.classList.remove("active");
  });

  if (tab === "login") {
    document.querySelector(".member-tab:first-child").classList.add("active");
    document.getElementById("login-form").classList.add("active");
  } else {
    document.querySelector(".member-tab:last-child").classList.add("active");
    document.getElementById("register-form").classList.add("active");
  }
}

// Handle Register
async function handleRegister(event) {
  event.preventDefault();

  const form = event.target;
  const fullName = form.querySelector("#registerName").value;
  const email = form.querySelector("#registerEmail").value;
  const phone = form.querySelector("#registerPhone").value;
  const password = form.querySelector("#registerPassword").value;
  const confirmPassword = form.querySelector("#registerConfirmPassword").value;

  // Validate passwords match
  if (password !== confirmPassword) {
    showToast("Passwords do not match!", "error");
    return;
  }

  // Validate password strength (must match server-side requirements)
  // At least 8 characters, with uppercase, lowercase, and numbers
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  if (!passwordRegex.test(password)) {
    showToast(
      "Password must be at least 8 characters with uppercase, lowercase, and numbers.",
      "error",
    );
    return;
  }

  try {
    const response = await fetch("/api/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fullName,
        email,
        phone,
        password,
        confirmPassword,
      }),
    });

    const data = await response.json();

    if (data.success) {
      showToast(data.message, "success");
      // Switch to login tab
      showMemberTab("login");
      form.reset();
    } else {
      showToast(data.message, "error");
    }
  } catch (error) {
    showToast("An error occurred. Please try again.", "error");
    console.error("Registration error:", error);
  }
}

// Handle Login
async function handleLogin(event) {
  event.preventDefault();

  const form = event.target;
  const email = form.querySelector("#loginEmail").value;
  const password = form.querySelector("#loginPassword").value;

  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (data.success) {
      showToast(data.message, "success");
      // Update UI with logged in user
      updateUIForLoggedInUser(data.user);
      form.reset();
    } else {
      showToast(data.message, "error");
    }
  } catch (error) {
    showToast("An error occurred. Please try again.", "error");
    console.error("Login error:", error);
  }
}

// Handle Logout
async function handleLogout() {
  try {
    const response = await fetch("/api/logout", {
      method: "POST",
    });

    const data = await response.json();

    if (data.success) {
      showToast(data.message, "success");
      // Update UI for logged out user
      updateUIForLoggedOutUser();
    }
  } catch (error) {
    showToast("An error occurred. Please try again.", "error");
    console.error("Logout error:", error);
  }
}

// Update UI when user is logged in
function updateUIForLoggedInUser(user) {
  // Hide login/register forms if they exist
  const memberForms = document.querySelectorAll(".member-form");
  if (memberForms.length > 0) {
    memberForms.forEach((form) => {
      form.classList.remove("active");
    });
  }

  // Show profile if it exists
  const profileForm = document.getElementById("profile-form");
  if (profileForm) {
    profileForm.style.display = "block";
  }

  // Update profile info if elements exist
  const profileName = document.getElementById("profileName");
  const profileFullName = document.getElementById("profileFullName");
  const profileEmail = document.getElementById("profileEmail");
  const profilePhone = document.getElementById("profilePhone");

  if (profileName) profileName.textContent = user.fullName;
  if (profileFullName) profileFullName.textContent = user.fullName;
  if (profileEmail) profileEmail.textContent = user.email;
  if (profilePhone) profilePhone.textContent = user.phone || "Not provided";

  // Update nav to show logout
  const membersLink = document.querySelector(".nav > ul > li:last-child > a");
  if (membersLink) {
    membersLink.innerHTML =
      '<i class="fas fa-user-circle"></i> ' + user.fullName.split(" ")[0];
  }
}

// Update UI when user is logged out
function updateUIForLoggedOutUser() {
  // Show login form if it exists
  const loginForm = document.getElementById("login-form");
  if (loginForm) loginForm.classList.add("active");

  // Hide profile form if it exists
  const profileForm = document.getElementById("profile-form");
  if (profileForm) profileForm.style.display = "none";

  // Update nav to show Members
  const membersLink = document.querySelector(".nav > ul > li:last-child > a");
  if (membersLink) {
    membersLink.innerHTML = '<i class="fas fa-user-circle"></i> Members';
  }

  // Reset member tabs if they exist
  const memberTabs = document.querySelectorAll(".member-tab");
  if (memberTabs.length > 0) {
    memberTabs.forEach((tab, index) => {
      tab.classList.toggle("active", index === 0);
    });
  }
}

// Check session on page load
async function checkSession() {
  try {
    const response = await fetch("/api/session");
    const data = await response.json();

    if (data.loggedIn) {
      updateUIForLoggedInUser(data.user);
    }
  } catch (error) {
    console.error("Session check error:", error);
  }
}

// =========================================
// Contact Form
// =========================================
async function submitContactForm(event) {
  event.preventDefault();

  const form = event.target;
  const submitBtn = form.querySelector(".submit-btn");
  const originalBtnText = submitBtn.innerHTML;

  // Get form data
  const name = form.querySelector("#contactName").value;
  const email = form.querySelector("#contactEmail").value;
  const phone = form.querySelector("#contactPhone").value;
  const subject = form.querySelector("#contactSubject").value;
  const message = form.querySelector("#contactMessage").value;

  // Disable button and show loading state
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';

  try {
    // Save message to database first
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        email,
        phone,
        subject,
        message,
      }),
    });

    const data = await response.json();

    if (data.success) {
      // Show success message
      showToast("Message sent successfully!", "success");

      // Create WhatsApp message
      const subjectLabels = {
        admission: "Admission Inquiry",
        academics: "Academic Programs",
        sports: "Sports Programs",
        fees: "Fee Structure",
        schedule: "Class Schedule",
        feedback: "Feedback",
        other: "Other"
      };

      const subjectText = subjectLabels[subject] || subject;

      const whatsappMessage = `*New Message from Brilliance Academy Website*\n\n` +
        `*Name:* ${name}\n` +
        `*Email:* ${email}\n` +
        `*Phone:* ${phone || "Not provided"}\n` +
        `*Subject:* ${subjectText}\n` +
        `*Message:* ${message}`;

      // Encode message for WhatsApp URL
      const encodedMessage = encodeURIComponent(whatsappMessage);

      // WhatsApp phone number (India country code +91)
      const whatsappNumber = "918501800842";

      // Open WhatsApp in new tab
      window.open(`https://wa.me/${whatsappNumber}?text=${encodedMessage}`, "_blank");

      // Reset form
      form.reset();
    } else {
      showToast(data.message || "Failed to send message", "error");
    }
  } catch (error) {
    console.error("Contact submission error:", error);
    showToast("An error occurred. Please try again.", "error");
  } finally {
    // Reset button
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalBtnText;
  }
}

// =========================================
// Toast Notification
// =========================================
function showToast(message, type = "info") {
  const toast = document.getElementById("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.className = "toast " + type;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

// =========================================
// Intersection Observer for Animations
// =========================================
const observerOptions = {
  threshold: 0.1,
  rootMargin: "0px 0px -50px 0px",
};

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("animate-in");
    }
  });
}, observerOptions);

// Observe elements for animation
document
  .querySelectorAll(
    ".stat-item, .vm-card, .achievement-card, .program-card, .value-item",
  )
  .forEach((el) => {
    observer.observe(el);
  });

// =========================================
// Initialize on Page Load
// =========================================
document.addEventListener("DOMContentLoaded", function () {
  // Check user session
  checkSession();

  // Add loaded class to body for animations
  document.body.classList.add("loaded");

  // Initialize slider
  initSlider();
});

// =========================================
// Keyboard Navigation for Accessibility
// =========================================
document.addEventListener("keydown", function (e) {
  // Slider navigation with arrow keys
  if (e.key === "ArrowLeft") {
    changeSlide(-1);
  } else if (e.key === "ArrowRight") {
    changeSlide(1);
  }

  // Escape key to close mobile menu
  if (e.key === "Escape") {
    const mobileNav = document.getElementById("mobileNav");
    if (mobileNav) mobileNav.classList.remove("active");
  }
});

// =========================================
// Preloader (Optional)
// =========================================
window.addEventListener("load", function () {
  const preloader = document.querySelector(".preloader");
  if (preloader) {
    preloader.style.opacity = "0";
    setTimeout(() => {
      preloader.style.display = "none";
    }, 500);
  }
});

// =========================================
// Back to Top Button
// =========================================
const backToTopBtn = document.createElement("button");
backToTopBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
backToTopBtn.className = "back-to-top";
backToTopBtn.style.cssText = `
    position: fixed;
    bottom: 30px;
    right: 30px;
    width: 50px;
    height: 50px;
    border-radius: 50%;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    border: none;
    cursor: pointer;
    font-size: 20px;
    box-shadow: 0 5px 20px rgba(0,0,0,0.2);
    opacity: 0;
    visibility: hidden;
    transition: all 0.3s ease;
    z-index: 999;
`;

document.body.appendChild(backToTopBtn);

backToTopBtn.addEventListener("click", function () {
  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
});

backToTopBtn.addEventListener("mouseenter", function () {
  this.style.transform = "translateY(-5px)";
});

backToTopBtn.addEventListener("mouseleave", function () {
  this.style.transform = "translateY(0)";
});

// =========================================
// Scroll Effects
// =========================================
const header = document.querySelector(".header");

window.addEventListener("scroll", function () {
  if (header) {
    if (window.scrollY > 100) {
      header.classList.add("scrolled");
    } else {
      header.classList.remove("scrolled");
    }
  }

  // Back to top button visibility
  if (window.scrollY > 500) {
    backToTopBtn.style.opacity = "1";
    backToTopBtn.style.visibility = "visible";
  } else {
    backToTopBtn.style.opacity = "0";
    backToTopBtn.style.visibility = "hidden";
  }
});

console.log("Brilliance Academy website loaded successfully!");

// =========================================
// Session Management
// =========================================
async function checkSession() {
    try {
        const response = await fetch('/api/session');
        const data = await response.json();
        
        if (data.loggedIn) {
            // User is logged in - show logout
            const navLogin = document.getElementById('navLogin');
            const navRegister = document.getElementById('navRegister');
            const navLogout = document.getElementById('navLogout');
            const memberLabel = document.getElementById('memberLabel');
            
            const mobileNavLogin = document.querySelector('.mobile-nav-login');
            const mobileNavRegister = document.querySelector('.mobile-nav-register');
            const mobileNavLogout = document.querySelector('.mobile-nav-logout');
            
            if (navLogin) navLogin.style.display = 'none';
            if (navRegister) navRegister.style.display = 'none';
            if (navLogout) navLogout.style.display = 'block';
            if (memberLabel) memberLabel.textContent = data.user.fullName;
            
            if (mobileNavLogin) mobileNavLogin.style.display = 'none';
            if (mobileNavRegister) mobileNavRegister.style.display = 'none';
            if (mobileNavLogout) mobileNavLogout.style.display = 'block';
        }
    } catch (error) {
        console.error('Session check error:', error);
    }
}

async function handleLogout() {
    try {
        await fetch('/api/logout', { method: 'POST' });
        window.location.reload();
    } catch (error) {
        console.error('Logout error:', error);
    }
}

// Add event listener for logout link
document.addEventListener('DOMContentLoaded', function() {
    checkSession();
    
    const navLogout = document.getElementById('navLogout');
    if (navLogout) {
        navLogout.addEventListener('click', function(e) {
            e.preventDefault();
            handleLogout();
        });
    }
    
    const mobileNavLogout = document.querySelector('.mobile-nav-logout');
    if (mobileNavLogout) {
        mobileNavLogout.addEventListener('click', function(e) {
            e.preventDefault();
            handleLogout();
        });
    }
});
