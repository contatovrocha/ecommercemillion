// Baixa a planilha da Rota Brusca do OneDrive. Uso: node rota_baixar.js <link de compartilhamento> <saida.xlsx>
const {chromium}=require('playwright');
(async()=>{const LINK=process.argv[2], out=process.argv[3];const b=await chromium.launch();const c=await b.newContext();const p=await c.newPage();
await p.goto(LINK,{waitUntil:'domcontentloaded',timeout:60000});
const sd=new URL(p.url()).searchParams.get('sourcedoc').replace(/[{}]/g,'');
const u=new URL(p.url());const r=await c.request.get(u.origin+u.pathname.replace(/Doc\.aspx$/,'download.aspx')+'?UniqueId='+sd);
const bd=await r.body();await b.close();
if(r.status()!==200||bd[0]!==0x50){console.error('falhou',r.status());process.exit(1)}
require('fs').writeFileSync(out,bd);console.log('ok',bd.length)})();
