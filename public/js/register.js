(() => {
  'use strict';

  const form = document.getElementById('registrationForm');
  if (!form) return;

  const options = document.getElementById('packageOptions');
  const selectedPackage = document.getElementById('selectedPackage');
  const packagePrice = document.getElementById('packagePrice');
  const registerButton = document.getElementById('registerButton');
  const message = document.getElementById('formMessage');
  const success = document.getElementById('registrationSuccess');
  const successText = document.getElementById('registrationSuccessText');
  const planPanel = form.querySelector('[data-plan-panel]');
  const services = new Map();
  const requestedPlanId = new URLSearchParams(location.search).get('plan');
  let loadingServices = false;
  let lastLoadedAt = 0;

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  const formatPrice = service => service.name === 'Premium' && Number(service.price) === 0
    ? 'ติดต่อเพื่อประเมินราคา'
    : `¥${Number(service.price).toLocaleString('th-TH')}`;

  const updateSelection = () => {
    const selected = form.querySelector('input[name="serviceId"]:checked');
    const service = selected && services.get(selected.value);
    selectedPackage.textContent = service ? `${service.name} (${service.category})` : 'กรุณาเลือกรายการบริการ';
    packagePrice.textContent = service ? formatPrice(service) : '—';
    registerButton.disabled = services.size === 0;
  };

  const loadServices = async (force = false) => {
    if (loadingServices || (!force && Date.now() - lastLoadedAt < 10000)) return;
    loadingServices = true;
    try {
      const response = await fetch('/api/services');
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'โหลดรายการบริการไม่สำเร็จ');
      if (!Array.isArray(data)) throw new Error('ข้อมูลรายการบริการไม่ถูกต้อง');

      const previousSelection = form.querySelector('input[name="serviceId"]:checked')?.value;
      const preferredServices = ['Basic', 'Standard', 'Premium'];
      data.sort((a, b) => {
        const orderA = preferredServices.indexOf(a.name);
        const orderB = preferredServices.indexOf(b.name);
        if (orderA !== orderB) return (orderA < 0 ? preferredServices.length : orderA) - (orderB < 0 ? preferredServices.length : orderB);
        return a.name.localeCompare(b.name);
      });
      services.clear();
      for (const service of data) services.set(service._id, service);
      lastLoadedAt = Date.now();

      if (!data.length) {
        options.innerHTML = '<p class="cl-register10__hint">ยังไม่มีบริการให้เลือก สามารถเพิ่มรายการได้จาก Service List</p>';
        updateSelection();
        return;
      }

      const queryService = services.has(requestedPlanId) ? requestedPlanId : '';
      const defaultService = (previousSelection && services.has(previousSelection) ? previousSelection : '')
        || queryService
        || data.find(service => service.name === 'Standard')?._id
        || data[0]._id;
      options.innerHTML = data.map(service => {
        const description = String(service.description || '').split(/\r?\n/).filter(Boolean);
        const summary = description.shift() || '';
        const features = description.map(feature => `<li>${escapeHtml(feature)}</li>`).join('');
        const badge = service.name === 'Basic' ? 'STARTER'
          : service.name === 'Standard' ? 'POPULAR'
            : service.name === 'Premium' ? 'ENTERPRISE' : service.category;
        return `<label class="cl-register10__option">
          <input type="radio" name="serviceId" value="${escapeHtml(service._id)}"${service._id === defaultService ? ' checked' : ''} required>
          <span class="cl-register10__opt-main"><strong>${escapeHtml(service.name)} <span class="cl-register10__pop">${escapeHtml(badge)}</span></strong><small>หมวดหมู่: ${escapeHtml(service.category)}${summary ? ` | ${escapeHtml(summary)}` : ''}</small>${features ? `<ul class="cl-register10__plan-features">${features}</ul>` : ''}</span>
          <span class="cl-register10__opt-price">${escapeHtml(formatPrice(service))}</span>
        </label>`;
      }).join('');
      options.querySelectorAll('input[name="serviceId"]').forEach(input => input.addEventListener('change', updateSelection));
      updateSelection();
      if (message.textContent.startsWith('อัปเดตรายการบริการไม่สำเร็จ:')) message.textContent = '';
    } catch (error) {
      if (services.size === 0) {
        options.innerHTML = `<p class="cl-register10__error" role="alert">${escapeHtml(error.message)}</p>`;
      }
      message.textContent = `อัปเดตรายการบริการไม่สำเร็จ: ${error.message}`;
    } finally {
      loadingServices = false;
    }
  };

  form.querySelectorAll('[data-pw-toggle]').forEach(button => {
    const input = document.getElementById(button.getAttribute('aria-controls'));
    button.addEventListener('click', () => {
      const visible = input.type === 'password';
      input.type = visible ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(visible));
      button.setAttribute('aria-label', visible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน');
    });
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.textContent = '';
    form.querySelectorAll('[data-field]').forEach(field => {
      const input = field.querySelector('input');
      const error = field.querySelector('[data-error]');
      const valid = input.checkValidity();
      error.textContent = valid ? '' : input.type === 'password'
        ? 'รหัสผ่านต้องมีความยาว 10–128 ตัวอักษร'
        : input.type === 'email' ? 'กรุณากรอกอีเมลให้ถูกต้อง' : 'กรุณากรอกข้อมูลให้ครบถ้วน';
      field.classList.toggle('is-error', !valid);
    });

    if (!form.reportValidity()) return;
    const selected = form.querySelector('input[name="serviceId"]:checked');
    if (!selected) {
      message.textContent = 'กรุณาเลือกรายการบริการก่อนสร้างบัญชี';
      return;
    }

    registerButton.disabled = true;
    message.textContent = 'กำลังบันทึกข้อมูล...';
    try {
      const response = await fetch('/api/users/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.elements.fullName.value.trim(),
          company: form.elements.company.value.trim(),
          email: form.elements.email.value.trim(),
          password: form.elements.password.value,
          confirmed: form.elements.terms.checked,
          serviceId: selected.value
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'สร้างบัญชีไม่สำเร็จ');
      successText.textContent = `${result.user.fullName} สมัคร ${result.order.service.name} เรียบร้อยแล้ว`;
      form.querySelector('.cl-register10__account').hidden = true;
      planPanel.hidden = true;
      success.hidden = false;
      success.focus();
    } catch (error) {
      message.textContent = error.message || 'สร้างบัญชีไม่สำเร็จ';
      registerButton.disabled = false;
    }
  });

  loadServices(true);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) loadServices();
  });
  window.setInterval(() => {
    if (!document.hidden) loadServices();
  }, 15000);
})();
