// Admin Dashboard JavaScript - external file to comply with CSP

// Global state
let adminSession = null;
let usersData = [];
let pendingUsersData = [];
let contactsData = [];
let currentUserPage = 1;
let usersPerPage = 10;
let currentContactFilter = 'all';
let selectedContactId = null;
let confirmCallback = null;

// Check admin session on page load
document.addEventListener('DOMContentLoaded', async function () {
  await checkAdminSession();
  setupEventListeners();

  // Handle direct navigation with hash (e.g., admin.html#pending)
  const hash = window.location.hash.substring(1);
  if (hash && ['dashboard', 'users', 'pending', 'contacts', 'analytics'].includes(hash)) {
    showSection(hash);
  }
});

function setupEventListeners() {
  // Same-page navigation for sections (dashboard, pending, etc.)
  document.querySelectorAll('.nav-item:not(.logout)').forEach(item => {
    const anchor = item.querySelector('a');
    if (anchor && anchor.getAttribute('href').startsWith('#')) {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const section = item.dataset.section;
        if (section) showSection(section);
      });
    }
  });

  document.querySelector('.sidebar-toggle').addEventListener('click', toggleSidebar);
  document.querySelector('.mobile-sidebar-toggle').addEventListener('click', toggleSidebar);
  
  const logoutItem = document.querySelector('.nav-item.logout');
  if (logoutItem) {
    logoutItem.addEventListener('click', (e) => {
      e.preventDefault();
      handleAdminLogout();
    });
  }

  document.querySelectorAll('.btn-refresh').forEach(btn => {
    btn.addEventListener('click', () => {
      loadUsers();
      loadPendingUsers();
      loadContacts();
      loadStats();
    });
  });

    document.getElementById('userSearchInput').addEventListener('input', filterUsers);
    document.getElementById('userSortBy').addEventListener('change', sortUsers);
    document.getElementById('prevUserBtn').addEventListener('click', prevUserPage);
    document.getElementById('nextUserBtn').addEventListener('click', nextUserPage);

    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const filter = e.currentTarget.dataset.filter;
            filterContacts(filter);
        });
    });

    document.querySelector('#contactModal .modal-close').addEventListener('click', closeContactModal);
    document.querySelector('#contactModal .btn-secondary').addEventListener('click', closeContactModal);
    document.getElementById('markRepliedBtn').addEventListener('click', markAsReplied);

    document.querySelector('#confirmModal .modal-close').addEventListener('click', closeConfirmModal);
    document.querySelector('#confirmModal .btn-secondary').addEventListener('click', closeConfirmModal);
    document.getElementById('confirmBtn').addEventListener('click', confirmAction);
}

async function checkAdminSession() {
    try {
        const response = await fetch('/api/admin/session', { credentials: 'include' });
        const data = await response.json();

        if (data.loggedIn) {
            adminSession = data.admin;
            initializeDashboard();
        } else {
            window.location.href = '/admin-login.html';
        }
    } catch (error) {
        console.error('Session check failed:', error);
        window.location.href = '/admin-login.html';
    }
}

async function initializeDashboard() {
  await loadStats();
  await loadUsers();
  await loadPendingUsers();
  await loadContacts();
}

async function loadStats() {
    try {
        const response = await fetch('/api/admin/stats', { credentials: 'include' });
        const data = await response.json();

        if (data.success) {
            document.getElementById('totalUsers').textContent = data.totalUsers || 0;
            document.getElementById('totalMessages').textContent = data.totalMessages || 0;
            document.getElementById('newToday').textContent = data.newToday || 0;
            document.getElementById('activeUsers').textContent = data.thisMonth || 0;

            // Update report values
            document.getElementById('reportTotalUsers').textContent = data.totalUsers || 0;
            document.getElementById('reportTotalMessages').textContent = data.totalMessages || 0;
            document.getElementById('reportUnreadMessages').textContent = data.unreadMessages || 0;
            document.getElementById('reportLastUpdated').textContent = new Date().toLocaleString();
        }
    } catch (error) {
        console.error('Failed to load stats:', error);
    }
}

