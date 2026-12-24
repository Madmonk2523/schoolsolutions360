(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  $('#year').textContent = new Date().getFullYear();
  const toggle = $('.nav-toggle'), nav = $('#navigation');
  const close = () => { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); };
  toggle.addEventListener('click', () => { const open = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open)); });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
  document.addEventListener('click', (e) => { if (!nav.contains(e.target) && !toggle.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { close(); toggle.focus(); } });
  window.addEventListener('resize', () => { if (innerWidth > 850) close(); });
  window.addEventListener('pageshow', close);
  $('.print-button')?.addEventListener('click', () => window.print());
  // School-themed pen and checklist motion runs once, never loops.
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionTargets = document.querySelectorAll('.school-visual, .pencil-underline, .steps, .cap-journey');
  let motionObserver;
  function configureMotion() {
    motionObserver?.disconnect();
    motionTargets.forEach(el => el.classList.remove('school-motion'));
    if (motionQuery.matches || !('IntersectionObserver' in window)) return;
    motionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('school-motion');
          motionObserver.unobserve(entry.target);
        }
      });
    }, {threshold: 0.2});
    motionTargets.forEach(el => motionObserver.observe(el));
  }
  configureMotion();
  motionQuery.addEventListener?.('change', configureMotion);
  const form = $('#quoteForm');
  if (!form) return;
  const status = $('#formStatus'), fileInput = $('#listFile'), area = $('#upload'), submit = $('.submit-button');
  let selectedFile = null, manualFile = null, pending = false;
  const types = /\.(pdf|xlsx?|csv|docx?|txt|jpe?g|png)$/i;
  function selectFile(file) {
    $('.file-error').textContent = '';
    selectedFile = null; manualFile = null;
    if (file && (!types.test(file.name) || file.size > 2 * 1024 * 1024 || !file.size)) {
      manualFile=file.name;
      $('.file-error').textContent = 'This file cannot upload here. Choose a supported non-empty file up to 2 MB, or attach it to the email below. Your quote details are kept.';
      $('#emailFallback').hidden=false;
      updateEmail();
      fileInput.value = '';
    } else selectedFile = file || null;
    $('.file-details').hidden = !selectedFile && !manualFile;
    $('#fileName').textContent = selectedFile ? `${selectedFile.name} (${Math.ceil(selectedFile.size / 1024)} KB)` : (manualFile ? manualFile+' (attach manually)' : '');
    updateEmail();
  }
  fileInput.addEventListener('change', () => selectFile(fileInput.files[0]));
  $('#removeFile').addEventListener('click', () => { fileInput.value = ''; selectFile(null); fileInput.focus(); });
  ['dragenter', 'dragover'].forEach(name => area.addEventListener(name, e => { e.preventDefault(); area.classList.add('dragging'); }));
  ['dragleave', 'drop'].forEach(name => area.addEventListener(name, e => { e.preventDefault(); area.classList.remove('dragging'); }));
  area.addEventListener('drop', e => { fileInput.value = ''; selectFile(e.dataTransfer.files[0]); });
  const labels = {name:'Name', organization:'Organization', role:'Role', email:'Email', phone:'Phone', funding:'Funding', quantity:'Students or families', zip:'Delivery ZIP', timeline:'Needed by', ship:'Ship to', notes:'Notes'};
  let emailText = '';
  function updateEmail() {
    const data = Object.fromEntries(Object.keys(labels).map(key => [key, form.elements[key].value.trim()]));
    data.selections = window.ss360Selections?.() || '';
    const details = Object.entries(labels).filter(([key])=>data[key]).map(([key, title])=>title+': '+data[key]).join('\n');
    emailText = details + (data.selections ? '\n\nItems and kits:\n'+data.selections : '') + ((selectedFile || manualFile) ? '\n\nPlease attach: '+(selectedFile?.name||manualFile) : '');
    $('#completeQuote').value = emailText;
    const body = encodeURIComponent(emailText);
    const prefix = 'mailto:sales@schoolsolutions360.com?subject='+encodeURIComponent('Quote request: '+(data.organization || 'School Solutions 360'));
    $('#emailDraft').href = body.length <= 1650 ? prefix+'&body='+body : prefix+'&body='+encodeURIComponent('Please paste the complete request displayed beneath the quote form.');
    $('#emailDraft').textContent = body.length <= 1650 ? 'Open email with your details' : 'Open email (paste copied request)';
    return data;
  }
  $('#copyQuote').addEventListener('click', async () => {
    updateEmail();
    try { await navigator.clipboard.writeText(emailText); status.textContent = 'Request copied. Paste it into your email and attach your list if needed.'; }
    catch { status.textContent = 'Unable to copy automatically. Select the complete request below and copy it manually.'; }
  });
  form.addEventListener('input', updateEmail);
  fileInput.addEventListener('change', updateEmail);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (pending) return;
    const invalid = form.querySelector(':invalid');
    if (invalid) { for(let e=invalid.parentElement;e&&e!==form;e=e.parentElement) if(e.tagName==='DETAILS') e.open=true; }
    if (!form.reportValidity()) return;
    if ($('.file-error').textContent) { status.textContent = 'This file cannot upload. Nothing was sent. Use the email option below and attach the file manually.'; $('#emailFallback').hidden=false; updateEmail(); return; }
    pending = true; submit.disabled = true; submit.textContent = 'Sending request…'; status.className = 'form-status'; status.textContent = 'Sending your request. Please keep this page open.';
    const payload = updateEmail();
    if (!selectedFile && !payload.selections && !payload.notes) {
      status.textContent = 'Choose an item, upload a list, or tell us what you need in Notes.';
      pending=false; submit.disabled=false; submit.textContent='Get my quote'; return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      if (selectedFile) {
        const content = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.onerror = reject; reader.readAsDataURL(selectedFile); });
        payload.attachment = {filename:selectedFile.name, content};
      }
      const response = await fetch('/api/quote', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload), signal:controller.signal});
      const result = await response.json();
      if (!response.ok || !result.accepted) throw new Error(result.code === 'NOT_CONFIGURED' ? 'NOT_CONFIGURED' : 'DELIVERY_UNCONFIRMED');
      status.className = 'form-status success'; status.textContent = 'Your request was accepted for delivery. Quotes within 2 business days. Itemized and ready for your PO.';
      $('#emailFallback').hidden = true;
      form.reset(); selectFile(null);
    } catch (err) {
      status.className = 'form-status error';
      status.textContent = err.message === 'NOT_CONFIGURED' ? 'Online submission is not connected yet. Nothing was sent. Your details are still here. Please email your request below.' : 'We could not confirm delivery. Your details are still here. You can email your request below; mention this attempt to help avoid duplicates.';
      updateEmail(); $('#emailFallback').hidden = false;
    } finally { clearTimeout(timeout); pending = false; submit.disabled = false; submit.innerHTML = 'Get my quote'; }
  });
})();

