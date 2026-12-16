// Ephemeral two-player mailbox. Only the authenticated account writes its slot.
routerAdd('POST','/api/games/ember/sync',e=>{
  const id=e.auth.id, st=e.app.store(), now=Date.now(), key='ember:'+id
  const other=require(__hooks+'/wir_lib.js').partnerOf(e.app,id).id
  const data=e.requestInfo().body||{}, role=id<other?0:1
  const payload=JSON.stringify(data)
  if(payload.length>24000||(!role && data.input)|| (role && data.world)) throw new BadRequestError('Ungültiger Spielzug')
  st.set(key,JSON.stringify({time:now,data}))
  const peer=JSON.parse(st.get('ember:'+other)||'{}')
  return e.json(200,{role,peer:now-peer.time<2100?peer.data:null})
},$apis.requireAuth('users'))

// Read-only availability check without account or session data.
routerAdd('GET','/api/games/ember/status',e=>e.json(200,{game:'ember',protocol:1}))
