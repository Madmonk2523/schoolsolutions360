const {test}=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../api/buyer-request');
function res(){return {statusCode:0,body:null,setHeader(){},status(n){this.statusCode=n;return this},json(x){this.body=x;return this}}}
test('both requests route to the fixed recipient with precise subject and reply-to; preview never sends',async()=>{
 const old={...process.env},prev=global.fetch;
 try{
 process.env.RESEND_API_KEY='fake';process.env.QUOTE_FROM='fake@example.org';process.env.VERCEL_ENV='production';let calls=[];
 global.fetch=async(u,o)=>{calls.push(JSON.parse(o.body));return {ok:true,json:async()=>({id:'mock-id'})}};
 let body={name:'Test',organization:'Mock',role:'Buyer',email:'test@example.org',kind:'vendor',documents:'W-9',attachment:{filename:'mock.txt',content:'dGVzdA=='}};
 let r=res();await handler({method:'POST',body},r);assert.equal(r.body.accepted,true);assert.equal(calls[0].subject,'Vendor document request');assert.equal(calls[0].reply_to,'test@example.org');assert.deepEqual(calls[0].to,['sales@schoolsolutions360.com']);assert.equal(calls[0].attachments[0].filename,'mock.txt');
 r=res();await handler({method:'POST',body:{...body,kind:'price',state:'NY',attachment:undefined}},r);assert.equal(r.body.accepted,true);assert.equal(calls[1].subject,'Price sheet request');assert.equal(calls[1].attachments,undefined);
 process.env.VERCEL_ENV='preview';r=res();await handler({method:'POST',body},r);assert.equal(r.statusCode,503);assert.equal(calls.length,2);
 }finally{global.fetch=prev;process.env=old}
})
