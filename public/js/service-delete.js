const serviceList = document.getElementById('serviceList');
const alertArea = document.getElementById('alertArea');
let requestedServiceId = new URLSearchParams(location.search).get('id');

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function showAlert(message, type = 'danger') {
  alertArea.innerHTML = `<div class="alert alert-${type}" role="alert">${escapeHtml(message)}</div>`;
}

async function loadServices() {
  try {
    const endpoint = requestedServiceId
      ? `/api/services/${encodeURIComponent(requestedServiceId)}`
      : '/api/services';
    const response = await fetch(endpoint);
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'โหลดข้อมูลไม่สำเร็จ');
    const services = Array.isArray(result) ? result : [result];
    if (!services.length) {
      serviceList.innerHTML = '<div class="col-12"><div class="alert alert-info mb-0">ยังไม่มีข้อมูลบริการให้ลบ</div></div>';
      return;
    }

    serviceList.innerHTML = services.map(service => `
      <div class="col">
        <article class="card h-100 border rounded-4">
          <div class="card-body d-flex flex-column">
            <span class="badge text-bg-light align-self-start mb-2">${escapeHtml(service.category)}</span>
            <h2 class="h5">${escapeHtml(service.name)}</h2>
            <p class="text-secondary flex-grow-1">${escapeHtml(service.description)}</p>
            <div class="d-flex justify-content-between align-items-center gap-2">
              <span class="fw-semibold">¥${Number(service.price).toLocaleString('th-TH')}</span>
              <button class="btn btn-outline-danger" type="button" data-delete="${escapeHtml(service._id)}">
                <i class="bi bi-trash me-1"></i>ลบรายการนี้
              </button>
            </div>
          </div>
        </article>
      </div>`).join('');
  } catch (error) {
    serviceList.innerHTML = '<div class="col-12"><div class="alert alert-warning">ไม่สามารถโหลดข้อมูลได้ ตรวจสอบ Server และการเชื่อมต่อ MongoDB</div></div>';
    showAlert(error.message);
  }
}

serviceList.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete]');
  if (!button || !confirm('ยืนยันการลบบริการนี้หรือไม่? ข้อมูลจะไม่สามารถกู้คืนได้')) return;

  button.disabled = true;
  try {
    const response = await fetch(`/api/services/${encodeURIComponent(button.dataset.delete)}`, { method: 'DELETE' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'ลบข้อมูลไม่สำเร็จ');
    showAlert(result.message, 'success');
    requestedServiceId = null;
    history.replaceState(null, '', '/service-delete.html');
    await loadServices();
  } catch (error) {
    showAlert(error.message);
    button.disabled = false;
  }
});

loadServices();
