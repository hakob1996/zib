/* Test bench for the voice model on the MScorpio test page. It sends visitor lines as text and shows what Zib says and does. No sound is played. For testing only. */
const P=new URLSearchParams(location.search),o=document.getElementById("o"),log=x=>{o.textContent+="\n"+x};
const LINES=(P.get("l")||"what do you do|why should I book with you and not just take an Uber|I need a ride for 8 people to a wedding in Malibu this Saturday|that sounds expensive|ok great now make me book it").split("|");
const CARS=[["c1","Executive Sedan","The quiet statement.",3,3,"Airport, Corporate, Executive","Mercedes-Benz S-Class, BMW 7 Series"],["c2","Luxury SUV","Presence and room to spare.",6,6,"Groups, Airport, Events","Cadillac Escalade, Lincoln Navigator, Chevrolet Suburban"],["c3","Sprinter Van","The whole party, one cabin.",14,12,"Corporate groups, Tours, Roadshows","Mercedes-Benz Sprinter"],["c4","Stretch Limousine","Occasions worth remembering.",10,null,"Weddings, Celebrations, Prom","Stretch Limousine"],["c5","Party Bus","The night, on wheels.",24,null,"Nights out, Private parties, Concerts","Luxury Party Bus"]];
const PAGE="Today for this visitor: "+new Date().toLocaleDateString("en-US",{weekday:"long",year:"numeric",month:"long",day:"numeric"})+", "+new Date().toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})+"\n\nWebsite text:\n"+"MScorpio Group. Premier Executive Transportation, Los Angeles. Chauffeured sedans, SUVs, limousines, and party buses, moving Los Angeles with punctuality, discretion, and white-glove service from pickup to drop-off.\nPlaces on this page: Fleet, Rides, Standard, Coverage, Reserve.\nAirport Transfers: LAX, Burbank, Long Beach and Orange County, flight-tracked, meet-and-greet, zero stress. Corporate and Events. Weddings. Nights Out. Private Parties. Concerts and Games: skip the parking, doorstep drop-off.\nThe standard: Professional Chauffeurs, vetted, background-checked. Licensed and Insured. Flight Tracking: we monitor your flight and adjust pickup automatically. 24/7 Dispatch. On-Time, Every Time: your chauffeur arrives ahead of schedule.\nCoverage: all of Los Angeles and every major airport. Phone (323) 332-7772. reservations@mscorpio.com. 24/7 by reservation. Hourly and full-day charters, 3-hour minimum on hourly reservations. We'll confirm your chauffeur and vehicle, usually within the hour."+"\n\nProducts on this page (JSON):\n"+JSON.stringify(CARS.map(c=>({id:c[0],name:c[1],text:c[2]+" "+c[3]+" Guests"+(c[4]?", "+c[4]+" Bags":"")+". "+c[5]+". "+c[6]})))+"\n\nForm on this page:\n"+"Fields: Full Name, Email, Phone, Passengers, Service (Executive Sedan, Luxury SUV, Limousine, Party Bus, Corporate Transportation, Wedding / Private Party, Airport Transfer, Other), Booking Type (Hourly (3-hour minimum), Full Day, Point-to-Point, Airport Transfer), Pickup Date (YYYY-MM-DD), Pickup Time (HH:MM), Pickup Location, Drop-off (optional), Notes (optional). Button: Request Reservation.";
/* what the real widget answers to each action, so he behaves here as on the page */
const need=["Full Name","Email","Phone","Passengers","Service","Booking Type","Pickup Date","Pickup Time","Pickup Location"],opt=["Drop-off","Notes"],have=new Set(),car=v=>[].concat(v||[]).map(id=>CARS.find(c=>c[0]===id)).filter(Boolean);
const res=f=>{const a=f.args||{};if(f.name==="show_products"){const p=car(a.product_ids);return p.length?"You are jumping to get it right now: "+p.map(c=>c[1]).join("; ")+". Keep talking to the customer.":"No such product on this page."}
 if(f.name==="point_at")return car(a.product_id).length?"You are pointing at it now.":"No such product on this page.";
 if(f.name==="put_back")return"Going back to its place.";
 if(f.name==="fill_form"){const ok=[],bad=[];for(const e of a.entries||[]){const n=String(e.field||"").toLowerCase(),k=[...need,...opt].find(x=>x.toLowerCase()===n||n.startsWith(x.toLowerCase()));if(k&&e.value){have.add(k);ok.push(k)}else bad.push(e.field+": no such field or empty")}const left=need.filter(x=>!have.has(x));return[ok.length?"Written: "+ok.join(", ")+".":"",bad.length?"Not written: "+bad.join("; ")+".":"",left.length?"Still needed: "+left.join(", ")+".":"Everything needed is filled in. Ask the customer to check it and press \"Request Reservation\" themselves. It is not sent yet."].filter(Boolean).join(" ")}
 if(f.name==="go_to")return"You are there now.";return"Done."};
