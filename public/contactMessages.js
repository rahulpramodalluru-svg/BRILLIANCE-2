// Contact Messages Page JavaScript

let adminSession = null;
let contactsData = [];
let currentContactFilter = 'all';
let selectedContactId = null;

document.addEventListener('DOMContentLoaded', async function () {
  await checkAdminSession();
  setupEventListeners();
  await loadPendingCount(); // Load pending approval count for badge
});

async function loadPendingCount() {
  try {
    const response = await fetch('/api/admin/users/pending', { credentials: 'include' });
    const data = await response.json();
    if (data.success) {
      updatePendingCount(data.users.length);
    }
  } catch (error) {
    console.error('Failed to load pending count:', error);
  }
}

function updatePendingCount(count) {
  const badge = document.getElementById('pendingCount');
  if (badge) {
    badge.textContent = count;
    badge.style.display = count > 0 ? 'inline' : 'none';
  }
}

function setupEventListeners() {
    document.querySelector('.sidebar-toggle').addEventListener('click', toggleSidebar);
    document.querySelector('.mobile-sidebar-toggle').addEventListener('click', toggleSidebar);
    
    const logoutItem = document.querySelector('.nav-item.logout');
    if (logoutItem) {
        logoutItem.addEventListener('click', (e) => {
            e.preventDefault();
            handleAdminLogout();
        });
    }

    document.querySelector('.btn-refresh').addEventListener('click', async () => {
    await loadContacts();
    await loadPendingCount();
  });

    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const filter = e.currentTarget.dataset.filter;
            filterContacts(filter);
        });
    });

    document.querySelector('.modal-close').addEventListener('click', closeContactModal);
    document.querySelector('.btn-secondary').addEventListener('click', closeContactModal);
    document.getElementById('markRepliedBtn').addEventListener('click', markAsReplied);
}

function filterContacts(filter) {
    currentContactFilter = filter;

    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.classList.remove('active');
    });

    document.querySelector(`.filter-tab[data-filter="${filter}"]`).classList.add('active');

    renderContactsList();
}

async function checkAdminSession() {
    try {
        const response = await fetch('/api/admin/session', { credentials: 'include' });
        const data = await response.json();

        if (!data.loggedIn) {
            window.location.href = '/admin-login.html';
        } else {
            adminSession = data.admin;
            loadContacts();
        }
    } catch (error) {
        console.error('Session check failed:', error);
        window.location.href = '/admin-login.html';
    }
}

async function loadContacts() {
    try {
        const response = await fetch('/api/admin/contacts', { credentials: 'include' });
        const data = await response.json();

        if (data.success) {
            contactsData = data.contacts;
            updateContactCounts();
            renderContactsList();
        } else {
            showToast('Failed to load messages', 'error');
        }
    } catch (error) {
        console.error('Failed to load contacts:', error);
        showToast('Connection error', 'error');
    }
}

function updateContactCounts() {
    const all = contactsData.length;
    const newMsg = contactsData.filter(c => c.status === 'new').length;
    const read = contactsData.filter(c => c.status === 'read').length;
    const replied = contactsData.filter(c => c.status === 'replied').length;

    document.getElementById('allCount').textContent = all;
    document.getElementById('newCount').textContent = newMsg;
    document.getElementById('readCount').textContent = read;
    document.getElementById('repliedCount').textContent = replied;
}

function filterContacts(filter, event) {
    currentContactFilter = filter;

    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.classList.remove('active');
    });

    if (event && event.target) {
        const clickedTab = event.target.closest('.filter-tab');
        if (clickedTab) {
            clickedTab.classList.add('active');
        }
    }

    renderContactsList();
}

