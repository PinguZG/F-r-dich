// Optionaler Drei-Monats-Takt ab dem Startmonat. Bestehende Serien bleiben monatlich.
migrate(app=>{
  const bills=app.findCollectionByNameOrId('tag_bills');
  if(bills.fields.getByName('quarterly')) return;
  bills.fields.add(new BoolField({name:'quarterly'}));
  app.save(bills);
},()=>{ /* Zahlungsdaten und Takt beibehalten. */ });
