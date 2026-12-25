(() => {
  const greeting = document.getElementById('adminGreeting');
  const ordersBody = document.getElementById('adminOrders');
  const notice = document.getElementById('adminNotice');

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const formatPrice = service => service.name === 'Premium' && Number(service.price) === 0
    ? 'ติดต่อเพื่อประเมินราคา'
    : `¥${Number(service.price).toLocaleString('th-TH')}`;
  const statusText = status => ({ pending: 'รอตรวจสอบ', approved: 'อนุมัติแล้ว', rejected: 'ไม่อนุมัติ' }[status] || status);
  const showNotice = (text, type = 'danger') => {
    notice.innerHTML = text ? `<div class="alert alert-${type}" role="status">${escapeHtml(text)}</div>` : '';
  };

  async function loadOrders() {
    showNotice('');
    try {
      const response = await fetch('/api/orders');
      const orders = await response.json();
      if (response.status === 401) return location.replace('/login.html');
      if (response.status === 403) return location.replace('/account.html');
      if (!response.ok) throw new Error(orders.message || 'โหลดคำสั่งซื้อไม่สำเร็จ');
      ordersBody.innerHTML = orders.length ? orders.map(order => `<tr>
        <td class="fw-semibold">${escapeHtml(order.customer.name)}</td>
        <td>${escapeHtml(order.customer.email)}<br><small class="text-secondary">${escapeHtml(order.customer.company)}</small></td>
        <td>${escapeHtml(order.service.name)}<br><small class="text-secondary">${escapeHtml(order.service.category)}</small></td>
        <td>${escapeHtml(formatPrice(order.service))}</td>
        <td>${new Date(order.createdAt).toLocaleDateString('th-TH')}</td>
        <td><select class="form-select form-select-sm" data-status-for="${escapeHtml(order.id)}">
          <option value="pending"${order.status === 'pending' ? ' selected' : ''}>รอตรวจสอบ</option>
          <option value="approved"${order.status === 'approved' ? ' selected' : ''}>อนุมัติแล้ว</option>
          <option value="rejected"${order.status === 'rejected' ? ' selected' : ''}>ไม่อนุมัติ</option>
        </select></td>
        <td><button class="btn btn-sm btn-outline-ink" data-save-status="${escapeHtml(order.id)}">บันทึก</button></td>
      </tr>`).join('') : '<tr><td colspan="7" class="text-center py-4 text-secondary">ยังไม่มีคำสั่งซื้อ</td></tr>';
    } catch (error) {
      ordersBody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-danger">โหลดคำสั่งซื้อไม่สำเร็จ</td></tr>';
      showNotice(error.message);
    }
  }

  ordersBody.addEventListener('click', async event => {
    const button = event.target.closest('[data-save-status]');
    if (!button) return;
    const id = button.dataset.saveStatus;
    const status = ordersBody.querySelector(`[data-status-for="${CSS.escape(id)}"]`).value;
    button.disabled = true;
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'อัปเดตสถานะไม่สำเร็จ');
      showNotice(result.message, 'success');
      await loadOrders();
    } catch (error) {
      showNotice(error.message);
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById('refreshOrders').addEventListener('click', loadOrders);
  document.querySelector('[data-logout]').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    location.assign('/login.html');
  });

  fetch('/api/auth/me')
    .then(async response => {
      if (response.status === 401) return location.replace('/login.html');
      if (!response.ok) throw new Error('ยืนยันสิทธิ์ Admin ไม่สำเร็จ');
      return response.json();
    })
    .then(result => {
      if (!result) return;
      if (result.user.role !== 'admin') return location.replace('/account.html');
      greeting.textContent = `ยินดีต้อนรับ ${result.user.fullName}`;
      loadOrders();
    })
    .catch(error => showNotice(error.message));
})();
