// Private Daten für Mein Tag. Die einmalig ermittelte ID bleibt bei Namensänderungen fest.
migrate(app => {
  const users = app.findCollectionByNameOrId('users');
  const hits = app.findRecordsByFilter('users', "name:lower = 'daniel'", '', 2, 0);
  const owner = hits.length === 1 ? hits[0].id : '';
  const rule = owner ? "@request.auth.collectionName = 'users' && @request.auth.id = '" + owner + "'" : null;
  function add(name, fields, locked) {
    try { app.findCollectionByNameOrId(name); return; } catch (_) {}
    const write = locked ? null : rule;
    const c = new Collection({type:'base', name, listRule:rule, viewRule:rule,
      createRule:write, updateRule:write, deleteRule:write, fields});
    app.save(c);
    if (locked && owner) {
      const row = new Record(c);
      row.set('owner', owner);
      app.save(row);
    }
  }
  add('tag_access', [{name:'owner',type:'relation',collectionId:users.id,maxSelect:1,required:true}], true);
  const title = () => ({name:'title',type:'text',required:true,max:120,pattern:'\\S'});
  const date = () => ({name:'day',type:'date',required:true});
  const number = (name,max,min=1) => ({name,type:'number',onlyInt:true,min,max,required:min>0});
  add('tag_tasks',[title(),{name:'done',type:'bool'},{name:'created',type:'autodate',onCreate:true}]);
  add('tag_money',[title(),date(),number('cents',999999999),
    {name:'kind',type:'select',values:['in','out'],maxSelect:1,required:true}]);
  add('tag_training',[title(),date(),number('sets',100),number('reps',1000),number('grams',2000000,0)]);
}, () => { /* Private Einträge beim Rücksetzen erhalten. */ });
