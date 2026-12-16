// Tageshaken und optionale Messwerte je Profil. Ganze Zehntel vermeiden Rundungsfehler.
migrate(app=>{
  try { app.findCollectionByNameOrId('tag_gym'); return; } catch (_) {}
  const rule=app.findCollectionByNameOrId('tag_access').listRule;
  const metric=(name,max)=>({name,type:'number',onlyInt:true,min:0,max});
  app.save(new Collection({name:'tag_gym',type:'base',
    listRule:rule,viewRule:rule,createRule:rule,updateRule:rule,deleteRule:rule,
    fields:[
      {name:'person',type:'select',values:['Daniel','Ida'],maxSelect:1,required:true},
      {name:'day',type:'date',required:true},
      {name:'workout',type:'bool'},{name:'nutrition',type:'bool'},
      metric('weight',6000),metric('fat',1000),metric('waist',4000)
    ],indexes:['CREATE UNIQUE INDEX idx_tag_gym ON tag_gym (person,substr(day,1,10))']
  }));
},()=>{ /* Verlauf erhalten. */ });
