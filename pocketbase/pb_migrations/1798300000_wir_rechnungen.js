// Gemeinsame monatliche Rechnungen und einzelne Zahlungsbestätigungen mit 2FA-Regeln.
migrate(app=>{
  const rule=app.findCollectionByNameOrId('tag_access').listRule;
  function add(name,fields,indexes=[]){
    try{return app.findCollectionByNameOrId(name);}catch(_){}
    const c=new Collection({name,type:'base',fields,indexes,listRule:rule,viewRule:rule,
      createRule:rule,updateRule:rule,deleteRule:rule});
    app.save(c);
    return c;
  }
  const bills=add('tag_bills',[
    {name:'title',type:'text',required:true,max:120,pattern:'\\S'},
    {name:'payee',type:'text',max:250},
    {name:'pocket',type:'text',required:true,max:100,pattern:'\\S'},
    {name:'cents',type:'number',onlyInt:true,min:1,max:999999999,required:true},
    {name:'day',type:'number',onlyInt:true,min:1,max:31,required:true},
    {name:'start',type:'text',required:true,pattern:'^[0-9]{4}-(0[1-9]|1[0-2])$'},
    {name:'kind',type:'select',values:['Miete','Vertrag','Abo','Versicherung','Sonstiges'],required:true,maxSelect:1}
  ]);
  add('tag_billpaid',[
    {name:'bill',type:'relation',collectionId:bills.id,maxSelect:1,required:true,cascadeDelete:true},
    {name:'month',type:'text',required:true,pattern:'^[0-9]{4}-(0[1-9]|1[0-2])$'}
  ],['CREATE UNIQUE INDEX idx_tag_billpaid ON tag_billpaid (bill,month)']);
},()=>{ /* Daten und Zugriffsregeln bleiben bestehen. */ });
