const folder='/menu-photos/';

export function planPhoto(planId:string){
  const kitchen=/(?:^|-)([abc])-(?:weekly|monthly)$/.exec(planId)?.[1];
  if(kitchen==='a')return 'marigold';
  if(kitchen==='b')return 'copper';
  if(kitchen==='c')return 'millet';
  if(planId.endsWith('-shahi')||planId.endsWith('-office'))return 'paneer';
  if(planId.endsWith('-value')||planId.endsWith('-saver'))return 'chana';
  return 'thali';
}

export function dishPhoto(name:string){
  if (/paneer/i.test(name)) return folder+'paneer.webp';
  if (/rajma/i.test(name)) return folder+'rajma.webp';
  if (/chana|chole/i.test(name)) return folder+'chana.webp';
  if (/millet/i.test(name)) return folder+'millet.webp';
  if (/thali|dal/i.test(name)) return folder+'thali.webp';
}
