import {dishPhoto} from './menu-photos';

export const demoRestaurants=[
  {id:'fixture-corner',name:'The Lunch Corner',detail:'OPEN',imageUrl:dishPhoto('Thali')},
  {id:'fixture-rice',name:'Spice & Rice',detail:'OPEN',imageUrl:dishPhoto('Rajma')},
];

const dishes=[
  {id:'fixture-thali',restaurantId:'fixture-corner',name:'Homestyle thali',price:35000,detail:'Vegetarian option'},
  {id:'fixture-chana',restaurantId:'fixture-corner',name:'Chana rice bowl',price:25000,detail:'Vegetarian option'},
  {id:'fixture-paneer',restaurantId:'fixture-rice',name:'Paneer tikka rice bowl',price:28000,detail:'Vegetarian option'},
  {id:'fixture-rajma',restaurantId:'fixture-rice',name:'Rajma jeera rice',price:22000,detail:'Vegetarian option'},
];

export const demoDishes=(restaurantId?:string)=>dishes
  .filter(d=>!restaurantId||d.restaurantId===restaurantId)
  .map(d=>({...d,imageUrl:dishPhoto(d.name)}));
export const demoDelivery=2000;
export const demoPlatformFee=1000;
