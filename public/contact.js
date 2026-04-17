function toggleMobileMenu() {
    const mobileNav = document.getElementById('mobileNav');
    if (mobileNav) {
        mobileNav.classList.toggle('active');
    }
}

function toggleFaq(element) {
    const faqItem = element.parentElement;
    const answer = faqItem.querySelector('.faq-answer');
    const icon = element.querySelector('i');

    faqItem.classList.toggle('active');

    if (faqItem.classList.contains('active')) {
        answer.style.maxHeight = answer.scrollHeight + 'px';
        icon.classList.remove('fa-chevron-down');
        icon.classList.add('fa-chevron-up');
    } else {
        answer.style.maxHeight = '0';
        icon.classList.remove('fa-chevron-up');
        icon.classList.add('fa-chevron-down');
    }
}

async function submitContactForm(event) {
  event.preventDefault();

  const form = event.target;
  const submitBtn = form.querySelector('.submit-btn');
  const originalBtnText = submitBtn.innerHTML;

  const name = form.querySelector('#contactName').value;
  const email = form.querySelector('#contactEmail').value;
  const phone = form.querySelector('#contactPhone').value;
  const subject = form.querySelector('#contactSubject').value;
  const messageText = form.querySelector('#contactMessage').value;

  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';

  try {
    // Save to database
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        email,
        phone,
        subject,
        message: messageText,
      }),
    });

    const data = await response.json();

    if (data.success) {
      showToast('Message sent successfully!', 'success');

      const subjectLabels = {
        admission: 'Admission Inquiry',
        academics: 'Academic Programs',
        sports: 'Sports Programs',
        fees: 'Fee Structure',
        schedule: 'Class Schedule',
        feedback: 'Feedback',
        other: 'Other'
      };

      const subjectText = subjectLabels[subject] || subject;
      const whatsappMessage = `*New Message from Brilliance Academy Website*\n\n` +
        `*Name:* ${name}\n` +
        `*Email:* ${email}\n` +
        `*Phone:* ${phone || 'Not provided'}\n` +
        `*Subject:* ${subjectText}\n` +
        `*Message:* ${messageText}`;

      const encodedMessage = encodeURIComponent(whatsappMessage);
      const whatsappNumber = '918501800842';
      window.open(`https://wa.me/${whatsappNumber}?text=${encodedMessage}`, '_blank');

      form.reset();
    } else {
      showToast(data.message || 'Failed to save message', 'error');
    }
  } catch (error) {
    console.error('Contact submission error:', error);
    showToast('An error occurred. Please try again.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalBtnText;
  }
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;

    toast.textContent = message;
    toast.className = 'toast ' + type;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

document.addEventListener('DOMContentLoaded', function() {
    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
        contactForm.addEventListener('submit', submitContactForm);
    }

    const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', toggleMobileMenu);
    }

    const faqQuestions = document.querySelectorAll('.faq-question');
    faqQuestions.forEach(function(question) {
        question.addEventListener('click', function() {
            toggleFaq(this);
        });
    });
});