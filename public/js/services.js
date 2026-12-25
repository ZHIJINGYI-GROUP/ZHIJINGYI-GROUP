const rows = document.getElementById('serviceRows');
const alertArea = document.getElementById('alertArea');
const databaseStatus = document.getElementById('databaseStatus');
function showAlert(message, type = 'danger') { alertArea.innerHTML = `<div class="alert alert-${type}" role="alert">${escapeHtml(message)}</div>`; }
function escapeHtml(value = '') { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
async function loadDatabaseStatus() {
  try {
    const response = await fetch('/api/health');
    const health = await response.json();
    const connected = health.database === 'connected';
    databaseStatus.innerHTML = `<div class="alert alert-${connected ? 'success' : 'warning'} mb-0" role="status"><i class="bi bi-database me-2"></i>MongoDB: ${connected ? 'เชื่อมต่อแล้ว' : 'ยังไม่ได้เชื่อมต่อ'}</div>`;
  } catch (error) {
    databaseStatus.innerHTML = '<div class="alert alert-danger mb-0" role="alert">ตรวจสอบสถานะ MongoDB ไม่สำเร็จ</div>';
  }
}
async function loadServices() {
  try {
    const response = await fetch('/api/services'); const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'โหลดข้อมูลไม่สำเร็จ');
    if (!data.length) { rows.innerHTML = '<tr><td colspan="5" class="text-center py-5 text-secondary">ยังไม่มีข้อมูลบริการ กด “เพิ่มบริการ” เพื่อเริ่มต้น</td></tr>'; return; }
    rows.innerHTML = data.map(item => `<tr><td class="fw-semibold">${escapeHtml(item.name)}</td><td>${escapeHtml(item.category)}</td><td>${escapeHtml(item.description)}</td><td class="text-end">${Number(item.price).toLocaleString('th-TH')}</td><td class="text-center text-nowrap"><a class="btn btn-sm btn-outline-primary me-1" href="/service-update.html?id=${encodeURIComponent(item._id)}">แก้ไข</a><a class="btn btn-sm btn-outline-danger" href="/service-delete.html?id=${encodeURIComponent(item._id)}">ลบ</a></td></tr>`).join('');
  } catch (error) { rows.innerHTML = '<tr><td colspan="5" class="text-center text-danger py-5">ไม่สามารถโหลดข้อมูลได้ ตรวจสอบการเชื่อมต่อ MongoDB และ Server</td></tr>'; showAlert(error.message); }
}
document.querySelector('[data-logout]').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const response = await fetch('/api/auth/logout', { method: 'POST' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'ออกจากระบบไม่สำเร็จ');
    location.assign('/login.html');
  } catch (error) {
    showAlert(error.message || 'ออกจากระบบไม่สำเร็จ');
    button.disabled = false;
  }
});
loadDatabaseStatus();
loadServices();
