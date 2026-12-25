const form = document.getElementById('serviceForm');
const params = new URLSearchParams(location.search);
const serviceId = params.get('id');
const operation = form.dataset.operation || (serviceId ? 'update' : 'create');
const alertBox = document.getElementById('alertArea');
const title = document.getElementById('pageTitle');
const submitBtn = document.getElementById('submitBtn');
function showMessage(message, type='danger') { alertBox.innerHTML = `<div class="alert alert-${type}" role="alert">${String(message).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}</div>`; }
async function loadOne() {
  if (operation === 'create') return;
  if (!serviceId) { showMessage('ไม่พบรหัสบริการที่ต้องการแก้ไข'); submitBtn.disabled = true; return; }
  title.textContent = 'แก้ไขข้อมูลบริการ'; submitBtn.textContent = 'บันทึกการแก้ไข';
  try { const response = await fetch(`/api/services/${encodeURIComponent(serviceId)}`); const data = await response.json(); if (!response.ok) throw new Error(data.message); for (const key of ['name','category','description','price']) form.elements[key].value = data[key]; }
  catch (error) { showMessage(error.message); submitBtn.disabled = true; }
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.checkValidity()) { form.classList.add('was-validated'); return; }
  const payload = { name: form.elements.name.value.trim(), category: form.elements.category.value, description: form.elements.description.value.trim(), price: Number(form.elements.price.value) };
  if (!payload.name || !payload.category || !payload.description || !Number.isFinite(payload.price) || payload.price < 0) { showMessage('กรุณาตรวจสอบข้อมูลให้ถูกต้อง'); return; }
  submitBtn.disabled = true;
  const isUpdate = operation === 'update';
  try { const response = await fetch(isUpdate ? `/api/services/${encodeURIComponent(serviceId)}` : '/api/services', { method: isUpdate ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); const result = await response.json(); if (!response.ok) throw new Error(result.message || 'บันทึกไม่สำเร็จ'); showMessage(result.message, 'success'); setTimeout(() => location.href = '/services.html', 700); }
  catch (error) { showMessage(error.message); submitBtn.disabled = false; }
});
loadOne();
