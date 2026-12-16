// Monatsbudgets je Kategorie (Cent). Nur additiv, gleiche Zugriffsregeln wie die Sparziele.
migrate(app=>{
  try { app.findCollectionByNameOrId('tag_budgets'); return; } catch (_) {}
  const goal=app.findCollectionByNameOrId('tag_goal');
  app.save(new Collection({name:'tag_budgets',type:'base',
    listRule:goal.listRule,viewRule:goal.viewRule,createRule:goal.createRule,updateRule:goal.updateRule,deleteRule:goal.deleteRule,
    fields:[
      {name:'category',type:'text',required:true,max:60},
      {name:'cents',type:'number',onlyInt:true,min:1,max:999999999,required:true}
    ],indexes:['CREATE UNIQUE INDEX idx_tag_budgets ON tag_budgets (category)']}));
},()=>{ /* Budgets bleiben erhalten. */ });
