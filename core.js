// TRADE BIOM: token check that runs in the browser. Public sources only, read-only, no keys.
const TB=(()=>{
const CHAIN={bsc:[56,'BNB Chain'],ethereum:[1,'Ethereum'],base:[8453,'Base'],arbitrum:[42161,'Arbitrum'],polygon:[137,'Polygon'],avalanche:[43114,'Avalanche'],optimism:[10,'Optimism']};
const GP='https://api.gopluslabs.io/api/v1/',DS='https://api.dexscreener.com/latest/dex/tokens/';
const CALL=['https://bsc-dataseed.bnbchain.org','https://bsc-dataseed1.defibit.io','https://bsc-rpc.publicnode.com'],LOGS=['https://bsc.blockrazor.xyz','https://1rpc.io/bnb'];
const FOUR='0x5c952063c7fc8610ffdb798152d69f0b9550762b',FLAP='0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0',HELPER='0xf251f83e40a78868fcfa3fa4599dad6494e46034',V2='0x10ed43c718714eb63d5aa57b78b54704e256024e',WBNB='bb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c';
const isEvm=a=>/^0x[0-9a-fA-F]{40}$/.test(a),isSol=a=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a);
async function req(u,body,ms=12000){const s=new AbortController(),t=setTimeout(()=>s.abort(),ms);try{const r=await fetch(u,{signal:s.signal,...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}}
const soft=p=>p.catch(()=>null);
const get=async u=>{try{return await req(u)}catch(e){await new Promise(r=>setTimeout(r,700));return req(u)}};
async function rpc(urls,m,p){let e;for(const u of urls){try{const j=await req(u,{jsonrpc:'2.0',id:1,method:m,params:p},7000);if(j.result!==undefined&&j.result!==null)return j.result;e=j.error}catch(x){e=x}}throw e||Error('rpc')}
const pad=x=>x.replace('0x','').toLowerCase().padStart(64,'0'),hex=n=>'0x'+n.toString(16),words=d=>(d.replace('0x','').match(/.{64}/g)||[]),adr=w=>w.slice(24),num=w=>Number(BigInt('0x'+w))/1e18;
const ethCall=(to,data)=>rpc(CALL,'eth_call',[{to,data},'latest']);

// ---- launch block: who bought in the block the token was created (four.meme and Flap)
const LP={fourmeme:{at:FOUR,name:'four.meme',K:{'0x396d5e90':'C','0x7db52723':'B','0x0a5575b3':'S'},c:[1,0],t:[0,1,3,4]},flapsh:{at:FLAP,name:'Flap',K:{'0x504e7f36':'C','0xa800a203':'B','0x03a4693e':'S'},c:[3,1],t:[1,2,3,4]}};
const blockTs=async b=>parseInt((await rpc(CALL,'eth_getBlockByNumber',[hex(b),false])).timestamp,16);
async function blockAt(ts){
  const head=parseInt(await rpc(CALL,'eth_blockNumber',[]),16);let b=head-10,t=await blockTs(b),rate=.45;
  for(let i=0;i<9&&t!==ts;i++){const n=Math.max(1,Math.min(head,b+Math.round((ts-t)/rate)));if(n===b)break;const t2=await blockTs(n);if(t2!==t&&Math.abs(n-b)>50)rate=Math.min(3,Math.max(.2,(t2-t)/(n-b)));b=n;t=t2}
  return[b,head];
}
const logs=(at,a,b)=>rpc(LOGS,'eth_getLogs',[{address:at,fromBlock:hex(a),toBlock:hex(b)}]);
async function launch(a,pairs){
  const p=pairs.find(x=>LP[x.dexId]&&x.pairCreatedAt);if(!p)return null;
  const L=LP[p.dexId],me=a.slice(2).toLowerCase(),[b,head]=await blockAt(Math.round(p.pairCreatedAt/1000));
  const ev=async(x,y)=>(await logs(L.at,x,Math.min(y,head))).map(l=>({b:parseInt(l.blockNumber,16),i:parseInt(l.logIndex,16),k:L.K[l.topics[0].slice(0,10)],w:words(l.data)})).filter(e=>e.k&&adr(e.w[e.k==='C'?L.c[0]:L.t[0]]||'')===me);
  let E=await ev(b-8,b+16),c=E.find(e=>e.k==='C');
  if(!c){E=(await Promise.all([ev(b-32,b-9),ev(b+17,b+40)])).flat().concat(E);c=E.find(e=>e.k==='C')}
  if(!c)return null;
  const b0=c.b,cr=adr(c.w[L.c[1]]),end=b0+66,top=Math.max(b+16,...E.map(e=>e.b));
  const more=[];for(let x=Math.max(b0,top+1);x<=Math.min(end,head);x+=24)more.push(ev(x,Math.min(x+23,end)));
  E=E.concat((await Promise.all(more)).flat());
  const seen=new Set(),T=E.filter(e=>e.k!=='C'&&e.b>=b0&&!seen.has(e.b+'.'+e.i)&&seen.add(e.b+'.'+e.i)).map(e=>({s:(e.b-b0)*.45,k:e.k,a:adr(e.w[L.t[1]]),n:num(e.w[L.t[2]]),v:num(e.w[L.t[3]])}));
  let quote='';if(p.dexId==='fourmeme'){const q=await soft(ethCall(HELPER,'0x1f69565f'+pad(a)));const w=q&&words(q);if(!w)return null;quote=/^0*$/.test(w[2])||adr(w[2])===WBNB?'':adr(w[2])}
  const add=(m,e)=>{const x=m.get(e.a)||{v:0,n:0};x.v+=e.v;x.n+=e.n;m.set(e.a,x)},B=new Map(),B0=new Map();
  for(const e of T)if(e.k==='B'&&e.a!==cr){if(e.s<=1&&e.v>=(quote?300:.5))add(B,e);if(e.s===0&&e.v>=.5)add(B0,e)}
  const sum=m=>[...m.values()].reduce((s,x)=>s+x.v,0);let bundle=B,bnb=null;
  const inBnb=async v=>num(words(await ethCall(V2,'0xd06ca61f'+pad((BigInt(Math.round(v*1e6))*10n**12n).toString(16))+pad('40')+pad('2')+pad(quote)+pad(WBNB))).pop());
  if(quote){if(B.size<2&&B0.size>=3){const x=await soft(inBnb(sum(B0)));if(x===null)return null;if(x>=3){bundle=B0;bnb=x}}if(bundle.size>=2&&bnb===null)bnb=await soft(inBnb(sum(bundle)))}
  else bnb=sum(bundle);
  const first=new Set(T.filter(e=>e.k==='B'&&e.s<30).map(e=>e.a)).size;
  // what the creator and the bundle bought at launch and still hold now
  const own=new Map();for(const e of T)if(e.k==='B'&&(e.a===cr||(bundle.size>=2&&bundle.has(e.a))))own.set(e.a,(own.get(e.a)||0)+e.n);
  let had=0,left=0;
  if(own.size){const r=await soft(Promise.all([...own].slice(0,40).map(async([w,n])=>{const x=num(words(await ethCall(a,'0x70a08231'+pad(w)))[0]);return[n,Math.min(n,x)]})));if(r)for(const[n,x]of r){had+=n;left+=x}}
  return{at:Math.round(p.pairCreatedAt/1000),src:L.name,wallets:bundle.size>=2?bundle.size:0,bnb,buyers30:first,gone:had?1-left/had:null,creator:'0x'+cr};
}

// ---- contract, holders, liquidity. A row is [level, name, text, params]; n: no data, i: issuer rights of a large token
const flag=(g,k,bad,level='r')=>{const v=g[k],x=v&&typeof v==='object'?v.status:v;return x===undefined||x===null||x===''?null:String(x)==='1'?[level,bad]:0};
function group(name,ok,tests,big){const known=tests.filter(t=>t!==null),hit=known.filter(Boolean);if(!known.length)return['n',name,['nodata']];if(!hit.length)return['g',name,[ok]];return[big?'i':hit.some(h=>h[0]==='r')?'r':'y',name,hit.map(h=>h[1])]}
function tax(g){const p=['buy_tax','sell_tax'].map(k=>g[k]===''||g[k]==null?null:+g[k]);if(p.every(x=>x===null))return['n','taxes',['nodata']];const m=Math.max(...p.map(x=>x||0)),f=x=>x===null?'?':(x*100).toFixed(x&&x<.01?1:0);return[m>=.1?'r':m>=.03?'y':'g','taxes',['taxv'],{b:f(p[0]),s:f(p[1])}]}
const DEAD=/^0x0{24,}/i;
function holders(l){if(!l||!l.length)return['n','top',['nodata']];const p=l.slice(0,10).filter(h=>!+h.is_contract&&!+h.is_locked&&!DEAD.test(h.address||'')).map(h=>+h.percent||0);if(p.some(x=>x>1))return['r','top',['oversupply']];const s=p.reduce((a,b)=>a+b,0);return[s>.5?'y':'g','top',['hold'],{p:Math.round(s*100)}]}
const best=l=>l.length?l.reduce((a,b)=>((b.liquidity||{}).usd||0)>((a.liquidity||{}).usd||0)?b:a):null;
const liqRow=(p,curve)=>{const q=(p.liquidity||{}).usd||0;return curve&&!q?['g','liq',['curve']]:[q<3000?'y':'g','liq',['raw'],{x:'$'+Math.round(q).toLocaleString('en-US')}]};
async function evm(a,feed,on){
  const d=await soft(get(DS+a)),pairs=(d&&d.pairs)||[],n={};pairs.forEach(p=>n[p.chainId]=(n[p.chainId]||0)+((p.liquidity||{}).usd||0));
  // PulseChain copies Ethereum addresses, so a network we can check always goes first
  const ch=Object.keys(n).sort((x,y)=>(y in CHAIN)-(x in CHAIN)||n[y]-n[x])[0]||'bsc',c=CHAIN[ch],mine=pairs.filter(x=>x.chainId===ch),p=best(mine),big=!!p&&((p.liquidity||{}).usd||0)>=1e6;
  on('net',c?c[1]:ch);const say=(k,p)=>Promise.resolve(p).then(x=>{on(k);return x});
  const[r,l]=await Promise.all([say('owner',c?soft(get(GP+'token_security/'+c[0]+'?contract_addresses='+a)):null),say('launch',ch==='bsc'?launch(a,mine).catch(()=>new Promise(r=>setTimeout(r,900)).then(()=>soft(launch(a,mine)))):null)]);
  const g=(r&&r.result&&r.result[a.toLowerCase()])||null,rows=[],hit=feed&&feed.find(x=>x.t===a.toLowerCase());
  const pad4=/(4444|ffff|7777|8888)$/i.test(a)&&ch==='bsc';
  if(l){
    rows.push(l.wallets?['r','bundle',[l.bnb?'bundlev':'bundlew'],{n:l.wallets,v:l.bnb?l.bnb.toFixed(1):''}]:['g','bundle',['nobundle']]);
    rows.push([l.buyers30>50?'r':'g','farm',['buyers'],{n:l.buyers30}]);
    if(l.gone!==null)rows.push([l.gone>=.05?(l.wallets?'r':'y'):'g','sold',[l.gone>=.05?(l.wallets?'gone':'gonec'):'holds'],{p:Math.round(l.gone*100)}]);
  }else if(hit)rows.push(['r','bundle',['bundlev'],{n:hit.w,v:(+hit.bnb).toFixed(1)}]);
  else if(pad4)rows.push(['n','bundle',['nolaunch']]);
  if(hit&&hit.dumped)rows.push(['r','sold',['dumped'],{v:(+hit.out).toFixed(1),m:hit.min}]);
  if(g){
    rows.push(group('sell','yes',[flag(g,'is_honeypot','honeypot'),flag(g,'cannot_sell_all','nosellall')]),tax(g),
      group('owner','fine',[flag(g,'owner_change_balance','chbal'),flag(g,'hidden_owner','hidown'),flag(g,'can_take_back_ownership','takeback'),flag(g,'is_blacklisted','black'),flag(g,'transfer_pausable','pause')],big),
      group('supply','fixed',[flag(g,'is_mintable','mint','y'),flag(g,'is_proxy','proxy','y'),flag(g,'selfdestruct','kill')],big),holders(g.holders));
  }
  if(p)rows.push(liqRow(p,p.dexId==='fourmeme'||p.dexId==='flapsh'));
  // the four.meme / Flap contract is a known standard one, so a new token with no scanner data yet is judged by its launch
  const full=!!g||!!l;
  return{addr:a,chain:c?c[1]:ch,net:ch,rows,full:full&&!rows.some(x=>x[0]==='n'&&x[1]==='bundle'),name:p&&p.baseToken&&p.baseToken.address.toLowerCase()===a.toLowerCase()?p.baseToken.symbol:(g&&g.token_symbol)||(hit&&hit.name)||'',found:!!(g||p||hit),launch:l};
}
async function sol(a,on){
  on('net','Solana');const say=(k,p)=>p.then(x=>{on(k);return x});
  const[d,r,rc]=await Promise.all([soft(get(DS+a)),say('owner',soft(get(GP+'solana/token_security?contract_addresses='+a))),say('launch',soft(get('https://api.rugcheck.xyz/v1/tokens/'+a+'/report')))]);
  const p=best(((d&&d.pairs)||[]).filter(x=>x.chainId==='solana')),g=r&&r.result&&r.result[a],big=!!p&&((p.liquidity||{}).usd||0)>=1e6,rows=[];
  if(rc){const sup=+((rc.token||{}).supply)||0,amt=(rc.insiderNetworks||[]).reduce((s,x)=>s+(+x.tokenAmount||0),0),k=+rc.graphInsidersDetected||0,pc=sup?amt/sup*100:0;
    rows.push([rc.rugged?'r':'g','rugged',[rc.rugged?'yes':'no']],k?[k>=3&&pc>=10?'r':k>=2&&pc>=3?'y':'g','linked',['linkedv'],{n:k,p:Math.round(pc)}]:['g','linked',['none']])}
  if(g)rows.push(group('freeze','no',[flag(g,'freezable','freezeon'),flag(g,'non_transferable','notransfer')],big),group('supply','fixed',[flag(g,'mintable','mint','y')]),group('owner','fine',[flag(g,'balance_mutable_authority','chbal'),flag(g,'closable','close','y')],big));
  if(p)rows.push(liqRow(p));
  return{addr:a,chain:'Solana',net:'solana',rows,full:!!(g&&rc),name:p&&p.baseToken.address===a?p.baseToken.symbol:'',found:!!(g||p||(rc&&rc.token))};
}
const verdict=x=>{const l=x.rows.map(r=>r[0]);return l.includes('r')?'r':l.includes('y')||!x.full?'y':'g'};
// a DexScreener link points to a pool: find the token inside it
async function resolve(s){s=s.trim();const m=s.match(/dexscreener\.com\/([a-z0-9]+)\/(0x[0-9a-fA-F]{40,64}|[1-9A-HJ-NP-Za-km-z]{32,44})/);if(m){const r=await soft(get('https://api.dexscreener.com/latest/dex/pairs/'+m[1]+'/'+m[2])),p=r&&(r.pairs||[r.pair])[0];if(p&&p.baseToken)return p.baseToken.address}
  const e=s.match(/\b0x[0-9a-fA-F]{40}\b/)||s.match(/(?:^|[^\w])([1-9A-HJ-NP-Za-km-z]{32,44})(?!\w)/);return e?(e[1]||e[0]):''}
const check=async(a,feed,on=()=>{})=>{const x=isEvm(a)?await evm(a,feed,on):await sol(a,on);x.v=verdict(x);return x};
return{check,resolve,isEvm,isSol,launch};
})();
if(typeof module!=='undefined')module.exports=TB;