function renderContactsList() {
    const container = document.getElementById('contactsContainer');

    let filteredContacts = contactsData;
    if (currentContactFilter !== 'all') {
        filteredContacts = contactsData.filter(c => c.status === currentContactFilter);
    }

    if (filteredContacts.length === 0) {
        container.innerHTML = `
            <div class="empty-contacts">
                <i class="fas fa-inbox"></i>
                <h3>No Messages</h3>
                <p>No contact messages found</p>
            </div>
        `;
        return;
    }

    container.innerHTML = filteredContacts.map(contact => `
        <div class="contact-card ${contact.status}" data-id="${contact.id}">
            <div class="contact-header">
                <div class="contact-sender">
                    <div class="sender-avatar">
                        <i class="fas fa-user"></i>
                    </div>
                    <div class="sender-info">
                        <h4>${escapeHtml(contact.name)}</h4>
                        <span class="sender-email">${escapeHtml(contact.email)}</span>
                    </div>
                </div>
                <div class="contact-meta">
                    <span class="contact-subject">${escapeHtml(contact.subject)}</span>
                    <span class="contact-date">${formatDate(contact.created_at)}</span>
                </div>
            </div>
            <div class="contact-preview">
                ${escapeHtml(contact.message.substring(0, 100))}...
            </div>
            <div class="contact-status-badge ${contact.status}">
                ${contact.status.charAt(0).toUpperCase() + contact.status.slice(1)}
            </div>
        </div>
    `).join('');

    container.querySelectorAll('.contact-card').forEach(card => {
        card.addEventListener('click', () => {
            const id = parseInt(card.dataset.id);
            viewContact(id);
        });
    });
}

async function viewContact(contactId) {
    selectedContactId = contactId;
    const contact = contactsData.find(c => c.id === contactId);

    if (!contact) return;

    if (contact.status === 'new') {
        await fetch(`/api/admin/contacts/${contactId}`, {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'read' })
        });
        contact.status = 'read';
        updateContactCounts();
        renderContactsList();
    }

    const modalBody = document.getElementById('contactModalBody');
    modalBody.innerHTML = `
        <div class="contact-detail">
            <div class="detail-row">
                <label><i class="fas fa-user"></i> Name:</label>
                <span>${escapeHtml(contact.name)}</span>
            </div>
            <div class="detail-row">
                <label><i class="fas fa-envelope"></i> Email:</label>
                <span><a href="mailto:${escapeHtml(contact.email)}">${escapeHtml(contact.email)}</a></span>
            </div>
            <div class="detail-row">
                <label><i class="fas fa-phone"></i> Phone:</label>
                <span>${contact.phone ? escapeHtml(contact.phone) : 'Not provided'}</span>
            </div>
            <div class="detail-row">
                <label><i class="fas fa-tag"></i> Subject:</label>
                <span>${escapeHtml(contact.subject)}</span>
            </div>
            <div class="detail-row">
                <label><i class="fas fa-calendar"></i> Date:</label>
                <span>${formatDate(contact.created_at)}</span>
            </div>
            <div class="detail-row full-width">
                <label><i class="fas fa-message"></i> Message:</label>
                <div class="message-content">${escapeHtml(contact.message)}</div>
            </div>
        </div>
    `;

    document.getElementById('contactModal').classList.add('active');
}

function closeContactModal() {
    document.getElementById('contactModal').classList.remove('active');
    selectedContactId = null;
}

async function markAsReplied() {
    if (!selectedContactId) return;

    try {
        const response = await fetch(`/api/admin/contacts/${selectedContactId}`, {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'replied' })
        });
        const data = await response.json();

        if (data.success) {
            const contact = contactsData.find(c => c.id === selectedContactId);
            if (contact) contact.status = 'replied';
            updateContactCounts();
            renderContactsList();
            closeContactModal();
            showToast('Message marked as replied', 'success');
        }
    } catch (error) {
        console.error('Update error:', error);
        showToast('Connection error', 'error');
    }
}

function toggleSidebar() {
    document.getElementById('adminSidebar').classList.toggle('active');
}

async function handleAdminLogout() {
    try {
        const response = await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' });
        const data = await response.json();

        if (data.success) {
            window.location.href = '/admin-login.html';
        }
    } catch (error) {
        console.error('Logout error:', error);
        window.location.href = '/admin-login.html';
    }
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('adminToast');
    toast.textContent = message;
    toast.className = `admin-toast ${type} show`;

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}
