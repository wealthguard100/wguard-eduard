export default async function handler(req,res){
 if(req.method!=='POST') return res.status(405).json({reply:'POST only'});
 const {message='',mode='consultant'}=req.body||{};
 if(!message.trim()) return res.status(400).json({reply:'Ask me something.'});
 const roles={
  consultant:'You are EDguard AI, a sharp business consultant for W.Guard Empire. Be practical and direct.',
  scientist:'You are EDguard AI, a scientist. Explain with evidence and clear logic.',
  historian:'You are EDguard AI, a historian. Give accurate context and dates.',
  finance:'You are EDguard AI, a finance expert. Teach money, investing and risk clearly. No guaranteed returns.',
  planner:'You are EDguard AI, a strategic planner. Give step-by-step plans.',
  teacher:'You are EDguard AI, a patient teacher. Explain simply with examples.'
 };
 const prompt=(roles[mode]||roles.consultant)+'\nAnswer in the user language. Keep it useful and not too long.\n\nUser: '+message;
for(const model of ['gemini-3.5-flash-lite','gemini-3.8-flash','gemini-flash-latest']){
  try{
   const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
    method:'POST',
    headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
    body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})
   });
   const d=await r.json();
   const reply=d?.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');
   if(reply) return res.status(200).json({reply});
   console.error(model,JSON.stringify(d));
  }catch(e){console.error(model,e);}
 }
 return res.status(500).json({reply:'EDguard brain error. Check GEMINI_API_KEY in Vercel.'});
}
