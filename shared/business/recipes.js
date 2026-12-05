export const recipeKey=(p,s,option='')=>{option=String(option||'').trim();return p+':'+Number(s)+(option&&option!=='Regular'?':'+encodeURIComponent(option):'')};
export const recipeFor=(s,p,size,option='')=>s.recipes.find(r=>(r.familyId||r.id)===recipeKey(p,size,option)&&(!r.version||r.version==='default')&&!r.inactive);
export const overhead=r=>['packaging','labour','electricity','gas','other'].reduce((n,k)=>n+Number(r[k]||0),0);
export function recipeIngredients(s,r,scale=1,path=[]){
 if(path.includes(r.id)||path.length>20)throw Error('Sub-recipes cannot reference themselves or form a cycle.');
 const result=new Map();for(const l of r.items||[]){if(l.recipeId){const sub=s.recipes.find(v=>v.id===l.recipeId);if(!sub)throw Error('Sub-recipe no longer exists.');for(const u of recipeIngredients(s,sub,scale*l.qty/sub.yield,[...path,r.id]))result.set(u.ingredientId,(result.get(u.ingredientId)||0)+u.qty)}else{if(!s.ingredients.some(i=>i.id===l.ingredientId))throw Error('Add missing ingredients on Stock & purchases first.');result.set(l.ingredientId,(result.get(l.ingredientId)||0)+l.qty*scale)}}return [...result].map(([ingredientId,qty])=>({ingredientId,qty}));
}
export function subOverhead(s,r,path=[]){if(path.includes(r.id))throw Error('Sub-recipe cycle.');return (r.items||[]).filter(l=>l.recipeId).reduce((n,l)=>{const sub=s.recipes.find(v=>v.id===l.recipeId);return n+l.qty*(overhead(sub)+subOverhead(s,sub,[...path,r.id])/sub.yield)},0)}
export const versionCost=(s,r)=>recipeIngredients(s,r).reduce((n,u)=>n+u.qty*s.ingredients.find(i=>i.id===u.ingredientId).unitCost,0)/r.yield+overhead(r)+subOverhead(s,r)/r.yield;
export const recipeCost=(s,p,size,option='')=>{const r=recipeFor(s,p,size,option);return r?Math.round(versionCost(s,r)*100)/100:null};
