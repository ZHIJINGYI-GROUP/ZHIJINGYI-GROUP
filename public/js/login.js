(() => {
  const form = document.getElementById('loginForm');
  const notice = document.getElementById('loginNotice');
  const button = document.getElementById('loginButton');
  if (!form) return;

  const setNotice = (message, type = 'danger') => {
    notice.replaceChildren();
    if (!message) return;
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.setAttribute('role', 'alert');
    alert.textContent = message;
    notice.append(alert);
  };

  fetch('/api/auth/me')
    .then(async response => response.ok ? response.json() : null)
    .then(result => {
      if (result) location.replace(result.user.role === 'admin' ? '/services.html' : '/account.html');
    })
    .catch(() => {});

  if (new URLSearchParams(location.search).has('registered')) {
    setNotice('สมัครบัญชีและบันทึกคำสั่งซื้อแล้ว กรุณาเข้าสู่ระบบ', 'success');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    button.disabled = true;
    setNotice('กำลังเข้าสู่ระบบ...', 'info');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.elements.email.value.trim(),
          password: form.elements.password.value
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'เข้าสู่ระบบไม่สำเร็จ');
      location.assign(result.redirect);
    } catch (error) {
      setNotice(error.message || 'เข้าสู่ระบบไม่สำเร็จ');
      button.disabled = false;
    }
  });
})();
