/* Zib. This is the one line a website pastes, once. It stays the same forever:
   it asks our server which Zib is the newest, checks that the file is really ours, and starts it.
   If anything fails, it does nothing at all, so it can never break the website it sits on. */
(function(){
  var me=document.currentScript;
  if(!me||!me.src||window.Pip||window.__zib)return;
  try{if(window.frameElement&&window.frameElement.hasAttribute("data-zib-reads"))return}catch(e){}
  /* a page can say it wants to be without him: <html data-zib="off"> */
  if(document.documentElement.getAttribute("data-zib")==="off")return;
  window.__zib=1;
  var home=new URL(".",me.src),off=function(){window.__zib=0};
  fetch(new URL("zib.json",home),{credentials:"omit",cache:"no-cache"})
  .then(function(r){if(!r.ok)throw 0;return r.json()})
  .then(function(m){
    if(!m||!/^zib\/[a-f0-9]{16}\/zib\.js$/.test(m.file)||!/^sha384-[A-Za-z0-9+\/]{64}$/.test(m.integrity))return off();
    var s=document.createElement("script");
    s.src=new URL(m.file,home).href;s.integrity=m.integrity;s.crossOrigin="anonymous";
    for(var k in me.dataset)s.dataset[k]=me.dataset[k];
    s.onerror=off;
    (document.head||document.documentElement).appendChild(s);
  }).catch(off);
})();
