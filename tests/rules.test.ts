import {describe,expect,it} from 'vitest';
import {allocate,batchSizes,collectionCost,compare,cutoffFor,isEditable} from '../lib/rules';

describe('meal policies',()=>{
 it('distributes the price exactly in paise',()=>{
   expect(allocate(49903,5)).toEqual([9981,9981,9981,9980,9980]);
   expect(allocate(1,5).reduce((a,b)=>a+b,0)).toBe(1);
   expect(()=>allocate(100,0)).toThrow();
 });
 it('quotes both independent-order examples',()=>{
   expect(compare(35000,2000,30000)).toEqual({extra:7000,residual:0});
   expect(compare(25000,2000,30000)).toEqual({extra:0,residual:3000});
 });
 it('uses IST and treats the exact cutoff instant as closed',()=>{
   const cutoff=cutoffFor('2026-12-25','lunch',150);
   expect(cutoff.toISOString()).toBe('2026-12-25T04:00:00.000Z');
   expect(isEditable(new Date(cutoff.getTime()-1),cutoff)).toBe(true);
   expect(isEditable(cutoff,cutoff)).toBe(false);
 });
 it('splits to safe capacity and handles zero collection',()=>{
   expect(batchSizes([1,2,3,4,5],2)).toEqual([[1,2],[3,4],[5]]);
   expect(collectionCost(12000,20)).toBe(600);
   expect(collectionCost(12000,0)).toBeNull();
 });
});

