// Reads the public channel t.me/tradebiom_traps, checks every bundle on chain and rebuilds traps.json, the trap pages and the sitemap.
// Runs in GitHub Actions on a schedule. Uses public data only, no secrets.
const fs=require('fs'),path=require('path'),ROOT=path.join(__dirname,'..'),TB=require('../core.js');
const CH='tradebiom_traps',SITE='https://gofigogo194-wq.github.io/trade-biom/',now=Math.floor(Date.now()/1000);
const read=(f,d)=>{try{return JSON.parse(fs.readFileSync(path.join(ROOT,f),'utf8'))}catch(e){return d}};
const text=s=>s.replace(/<br\s*\/?>/g,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&#(\d+);/g,(m,n)=>String.fromCodePoint(+n)).replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function parse(html){
  return html.split('<div class="tgme_widget_message_wrap').slice(1).map(m=>{
    const g=r=>(m.match(r)||[])[1]||'';
    return{id:+g(/data-post="[^/]+\/(\d+)"/),re:+g(/tgme_widget_message_reply[^>]*href="[^"]*\/(\d+)"/),at:Math.floor(Date.parse(g(/<time[^>]*datetime="([^"]+)"/))/1000),x:text(g(/js-message_text"[^>]*>([\s\S]*?)<\/div>/))};
  }).filter(m=>m.id);
}
async function channel(){
  if(process.env.CHANNEL_HTML)return parse(fs.readFileSync(process.env.CHANNEL_HTML,'utf8'));
  const all=new Map();let before='';
  for(let i=0;i<30;i++){
    const r=await fetch('https://t.me/s/'+CH+before,{headers:{'user-agent':'Mozilla/5.0'}});if(!r.ok)throw Error('channel '+r.status);
    const l=parse(await r.text()),n=all.size;l.forEach(m=>all.set(m.id,m));
    if(all.size===n||!l.length||Math.min(...l.map(m=>m.id))<=1)break;before='?before='+Math.min(...l.map(m=>m.id));
  }
  return[...all.values()].sort((a,b)=>a.id-b.id);
}
function collect(msgs,old){
  const T=new Map(old.map(t=>[t.post,t]));
  for(const m of msgs){
    if(/^🚨\s*TRAP/.test(m.x)){
      const a=(m.x.match(/0x[0-9a-fA-F]{40}|\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/)||[])[0];if(!a)continue;
      const w=m.x.match(/(\d+) outside wallets bought ([\d.]+) BNB/),d=m.x.match(/already dumped ([\d.]+) BNB within (\d+) min/),t=T.get(m.id)||{};
      Object.assign(t,{t:a.startsWith('0x')?a.toLowerCase():a,at:m.at,post:m.id,net:(m.x.split('\n')[0].split('·')[1]||'BNB Chain').trim(),w:w?+w[1]:0,bnb:w?+w[2]:0});
      if(!w)t.why=(m.x.match(/• ([^\n]+)/)||[])[1]||'';
      if(d)Object.assign(t,{dumped:1,out:+d[1],min:+d[2]});T.set(m.id,t);
    }else if(/^✅\s*Called it/.test(m.x)&&T.has(m.re)){
      const d=m.x.match(/dumped ([\d.]+) BNB — ~(\d+) min/);if(d)Object.assign(T.get(m.re),{dumped:1,out:+d[1],min:+d[2]});
    }
  }
  const one=new Map();[...T.values()].sort((a,b)=>a.post-b.post).forEach(t=>one.has(t.t)||one.set(t.t,t));
  return[...one.values()].sort((a,b)=>b.at-a.at);
}
async function enrich(t){
  // only four.meme and Flap launches have a launch block we can read again
  if(t.net!=='BNB Chain'||!t.w||(t.name&&t.gone>=.95)||now-t.at>14*86400)return;
  try{
    const d=await(await fetch('https://api.dexscreener.com/latest/dex/tokens/'+t.t)).json(),p=(d.pairs||[]).filter(x=>x.chainId==='bsc');
    const b=p.find(x=>x.baseToken.address.toLowerCase()===t.t);if(b)t.name=b.baseToken.symbol.slice(0,24);
    const l=await TB.launch(t.t,p);if(l&&l.gone!==null){t.gone=Math.round(l.gone*100)/100;t.creator=l.creator;if(l.gone>=.6)t.dumped=1}
  }catch(e){console.log('skip',t.t,String(e).slice(0,60))}
}
const W={en:{home:'../',dir:'t/',lang:'en',title:t=>`${t.name?t.name+' ':''}${t.t.slice(0,6)}…${t.t.slice(-4)}: launch bundle found`,
  h:t=>t.w?`${t.w} outside wallets bought this token in its launch block`:'This token showed trap signs',
  desc:t=>`Token ${t.t} on ${t.net}. ${t.w?`${t.w} outside wallets put ${t.bnb} BNB into it in the block it was created.`:t.why} ${t.dumped?'The bundle has since sold.':''}`.trim(),
  rows:{token:'Token',name:'Name',net:'Network',at:'Flagged',w:'Wallets in the launch block',bnb:'They put in',gone:'Launch wallets have moved',out:'Sold by the bundle',min:'Time from launch to the dump',creator:'Creator address'},
  what:'What this means',body:t=>t.w?'Outside wallets can only buy in the same block a token is created if they were ready before it existed. That is a launch bundle. Bundles often sell to the people who come after them.':'The check found signs that are common in trap tokens. The first reason is listed above.',
  note:'This page shows public blockchain data recorded by TRADE BIOM. It describes a trading pattern and does not say who controls the wallets.',cta:'Check another token',see:'Alert in the channel',chart:'Chart',all:'All traps',other:'中文',listT:'Token traps found on BNB Chain launches',listH:'Traps found at launch',listP:(n,d)=>`${n} flagged by our recorder, ${d} already dumped. The newest are first.`,wal:(n,v)=>`${n} wallets, ${v} BNB`,yes:'dumped',no:'still holding',pct:'%',mins:'min'},
 zh:{home:'../../',dir:'zh/t/',lang:'zh-Hans',title:t=>`${t.name?t.name+' ':''}${t.t.slice(0,6)}…${t.t.slice(-4)}：发现发射捆绑`,
  h:t=>t.w?`${t.w} 个外部钱包在发射区块里买入了这个代币`:'这个代币有陷阱特征',
  desc:t=>`${t.net} 代币 ${t.t}。${t.w?`${t.w} 个外部钱包在创建区块里买入 ${t.bnb} BNB。`:''}${t.dumped?'捆绑钱包之后已经卖出。':''}`,
  rows:{token:'代币',name:'名称',net:'网络',at:'标记时间',w:'发射区块里的钱包',bnb:'买入金额',gone:'发射钱包已转出',out:'捆绑钱包卖出',min:'从发射到砸盘',creator:'开发者地址'},
  what:'这说明什么',body:t=>t.w?'外部钱包要在代币创建的同一个区块里买入，必须在代币出现之前就准备好。这就是发射捆绑。捆绑钱包经常把币卖给后来买入的人。':'检查发现了陷阱代币常见的特征。',
  note:'本页展示 TRADE BIOM 记录的公开链上数据。它描述的是一种交易模式，并不说明钱包由谁控制。',cta:'检查其他代币',see:'频道提醒',chart:'K线',all:'所有陷阱',other:'English',listT:'BNB Chain 发射中发现的代币陷阱',listH:'发射时发现的陷阱',listP:(n,d)=>`我们的记录标记了 ${n} 个，其中 ${d} 个已经砸盘。最新的在最前面。`,wal:(n,v)=>`${n} 个钱包，${v} BNB`,yes:'已砸盘',no:'仍在持有',pct:'%',mins:'分钟'}};
const when=s=>new Date(s*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
const shell=(L,root,o)=>`<!DOCTYPE html>
<html lang="${W[L].lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.title)} | TRADE BIOM</title><meta name="description" content="${esc(o.desc)}"><link rel="canonical" href="${SITE}${o.url[L]}"><link rel="alternate" hreflang="en" href="${SITE}${o.url.en}"><link rel="alternate" hreflang="zh-Hans" href="${SITE}${o.url.zh}"><meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.desc)}"><meta property="og:image" content="${SITE}cover.png"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#ffc21a"><link rel="icon" href="${root}logo.svg" type="image/svg+xml"><link rel="stylesheet" href="${root}page.css"></head>
<body><header><div class="in"><a class="brand" href="${root}${L==='zh'?'zh.html':''}"><img src="${root}logo.svg" alt="" width="36" height="36">TRADE BIOM</a><a class="alt" href="${root}${o.url[L==='zh'?'en':'zh']}">${W[L].other}</a><a class="btn" href="https://t.me/TRADE_BIOMBOT?start=site">${W[L].cta}</a></div></header>
<main class="in">${o.main}</main></body></html>
`;
function page(t,L){
  const w=W[L],r=w.rows,root=w.home,sol=!t.t.startsWith('0x');
  const R=[[r.token,`<code>${esc(t.t)}</code>`],t.name&&[r.name,esc(t.name)],[r.net,esc(t.net)],[r.at,when(t.at)],t.w&&[r.w,t.w],t.w&&[r.bnb,t.bnb+' BNB'],!t.w&&t.why&&L==='en'&&['Reason',esc(t.why)],t.out&&[r.out,t.out+' BNB'],t.min&&[r.min,t.min+' '+w.mins],t.gone>0&&[r.gone,Math.round(t.gone*100)+w.pct],t.creator&&[r.creator,`<code>${esc(t.creator)}</code>`]].filter(Boolean);
  return shell(L,root,{title:w.title(t),desc:w.desc(t),url:{en:'t/'+t.t+'.html',zh:'zh/t/'+t.t+'.html'},main:`
<p class="tag">${L==='zh'?'红色：发现陷阱特征':'Red: trap signs found'}</p><h1>${esc(w.h(t))}</h1>
<dl>${R.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
<h2>${w.what}</h2><p>${esc(w.body(t))}</p>
<p class="row"><a class="btn" href="https://t.me/TRADE_BIOMBOT?start=site">${w.cta}</a><a href="https://t.me/${CH}/${t.post}">${w.see}</a><a href="https://dexscreener.com/search?q=${esc(t.t)}" rel="nofollow">${w.chart}</a><a href="${root}${L==='zh'?'zh/':''}traps.html">${w.all}</a></p>
<p class="small">${w.note}</p>`});
}
function list(ts,S,L){
  const w=W[L],root=L==='zh'?'../':'';
  return shell(L,root,{title:w.listT,desc:w.listP(S.flagged,S.dumped),url:{en:'traps.html',zh:'zh/traps.html'},main:`
<h1>${w.listH}</h1><p>${w.listP(S.flagged,S.dumped)}</p>
<ul class="list">${ts.map(t=>`<li><a href="t/${t.t}.html"><b>${esc(t.name||t.t.slice(0,6)+'…'+t.t.slice(-4))}</b><span>${t.w?w.wal(t.w,t.bnb):esc(t.why||'')}</span><em class="${t.dumped?'d':''}">${t.dumped?w.yes:w.no}</em><time>${when(t.at).slice(0,10)}</time></a></li>`).join('')}</ul><p class="small">${w.note}</p>`});
}
const write=(f,s)=>{const p=path.join(ROOT,f);fs.mkdirSync(path.dirname(p),{recursive:true});if(!fs.existsSync(p)||fs.readFileSync(p,'utf8')!==s)fs.writeFileSync(p,s)};
(async()=>{
  const old=read('traps.json',{traps:[]}),msgs=await channel(),ts=collect(msgs,old.traps);
  if(ts.length<old.traps.length)throw Error('fewer traps than before: '+ts.length+' < '+old.traps.length);
  if(!process.env.OFFLINE)for(const t of ts.slice(0,60))await enrich(t);
  const mins=ts.filter(t=>t.min).map(t=>t.min).sort((a,b)=>a-b),stats={flagged:ts.length,dumped:ts.filter(t=>t.dumped).length,median:mins.length>2?mins[mins.length>>1]:null,bnb:Math.round(ts.reduce((s,t)=>s+t.bnb,0)*10)/10};
  write('traps.json',JSON.stringify({updated:now,stats,traps:ts},null,1));
  for(const L of['en','zh'])for(const t of ts)write(W[L].dir+t.t+'.html',page(t,L));
  write('traps.html',list(ts,stats,'en'));write('zh/traps.html',list(ts,stats,'zh'));
  const day=s=>new Date(s*1000).toISOString().slice(0,10);
  write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+['','zh.html','ru.html','terms.html','privacy.html','terms-ru.html','privacy-ru.html','traps.html','zh/traps.html',...ts.flatMap(t=>['t/'+t.t+'.html','zh/t/'+t.t+'.html'])].map(u=>`<url><loc>${SITE}${u}</loc></url>`).join('\n')+'\n</urlset>\n');
  console.log(JSON.stringify(stats));
})().catch(e=>{console.error(e);process.exit(1)});
