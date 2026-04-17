// Members Page JavaScript

let adminSession = null;
let usersData = [];
let currentUserPage = 1;
let usersPerPage = 10;
let selectedUserId = null;
let confirmCallback = null;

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

  document.querySelector('.btn-refresh').addEventListener('click', loadUsers);
  document.getElementById('userSearchInput').addEventListener('input', filterUsers);
  document.getElementById('userSortBy').addEventListener('change', sortUsers);
  document.getElementById('prevUserBtn').addEventListener('click', prevUserPage);
  document.getElementById('nextUserBtn').addEventListener('click', nextUserPage);

  // User modal
  document.querySelector('#userModal .modal-close').addEventListener('click', closeUserModal);
  document.querySelector('#userModal .btn-secondary').addEventListener('click', closeUserModal);
  document.getElementById('deleteUserBtn').addEventListener('click', confirmDeleteUser);

  // Confirm modal
  document.querySelector('#confirmModal .modal-close').addEventListener('click', closeConfirmModal);
  document.querySelector('#confirmModal .btn-secondary').addEventListener('click', closeConfirmModal);
  document.getElementById('confirmBtn').addEventListener('click', confirmAction);
}

    document.querySelector('.btn-refresh').addEventListener('click', async () => {
    await loadUsers();
    await loadPendingCount();
  });
    document.getElementById('userSearchInput').addEventListener('input', filterUsers);
    document.getElementById('userSortBy').addEventListener('change', sortUsers);
    document.getElementById('prevUserBtn').addEventListener('click', prevUserPage);
    document.getElementById('nextUserBtn').addEventListener('click', nextUserPage);

    document.querySelector('.modal-close[onclick="closeUserModal()"]')?.addEventListener('click', closeUserModal);
    document.querySelector('.btn-secondary[onclick="closeUserModal()"]')?.addEventListener('click', closeUserModal);
    document.getElementById('deleteUserBtn').addEventListener('click', confirmDeleteUser);
    document.querySelector('.modal-close[onclick="closeConfirmModal()"]')?.addEventListener('click', closeConfirmModal);
    document.querySelectorAll('.btn-secondary[onclick="closeConfirmModal()"]').forEach(btn => {
        btn.addEventListener('click', closeConfirmModal);
    });
    document.getElementById('confirmBtn').addEventListener('click', confirmAction);
}

async function checkAdminSession() {
    try {
        const response = await fetch('/api/admin/session', { credentials: 'include' });
        const data = await response.json();

        if (!data.loggedIn) {
            window.location.href = '/admin-login.html';
        } else {
            adminSession = data.admin;
            loadUsers();
        }
    } catch (error) {
        console.error('Session check failed:', error);
        window.location.href = '/admin-login.html';
    }
}

async function loadUsers() {
    try {
        const response = await fetch('/api/admin/users', { credentials: 'include' });
        const data = await response.json();

        if (data.success) {
            usersData = data.users;
            renderUsersTable();
        } else {
            showToast('Failed to load users', 'error');
        }
    } catch (error) {
        console.error('Failed to load users:', error);
        showToast('Connection error', 'error');
    }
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
                    <button class="btn-icon btn-view" onclick="viewUser(${user.id})" title="View">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn-icon btn-delete" onclick="deleteUser(${user.id})" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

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
              <span class="status-badge ${user.is_approved ? 'approved' : 'pending'}">
                  ${user.is_approved ? 'Approved' : 'Pending'}
              </span>
          </td>
          <td>
              <div class="action-buttons-cell">
                  <button class="btn-icon btn-view" onclick="viewUser(${user.id})" title="View">
                      <i class="fas fa-eye"></i>
                  </button>
                  <button class="btn-icon btn-delete" onclick="deleteUser(${user.id})" title="Delete">
                      <i class="fas fa-trash"></i>
                  </button>
              </div>
          </td>
      </tr>
  `).join('');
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

function viewUser(userId) {
    const user = usersData.find(u => u.id === userId);
  if (user) {
      selectedUserId = userId;
      const statusBadge = user.is_approved 
        ? `<span class="status-badge approved">Approved</span>` 
        : `<span class="status-badge pending">Pending</span>`;
      
      const modalBody = document.getElementById('userModalBody');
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
      document.getElementById('userModal').classList.add('active');
  }
}

function closeUserModal() {
    document.getElementById('userModal').classList.remove('active');
    selectedUserId = null;
}

function confirmDeleteUser() {
    if (!selectedUserId) return;
    showConfirmModal(
        'Delete Member',
        'Are you sure you want to delete this member? This action cannot be undone.',
        async () => {
            try {
                const response = await fetch(`/api/admin/users/${selectedUserId}`, {
                    method: 'DELETE',
                    credentials: 'include'
                });
                const data = await response.json();

                if (data.success) {
                    showToast('Member deleted successfully', 'success');
                    closeUserModal();
                    loadUsers();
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

function deleteUser(userId) {
    selectedUserId = userId;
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
                    loadUsers();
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