async function loadUsers() {
    try {
        const response = await fetch('/api/admin/users', { credentials: 'include' });
        const data = await response.json();

        if (data.success) {
            usersData = data.users;
            renderUsersTable();
            updateRecentActivity();
        } else {
            document.getElementById('usersTableBody').innerHTML = `
                <tr>
                    <td colspan="8" class="empty-cell">
                        <i class="fas fa-exclamation-circle"></i>
                        <p>${data.message || 'Failed to load users'}</p>
                    </td>
                </tr>
            `;
        }
    } catch (error) {
        console.error('Failed to load users:', error);
        document.getElementById('usersTableBody').innerHTML = `
            <tr>
                <td colspan="8" class="empty-cell">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p>Connection error: ${error.message}</p>
                </td>
            </tr>
        `;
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

async function loadPendingUsers() {
  try {
    const response = await fetch('/api/admin/users/pending', { credentials: 'include' });
    const data = await response.json();

    if (data.success) {
      pendingUsersData = data.users;
      updatePendingCount();
      renderPendingUsers();
    } else {
      console.error('Failed to load pending users:', data.message);
    }
  } catch (error) {
    console.error('Failed to load pending users:', error);
  }
}

function updatePendingCount() {
  const badge = document.getElementById('pendingCount');
  if (badge) {
    badge.textContent = pendingUsersData.length;
    badge.style.display = pendingUsersData.length > 0 ? 'inline' : 'none';
  }
}

function renderPendingUsers() {
  const tbody = document.getElementById('pendingTableBody');

  if (pendingUsersData.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-cell">
          <i class="fas fa-check-circle"></i>
          <p>No pending approvals</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = pendingUsersData.map(user => `
    <tr>
      <td>#${user.id}</td>
      <td class="user-name">
        <div class="user-avatar-small">
          <i class="fas fa-user"></i>
        </div>
        ${escapeHtml(user.full_name)}
      </td>
      <td><a href="mailto:${escapeHtml(user.email)}">${escapeHtml(user.email)}</a></td>
      <td>${user.phone || '-'}</td>
      <td>${formatDate(user.created_at)}</td>
      <td>
        <div class="action-buttons-cell">
          <button class="btn-icon btn-approve" data-id="${user.id}" title="Approve">
            <i class="fas fa-check"></i> Approve
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-approve').forEach(btn => {
    btn.addEventListener('click', () => approveUser(parseInt(btn.dataset.id)));
  });
}

async function approveUser(userId) {
  showConfirmModal(
    'Approve User',
    'Approve this user? They will receive a WhatsApp notification with login details.',
    async () => {
      try {
        const response = await fetch(`/api/admin/users/${userId}/approve`, {
          method: 'POST',
          credentials: 'include'
        });
        const data = await response.json();

        if (data.success) {
          const user = pendingUsersData.find(u => u.id === userId);
          
          if (user) {
            if (user.phone) {
              // Normalize phone: keep only digits, handle Indian numbers
              let digits = user.phone.replace(/\D/g, '');
              
              // If starts with 91, keep it; if starts with 0, strip it; else assume Indian and add 91
              if (digits.startsWith('91')) {
                // already has country code
              } else if (digits.startsWith('0')) {
                digits = digits.substring(1); // remove leading 0
              }
              // Ensure 10 digits (without country code)
              if (digits.length === 10) {
                digits = '91' + digits;
              } else if (digits.length === 12 && digits.startsWith('91')) {
                // already good
              } else {
                // fallback: use as-is, but log warning
                console.warn('Unusual phone format:', user.phone);
              }

              const approvalMessage = `🎓 *Welcome to Brilliance Academy!*\n\n` +
                `Dear ${user.full_name},\n\n` +
                `Your registration has been approved! You can now log in to your account.\n\n` +
                `Login Email: ${user.email}\n` +
                `Website: http://localhost:3000/login.html\n\n` +
                `We're excited to have you join us! 🎉`;

              const encodedMessage = encodeURIComponent(approvalMessage);
              window.open(`https://wa.me/${digits}?text=${encodedMessage}`, '_blank');
            } else {
              showToast('User approved (no phone number for WhatsApp)', 'success');
            }
          }

          await loadPendingUsers();
          await loadUsers();
          await loadStats();
        } else {
          showToast(data.message || 'Failed to approve user', 'error');
        }
      } catch (error) {
        console.error('Approve error:', error);
        showToast('Connection error', 'error');
      }
    }
  );
}

