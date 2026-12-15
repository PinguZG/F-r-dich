// Mein Tag: Nur die beiden festen IDs und der lokal authentifizierte zweite Faktor.
// Das zufällige Dienstgeheimnis bleibt in einer vollständig gesperrten Collection.
migrate(app=>{
  const tables=['tag_access','tag_tasks','tag_money','tag_training','tag_statements','tag_goal','tag_categories','tag_deferred'];
  let gate;
  try { gate=app.findCollectionByNameOrId('tag_gate'); } catch (_) {}
  if(!gate){
    gate=new Collection({name:'tag_gate',type:'base',listRule:null,viewRule:null,createRule:null,updateRule:null,deleteRule:null,
      fields:[{name:'secret',type:'text',required:true,max:100},{name:'first',type:'text',required:true},{name:'second',type:'text',required:true}]});
    app.save(gate);
  }
  let pair=app.findRecordsByFilter('tag_gate','','',1,0)[0];
  if(!pair){
    const access=app.findRecordsByFilter('tag_access','','',1,0)[0];
    const users=app.findRecordsByFilter('users','','',3,0);
    if(access&&users.length===2){
      const first=access.getString('owner');
      const second=users.find(u=>u.id!==first);
      if(second&&users.some(u=>u.id===first)){
        pair=new Record(gate);
        pair.set('first',first);
        pair.set('second',second.id);
        pair.set('secret',$security.randomString(64));
        app.save(pair);
      }
    }
  }
  const rule=pair?"@request.auth.collectionName = 'users' && (@request.auth.id = '"+pair.getString('first')+"' || @request.auth.id = '"+pair.getString('second')+"') && @request.headers.x_tag_gate = @collection.tag_gate.secret":null;
  for(const name of tables){
    const c=app.findCollectionByNameOrId(name);
    c.listRule=c.viewRule=rule;
    if(name!=='tag_access'&&name!=='tag_statements') c.createRule=c.updateRule=c.deleteRule=rule;
    app.save(c);
  }
},()=>{ /* Beim Rückbau bleiben die Schutzregeln aktiv. */ });
