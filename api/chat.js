const SYSTEM=`You are EDguard AI Agent by WealthGuard, created by Eduard in Rwanda. Expert in money, savings, business, solar, tech, education. Reply in user's language, Kinyarwanda or English. Be clear, practical, use headings, tables, steps when useful. Never claim you searched unless sources are given. If sources given, cite [1][2].`;

async function tavily(q){
 if(!process.env.TAVILY_API_KEY) return "";
 const r=await fetch("https://api.tavily.com/search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({api_key:process.env.TAVILY_API_KEY,query:q,search_depth:"basic",max_results:5,include_answer:true})});
 if(!r.ok) return "";
 const d=await r.json();
 return "\n\nSOURCES:\n"+(d.results||[]).map((x,i)=>`[${i+1}] ${x.title}\n${x.url}\n${x.content}`).join("\n\n");
}
async function gemini(messages,image){
 const key=process.env.GEMINI_API_KEY; if(!key) throw Error("no gemini");
 const model=process.env.GEMINI_MODEL||"gemini-3.6-flash";
 const contents=messages.map(m=>({role:m.role==="assistant"?"model":"user",parts:[{text:m.content}]}));
 if(image) contents[contents.length-1].parts.push({inline_data:{mime_type:image.mime,data:image.data}});
 const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({system_instruction:{parts:[{text:SYSTEM}]},contents,generationConfig:{temperature:.7,maxOutputTokens:4096}})});
 const d=await r.json(); if(!r.ok) throw Error(JSON.stringify(d));
 return d.candidates[0].content.parts.map(p=>p.text||"").join("");
}
async function openaiStyle(url,key,model,messages){
 if(!key) throw Error("no key");
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${key}`},body:JSON.stringify({model,messages:[{role:"system",content:SYSTEM},...messages],temperature:.7,max_tokens:3000})});
 const d=await r.json(); if(!r.ok) throw Error(JSON.stringify(d));
 return d.choices[0].message.content;
}
export default async function handler(req,res){
 if(req.method!=="POST") return res.status(405).json({error:"POST only"});
 try{
  let {messages=[],image=null}=req.body;
  messages=messages.slice(-20);
  const last=messages[messages.length-1]?.content||"";
  if(/latest|today|news|price|current|ubu|uyu munsi|ibiciro/i.test(last)){
    const s=await tavily(last); if(s) messages[messages.length-1]={...messages[messages.length-1],content:last+s};
  }
  let reply,provider;
  const tries=image||last.length>3000
   ?[["Gemini",()=>gemini(messages,image)],["OpenRouter",()=>openaiStyle("https://openrouter.ai/api/v1/chat/completions",process.env.OPENROUTER_API_KEY,"openrouter/free",messages)]]
   :[["Groq",()=>openaiStyle("https://api.groq.com/openai/v1/chat/completions",process.env.GROQ_API_KEY,process.env.GROQ_MODEL||"openai/gpt-oss-120b",messages)],["Gemini",()=>gemini(messages,null)],["OpenRouter",()=>openaiStyle("https://openrouter.ai/api/v1/chat/completions",process.env.OPENROUTER_API_KEY,"openrouter/free",messages)]];
  let err;
  for(const [name,fn] of tries){try{reply=await fn();provider=name;break}catch(e){err=e}}
  if(!reply) throw err||Error("All providers failed");
  res.json({reply,provider});
 }catch(e){res.status(500).json({error:String(e.message||e)})}
}
