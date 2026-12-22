export class Problem extends Error {
  constructor(message: string, readonly status = 409) { super(message); }
}
export function allocate(total:number, count:number) {
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(count) || count < 1) throw new Problem('Invalid meal allocation.',400);
  return Array.from({length:count}, (_,i)=>Math.floor(total/count)+(i<total%count?1:0));
}
export const compare = (food:number, delivery:number, allowance:number) => ({
  extra:Math.max(0,food+delivery-allowance), residual:Math.max(0,allowance-food-delivery)
});
export const rupees = (value:number) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:value%100?2:0,minimumFractionDigits:value%100?2:0}).format(value/100);
export const dateInIndia = (date:Date = new Date()) => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export const datePlus=(day:string, count:number)=>new Date(new Date(day+'T00:00:00Z').getTime()+count*86_400_000).toISOString().slice(0,10);
export const pickupAt = (day:string, slot:string) => new Date(day+(slot==='lunch'?'T12:00:00':'T20:00:00')+'+05:30');
export const cutoffFor = (day:string, slot:string, lead:number) => new Date(pickupAt(day,slot).getTime()-lead*60_000);
export const isEditable=(now:Date, cutoff:Date)=>now.getTime()<cutoff.getTime();
export const collectionCost=(cost:number, collected:number)=>collected?Math.round(cost/collected):null;
export function batchSizes<T>(items:T[], capacity:number) {
  if (!Number.isInteger(capacity) || capacity<1) throw new Problem('Enter a positive batch capacity.',400);
  return Array.from({length:Math.ceil(items.length/capacity)},(_,i)=>items.slice(i*capacity,(i+1)*capacity));
}
export const formatTime=(date:Date|string)=>new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(date))+' IST';

