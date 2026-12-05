/* E-commerce Million: visitas, cliques (mapa de calor), rolagem e tempo na página -> Supabase (eventos_ecommercemillion).
   Não roda dentro de iframe (painel) nem com ?notrack=1. */
(function(){
 if(window.top!==window||/[?&]notrack=1/.test(location.search))return;
 var U='https://hmnhcinkmfwtutkbxejb.supabase.co/rest/v1/eventos_ecommercemillion',K='sb_publishable_U-B2cBm468M1lHoGZIzSnA_lmBsWe1S';
 var s=document.currentScript,PAGE=(s&&s.getAttribute('data-page'))||location.pathname.replace(/\/$/,'/index').slice(0,40);
 function rid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
 function st(o,k){try{var v=o.getItem(k);if(!v){v=rid();o.setItem(k,v)}return v}catch(e){return rid()}}
 var vid=st(localStorage,'em_vid'),sid=st(sessionStorage,'em_sid');
 var q=new URLSearchParams(location.search),A={};
 ['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].forEach(function(k){var v=q.get(k);if(v)A[k]=v.slice(0,300)});
 if(!A.utm_source){try{var l=JSON.parse(localStorage.getItem('em_attr_last')||'null');if(l&&Date.now()-l.at<30*864e5)['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].forEach(function(k){if(l[k])A[k]=String(l[k]).slice(0,300)})}catch(e){}}
 var fb=!!q.get('fbclid'),ref=document.referrer&&document.referrer.indexOf(location.host)<0?document.referrer.slice(0,300):null;
 var dev=matchMedia('(max-width: 767px)').matches?'mobile':'desktop',t0=Date.now(),maxS=0,mark={},fs=false,out=false;
 function dh(){return Math.max(document.documentElement.scrollHeight,document.body?document.body.scrollHeight:0)}
 function send(o){var b=Object.assign({sid:sid,vid:vid,page:PAGE,path:location.pathname.slice(0,200),vw:innerWidth,vh:innerHeight,dh:dh(),dev:dev,ref:ref,fbclid:fb},A,o);
  try{fetch(U,{method:'POST',keepalive:true,headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(b)}).catch(function(){})}catch(e){}}
 function sel(n){var p=[],i=0;while(n&&n.nodeType===1&&i<4){var t=n.tagName.toLowerCase();if(n.id){p.unshift(t+'#'+n.id);break}
   var c=(typeof n.className==='string'?n.className.trim().split(/\s+/).slice(0,2).join('.'):'');p.unshift(t+(c?'.'+c:''));n=n.parentElement;i++}return p.join('>').slice(0,160)}
 send({tipo:'pv'});
 document.addEventListener('click',function(e){var t=e.target.closest('a,button,input,select,label,[role=button],[onclick]')||e.target;
  var fld=/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);var txt=fld?(t.getAttribute('aria-label')||t.name||t.id||'campo'):(t.innerText||t.getAttribute('aria-label')||'');txt=String(txt).replace(/\s+/g,' ').trim().slice(0,120);
  send({tipo:'click',x:+(e.pageX/document.documentElement.clientWidth).toFixed(4),y:Math.round(e.pageY),el:sel(t),txt:txt})},true);
 function sc(){var p=Math.min(100,Math.round((scrollY+innerHeight)/dh()*100));if(p>maxS)maxS=p;
  [25,50,75,100].forEach(function(m){if(maxS>=(m===100?95:m)&&!mark[m]){mark[m]=1;send({tipo:'scroll',scroll:m})}})}
 addEventListener('scroll',sc,{passive:true});setTimeout(sc,1500);
 document.addEventListener('focusin',function(e){if(!fs&&e.target.matches&&e.target.matches('input,select,textarea')){fs=true;send({tipo:'form_start',el:sel(e.target)})}});
 function bye(){if(out)return;out=true;send({tipo:'saida',dur:Math.round((Date.now()-t0)/1000),scroll:maxS})}
 addEventListener('pagehide',bye);document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')bye();else out=false});
})();
