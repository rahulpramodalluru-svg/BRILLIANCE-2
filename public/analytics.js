let adminSession = null;
let usersData = [];
let contactsData = [];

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
    await loadAnalytics();
    await loadPendingCount();
  });
}

async function checkAdminSession() {
    try {
        const response = await fetch('/api/admin/session', { credentials: 'include' });
        const data = await response.json();

        if (!data.loggedIn) {
            window.location.href = '/admin-login.html';
        } else {
            adminSession = data.admin;
            loadAnalytics();
        }
    } catch (error) {
        console.error('Session check failed:', error);
        window.location.href = '/admin-login.html';
    }
}

async function loadAnalytics() {
    try {
        const [statsRes, usersRes, contactsRes] = await Promise.all([
            fetch('/api/admin/stats', { credentials: 'include' }),
            fetch('/api/admin/users', { credentials: 'include' }),
            fetch('/api/admin/contacts', { credentials: 'include' })
        ]);

        const statsData = await statsRes.json();
        const usersDataResult = await usersRes.json();
        const contactsDataResult = await contactsRes.json();

        if (statsData.success) {
            document.getElementById('totalUsers').textContent = statsData.totalUsers || 0;
            document.getElementById('totalMessages').textContent = statsData.totalMessages || 0;
            document.getElementById('newToday').textContent = statsData.newToday || 0;
            document.getElementById('thisMonth').textContent = statsData.thisMonth || 0;
        }

        if (usersDataResult.success) {
            usersData = usersDataResult.users;
            renderRecentUsers();
        }

        if (contactsDataResult.success) {
            contactsData = contactsDataResult.contacts;
        }

        updateSummaryReport();

    } catch (error) {
        console.error('Failed to load analytics:', error);
        showToast('Failed to load analytics data', 'error');
    }
}

function renderRecentUsers() {
    const tbody = document.getElementById('recentUsersTableBody');
    const recentUsers = usersData.slice(0, 5);

    if (recentUsers.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="empty-cell">
                    <i class="fas fa-users"></i>
                    <p>No recent members</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = recentUsers.map(user => `
        <tr>
            <td>#${user.id}</td>
            <td>${escapeHtml(user.full_name)}</td>
            <td><a href="mailto:${escapeHtml(user.email)}">${escapeHtml(user.email)}</a></td>
            <td>${formatDate(user.created_at)}</td>
        </tr>
    `).join('');
}

function updateSummaryReport() {
    const unreadMessages = contactsData.filter(c => c.status === 'new').length;
    const repliedMessages = contactsData.filter(c => c.status === 'replied').length;

    document.getElementById('reportTotalUsers').textContent = usersData.length;
    document.getElementById('reportTotalMessages').textContent = contactsData.length;
    document.getElementById('reportUnreadMessages').textContent = unreadMessages;
    document.getElementById('reportRepliedMessages').textContent = repliedMessages;
    document.getElementById('reportThisMonth').textContent = document.getElementById('thisMonth').textContent;
    document.getElementById('reportLastUpdated').textContent = new Date().toLocaleString();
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