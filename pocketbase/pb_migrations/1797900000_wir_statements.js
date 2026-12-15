// C24-Auszüge nur für das bereits freigegebene Konto. Import ausschließlich administrativ.
migrate(app => {
  try { app.findCollectionByNameOrId('tag_statements'); return; } catch (_) {}
  const access = app.findCollectionByNameOrId('tag_access');
  app.save(new Collection({
    name:'tag_statements', type:'base',
    listRule:access.listRule, viewRule:access.viewRule,
    createRule:null, updateRule:null, deleteRule:null,
    fields:[
      {name:'month',type:'text',required:true,pattern:'^[0-9]{4}-(0[1-9]|1[0-2])$'},
      {name:'account',type:'text',required:true,max:100},
      {name:'payload',type:'text',required:true,max:150000}
    ],
    indexes:['CREATE UNIQUE INDEX idx_tag_statement ON tag_statements (month, account)']
  }));
}, () => { /* Auszüge beim Rücksetzen erhalten. */ });
