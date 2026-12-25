(() => {
  const greeting = document.getElementById('customerGreeting');
  const ordersBody = document.getElementById('customerOrders');
  const ordersNotice = document.getElementById('ordersNotice');
  const orderNotice = document.getElementById('orderNotice');
  const serviceChoice = document.getElementById('serviceChoice');
  const orderButton = document.getElementById('orderButton');

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const formatPrice = service => service.name === 'Premium' && Number(service.price) === 0
    ? 'ติดต่อเพื่อประเมินราคา'
    : `¥${Number(service.price).toLocaleString('th-TH')}`;
  const statusText = status => ({ pending: 'รอตรวจสอบ', approved: 'อนุมัติแล้ว', rejected: 'ไม่อนุมัติ' }[status] || status);
  const showNotice = (element, text, type = 'danger') => {
    element.innerHTML = text ? `<div class="alert alert-${type}" role="status">${escapeHtml(text)}</div>` : '';
  };

  async function loadAccount() {
    const response = await fetch('/api/auth/me');
    if (response.status === 401) return location.replace('/login.html');
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'โหลดบัญชีไม่สำเร็จ');
    if (result.user.role !== 'customer') return location.replace('/services.html');
    greeting.textContent = `${result.user.fullName} | ${result.user.email}`;
  }

  async function loadServices() {
    const response = await fetch('/api/services');
    const services = await response.json();
    if (!response.ok) throw new Error(services.message || 'โหลดรายการบริการไม่สำเร็จ');
    serviceChoice.innerHTML = services.length
      ? `<option value="">เลือกรายการบริการ</option>${services.map(service =>
        `<option value="${escapeHtml(service._id)}">${escapeHtml(service.name)} (${escapeHtml(service.category)}) - ${escapeHtml(formatPrice(service))}</option>`
      ).join('')}`
      : '<option value="">ยังไม่มีบริการให้เลือก</option>';
    orderButton.disabled = services.length === 0;
  }

  async function loadOrders() {
    ordersNotice.textContent = '';
    try {
      const response = await fetch('/api/orders');
      const orders = await response.json();
      if (response.status === 401) return location.replace('/login.html');
      if (!response.ok) throw new Error(orders.message || 'โหลดคำสั่งซื้อไม่สำเร็จ');
      ordersBody.innerHTML = orders.length ? orders.map(order => `<tr>
        <td class="fw-semibold">${escapeHtml(order.service.name)}</td>
        <td>${escapeHtml(order.service.category)}</td>
        <td>${escapeHtml(formatPrice(order.service))}</td>
        <td><span class="badge ${order.status === 'approved' ? 'text-bg-success' : order.status === 'rejected' ? 'text-bg-danger' : 'text-bg-warning'}">${escapeHtml(statusText(order.status))}</span></td>
        <td>${new Date(order.createdAt).toLocaleDateString('th-TH')}</td>
      </tr>`).join('') : '<tr><td colspan="5" class="text-center py-4 text-secondary">ยังไม่มีคำสั่งซื้อ</td></tr>';
    } catch (error) {
      ordersBody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-danger">โหลดคำสั่งซื้อไม่สำเร็จ</td></tr>';
      showNotice(ordersNotice, error.message);
    }
  }

  document.getElementById('newOrderForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!serviceChoice.value) return showNotice(orderNotice, 'กรุณาเลือกรายการบริการ');
    orderButton.disabled = true;
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceId: serviceChoice.value })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'ส่งคำสั่งซื้อไม่สำเร็จ');
      showNotice(orderNotice, result.message, 'success');
      event.target.reset();
      await loadOrders();
    } catch (error) {
      showNotice(orderNotice, error.message);
    } finally {
      orderButton.disabled = false;
    }
  });

  document.getElementById('refreshOrders').addEventListener('click', loadOrders);
  document.querySelector('[data-logout]').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    location.assign('/login.html');
  });

  Promise.all([loadAccount(), loadServices(), loadOrders()])
    .catch(error => showNotice(ordersNotice, error.message));
})();
