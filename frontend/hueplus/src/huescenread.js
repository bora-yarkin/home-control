/* ---- Reading a Hue scene from the bridge, to import it (decision D-51) ----
 The bridge's own scene is read through Hue Plus's `raw_request` (a read) and turned into what the dashboard imports: the palette, speed and lights of a live scene, or what a
 static scene sets each of its lights to. Nothing is written to the bridge. The functions are pure: they take the scene as the bridge has it and the registry/states to name lights. */

var HUESCENREAD = {
 /* The Home Assistant light of a bridge light: a light that says so in its `hue_light_id` attribute, else the registry's light of the bridge's own id. */
 lightEntity:function(h,rid){
  var ids=Object.keys(h.states||{});
  for(var i=0;i<ids.length;i++){
   if(ids[i].indexOf("light.")===0&&h.states[ids[i]].attributes&&h.states[ids[i]].attributes.hue_light_id===rid)return ids[i];
  }
  var reg=Object.keys(h.entities||{});
  for(var j=0;j<reg.length;j++){
   var e=h.entities[reg[j]];
   if(reg[j].indexOf("light.")===0&&e&&(e.platform==="hue"||e.platform==="hue_plus")&&e.unique_id===rid)return reg[j];
  }
  return null;
 },
 /* The palette colours of a scene as [{xy:[x,y], b: percent} or {k: kelvin, b}], and whether the palette is a live (dynamic) one. The bridge adds a white entry to the palette
  of a colour scene; it is not one of the scene's colours, so it is left out whenever the scene has any colour. A scene with no palette has the colours of its lights. */
 palette:function(scene){
  var p=scene.palette||{},out=[];
  function bri(item){var d=item.dimming;return d&&typeof d.brightness==="number"?d.brightness:100}
  (p.color||[]).forEach(function(item){
   var xy=(item.color&&item.color.xy)||{};
   if("x" in xy&&"y" in xy)out.push({xy:[Math.round(xy.x*10000)/10000,Math.round(xy.y*10000)/10000],b:bri(item)});
  });
  if(!out.length)(p.color_temperature||[]).forEach(function(item){
   var m=item.color_temperature&&item.color_temperature.mirek;
   if(m)out.push({k:Math.round(1000000/m),b:bri(item)});
  });
  if(out.length)return{colours:out,live:true};
  (scene.actions||[]).forEach(function(a){
   var body=a.action||{},xy=(body.color&&body.color.xy)||{};
   if("x" in xy){
    var c={xy:[Math.round(xy.x*10000)/10000,Math.round(xy.y*10000)/10000],b:bri(body)};
    if(!out.some(function(o){return o.xy&&o.xy[0]===c.xy[0]&&o.xy[1]===c.xy[1]&&o.b===c.b}))out.push(c);
   }
  });
  return{colours:out,live:false};
 },
 /* What the scene sets each of its lights to: [{entity_id, on, brightness (1 to 255), xy or k}]. A light the scene switches off has no colour or brightness. A gradient light is given the colour in the middle of its gradient. */
 states:function(h,scene){
  var out=[];
  (scene.actions||[]).forEach(function(a){
   var t=a.target||{};
   if(t.rtype!=="light")return;
   var entity=HUESCENREAD.lightEntity(h,t.rid||"");
   if(!entity||out.some(function(o){return o.entity_id===entity}))return;
   var body=a.action||{};
   if(body.on&&body.on.on===false){out.push({entity_id:entity,on:false});return}
   var s={entity_id:entity,on:true},b=body.dimming&&body.dimming.brightness;
   if(typeof b==="number")s.brightness=Math.max(1,Math.min(255,Math.round(b*2.55)));
   var pts=(body.gradient&&body.gradient.points)||[],mid=pts.length?pts[Math.floor(pts.length/2)]:null;
   var xy=(mid&&mid.color&&mid.color.xy)||(body.color&&body.color.xy)||{},mirek=body.color_temperature&&body.color_temperature.mirek;
   if("x" in xy&&"y" in xy)s.xy=[Math.round(xy.x*10000)/10000,Math.round(xy.y*10000)/10000];
   else if(mirek)s.k=Math.round(1000000/mirek);
   out.push(s);
  });
  return out;
 },
 /* The palette, speed and lights of a bridge scene: what a live scene is imported from. Throws a text when the scene has no colours. */
 read:function(h,scene){
  var pal=HUESCENREAD.palette(scene);
  if(!pal.colours.length)throw new Error("This scene has no colours to import");
  var peak=Math.max.apply(null,pal.colours.map(function(c){return c.b}))||100,lights=[];
  (scene.actions||[]).forEach(function(a){
   var t=a.target||{};
   if(t.rtype!=="light")return;
   var l=HUESCENREAD.lightEntity(h,t.rid||"");
   if(l&&lights.indexOf(l)<0)lights.push(l);
  });
  var speed=scene.speed;
  return{
   name:(scene.metadata&&scene.metadata.name)||"",
   live:pal.live,
   speed:typeof speed==="number"?Math.round(speed*10000)/10000:null,
   brightness:Math.max(1,Math.min(255,Math.round(peak*2.55))),
   palette:pal.colours.map(function(c){var o=Object.assign({},c);o.b=Math.round(c.b/peak*1000)/10;return o}),
   lights:lights,
   states:HUESCENREAD.states(h,scene)
  };
 }
};

/* Whether a scene can be read: Hue Plus has the action that reads the bridge. */
function hueImportable() {
  var s = H().services;
  return !!(s && s.hue_plus && s.hue_plus.raw_request);
}

/* A Hue scene entity, read from the bridge: a promise of what HUESCENREAD.read gives. */
function hueReadScene(entityId) {
  var h = H(),
    e = h.entities[entityId];
  if (!e || entityId.indexOf("scene.") !== 0 || (e.platform !== "hue" && e.platform !== "hue_plus")) return Promise.reject(new Error(entityId + " is not a Hue scene"));
  return serviceResponse("hue_plus", "raw_request", { resource: "scene", id: e.unique_id }).then(function (r) {
    var data = r && r.data;
    var list = Array.isArray(data) ? data : data && Array.isArray(data.data) ? data.data : [];
    if (!list.length) throw new Error("The bridge does not know this scene");
    return HUESCENREAD.read(H(), list[0]);
  });
}
