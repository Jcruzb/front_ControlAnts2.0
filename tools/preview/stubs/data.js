const now = Date.now(); const h = 3600000;
const iso = (ms) => new Date(now + ms).toISOString();
const day = (n) => new Date(now + n*24*h).toISOString().slice(0,10);
export const db = {
  products: [
    {id:1,name:"Leche",unit:"briks",location:"fridge",stock:1,wanted:6,version:1,last_price:"0.94",last_store:"Carrefour",min_stock:2,expires_on:day(2),aisle:"Lácteos y huevos"},
    {id:2,name:"Pan",unit:"unidades",location:"pantry",stock:0,wanted:2,version:1,min_stock:0,expires_on:null,aisle:"Panadería"},
    {id:3,name:"Huevos",unit:"docenas",location:"fridge",stock:1,wanted:1,version:1,min_stock:0,expires_on:null,aisle:"Lácteos"},
    {id:4,name:"Tomate triturado",unit:"botes",location:"pantry",stock:4,wanted:0,version:1,min_stock:0,expires_on:null,aisle:""},
    {id:5,name:"Lentejas cocinadas",unit:"raciones",location:"freezer",stock:3,wanted:0,version:1,min_stock:0,expires_on:null,aisle:""},
    {id:6,name:"Yogures",unit:"unidades",location:"fridge",stock:2,wanted:0,version:1,min_stock:0,expires_on:day(-1),aisle:"Lácteos"},
    {id:7,name:"Papel de cocina",unit:"rollos",location:"pantry",stock:1,wanted:1,version:1,min_stock:2,expires_on:null,aisle:"Limpieza"},
    {id:8,name:"Manzanas",unit:"unidades",location:"pantry",stock:0,wanted:4,version:1,min_stock:0,expires_on:null,aisle:"Fruta y verdura"},
    {id:9,name:"Aceitunas",unit:"unidades",location:"pantry",stock:0,wanted:1,version:1,min_stock:0,expires_on:null,aisle:"Mercado del barrio"},
    {id:10,name:"Pilas",unit:"unidades",location:"pantry",stock:0,wanted:1,version:1,min_stock:0,expires_on:null,aisle:""},
  ],
  tasks: [
    {id:11,title:"Sacar la basura",notes:"",repeat:"weekly",assignee:1,state:"open",remind_at:iso(-3*h),frozen_product:null,portions:0,accepted_at:null},
    {id:12,title:"Descongelar las lentejas",notes:"",repeat:"",assignee:2,state:"open",remind_at:iso(2*h),frozen_product:5,portions:2,accepted_at:null},
    {id:13,title:"Pedir cita pediatra",notes:"",repeat:"",assignee:1,state:"open",remind_at:iso(26*h),frozen_product:null,portions:0,accepted_at:iso(-h)},
    {id:14,title:"Pasar la ITV",notes:"Llevar ficha técnica",repeat:"yearly",assignee:null,state:"open",remind_at:iso(24*20*h),frozen_product:null,portions:0,accepted_at:null},
    {id:15,title:"Montar la estantería",notes:"",repeat:"",assignee:1,state:"waiting",remind_at:null,frozen_product:null,portions:0,accepted_at:null},
    {id:16,title:"Renovar el seguro",notes:"",repeat:"",assignee:2,state:"done",remind_at:null,frozen_product:null,portions:0,accepted_at:null},
  ],
  watchlist: [{id:1,title:"Severance",kind:"series",recommended_by:"Marta",watched:false},{id:2,title:"Dune: Parte Dos",kind:"film",recommended_by:"",watched:false},{id:3,title:"Slow Horses",kind:"series",recommended_by:"",watched:true}],
  saved: [], "reader-devices": {connected:false}, telegram: {linked:true, configured:true},
  expenses: [{id:1,description:"Mercadona",amount:"64.30",date:day(-1),category:1,payer_detail:{display_name:"Ana"}},{id:2,description:"Gasolina",amount:"50.00",date:day(-3),category:2},{id:3,description:"Farmacia",amount:"12.75",date:day(-4),category:3}],
  // Presupuesto del mes (mismo contrato que GET /api/budget/): X = actual_spent, Y = total_planned.
  budget: {actual_spent:"127.05",total_planned:"900.00",planned:[{id:1,category:1,category_name:"Alimentación",planned_amount:"400.00"}],recurring:[{id:2,name:"Abono transporte",category:2,category_name:"Transporte",planned_amount:"40.00"},{id:3,name:"Alquiler",category:4,category_name:"Vivienda",planned_amount:"460.00"}]},
  categories: [{id:1,name:"Alimentación"},{id:2,name:"Transporte"},{id:3,name:"Salud"}],
  members: [{id:1,display_name:"Ana",username:"ana"},{id:2,display_name:"Luis",username:"luis"}],
};