/* typed talks go through the text engine: add ?mode=type */
async function typed(){o.textContent="typed test, MScorpio";const url="https://zib.heyzib.workers.dev/api/say?site=mscorpio&name=Zib&mood=friendly&talk=short"+(P.get("tm")?"&tm="+encodeURIComponent(P.get("tm")):"")+(P.get("think")?"&think="+encodeURIComponent(P.get("think")):"");
 let hello="";try{const g=await (await fetch(url,{cache:"no-store"})).json();hello=g.hello||"";log("Zib: "+(hello||JSON.stringify(g)))}catch(e){return log("greeting error "+e)}
 const contents=[{role:"user",parts:[{text:"[page]\n"+PAGE+"\n[start] Greeting: "+hello}]},{role:"model",parts:[{text:hello}]}];
 for(const line of LINES){log("\n> "+line);contents.push({role:"user",parts:[{text:line}]});
  for(let i=0;i<4;i++){let j;const t1=performance.now();try{const r=await fetch(url,{method:"POST",body:JSON.stringify({contents})});j=await r.json();if(!r.ok)return log("ERROR "+r.status+" "+JSON.stringify(j))}catch(e){return log("ERROR "+e)}
   contents.push(j.content);if(j.model&&j.model!==window.__m){window.__m=j.model;log("  (answered by "+j.model+")")}if(j.text)log("Zib: "+j.text+"   ["+((performance.now()-t1)/1000).toFixed(1)+" s]");if(!j.calls||!j.calls.length)break;
   log("  [does: "+j.calls.map(c=>c.name+" "+JSON.stringify(c.args)).join(" ; ")+"]");
   contents.push({role:"user",parts:j.calls.map(f=>({functionResponse:{name:f.name,...(f.id?{id:f.id}:{}),response:{result:res(f)}}}))})}
  await new Promise(r=>setTimeout(r,2200))}
 log("\nDONE")}
(async()=>{
 if(P.get("mode")==="type")return typed();
 o.textContent="voice model test, MScorpio";
 let j;try{const r=await fetch("https://zib.heyzib.workers.dev/api/pass?site=mscorpio&name=Zib&mood=friendly&talk=short",{cache:"no-store"});j=await r.json();if(!j.token)return log("pass failed "+r.status+" "+JSON.stringify(j))}catch(e){return log("pass failed "+e)}
 const ws=new WebSocket(j.ws+"?access_token="+encodeURIComponent(j.token));ws.binaryType="arraybuffer";
 let said="",i=-1,audio=0;const send=text=>ws.send(JSON.stringify({clientContent:{turns:[{role:"user",parts:[{text}]}],turnComplete:true}}));
 const next=()=>{i++;if(i>=LINES.length){log("\nDONE");ws.close();return}log("\n> "+LINES[i]);said="";audio=0;send(LINES[i])};
 ws.onopen=()=>ws.send(JSON.stringify({setup:j.setup}));
 ws.onclose=e=>{if(i<LINES.length)log("closed "+e.code+" "+(e.reason||""))};
 ws.onmessage=async e=>{let d=e.data;if(d instanceof ArrayBuffer)d=new TextDecoder().decode(d);let m;try{m=JSON.parse(d)}catch{return}
  if(m.setupComplete){send("[page]\n"+PAGE+"\n[start] Greeting: "+j.hello);return}
  const sc=m.serverContent;
  if(sc){for(const p of sc.modelTurn?.parts||[])if(p.inlineData)audio+=p.inlineData.data.length*3/4|0;
   if(sc.outputTranscription?.text)said+=sc.outputTranscription.text;
   if(sc.modelTurn||sc.outputTranscription){clearTimeout(ws.tm);ws.tm=0}
   if(sc.turnComplete&&(said.trim()||audio)){clearTimeout(ws.tm);ws.tm=setTimeout(()=>{log("Zib: "+(said.trim()||"(no words)")+"   ["+(audio/48000).toFixed(1)+" s of speech]");next()},1500)}return}
  if(m.toolCall){clearTimeout(ws.tm);ws.tm=0;log("  [does: "+(m.toolCall.functionCalls||[]).map(f=>f.name+" "+JSON.stringify(f.args)).join(" ; ")+"]");ws.send(JSON.stringify({toolResponse:{functionResponses:(m.toolCall.functionCalls||[]).map(f=>({id:f.id,name:f.name,response:{result:res(f)}}))}}))}};
 setTimeout(()=>{if(ws.readyState<2){log("time up");ws.close()}},110000);
})();