function renderUsersTable() {
    const tbody = document.getElementById('usersTableBody');

    if (usersData.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="empty-cell">
            <i class="fas fa-users"></i>
            <p>No members found</p>
          </td>
        </tr>
      `;
      return;
    }

    // Pagination
    const startIndex = (currentUserPage - 1) * usersPerPage;
    const endIndex = startIndex + usersPerPage;
    const paginatedUsers = usersData.slice(startIndex, endIndex);

    tbody.innerHTML = paginatedUsers.map(user => `
    <tr>
      <td><input type="checkbox" class="user-checkbox" data-id="${user.id}"></td>
      <td>#${user.id}</td>
      <td class="user-name">
        <div class="user-avatar-small">
          <i class="fas fa-user"></i>
        </div>
        ${escapeHtml(user.full_name)}
      </td>
      <td><a href="mailto:${escapeHtml(user.email)}">${escapeHtml(user.email)}</a></td>
      <td>${user.phone || '-'}</td>
      <td>${formatDate(user.created_at)}</td>
      <td>
        <span class="status-badge ${user.is_approved ? 'approved' : 'pending'}">
          ${user.is_approved ? 'Approved' : 'Pending'}
        </span>
      </td>
      <td>
        <div class="action-buttons-cell">
          <button class="btn-icon btn-view" data-id="${user.id}" title="View">
            <i class="fas fa-eye"></i>
          </button>
          <button class="btn-icon btn-delete" data-id="${user.id}" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

    tbody.querySelectorAll('.btn-view').forEach(btn => {
        btn.addEventListener('click', () => viewUser(parseInt(btn.dataset.id)));
    });
    tbody.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', () => deleteUser(parseInt(btn.dataset.id)));
    });

    updateUserPagination();
}

function updateUserPagination() {
    const totalPages = Math.ceil(usersData.length / usersPerPage);
    const pageInfo = document.getElementById('userPageInfo');
    const prevBtn = document.getElementById('prevUserBtn');
    const nextBtn = document.getElementById('nextUserBtn');

    pageInfo.textContent = `Page ${currentUserPage} of ${totalPages || 1}`;
    prevBtn.disabled = currentUserPage <= 1;
    nextBtn.disabled = currentUserPage >= totalPages;
}

function prevUserPage() {
    if (currentUserPage > 1) {
        currentUserPage--;
        renderUsersTable();
    }
}

function nextUserPage() {
    const totalPages = Math.ceil(usersData.length / usersPerPage);
    if (currentUserPage < totalPages) {
        currentUserPage++;
        renderUsersTable();
    }
}

function filterUsers() {
    const searchTerm = document.getElementById('userSearchInput').value.toLowerCase();
    const filteredUsers = usersData.filter(user =>
        user.full_name.toLowerCase().includes(searchTerm) ||
        user.email.toLowerCase().includes(searchTerm) ||
        (user.phone && user.phone.includes(searchTerm))
    );

    const tbody = document.getElementById('usersTableBody');
  if (filteredUsers.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="empty-cell">
            <i class="fas fa-search"></i>
            <p>No members match your search</p>
          </td>
        </tr>
      `;
      return;
  }

    tbody.innerHTML = filteredUsers.map(user => `
        <tr>
            <td><input type="checkbox" class="user-checkbox" data-id="${user.id}"></td>
            <td>#${user.id}</td>
            <td class="user-name">
                <div class="user-avatar-small">
                    <i class="fas fa-user"></i>
                </div>
                ${escapeHtml(user.full_name)}
            </td>
            <td><a href="mailto:${escapeHtml(user.email)}">${escapeHtml(user.email)}</a></td>
            <td>${user.phone || '-'}</td>
            <td>${formatDate(user.created_at)}</td>
            <td>
                <div class="action-buttons-cell">
                    <button class="btn-icon btn-view" data-id="${user.id}" title="View">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn-icon btn-delete" data-id="${user.id}" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    tbody.querySelectorAll('.btn-view').forEach(btn => {
        btn.addEventListener('click', () => viewUser(parseInt(btn.dataset.id)));
    });
    tbody.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', () => deleteUser(parseInt(btn.dataset.id)));
    });
}

function sortUsers() {
    const sortBy = document.getElementById('userSortBy').value;

    switch (sortBy) {
        case 'newest':
            usersData.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            break;
        case 'oldest':
            usersData.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
            break;
        case 'name':
            usersData.sort((a, b) => a.full_name.localeCompare(b.full_name));
            break;
        case 'email':
            usersData.sort((a, b) => a.email.localeCompare(b.email));
            break;
    }

    currentUserPage = 1;
    renderUsersTable();
}

