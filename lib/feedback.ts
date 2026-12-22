import type {Principal} from './auth';
import {audit} from './customer';
import {businessTransaction,query} from './db';
import {notify,notifyKitchen} from './journey';
import {Problem} from './rules';

export const categories=['Pickup','Meal','Subscription','Other'] as const;
export const inbox=(recipient:string)=>query('select * from notifications where recipient=$1 order by created desc limit 80',[recipient]);
export async function openQuery(user:Principal,mealId:string,category:string,detail:string){
  return businessTransaction(async c=>{
    const [meal]=await query('select kitchen_id from meals where id=$1 and owner=$2',[mealId,user.id],c);
    if(!meal)throw new Problem('Meal not found.',404);
    const [recent]=await query("select count(*)::int total from cases where owner=$1 and category is not null and created>now()-interval '1 minute'",[user.id],c);
    if(recent.total>=5)throw new Problem('Wait a minute before sending another question.',429);
    const [entry]=await query('insert into cases(owner,kitchen_id,meal_id,detail,category) values($1,$2,$3,$4,$5) returning id',[user.id,meal.kitchen_id,mealId,detail,category],c);
    await notifyKitchen(c,meal.kitchen_id,'query:'+entry.id,'New '+category.toLowerCase()+' question.','/restaurant/queries#query-'+entry.id);
    await audit(c,user.id,'query.open',entry.id);
  });
}
export async function updateQuery(user:Principal,id:string,change:'reply'|'resolve'|'reopen',body:string){
  return businessTransaction(async c=>{
    const partner=user.role==='restaurant';
    const [entry]=await query(`select * from cases where id=$1 and category is not null
      and (case when $2 then kitchen_id=$3::text else owner=($3::text)::uuid end)`,[id,partner,partner?user.kitchen_id:user.id],c);
    if(!entry)throw new Problem('Query not found.',404);
    if(change==='reply'){
      if(entry.status==='resolved')throw new Problem('Reopen this query before replying.');
      const [limit]=await query("select count(*)::int total from case_replies where author=$1 and created>now()-interval '1 minute'",[user.id],c);
      if(limit.total>=10)throw new Problem('Wait a minute before sending another reply.',429);
      const [reply]=await query('insert into case_replies(case_id,author,role,body) values($1,$2,$3,$4) returning id',[id,user.id,user.role,body],c);
      await query('update cases set status=$2 where id=$1',[id,partner?'replied':'open'],c);
      if(partner)await notify(c,entry.owner,'reply:'+reply.id,'The kitchen replied to your question.','/orders/'+entry.meal_id+'#help');
      else await notifyKitchen(c,entry.kitchen_id,'reply:'+reply.id,'A customer replied to a meal query.','/restaurant/queries#query-'+id);
    }else{
      if((change==='reopen')!==(entry.status==='resolved'))throw new Problem('This query has already changed.');
      await query('update cases set status=$2 where id=$1',[id,change==='resolve'?'resolved':'open'],c);
    }
    await audit(c,user.id,'query.'+change,id);
  });
}
export async function saveReview(user:Principal,mealId:string,rating:number,comment:string){
  return businessTransaction(async c=>{
    const [meal]=await query("select kitchen_id from meals where id=$1 and owner=$2 and status='collected'",[mealId,user.id],c);
    if(!meal)throw new Problem('Collect your meal before leaving a review.');
    await query('insert into meal_reviews(meal_id,rating,comment) values($1,$2,$3)',[mealId,rating,comment],c);
    await notifyKitchen(c,meal.kitchen_id,'review:'+mealId,'A customer reviewed a collected meal.','/restaurant/reviews#review-'+mealId);
  });
}
export async function replyReview(user:Principal,mealId:string,body:string){
  return businessTransaction(async c=>{
    const [review]=await query(`update meal_reviews r set reply=$3 from meals m
      where m.id=r.meal_id and m.id=$1 and m.kitchen_id=$2 and r.reply is null returning m.owner`,[mealId,user.kitchen_id,body],c);
    if(!review)throw new Problem('This review is unavailable for a reply.',404);
    await notify(c,review.owner,'review-reply:'+mealId,'The kitchen replied to your review.','/orders/'+mealId+'#review');
  });
}
