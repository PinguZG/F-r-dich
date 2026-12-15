// Private Sparziele und manuelle Zuordnungen getrennt von unveränderlichen Bankdaten.
migrate(app => {
  const rule=app.findCollectionByNameOrId('tag_access').listRule;
  function add(name,fields,unique){
    try { app.findCollectionByNameOrId(name); return; } catch (_) {}
    app.save(new Collection({name,type:'base',listRule:rule,viewRule:rule,createRule:rule,updateRule:rule,deleteRule:rule,
      fields,indexes:['CREATE UNIQUE INDEX idx_'+name+' ON '+name+' ('+unique+')']}));
  }
  add('tag_goal',[
    {name:'slot',type:'text',required:true,pattern:'^main$'},
    {name:'pocket',type:'text',required:true,max:100},
    {name:'cents',type:'number',onlyInt:true,min:1,max:999999999,required:true},
    {name:'deadline',type:'date',required:true}
  ],'slot');
  add('tag_categories',[
    {name:'booking',type:'text',max:500,required:true},
    {name:'label',type:'text',max:60,required:true}
  ],'booking');
},()=>{ /* Private Einstellungen bleiben erhalten. */ });
