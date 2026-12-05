/* Shared customer selection rules. Canonical option text follows the order into Studio. */
(function(root){
 const fruits=['Cherry','Blueberry','Green apple','Kiwi','Pineapple','Strawberry','Grapes','Lychee'];
 const toppings=['Nuts','Fruit & Nuts','Peanut Butter','Caramel','Nutella','Lotus Biscoff','Oreo','Triple Chocolate','Choco Chip'];
 /* The brownie each Assorted piece is baked on. The first one is used when a piece names none. */
 const bases=['Classic','Dark','Blondie'];
 /* Nuts mixed into a whole brownie or chocolate bar, priced per 250 g of brownie or per 100 g of chocolate (set in Settings). */
 const addins=['Nuts','Fruit & Nuts'];
 const rates={brownies:{'Nuts':0,'Fruit & Nuts':0},chocolates:{'Nuts':0,'Fruit & Nuts':0}};
 const per={brownies:250,chocolates:100};
 const slug=s=>String(s).toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 /* Flavours with their own photographs. A flavour the owner adds later borrows a plain picture.
    `based` lists the Assorted pictures drawn on a particular brownie, as topping-base slugs; the plain topping picture is on Classic. */
 const pictured={fruits:new Set(fruits.map(slug)),toppings:new Set(toppings.map(slug)),based:new Set(toppings.flatMap(t=>['Dark','Blondie'].map(b=>slug(t)+'-'+slug(b))))};
 /* Pieces in an Assorted size: its grams over the product's piece weight (62.5 g unless the owner set one). */
 const capacity=(p,size)=>{if(isCombo(p))return comboCount(p,size);const own=p?.mix?.layouts?.[size]?.count;if(isMix(p)&&Number.isInteger(own)&&own>0)return own;const m=String(p.sizes[size]).match(/([\d.]+)\s*(kg|g)/i),w=Number(p.pieceWeight)>0?Number(p.pieceWeight):62.5;return m?Math.round(Number(m[1])*(m[2].toLowerCase()==='kg'?1000:1)/w):0};
 /* A brownie product built piece by piece (the Assorted box): switched on per product in the Studio; the original Assorted box is on unless switched off. */
 /* A Mixed product ("Mixed Brownies"): a box of pieces taken from the other products of its own category, each piece priced as its
    share of the product it comes from (with that add-in's share). Assorted boxes and other Mixed products are never part of one. */
 const isCombo=p=>!!p&&p.combo===true;
 const unitOf=p=>root.KezetuhCustom?.amount(p?.sizes?.[0]||'')?.unit||'';
 function comboSources(p,products){return (products||[]).filter(x=>x&&x.group===p.group&&x.id!==p.id&&x.active!==false&&!isCombo(x)&&!isMix(x)&&x.id!=='cakes-4'&&unitOf(x)===unitOf(p))}
 /* Every piece a source can be: each of its varieties (Cherry Fudge on Classic, Blondie or Dark), each plain or with each add-in. */
 function comboKinds(p,products,all=false){return comboSources(p,products).flatMap(x=>{const vs=varietiesFor(x).map(v=>v[0]);return (vs.length?vs:['']).flatMap(v=>['',...addinsFor(x)].map(a=>({id:x.id+(v?'#'+slug(v):'')+(a?'|'+(addinKey(x,a)||slug(a)):''),product:x,variety:v,addin:a,name:v||x.name,label:(v||x.name)+(a?' with '+a:'')})))}).filter(k=>all||!(p.comboOff||[]).includes(k.id))}
 const comboCount=(p,size)=>{const a=root.KezetuhCustom?.amount(p.sizes[size]||'');if(!a)return 0;return a.unit==='g'?Math.max(1,Math.round(a.amount/(Number(p.pieceWeight)>0?Number(p.pieceWeight):p.group==='chocolates'?50:62.5))):a.amount};
 /* One piece of a kind: the source's rate at the same size (else its nearest smaller, else its smallest), times the piece's share. */
 function comboPiece(kind,p,size){const K=root.KezetuhCustom,a=K?.amount(p.sizes[size]||''),n=comboCount(p,size);if(!a||!n)return 0;const share=a.amount/n,src=kind.product,list=src.sizes.map((t,i)=>({...(K.amount(t)||{}),price:Number(src.prices[i])})).filter(x=>x.unit===a.unit&&x.amount>0&&x.price>0).sort((x,y)=>x.amount-y.amount);if(!list.length)return 0;
  const same=list.find(x=>x.amount===a.amount)||[...list].reverse().find(x=>x.amount<=a.amount)||list[0];return same.price/same.amount*share+(kind.addin?extra(src,kind.addin,share):0)}
 function comboPrice(p,size,option,products){const kinds=comboKinds(p,products,true),c=parse(p,option);return Math.round(Object.entries(c.counts||{}).reduce((sum,[label,n])=>{const k=kinds.find(x=>x.label===label);return sum+(k?comboPiece(k,p,size)*n:0)},0))}
 function comboFrom(p,products){const kinds=comboKinds(p,products);if(!kinds.length)return 0;return Math.round(Math.min(...kinds.map(k=>comboPiece(k,p,0)))*comboCount(p,0))}
 function comboDefault(p,size,products){const kinds=comboKinds(p,products),n=comboCount(p,size),out={};if(!kinds.length)return out;kinds.forEach((k,i)=>{const c=Math.floor(n/kinds.length)+(i<n%kinds.length?1:0);if(c)out[k.id]=c});return out}
 const isMix=p=>!!p&&p.group==='brownies'&&(typeof p.mix?.on==='boolean'?p.mix.on:p.id==='brownies-4');

 /* Box pictures are saved with the product; size layouts use lasting box IDs. */
 /* The two built-in boxes, each with the inside of its own picture (where the pieces sit), measured from the image. */
 const defaultBoxes=[{id:'square',name:'Square Box',image:'/assets/portions/box-small.webp',ratio:1,inside:{x:10,y:10,width:80,height:80}},{id:'wide',name:'Wide Box',image:'/assets/portions/box-large.webp',ratio:2,inside:{x:13,y:24,width:75,height:61}}];
 const boxInside=(p,id)=>({x:8,y:8,width:84,height:84,...([...defaultBoxes,...(p?.mix?.boxes||[])].find(b=>b.id===id)?.inside||{})});
 const boxesFor=p=>[...defaultBoxes,...(p?.mix?.boxes||[])];
 const cornerRadius=(p,kind)=>p.quantityCorners?.[kind]??(kind==='slab'?2.4:isMix(p)?0:6);
 function cleanCorners(value){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Choose valid brownie corners.');const out={};for(const kind of ['pieces','slab'])if(value[kind]!==undefined){const n=Number(value[kind]);if(!Number.isFinite(n)||n<0||n>25)throw Error('Corner rounding must be between 0 and 25%.');out[kind]=Math.round(n*10)/10;}return out;}
 function cleanPackaging(mix,sizes){
  const out={},number=(v,min,max,label)=>{const n=Number(v);if(!Number.isFinite(n)||n<min||n>max)throw Error(label+' must be between '+min+' and '+max+'.');return n};
  if(mix?.boxes!==undefined){if(!Array.isArray(mix.boxes)||mix.boxes.length>20)throw Error('Save up to 20 custom boxes per product.');
   out.boxes=mix.boxes.map(b=>{if(!b||!/^box-[a-z0-9-]{1,60}$/.test(b.id)||typeof b.name!=='string'||!b.name.trim()||b.name.trim().length>40||!/^\/(assets|media)\/[A-Za-z0-9_./-]+$/.test(b.image||'')||b.image.includes('..'))throw Error('Give each uploaded box a name and a valid picture.');return {id:b.id,name:b.name.trim(),image:b.image,ratio:number(b.ratio,.25,4,'Box shape')};});
   if(new Set(out.boxes.map(b=>b.id)).size!==out.boxes.length)throw Error('Each custom box needs a different ID.');}
  if(mix?.layouts!==undefined){if(!mix.layouts||typeof mix.layouts!=='object'||Array.isArray(mix.layouts))throw Error('Box layouts are invalid.');out.layouts={};
   for(const [key,l] of Object.entries(mix.layouts)){if(!/^\d$/.test(key)||!sizes[Number(key)]||!l||!boxesFor({mix:out}).some(b=>b.id===l.box))throw Error('Choose a box for each size.');const v={box:l.box};
    for(const [k,min,max] of [['count',1,144],['columns',1,12],['rows',1,12],['x',0,90],['y',0,90],['width',10,100],['height',10,100],['gap',0,10]]){v[k]=number(l[k],min,max,k);if(['count','columns','rows'].includes(k)&&!Number.isInteger(v[k]))throw Error('Pieces, rows and columns must be whole numbers.');}
    if(v.x+v.width>100.000001||v.y+v.height>100.000001)throw Error('The brownie grid must stay inside the box picture.');if(Math.ceil(v.count/(v.rows*v.columns))>12)throw Error('Use a grid that fits this quantity in up to 12 boxes.');out.layouts[key]=v;}}
  return out;
 }

 /* A full box to start with: the four favourites in the small box when they are all on the list, otherwise the pieces shared evenly across the flavours. */
 /* The Assorted box's own lists (p.mix = {flavours:[{name, off}], bases:[{name, off}]}), set in its product panel; without them the
    lists from Settings. Only the ones switched on are offered and accepted. */
 const mixFlavours=p=>Array.isArray(p?.mix?.flavours)?p.mix.flavours.filter(f=>!f.off).map(f=>f.name):toppings;
 const mixBases=p=>{const l=Array.isArray(p?.mix?.bases)?p.mix.bases.filter(b=>!b.off).map(b=>b.name):bases;return l.length?l:bases};
 const defaultMix=(p,size)=>{const cap=Math.round(capacity(p,size)),fl=mixFlavours(p),four=['Nuts','Lotus Biscoff','Oreo','Triple Chocolate'];if(cap===4&&four.every(t=>fl.includes(t)))return Object.fromEntries(four.map(t=>[t,1]));const each=Math.floor(cap/fl.length),extra=cap%fl.length;return Object.fromEntries(fl.map((t,i)=>[t,each+(i<extra?1:0)]).filter(([,n])=>n>0))};
 /* The same mix with a brownie named for every piece: { Nuts: ['Classic', 'Dark'] }. */
 /* The brownies one flavour is offered on: the bases switched on, less any switched off for that flavour (never none). */
 const basesFor=(p,t)=>{const all=mixBases(p),f=Array.isArray(p?.mix?.flavours)?p.mix.flavours.find(x=>x.name===t):null,l=all.filter(b=>!(f?.offBases||[]).includes(b));return l.length?l:all};
 /* The picture key for a flavour on a brownie, e.g. mix-lotus-biscoff-dark. */
 const mixKey=(t,b)=>'mix-'+(slug(t).split('-').slice(0,3).join('-')||'flavour')+'-'+(slug(b).split('-').slice(0,2).join('-')||'base');
 const piecesOf=(counts,p)=>Object.fromEntries(Object.entries(counts||{}).filter(([,n])=>n>0).map(([t,n])=>[t,Array(n).fill(basesFor(p,t)[0])]));
 const countsOf=pieces=>Object.fromEntries(Object.entries(pieces||{}).filter(([,list])=>list.length).map(([t,list])=>[t,list.length]));
 const baking=p=>p.eggless?['Regular','Eggless']:['Regular'];
 /* ---- Choices that belong to a product, set in the Studio product form ----
    p.varieties: [{name, chip, key}]  the first is the original and is never written into the order (key '').
    p.addins:    [{name, key, extra}] extra = ₹ per 250 g (per 100 g for chocolate, per piece for pieces); blank uses Settings.
    p.flavours:  ['Milk', 'Dark']     the first dropdown instead of Regular / Eggless.
    A product that has never been saved with these uses the original built-in choices below, so nothing changes until the owner edits it. */
 const isBar=p=>!!p&&p.group==='chocolates'&&p.sizes.length>0&&p.sizes.every(s=>/\d\s*k?g\b/i.test(s));
 const ownOptions=p=>!!p&&(p.id==='cakes-4'||isMix(p)||isCombo(p));
 const builtInVarieties={'brownies-2':[{name:'Classic Cherry',chip:'Classic',key:''},{name:'Cherry Blondie',chip:'Blondie',key:'blondie'},{name:'Dark Cherry',chip:'Dark',key:'dark'}]};
 const builtInAddins=p=>(p.group==='brownies'&&!ownOptions(p))||(isBar(p)&&!['chocolates-1','chocolates-3'].includes(p.id))?[{name:'Nuts',key:'nuts',extra:null},{name:'Fruit & Nuts',key:'fruit',extra:null}]:[];
 const varietyList=p=>!p||ownOptions(p)?[]:Array.isArray(p.varieties)?(p.varieties.length>1?p.varieties:[]):(builtInVarieties[p.id]||[]);
 const addinList=p=>!p||ownOptions(p)?[]:Array.isArray(p.addins)?p.addins:builtInAddins(p);
 const defaultChoices=p=>({varieties:(builtInVarieties[p?.id]||[]).map(v=>({...v})),addins:p?builtInAddins(p).map(a=>({...a})):[]});
 /* [order value, chip text, picture suffix] */
 const varietiesFor=p=>varietyList(p).map((v,i)=>[v.name,v.chip||v.name,i&&v.key?'-'+v.key:'',v.off]).filter(v=>!v[3]).map(v=>v.slice(0,3));
 const addinsFor=p=>addinList(p).filter(a=>!a.off).map(a=>a.name);
 const hasChoices=p=>addinsFor(p).length>0||varietiesFor(p).length>0;
 /* A Mixed box (switched on per brownie): one box shared between Plain and the add-ins, so many pieces of each, e.g. "Mixed (Plain × 2, Nuts × 2)". */
 const mixedOn=p=>!!p&&p.mixed===true&&p.group==='brownies'&&!isMix(p)&&addinsFor(p).length>0;
 const mixedKinds=p=>['Plain',...addinsFor(p)];
 const mixedText=(p,counts)=>'Mixed ('+mixedKinds(p).filter(k=>counts?.[k]>0).map(k=>k+' × '+counts[k]).join(', ')+')';
 function parseMixed(p,part){const m=String(part||'').match(/^Mixed \((.*)\)$/);if(!m)return null;const counts={},kinds=mixedKinds(p);let valid=true;for(const bit of m[1]?m[1].split(', '):[]){const x=bit.match(/^(.+?) × ([1-9]\d*)$/);if(!x||!kinds.includes(x[1])||counts[x[1]]){valid=false;break}counts[x[1]]=Number(x[2])}return {counts,valid}}
 /* What the add-in dropdown is called: Nuts / No Nuts while every add-in is a nut one, otherwise Extra / None. */
 const addinLabels=p=>addinsFor(p).every(a=>/nut/i.test(a))?['Nuts','No Nuts']:['Extra','None'];
 const firstChoice=p=>p.flavours?.length?p.flavours:(p.eggless?['Regular','Eggless']:['']);
 function parse(p,option=''){
  const parts=String(option).split(' · '),base=parts[0],detail=parts.slice(1).join(' · ');
  if(p.id==='cakes-4')return {baking:base,fruit:detail};
  if(isCombo(p)){const counts={};let valid=true;for(const part of detail?detail.split(', '):[]){const m=part.match(/^(.+?) × ([1-9]\d*)$/);if(!m||counts[m[1]]){valid=false;break}counts[m[1]]=Number(m[2])}return {baking:base,counts,valid}}
  if(isMix(p)){
   const counts={},pieces={},seen=new Set(),fl=mixFlavours(p),bs=mixBases(p);let valid=true;
   for(const part of detail?detail.split(', '):[]){const match=part.match(/^(.+?)(?: on (.+))? × ([1-9]\d*)$/),key=match&&match[1]+'|'+(match[2]||bs[0]);if(!match||!fl.includes(match[1])||!basesFor(p,match[1]).includes(match[2]||bs[0])||seen.has(key)){valid=false;break}seen.add(key);const n=Number(match[3]);counts[match[1]]=(counts[match[1]]||0)+n;(pieces[match[1]]||(pieces[match[1]]=[])).push(...Array(n).fill(match[2]||bs[0]))}
   return {baking:base,counts,pieces,valid};
  }
  if(hasChoices(p)){const rest=String(option)?parts.slice():[],mixed=parseMixed(p,rest.at(-1));if(mixed)rest.pop();const addin=!mixed&&addinsFor(p).includes(rest.at(-1))?rest.pop():'',vs=varietiesFor(p).map(v=>v[0]),noBase=firstChoice(p).length===1&&firstChoice(p)[0]==='',variety=vs.length>0&&(rest.length>1||noBase)&&vs.includes(rest.at(-1))?rest.pop():vs[0]||'';return {baking:rest.join(' · '),addin,variety,...(mixed?{mixed}:{})}}
  return {baking:base};
 }
 function format(p,choice){
  if(p.id==='cakes-4')return choice.baking+' · '+choice.fruit;
  if(isCombo(p))return choice.baking+' · '+Object.entries(choice.counts||{}).filter(([,n])=>n>0).map(([l,n])=>l+' × '+n).join(', ');
  if(isMix(p)){const pieces=choice.pieces||piecesOf(choice.counts,p);return choice.baking+' · '+mixFlavours(p).flatMap(t=>mixBases(p).map(b=>[b,(pieces[t]||[]).filter(x=>x===b).length]).filter(([,n])=>n).map(([b,n])=>t+' on '+b+' × '+n)).join(', ')}
  if(hasChoices(p)){const vs=varietiesFor(p),mc=choice.mixed?.counts||choice.mixed;return [choice.baking,vs.length&&choice.variety&&choice.variety!==vs[0][0]?choice.variety:'',mc?mixedText(p,mc):choice.addin].filter(Boolean).join(' · ')}
  return choice.baking||'';
 }
 function validate(p,size,option,products){
  if(isCombo(p)){const c=parse(p,option);if(!baking(p).includes(c.baking))throw Error('Choose a baking option.');const n=comboCount(p,size),sum=Object.values(c.counts).reduce((a,b)=>a+b,0);
   if(!c.valid||!sum||sum!==n)throw Error('Choose exactly '+n+' pieces for '+p.sizes[size]+'.');
   if(products){const labels=comboKinds(p,products).map(k=>k.label);if(Object.keys(c.counts).some(l=>!labels.includes(l)))throw Error('Choose pieces that are on the menu.')}
   return format(p,c)}
  if(p.id==='cakes-4'||isMix(p)){
   const c=parse(p,option);if(!baking(p).includes(c.baking))throw Error('Choose a baking option.');
   if(p.id==='cakes-4'){if(!fruits.includes(c.fruit))throw Error('Choose a fruit flavour.');}
   else if(!c.valid||!Object.keys(c.counts).length||Object.values(c.counts).some(n=>!Number.isInteger(n)||n>capacity(p,size))||Object.values(c.counts).reduce((a,b)=>a+b,0)!==capacity(p,size))throw Error('Choose exactly '+capacity(p,size)+' brownie pieces for '+p.sizes[size]+'.');
   return format(p,c);
  }
  if(hasChoices(p)){const c=parse(p,option);if(!firstChoice(p).includes(c.baking)||(varietiesFor(p).length&&!varietiesFor(p).some(v=>v[0]===c.variety)))throw Error('Choose an available product option.');
   if(c.mixed){if(!mixedOn(p)||!c.mixed.valid||!Object.keys(c.mixed.counts).length)throw Error('Choose an available product option.');const sum=Object.values(c.mixed.counts).reduce((a,b)=>a+b,0),cap=capacity(p,size);if(sum!==cap)throw Error('Choose exactly '+cap+' pieces for '+p.sizes[size]+'.')}
   return format(p,c)}
  if(!firstChoice(p).includes(option))throw Error('Choose an available product option.');
  return option;
 }
 /* What an add-in adds to the price: the product's own rate if set, else the Settings rate (Nuts, Fruit & Nuts), per 250 g of brownie,
    100 g of chocolate, 250 g of anything else sold by weight, or per piece. `amount` is grams, or pieces for a product sold by the piece. */
 function extra(p,option,amount){if(!hasChoices(p))return 0;const c=parse(p,option),unit=per[p.group]||(p.sizes.every(s=>/\d\s*k?g\b/i.test(s))?250:1);
  const rateOf=name=>{const a=addinList(p).find(x=>x.name===name);const own=a&&a.extra!=null&&a.extra!==''?Number(a.extra):null;return own!=null&&Number.isFinite(own)?own:Number(rates[p.group]?.[name])||0};
  /* A Mixed box pays each add-in for its own share of the weight. */
  if(c.mixed){const counts=c.mixed.counts,total=Object.values(counts).reduce((a,b)=>a+b,0)||1;return Object.entries(counts).reduce((sum,[k,n])=>{const r=k==='Plain'?0:rateOf(k);return sum+(r>0&&amount>0?Math.round(r*amount*n/total/unit):0)},0)}
  const name=c.addin;if(!name)return 0;const rate=rateOf(name);return rate>0&&amount>0?Math.round(rate*amount/unit):0}
 const fruitPhoto=(fruit,size)=>pictured.fruits.has(slug(fruit))?'/assets/fruits/'+slug(fruit)+'-'+size+'.webp':null;
 /* A topping drawn on its own brownie when that picture exists, then the topping on Classic, then a plain brownie. */
 const toppingPhoto=(topping,base,p)=>p?.pieceImages?.[mixKey(topping,base)]||(base&&base!==bases[0]&&pictured.based.has(slug(topping)+'-'+slug(base))?'/assets/assorted/'+slug(topping)+'-'+slug(base)+'.webp':pictured.toppings.has(slug(topping))?'/assets/assorted/'+slug(topping)+'.webp':'/assets/portions/overhead-brownies-0.webp');
 /* '' for the original variety, '-blondie' and so on for the others. */
 const varietySuffix=(p,option)=>{const vs=varietiesFor(p);if(!vs.length)return '';const v=parse(p,option).variety;return vs.find(x=>x[0]===v)?.[2]||''};
 const addinKey=(p,name)=>addinList(p).find(a=>a.name===name)?.key||'';
 /* ---- Pictures for each choice ----
    Every choice has a key: variety key + add-in key, e.g. 'nuts', 'blondie-fruit'; chocolate food photos add '-slab' for the slab photo.
    The owner can set, per key: photos (food photo), pieceImages (top-down piece), slabImages (uncut slab), barImages (chocolate bar).
    Otherwise a bundled picture is used where one exists, then the product's main picture. */
 const chocBase=p=>p.id==='chocolates-1'?'milk-fruit':p.id==='chocolates-2'||/white/i.test(p.name||'')?'white':p.id==='chocolates-4'||/dark/i.test(p.name||'')?'dark':'milk';
 function pieceKey(p,option=''){if(!hasChoices(p))return '';const c=parse(p,option);return [varietySuffix(p,option).slice(1),addinKey(p,c.addin)].filter(Boolean).join('-')}
 function photoKey(p,option='',slab=false){return [pieceKey(p,option),isBar(p)&&slab?'slab':''].filter(Boolean).join('-')}
 /* Every key a product's pictures can be set for: [key, first line, second line]. */
 function choiceKeys(p){const vs=varietyList(p).length?varietyList(p).map((v,i)=>({name:v.name,key:i?v.key:''})):[{name:'',key:''}],as=[{name:'',key:''},...addinList(p)],none=addinLabels(p)[1],out=[];
  for(const v of vs)for(const a of as){const key=[v.key,a.key].filter(Boolean).join('-');out.push(v.name?[key,v.name,a.name||none]:[key,a.name||'Plain',''])}return out}
 function photoChoices(p){const out=[];for(const [key,first,second] of choiceKeys(p))for(const s of isBar(p)?[false,true]:[false]){const k=[key,s?'slab':''].filter(Boolean).join('-');if(!k)continue;out.push(isBar(p)?(second||addinsFor(p).length?[k,first+(second?' · '+second:''),s?'Slab':'Bars']:[k,s?'Slab':'Bars','']):[k,first,second])}return out}
 const bundledKeys={'brownies-0':'nuts fruit','brownies-1':'nuts fruit','brownies-3':'nuts fruit','brownies-2':'nuts fruit blondie blondie-nuts blondie-fruit dark dark-nuts dark-fruit','chocolates-0':'slab nuts nuts-slab fruit fruit-slab','chocolates-2':'slab nuts nuts-slab fruit fruit-slab','chocolates-4':'slab nuts nuts-slab fruit fruit-slab','chocolates-1':'slab'};
 function defaultPhoto(p,key){if(!key||!(bundledKeys[p.id]||'').split(' ').includes(key))return null;if(p.group==='chocolates'){const nut=key.replace(/-?slab$/,'');return '/assets/photos/chocolate/'+chocBase(p)+(nut?'-'+nut:'')+(/slab$/.test(key)?'-slab':'-bars')+'.webp'}return '/assets/photos/'+p.id+'-'+key+'.webp'}
 function photoFor(p,option='',slab=false){const key=photoKey(p,option,slab);return key?p.photos?.[key]||defaultPhoto(p,key)||p.photo:p.photo}
 /* ---- Discounts ----
    A product's own discount (p.discount = {percent, from, to}) and the store-wide festival discount (Settings → Offers, kept in `offer`)
    each count only between their dates (India time, both days included). A product's own discount wins while it runs (0 keeps the
    product out of every discount); otherwise the banner's discount, on the products ticked for the banner (every product when none
    are ticked). The result is taken off the price, add-ins included. */
 const offer={on:false,from:'',to:'',percent:0,items:[]};
 const today=(now=new Date())=>now.toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
 const inRange=(from,to,day)=>(!from||day>=from)&&(!to||day<=to);
 const inOffer=p=>!offer.items?.length||offer.items.includes(p?.id);
 function discountFor(p,day=today()){const d=p?.discount;if(d&&d.percent!==''&&d.percent!=null&&Number.isFinite(Number(d.percent))&&inRange(d.from,d.to,day))return Math.min(90,Math.max(0,Number(d.percent)));return offer.on&&Number(offer.percent)>0&&inRange(offer.from,offer.to,day)&&inOffer(p)?Math.min(90,Number(offer.percent)):0}
 /* A product's own discount as saved: null (none), or a whole percent from 0 to 90 with optional dates. */
 function cleanDiscount(d){if(d==null||typeof d!=='object'||d.percent===''||d.percent==null)return null;const pct=Number(d.percent);if(!Number.isInteger(pct)||pct<0||pct>90)throw Error('A discount must be a whole number from 0 to 90 percent.');const day=v=>{v=String(v||'').trim();if(!v)return '';if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v)))throw Error('Choose valid discount dates.');return v};const from=day(d.from),to=day(d.to);if(from&&to&&to<from)throw Error('The discount ends before it starts.');return {percent:pct,from,to}}
 const discounted=(price,pct)=>pct>0?Math.round(Number(price)*(100-pct)/100):Number(price);
 root.KezetuhChoices={cornerRadius,cleanCorners,defaultBoxes,boxesFor,boxInside,cleanPackaging,isMix,isCombo,comboKinds,comboCount,comboPiece,comboPrice,comboFrom,comboDefault,mixedOn,mixedKinds,basesFor,mixKey,offer,today,inRange,inOffer,discountFor,cleanDiscount,discounted,photoKey,pieceKey,photoChoices,choiceKeys,defaultPhoto,photoFor,varietiesFor,varietySuffix,varietyList,addinList,addinKey,addinLabels,hasChoices,ownOptions,defaultChoices,chocBase,isBar,fruits,toppings,bases,mixFlavours,mixBases,addins,rates,slug,capacity,defaultMix,piecesOf,countsOf,baking,addinsFor,firstChoice,parse,format,validate,extra,fruitPhoto,toppingPhoto,pictured};
})(globalThis);
