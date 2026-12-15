// Manuell vorgemerkte Zahlungen. Kein Zugriff auf Zahlungsdienste.
migrate(app=>{
  try { app.findCollectionByNameOrId('tag_deferred'); return; } catch (_) {}
  const rule=app.findCollectionByNameOrId('tag_access').listRule;
  app.save(new Collection({name:'tag_deferred',type:'base',
    listRule:rule,viewRule:rule,createRule:rule,updateRule:rule,deleteRule:rule,
    fields:[
      {name:'provider',type:'select',values:['Klarna','PayPal'],maxSelect:1,required:true},
      {name:'title',type:'text',required:true,pattern:'\\S',max:100},
      {name:'pocket',type:'text',required:true,pattern:'\\S',max:100},
      {name:'cents',type:'number',onlyInt:true,min:1,max:999999999,required:true},
      {name:'due',type:'date',required:true},
      {name:'paid',type:'bool'}
    ]}));
},()=>{ /* Vormerkungen erhalten. */ });
