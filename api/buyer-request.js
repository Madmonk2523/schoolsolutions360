'use strict';
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({accepted:false});
 const b=req.body;if(!b||typeof b!=='object'||!['vendor','price'].includes(b.kind))return res.status(400).json({accepted:false});
 const fields={name:120,organization:180,role:120,email:200,phone:40,state:80,documents:300};
 for(const [k,max] of Object.entries(fields))if(b[k]!=null&&(typeof b[k]!=='string'||b[k].length>max))return res.status(400).json({accepted:false});
 if(!b.name?.trim()||!b.organization?.trim()||!b.role?.trim()||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email||'')||(b.kind==='price'&&!b.state?.trim())||(b.kind==='vendor'&&!b.documents?.trim()))return res.status(400).json({accepted:false});
 let attachment;
 if(b.attachment){const a=b.attachment;if(b.kind!=='vendor'||typeof a.filename!=='string'||a.filename.length>240||/[\r\n/\\]/.test(a.filename)||! /\.(pdf|xlsx?|csv|docx?|txt|jpe?g|png)$/i.test(a.filename)||typeof a.content!=='string'||! /^[A-Za-z0-9+/]+={0,2}$/.test(a.content)||a.content.length>2796204||!Buffer.from(a.content,'base64').length||Buffer.from(a.content,'base64').length>2097152)return res.status(400).json({accepted:false});attachment={filename:a.filename,content:a.content};}
 if(process.env.VERCEL_ENV==='preview'||!process.env.RESEND_API_KEY||!process.env.QUOTE_FROM)return res.status(503).json({accepted:false,code:'NOT_CONFIGURED'});
 try{const upstream=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),body:JSON.stringify({from:process.env.QUOTE_FROM,to:['sales@schoolsolutions360.com'],reply_to:b.email,subject:b.kind==='vendor'?'Vendor document request':'Price sheet request',text:Object.keys(fields).filter(k=>b[k]).map(k=>k+': '+b[k]).join('\n'),...(attachment?{attachments:[attachment]}:{})})});const result=await upstream.json();if(!upstream.ok||!result.id)throw Error();return res.status(200).json({accepted:true});}
 catch{return res.status(502).json({accepted:false,code:'DELIVERY_UNCONFIRMED'});}
};
