/// <reference path="../pb_data/types.d.ts" />
// Gemeinsame Albumnotiz. Bildunterschrift, Datei, Autor und deren Rechte bleiben unverändert.
migrate(app => {
  const photos = app.findCollectionByNameOrId('photos');
  if (photos.fields.getByName('album_note')) return;
  photos.fields.add(new TextField({ name: 'album_note', id: 'ph_album_note', max: 500 }));
  app.save(photos);
}, () => { /* Beim Rücksetzen bleiben alle Notizen erhalten. */ });
