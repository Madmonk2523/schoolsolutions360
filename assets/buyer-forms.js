(()=>{'use strict';
let previous;
document.querySelectorAll('[data-dialog]').forEach(btn=>btn.addEventListener('click',()=>{previous=btn;document.getElementById(btn.dataset.dialog).showModal()}));
document.querySelectorAll('.buyer-dialog').forEach(d=>{d.querySelector('[data-close]').addEventListener('click',()=>d.close());d.addEventListener('close',()=>previous?.focus())});
document.querySelectorAll('.buyer-form').forEach(form=>{
 form.addEventListener('submit',async ev=>{
 ev.preventDefault(); const status=form.querySelector('.buyer-status'), fallback=form.querySelector('.buyer-fallback'), btn=form.querySelector('[type=submit]');
 const fd=new FormData(form), kind=form.dataset.kind, fields=['name','organization','role','email','phone','state'], payload={kind};
 fields.forEach(k=>payload[k]=String(fd.get(k)||'').trim());
 if(kind==='vendor'){payload.documents=fd.getAll('documents').join(', ');if(!payload.documents){status.textContent='Select at least one document.';return;}}
 const file=fd.get('attachment'), hasFile=file&&file.size;
 const subject=kind==='vendor'?'Vendor document request':'Price sheet request';
 const complete=fields.filter(k=>payload[k]).map(k=>k+': '+payload[k]).join('\n')+(payload.documents?'\nDocuments: '+payload.documents:'')+(hasFile?'\nPlease attach: '+file.name:'');
 fallback.querySelector('textarea').value=complete;
 fallback.querySelector('a').href='mailto:sales@schoolsolutions360.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(complete);
 fallback.hidden=true;btn.disabled=true;status.textContent='Sending request…';
 try{
 if(hasFile){if(file.size>2097152||! /\.(pdf|xlsx?|csv|docx?|txt|jpe?g|png)$/i.test(file.name))throw new Error('NOT_CONFIGURED');payload.attachment={filename:file.name,content:await new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)})};}
 const res=await fetch('/api/buyer-request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
 const body=await res.json();if(!res.ok||!body.accepted)throw new Error(body.code||'DELIVERY_UNCONFIRMED');
 status.textContent=kind==='vendor'?"Thanks! We'll email your documents shortly. Your request was accepted for delivery.":"Thanks! Your price sheet is on its way. Your request was accepted for delivery.";form.reset();
 }catch(err){status.textContent=err.message==='NOT_CONFIGURED'?'Online submission unavailable. Nothing was sent. Use the email option below.':'Delivery could not be confirmed. Your details are still here; mention this attempt if emailing.';fallback.hidden=false;}finally{btn.disabled=false;}
 });
});
})();