async function deleteUser(userId) {
    showConfirmModal(
        'Delete Member',
        'Are you sure you want to delete this member? This action cannot be undone.',
        async () => {
            try {
                const response = await fetch(`/api/admin/users/${userId}`, {
                    method: 'DELETE',
                    credentials: 'include'
                });
                const data = await response.json();

                if (data.success) {
                    showToast('Member deleted successfully', 'success');
                    await loadUsers();
                    await loadStats();
                } else {
                    showToast(data.message || 'Failed to delete member', 'error');
                }
            } catch (error) {
                console.error('Delete error:', error);
                showToast('Connection error', 'error');
            }
        }
    );
}

function viewUser(userId) {
    const user = usersData.find(u => u.id === userId);
    if (user) {
        const statusBadge = user.is_approved 
          ? `<span class="status-badge approved">Approved</span>` 
          : `<span class="status-badge pending">Pending</span>`;
        
        const modalBody = document.getElementById('contactModalBody');
        modalBody.innerHTML = `
            <div class="contact-detail">
                <div class="detail-row">
                    <label><i class="fas fa-user"></i> Name:</label>
                    <span>${escapeHtml(user.full_name)}</span>
                </div>
                <div class="detail-row">
                    <label><i class="fas fa-envelope"></i> Email:</label>
                    <span><a href="mailto:${escapeHtml(user.email)}">${escapeHtml(user.email)}</a></span>
                </div>
                <div class="detail-row">
                    <label><i class="fas fa-phone"></i> Phone:</label>
                    <span>${user.phone ? escapeHtml(user.phone) : 'Not provided'}</span>
                </div>
                <div class="detail-row">
                    <label><i class="fas fa-calendar"></i> Joined:</label>
                    <span>${formatDate(user.created_at)}</span>
                </div>
                <div class="detail-row">
                    <label><i class="fas fa-check-circle"></i> Status:</label>
                    <span>${statusBadge}</span>
                </div>
            </div>
        `;

        const modalFooter = document.querySelector('#contactModal .modal-footer');
        const closeBtn = document.createElement('button');
        closeBtn.className = 'btn-secondary';
        closeBtn.textContent = 'Close';
        closeBtn.addEventListener('click', closeContactModal);
        modalFooter.innerHTML = '';
        modalFooter.appendChild(closeBtn);

        document.querySelector('#contactModal .modal-header h3').textContent = 'Member Details';
        document.getElementById('contactModal').classList.add('active');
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

function filterContacts(filter) {
    currentContactFilter = filter;

    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.classList.remove('active');
    });

    document.querySelector(`.filter-tab[data-filter="${filter}"]`).classList.add('active');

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

function showSection(sectionId) {
    const targetSection = document.getElementById(sectionId + 'Section');
    if (!targetSection) {
        return;
    }

    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.section === sectionId) {
            item.classList.add('active');
        }
    });

    document.querySelectorAll('.admin-content').forEach(section => {
        section.classList.remove('active');
    });
    targetSection.classList.add('active');

  const titles = {
      'dashboard': 'Dashboard',
      'users': 'Member Management',
      'pending': 'Pending Approvals',
      'contacts': 'Contact Messages',
      'analytics': 'Analytics'
  };
    document.getElementById('pageTitle').textContent = titles[sectionId] || 'Dashboard';

    if (window.innerWidth <= 768) {
        document.getElementById('adminSidebar').classList.remove('active');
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

function showConfirmModal(title, message, callback) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    confirmCallback = callback;
    document.getElementById('confirmModal').classList.add('active');
}

function closeConfirmModal() {
    document.getElementById('confirmModal').classList.remove('active');
    confirmCallback = null;
}

function confirmAction() {
    if (confirmCallback) {
        confirmCallback();
    }
    closeConfirmModal();
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('adminToast');
    toast.textContent = message;
    toast.className = `admin-toast ${type} show`;

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function updateRecentActivity() {
    const activityList = document.getElementById('recentActivity');

    if (usersData.length === 0) {
        activityList.innerHTML = `
            <div class="activity-item">
                <div class="activity-icon">
                    <i class="fas fa-info-circle"></i>
                </div>
                <div class="activity-content">
                    <p>No recent activity</p>
                    <span class="activity-time">New registrations will appear here</span>
                </div>
            </div>
        `;
        return;
    }

    const recentUsers = usersData.slice(0, 5);
    activityList.innerHTML = recentUsers.map(user => `
        <div class="activity-item">
            <div class="activity-icon new-user">
                <i class="fas fa-user-plus"></i>
            </div>
            <div class="activity-content">
                <p><strong>${escapeHtml(user.full_name)}</strong> registered as a member</p>
                <span class="activity-time">${formatDate(user.created_at)}</span>
            </div>
        </div>
    `).join('');
}

// Utility functions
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
