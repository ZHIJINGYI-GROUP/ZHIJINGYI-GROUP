const pricePlans = document.getElementById('pricePlans');
const pricePlanStatus = document.getElementById('pricePlanStatus');

function escapePriceHtml(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

async function loadPricePlans() {
  try {
    const response = await fetch('/api/services?category=Package');
    const plans = await response.json();
    if (!response.ok) throw new Error(plans.message || 'โหลดแพ็กเกจไม่สำเร็จ');
    if (!Array.isArray(plans) || plans.length === 0) throw new Error('ยังไม่มีแพ็กเกจในระบบบริการ');

    const order = ['Basic', 'Standard', 'Premium'];
    plans.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    pricePlans.innerHTML = plans.map(plan => {
      const description = String(plan.description || '').split(/\r?\n/).filter(Boolean);
      const summary = description.shift() || '';
      const tag = plan.name === 'Basic' ? 'STARTER' : plan.name === 'Standard' ? 'POPULAR' : 'ENTERPRISE';
      const price = Number(plan.price) === 0
        ? '<span class="fw-bold fs-5">ติดต่อเพื่อประเมินราคา</span>'
        : `<span class="ph">¥${Number(plan.price).toLocaleString('th-TH')}</span>`;
      const features = description.map(feature =>
        `<li><i class="bi bi-check2-circle text-success me-2"></i>${escapePriceHtml(feature)}</li>`
      ).join('');
      const popular = plan.name === 'Standard';
      return `<div class="col"><div class="card p-4${popular ? ' pop' : ''}">
        <h3 class="h4">${escapePriceHtml(plan.name)} <span class="badge ${popular ? 'text-bg-success' : 'text-bg-dark'} ms-1 fs-6">${tag}</span></h3>
        <p class="my-3">${price}</p>
        <p class="text-secondary">${escapePriceHtml(summary)}</p>
        <ul class="list-unstyled mb-4">${features}</ul>
        <a href="/register.html?plan=${encodeURIComponent(plan._id)}" class="btn ${popular ? 'btn-jade' : 'btn-outline-ink'} mt-auto">เลือกแพ็กเกจ</a>
      </div></div>`;
    }).join('');
  } catch (error) {
    pricePlans.innerHTML = '<div class="col-12 text-center text-danger">ไม่สามารถโหลดแพ็กเกจได้</div>';
    pricePlanStatus.textContent = error.message;
  }
}

loadPricePlans();
