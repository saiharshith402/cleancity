(() => {
 const $ = id => document.getElementById(id);
 const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const date = s => new Date(s).toLocaleString();
 const cls = s => ({Resolved:'resolved','In Progress':'progress',Assigned:'assigned','Under Review':'review',Rejected:'rejected',Reopened:'review'}[s]||'');
 const toast = msg => { const el=$('toast'); if(!el)return; el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),3000); };
 async function api(url,opts={}) {
  const r=await fetch(url,opts); const data=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(data.error||'Request failed'); return data;
 }
 const all = async()=> (await api('/api/complaints')).complaints;
 const photoInput=$('photo');
 if(photoInput){
  let preview='';
  photoInput.addEventListener('change',()=>{
   const f=photoInput.files[0]; if(!f)return;
   if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024){photoInput.value='';toast('Choose JPG, PNG or WEBP under 5 MB.');return;}
   preview=URL.createObjectURL(f);$('preview-img').src=preview;$('photo-preview').classList.remove('hidden');
  });
  $('remove-photo').addEventListener('click',()=>{photoInput.value='';$('preview-img').removeAttribute('src');$('photo-preview').classList.add('hidden');});
  $('address').addEventListener('input',()=>$('map-label').textContent=$('address').value||'Enter an address or use current location');
  $('location-btn').addEventListener('click',()=>{
   if(!navigator.geolocation){$('location-status').textContent='Location is not supported.';return;}
   $('location-status').textContent='Requesting location permission…';
   navigator.geolocation.getCurrentPosition(p=>{$('latitude').value=p.coords.latitude;$('longitude').value=p.coords.longitude;
    const c=`${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`;$('location-status').textContent=`Location captured: ${c}`;$('map-label').textContent=c;
    if(!$('address').value)$('address').value=`GPS location (${c})`;
   },()=>$('location-status').textContent='Could not access location. Enter address manually.');
  });
  $('report-form').addEventListener('submit',async e=>{
   e.preventDefault();const form=$('report-form');const fd=new FormData(form);
   try{const result=await api('/api/complaints',{method:'POST',body:fd});location.href=`track.html?id=${encodeURIComponent(result.complaint.id)}`;}
   catch(err){toast(err.message);}
  });
 }
 if($('stat-total')) all().then(rs=>{$('stat-total').textContent=rs.length;$('stat-resolved').textContent=rs.filter(r=>r.status==='Resolved').length;$('stat-pending').textContent=rs.filter(r=>!['Resolved','Rejected'].includes(r.status)).length;}).catch(e=>toast(e.message));
 const list=$('complaint-list');
 if(list){
  const params=new URLSearchParams(location.search), selected=params.get('id');
  async function render(){
   try{const rs=await all(),filter=$('track-filter').value,filtered=rs.filter(r=>filter==='All'||r.status===filter);
    $('track-count').textContent=filtered.length;
    list.innerHTML=filtered.map(r=>`<article class="complaint-card" id="${esc(r.id)}"><img class="complaint-thumb" src="${esc(r.photo)}" alt="Issue photo"><div class="complaint-main"><div class="id-line">${esc(r.id)} · ${esc(r.category)}</div><h3>${esc(r.description)}</h3><p>⌖ ${esc(r.address)} ${esc(r.landmark)}</p><p>Submitted ${esc(date(r.createdAt))}</p><p><strong>Assigned to:</strong> ${esc(r.assignee||'Awaiting assignment')}</p></div><span class="status-pill ${cls(r.status)}">${esc(r.status)}</span><div class="complaint-extra"><strong>Latest response</strong><p>${esc(r.response)}</p>${r.afterPhoto?`<img src="${esc(r.afterPhoto)}" alt="Cleanup evidence" style="width:120px;border-radius:8px">`:''}<p class="helper">Last updated ${esc(date(r.updatedAt))}</p>${r.status==='Resolved'?`<button class="text-button reopen-btn" data-id="${esc(r.id)}">Issue still exists? Reopen report</button>`:''}</div></article>`).join('');
    $('empty-state').classList.toggle('hidden',filtered.length!==0);
    if(selected&&$(selected))$(selected).scrollIntoView({behavior:'smooth',block:'center'});
   }catch(e){toast(e.message);}
  }
  $('track-filter').addEventListener('change',render);
  list.addEventListener('click',async e=>{const b=e.target.closest('.reopen-btn');if(!b)return;try{await api(`/api/complaints/${b.dataset.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:'Reopened',response:'The citizen reported that the issue remains unresolved.'})});render();}catch(err){toast(err.message);}});
  render();
 }
 const dash=$('dashboard-list');
 if(dash){
  const modal=$('modal'),close=()=>modal.classList.add('hidden');$('modal-close').addEventListener('click',close);modal.addEventListener('click',e=>{if(e.target===modal)close();});
  let cache=[];
  async function render(){
   try{cache=await all();const filter=$('dash-filter').value,q=$('dash-search').value.toLowerCase().trim();
    const rs=cache.filter(r=>(filter==='All'||r.status===filter)&&`${r.id} ${r.address} ${r.category} ${r.description} ${r.assignee}`.toLowerCase().includes(q));
    $('dash-total').textContent=cache.length;$('dash-review').textContent=cache.filter(r=>['Submitted','Under Review'].includes(r.status)).length;
    $('dash-progress').textContent=cache.filter(r=>['Assigned','In Progress','Reopened'].includes(r.status)).length;$('dash-resolved').textContent=cache.filter(r=>r.status==='Resolved').length;$('dash-count').textContent=rs.length;
    dash.innerHTML=rs.map(r=>`<article class="dashboard-card"><img class="complaint-thumb" src="${esc(r.photo)}" alt="Complaint photo"><div class="dashboard-main"><div class="id-line">${esc(r.id)} · ${esc(r.category)} · ${esc(r.priority)} priority</div><h3>${esc(r.description)}</h3><p>⌖ ${esc(r.address)} ${esc(r.landmark)}</p><div class="metadata"><span>Citizen: ${esc(r.reporter)}</span><span>Submitted: ${esc(date(r.createdAt))}</span><span>Assigned: ${esc(r.assignee||'Not assigned')}</span></div></div><div class="dashboard-actions"><span class="status-pill ${cls(r.status)}">${esc(r.status)}</span><button class="button button-outline edit-report" data-id="${esc(r.id)}">Manage report →</button></div></article>`).join('');
    $('dashboard-empty').classList.toggle('hidden',rs.length!==0);
   }catch(e){toast(e.message);}
  }
  $('dash-filter').addEventListener('change',render);$('dash-search').addEventListener('input',render);
  dash.addEventListener('click',e=>{const b=e.target.closest('.edit-report');if(!b)return;const r=cache.find(x=>x.id===b.dataset.id);if(!r)return;
   $('update-id').value=r.id;$('modal-title').textContent=`Manage ${r.id}`;$('modal-subtitle').textContent=`${r.category} · ${r.address}`;
   $('update-status').value=r.status;$('update-worker').value=r.assignee||'';$('update-response').value=r.response||'';$('after-photo').value='';modal.classList.remove('hidden');
  });
  $('update-form').addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData();fd.append('status',$('update-status').value);fd.append('assignee',$('update-worker').value.trim());fd.append('response',$('update-response').value.trim());if($('after-photo').files[0])fd.append('afterPhoto',$('after-photo').files[0]);
   try{await api(`/api/complaints/${encodeURIComponent($('update-id').value)}`,{method:'PATCH',body:fd});close();render();toast('Complaint updated.');}catch(err){toast(err.message);}
  });
  render();
 }
})();
