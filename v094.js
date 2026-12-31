'use strict';
/* Good King V0.9.34 · caja, tickets, sesión, costos y flujo receta→mercado */
const V094_VERSION=APP_VERSION;
let cashReceivedV094='';
function saleTotalV094(){return cart.reduce((sum,item)=>sum+Math.round(Number(item.price||0)*100)*Number(item.qty||0),0)/100}
function numericCashV094(){const n=Number(String(cashReceivedV094).replace(',','.'));return Number.isFinite(n)?n:0}
function cashPresetValuesV094(total){return [10,20,50,100,200]}
function ensureCashReceivedPanelV094(){
  const paymentGroup=$('paymentGroup');if(!paymentGroup)return;
  let panel=$('cashReceivedPanelV094');
  if(!panel){
    panel=document.createElement('div');panel.id='cashReceivedPanelV094';panel.className='cash-received-v094';
    panel.innerHTML='<div class="cash-entry-head"><label>Monto recibido (Bs)<input id="cashReceivedInputV094" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Ej.: 100"/></label><div class="cash-change-v094" aria-live="polite"><small>Cambio</small><strong>Bs 0,00</strong></div></div><div class="cash-presets-v094"></div>';
    paymentGroup.parentElement.appendChild(panel);
    const input=$('cashReceivedInputV094');
    input.oninput=()=>{cashReceivedV094=input.value;updateCashAmountV099(panel);};
  }
  if(payment!=='Efectivo'){panel.hidden=true;cashReceivedV094='';$('cashReceivedInputV094').value='';return}
  panel.hidden=false;
  const total=saleTotalV094(),input=$('cashReceivedInputV094');
  if(input.value!==cashReceivedV094)input.value=cashReceivedV094;
  const presets=panel.querySelector('.cash-presets-v094');
  if(presets.dataset.total!==String(total)){
    presets.dataset.total=String(total);
    presets.innerHTML='<button type="button" data-cash="exact">Exacto</button>'+cashPresetValuesV094(total).map(v=>`<button type="button" data-cash="${v}">Bs ${v}</button>`).join('');
    presets.querySelectorAll('[data-cash]').forEach(btn=>btn.onclick=()=>{cashReceivedV094=btn.dataset.cash==='exact'?total.toFixed(2):btn.dataset.cash;input.value=cashReceivedV094;updateCashAmountV099(panel);});
  }
  updateCashAmountV099(panel);
}
function updateCashAmountV099(panel){
  const received=numericCashV094(),change=Math.round((received-saleTotalV094())*100)/100;
  const box=panel.querySelector('.cash-change-v094');
  box.classList.toggle('insufficient',Boolean(cashReceivedV094)&&change<0);
  box.querySelector('small').textContent=change<0&&cashReceivedV094?'Falta':'Cambio';
  box.querySelector('strong').textContent=money(cashReceivedV094?Math.abs(change):0);
}

const originalRenderCartV094=renderCart;renderCart=function(){originalRenderCartV094();ensureCashReceivedPanelV094()};
async function reconcileMarketListV094(){
  const tx=db.transaction(['inventoryIngredients','marketListsLocal','marketListItemsLocal','syncQueue','auditLogs'],'readwrite'),done=transactionPromise(tx);
  const ingredients=(await requestPromise(tx.objectStore('inventoryIngredients').getAll())).filter(item=>item.active!==false);
  const low=ingredients.filter(item=>Number(item.minimumStock)>0&&Number(item.theoreticalQuantity)<=Number(item.minimumStock));
  if(!low.length){await done;return {ingredients:ingredients.length,added:0,updated:0};}
  const lists=tx.objectStore('marketListsLocal'),items=tx.objectStore('marketListItemsLocal');
  let list=(await requestPromise(lists.getAll())).filter(item=>!['completed','cancelled'].includes(item.status)).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
  if(!list)list={id:uid(),date:localDateKey(),status:'draft',notes:'',createdAt:nowIso(),updatedAt:nowIso(),appVersion:APP_VERSION};
  const active=(await requestPromise(items.index('marketListId').getAll(list.id))).filter(item=>item.active!==false);
  const byIngredient=new Map(active.filter(item=>item.ingredientId).map(item=>[item.ingredientId,item]));
  let added=0,updated=0;
  for(const ingredient of low){
    const stock=Number(ingredient.theoreticalQuantity||0),min=Number(ingredient.minimumStock||0),conversion=Math.max(.0001,Number(ingredient.conversionFactor||1));
    const quantity=Math.max(1,Math.ceil(Math.max(0,Math.max(min*2,min+conversion)-stock)/conversion*100)/100);
    const unit=ingredient.purchaseUnit||ingredient.baseUnit;
    const note=`Automático · stock ${inventoryNumber(stock)} / mínimo ${inventoryNumber(min)}`;
    const existing=byIngredient.get(ingredient.id);
    if(existing){
      if(existing.checked||existing.purchaseId||existing.autoSuggested!==true)continue;
      if(existing.plannedQuantity===quantity&&existing.purchaseUnit===unit&&existing.note===note)continue;
      Object.assign(existing,{plannedQuantity:quantity,purchaseUnit:unit,note,updatedAt:nowIso()});items.put(existing);updated++;
    }else{
      const row={id:uid(),marketListId:list.id,ingredientId:ingredient.id,description:ingredient.name,plannedQuantity:quantity,purchaseUnit:unit,note,checked:false,active:true,autoSuggested:true,createdAt:nowIso(),updatedAt:nowIso(),appVersion:APP_VERSION};
      active.push(row);items.put(row);added++;
    }
  }
  if(added||updated){
    list={...list,updatedAt:nowIso()};lists.put(list);
    tx.objectStore('syncQueue').put(queueRecord('marketListsLocal',{list,items:active}));
    tx.objectStore('auditLogs').put({id:uid(),action:'market_auto_reconciled',entity:'marketListsLocal',entityId:list.id,details:{added,updated},createdAt:nowIso(),appVersion:APP_VERSION});
  }
  await done;return {ingredients:ingredients.length,added,updated};
}

const originalRenderMarketModuleV094=renderMarketModule;renderMarketModule=async function(){const ingredients=await loadInventoryLocal();if(!ingredients.length)return `<div class="market-setup-v094"><div class="market-setup-icon">🧺</div><h2>La lista de mercado necesita insumos</h2><p>Good King ya puede generar la lista automáticamente, pero primero debes registrar los insumos que usan los productos preparados y luego configurar sus recetas.</p><div class="market-flow-v094"><span><b>1</b> Insumos</span><i>→</i><span><b>2</b> Recetas</span><i>→</i><span><b>3</b> Ventas</span><i>→</i><span><b>4</b> Lista automática</span></div><div class="market-setup-actions"><button id="goInventoryV094" class="primary-action">Crear insumos</button><button id="goRecipesV094" class="secondary-action">Configurar recetas</button></div></div>`;await reconcileMarketListV094();const html=await originalRenderMarketModuleV094();return `<div class="market-auto-note-v094"><b>✓ Lista automática activa</b><span>Se actualiza con el stock teórico después de las ventas y al entrar a Mercado. También puedes agregar artículos manuales.</span></div>${html}`};
function addRecipeButtonsToProductsV094(){document.querySelectorAll('.admin-product-row').forEach(row=>{if(row.querySelector('.recipe-product-v094'))return;const edit=row.querySelector('.edit-product');if(!edit)return;const id=edit.dataset.id,product=products.find(p=>p.id===id);if(!product||product.category==='Bebidas')return;const btn=document.createElement('button');btn.type='button';btn.className='secondary-action recipe-product-v094';btn.dataset.id=id;btn.textContent='Receta / costos';btn.onclick=async()=>{const ingredients=await loadInventoryLocal();if(!ingredients.length){toast('Primero crea los insumos del inventario.');await navigate('inventory');return}await openRecipeDialog(id)};edit.insertAdjacentElement('beforebegin',btn)})}
const originalRenderModuleV094=renderModule;
function kitchenItemsV094(sale){return (sale.items||[]).map(i=>`<div class="kitchen-item-v094"><b>${Number(i.qty)} × ${escapeHTML(String(i.name||'').toUpperCase())}</b></div>`).join('')}
function clientItemsV094(sale){return (sale.items||[]).map(i=>`<div class="client-item-v094"><span>${Number(i.qty)} × ${escapeHTML(i.name)}</span><b>${money(Number(i.qty)*Number(i.price||0))}</b></div>`).join('')}
showPrint=function(sale,title='Vista previa'){window.GKPrinting.setSale(sale);const n=String(sale.orderNumber).padStart(3,'0'),time=new Date(sale.createdAt).toLocaleString('es-BO',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}),received=sale.receivedAmount,change=sale.changeAmount,isCash=sale.payment==='Efectivo';$('printDialogTitle').textContent='Pedido '+n;$('gkOrderPrintInfo').textContent=String(sale.orderType||'')+' · '+money(sale.total);$('printContent').innerHTML=`<div class="ticket-stack ticket-stack-v094 print-two-tickets-v095"><section class="ticket kitchen-ticket-v094"><div class="ticket-kicker-v094">GOOD KING · COCINA</div><div class="client-order-v094">PEDIDO ${n}</div><div class="service-type-v094">${escapeHTML(String(sale.orderType||'').toUpperCase())}</div><div class="ticket-time-v094">${time}</div><hr><div class="kitchen-list-v094">${kitchenItemsV094(sale)}</div>${sale.note?`<hr><div class="ticket-note-v094"><b>INDICACIONES</b><span>${escapeHTML(String(sale.note).toUpperCase())}</span></div>`:''}${sale.status==='cancelled'?'<hr><div class="cancelled-v094">VENTA ANULADA</div>':''}</section><section class="ticket client-ticket-v094"><div class="ticket-kicker-v094">GOOD KING · CLIENTE</div><div class="client-order-v094">PEDIDO ${n}</div><div id="gkTicketNamePreview" hidden></div><div class="client-service-v094">${escapeHTML(String(sale.orderType||'').toUpperCase())}</div><hr><div class="client-list-v094">${clientItemsV094(sale)}</div><hr><div class="ticket-money-row-v094 total"><span>Total</span><b>${money(sale.total)}</b></div><div class="ticket-money-row-v094"><span>${isCash?'Recibido':'Pago'}</span><b>${isCash?(received==null?'No registrado':money(received)):escapeHTML(sale.payment||'')}</b></div>${isCash&&change!=null?`<div class="ticket-money-row-v094 change"><span>Cambio</span><b>${money(change)}</b></div>`:''}<div class="ticket-thanks-v094">Gracias por su compra · Dios lo bendiga.</div></section></div>`;const stack=$('printContent').querySelector('.ticket-stack');stack.insertBefore(stack.querySelector('.client-ticket-v094'),stack.firstChild);$('printDialog').showModal();window.GKPrinting.setTicketName($('gkTicketName').value)};
confirmSale=async function(){
  if(isSaving)return;
  if(!cart.length)return toast('Agrega al menos un producto.');
  const items=cart.map(item=>({id:item.id,name:item.name,qty:item.qty,price:item.price})),total=items.reduce((sum,item)=>sum+Math.round(Number(item.price)*100)*Number(item.qty),0)/100;
  let receivedAmount=total,changeAmount=0;
  if(payment==='QR'){/* El botón Confirmar pedido QR certifica la verificación del operador. */}
  else {
    receivedAmount=numericCashV094();
    if(!cashReceivedV094||receivedAmount<total){ensureCashReceivedPanelV094();$('cashReceivedInputV094')?.focus();return toast(receivedAmount?`Faltan ${money(total-receivedAmount)} para completar el pago.`:'Ingresa el monto recibido para calcular el cambio.',4200)}
    changeAmount=Math.round((receivedAmount-total)*100)/100;
  }
  const note=[...selectedNotes,$('customNote').value.trim()].filter(Boolean).join(' · ');
  setSaving(true);
  let sale;
  try {
    await preflightSaleV0933();
    sale=await saveSaleAtomically({items,orderType,payment,note,total,receivedAmount,changeAmount});
  } catch(error) {
    if(error.cashNeedsOpen){setSaving(false);showCashOpeningV0936();return;}
    if(error.historicalReview){toast(error.message,6500);}else{console.error(error);toast(`No se guardó el pedido: ${error.message||'error local'}`,5200);}setSaving(false);return;
  }
  // The transaction already committed. Never report it as failed or keep the old cart.
  cart=[];selectedNotes.clear();cashReceivedV094='';
  try {
    $('customNote').value='';renderQuickNotes();resetCatalogQuantitiesV0911();renderCart();closeCart();
    try{sale=await confirmRemoteSaleV0930(sale);}catch(error){showOnlineBlockV0930("Pedido "+sale.orderNumber+" conservado. Supabase todavía no confirmó la venta; no repitas el cobro ni el pedido. "+(error.message||""));return;}
    showPrint(sale);
    await refreshOrderNumber();await refreshStatus();
    if(canManageBusiness())reconcileMarketListV094().catch(console.error);
    scheduleAutoBackup(`pedido ${sale.orderNumber}`);notifyOtherTabs('sale-changed');
  } catch(error) {
    console.error(error);logAppError('sale-post-commit',error,{saleId:sale.id}).catch(()=>{});
    toast(`Pedido ${sale.orderNumber} guardado. Consulta Pedidos para reimprimir.`,5200);
  } finally {setSaving(false);}
};

/* Sesión local verificada persiste aunque una actualización pierda temporalmente el token remoto. */
let authRecoveryV0912=null;
function finishAuthRecoveryV0912(){
  authRecoveryV0912=null;
  $('loginEmail').readOnly=false;
  $('loginForm').querySelector('.account-shortcuts').hidden=false;
  $('changeConnectionBtn').hidden=false;
  $('offlineAccessBtn').hidden=true;
}
function openAuthRecoveryV0912(){
  if(!authContext?.email)return toast('No se identificó la cuenta local. Conserva tus datos.');
  authRecoveryV0912={...authContext};
  closeSideMenu();
  $('loginEmail').value=authRecoveryV0912.email;
  $('loginEmail').readOnly=true;
  $('loginPassword').value='';
  $('loginForm').querySelector('.account-shortcuts').hidden=true;
  $('changeConnectionBtn').hidden=true;
  $('offlineAccessBtn').hidden=false;
  $('loginResult').textContent='Confirma tu contraseña. Tus registros pendientes no se borrarán.';
  $('loginResult').className='connection-result';
  showAuthGate('Recupera la sesión para sincronizar tus datos.');
  setAuthPanel('loginForm');
}
bootstrapAuthentication=async function(){
  showAuthGate('Verificando sesión y permisos…');setAuthPanel('authLoadingPanel');
  await seedSupabaseConfig();
  const cached=await getCachedAuthContext(),disabled=(await getRecord('settings','offline-auth-disabled'))?.value===true;
  try{
    const client=createSupabaseClient();
    if(authSubscription)authSubscription.unsubscribe?.();
    // Initial session and manual login are handled only by their callers.
    const {data:sub}=client.auth.onAuthStateChange((event,session)=>{
      if(event==='TOKEN_REFRESHED'&&authContext&&!authContext.offline&&!authRecoveryV0912&&session?.user?.id===authContext.userId)authSession=session;
      if(event==='SIGNED_OUT'&&authContext&&!authRecoveryV0912){authSession=null;authContext={...authContext,offline:true};refreshStatus().catch(()=>{});}
    });
    authSubscription=sub.subscription;
    const {data,error}=await client.auth.getSession();
    if(error)throw error;
    if(data?.session&&!disabled){await completeAuthentication(data.session,{expectedIdentity:cached});return;}
  }catch(error){await logAppError('auth-bootstrap-v0912',error).catch(()=>{});}
  if(cached&&!disabled){
    authSession=null;authContext={...cached,offline:true};updateAuthenticatedUI();hideAuthGate();return;
  }
  $('offlineAccessBtn').hidden=true;
  $('loginEmail').value=(await getRecord('settings','last-login-email'))?.value||ADMIN_EMAIL;
  showAuthGate('Ingresa con uno de los usuarios autorizados.');setAuthPanel('loginForm');
};


/* Inventario: compra macro -> costo medio -> consumo por receta -> costo por plato. */
function purchaseUnitCostV096(p){const converted=Number(p?.convertedQuantity||0);return converted>0?Number(p.total||0)/converted:0}
function lastPurchaseForIngredientV096(id,purchases){return purchases.filter(p=>p.ingredientId===id).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')))[0]||null}
function recipeHumanQtyV096(q,unit){const n=Number(q||0);if(unit==='kg'&&n>0&&n<1)return `${inventoryNumber(n*1000)} g`;if(unit==='litro'&&n>0&&n<1)return `${inventoryNumber(n*1000)} ml`;return `${inventoryNumber(n)} ${unit||''}`.trim()}
renderInventoryModule=async function(){const rows=await loadInventoryLocal(),purchases=(await getAllRecords('purchasesLocal')).filter(p=>p.status!=='cancelled').sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))),low=rows.filter(x=>Number(x.theoreticalQuantity||0)<=Number(x.minimumStock||0)),stockValue=rows.reduce((s,x)=>s+Number(x.theoreticalQuantity||0)*Number(x.averageCost||0),0),totalPurchased=purchases.reduce((s,p)=>s+Number(p.total||0),0);const cards=rows.map(x=>{const q=Number(x.theoreticalQuantity||0),min=Number(x.minimumStock||0),avg=Number(x.averageCost||0),value=q*avg,last=lastPurchaseForIngredientV096(x.id,purchases),lastUnit=last?purchaseUnitCostV096(last):0,isLow=q<=min;return `<article class="cost-stock-card-v096 ${isLow?'low':''}"><div class="cost-stock-title-v096"><div><b>${escapeHTML(x.name)}</b><small>${escapeHTML(x.purchaseUnit||x.baseUnit)} → ${inventoryNumber(x.conversionFactor||1)} ${escapeHTML(x.baseUnit)}</small></div><span class="cost-stock-state-v096 ${isLow?'danger':'ok'}">${isLow?'Reponer':'Normal'}</span></div><div class="cost-stock-grid-v096"><div><span>Stock teórico</span><strong>${inventoryNumber(q)} ${escapeHTML(x.baseUnit)}</strong></div><div><span>Costo promedio</span><strong>${money(avg)} / ${escapeHTML(x.baseUnit)}</strong></div><div><span>Valor en stock</span><strong>${money(value)}</strong></div><div><span>Mínimo</span><strong>${inventoryNumber(min)} ${escapeHTML(x.baseUnit)}</strong></div></div>${last?`<div class="last-purchase-v096"><span>Última compra</span><b>${inventoryNumber(last.quantity||0)} ${escapeHTML(last.purchaseUnit||x.purchaseUnit||'')} · ${money(last.total)}</b><small>${money(lastUnit)} por ${escapeHTML(x.baseUnit)}${last.supplier?` · ${escapeHTML(last.supplier)}`:''}</small></div>`:'<div class="last-purchase-v096 empty"><span>Sin compras registradas todavía</span></div>'}<div class="inventory-actions"><button class="button-light edit-ingredient" data-id="${x.id}">Editar</button><button class="secondary-action adjust-inventory" data-id="${x.id}">Ajustar stock</button><button class="primary-action buy-ingredient-v096" data-id="${x.id}">Registrar compra</button></div></article>`}).join('');const recent=purchases.slice(0,10).map(p=>`<article class="macro-purchase-row-v096"><div><b>${escapeHTML(p.ingredientName||p.description||'Insumo')}</b><small>${new Date(p.createdAt).toLocaleString('es-BO')} · ${escapeHTML(p.supplier||'Sin proveedor')}</small></div><div><span>Compra macro</span><strong>${inventoryNumber(p.quantity||0)} ${escapeHTML(p.purchaseUnit||'')}</strong><small>Ingresó ${inventoryNumber(p.convertedQuantity||0)} ${escapeHTML(p.baseUnit||'')}</small></div><div><span>Total pagado</span><strong>${money(p.total)}</strong><small>${money(purchaseUnitCostV096(p))} / ${escapeHTML(p.baseUnit||'unidad')}</small></div></article>`).join('');return `<div class="inventory-cost-hero-v096"><div><span>Capital en insumos</span><strong>${money(stockValue)}</strong><small>Stock × costo promedio</small></div><div><span>Compras acumuladas</span><strong>${money(totalPurchased)}</strong><small>${purchases.length} compra(s)</small></div><div><span>Por reponer</span><strong>${low.length}</strong><small>Según stock mínimo</small></div><button id="newIngredientBtn" class="primary-action">＋ Nuevo insumo</button></div><div class="inventory-cost-help-v096"><b>Del mercado al costo del plato</b><span>Registra una compra grande, por ejemplo 10 kg de carne y su precio total. GOOD KING obtiene el costo por kg; luego la receta usa gramos o unidades para calcular automáticamente el costo de cada hamburguesa o plato.</span></div><div class="inventory-toolbar"><button id="quickPurchaseBtn" class="secondary-action">🛍 Registrar compra</button><button id="seedIngredientsBtn" class="button-light">Cargar insumos iniciales</button></div><section class="cost-stock-list-v096">${cards||'<div class="empty-state">Todavía no hay insumos. Crea el primero para empezar a calcular costos.</div>'}</section><section class="module-subsection"><div class="subsection-title"><div><p class="eyebrow">Compras macro</p><h2>Historial de costos</h2></div><small>Cada compra actualiza el costo promedio.</small></div><div class="macro-purchases-v096">${recent||'<div class="empty-state compact">Todavía no existen compras registradas.</div>'}</div></section>`};
recipeLineHTML=function(line,index,ingredients){const ingredient=ingredientById(line.ingredientId,ingredients),unit=ingredient?.baseUnit||'',cost=Number(line.quantity||0)*Number(ingredient?.averageCost||0);return `<div class="recipe-line recipe-line-v096" data-index="${index}"><label>Insumo<select class="recipe-ingredient">${ingredients.map(item=>`<option value="${item.id}" ${item.id===line.ingredientId?'selected':''}>${escapeHTML(item.name)}</option>`).join('')}</select></label><label>Cantidad usada<input class="recipe-quantity" type="number" min="0.0001" step="0.0001" value="${numberInput(line.quantity,1)}" required /><small>${escapeHTML(unit)} · equivale a ${escapeHTML(recipeHumanQtyV096(line.quantity,unit))}</small></label><div class="recipe-line-cost"><span>Costo</span><b>${money(cost)}</b><small>${money(Number(ingredient?.averageCost||0))} / ${escapeHTML(unit||'unidad')}</small></div><button type="button" class="remove-recipe-line" aria-label="Quitar insumo">×</button></div>`};
updateRecipePreview=function(items=recipeDraftItems,ingredients=[]){const preview=$('recipeCostPreview');if(!preview)return;const recipe={yieldQuantity:numberInput($('recipeYield')?.value,1),indirectCost:numberInput($('recipeIndirectCost')?.value)},product=localProductById($('recipeProduct')?.value),cost=recipeUnitCost(recipe,items,ingredients),price=numberInput(product?.price),margin=price-cost.unit,percentage=price>0?margin/price*100:0;preview.innerHTML=`<div><span>Ingredientes</span><b>${money(cost.direct)}</b></div><div><span>Indirectos</span><b>${money(cost.indirect)}</b></div><div class="highlight-v096"><span>Costo por plato</span><b>${money(cost.unit)}</b></div><div><span>Precio de venta</span><b>${money(price)}</b></div><div><span>Ganancia bruta</span><b class="${margin<0?'negative':''}">${money(margin)}</b><small>${inventoryNumber(percentage)}%</small></div>`};

renderModule=async function(key){const result=await originalRenderModuleV094(key);if(key==='products')addRecipeButtonsToProductsV094();if(key==='market'){$('goInventoryV094')?.addEventListener('click',()=>navigate('inventory'));$('goRecipesV094')?.addEventListener('click',()=>navigate('recipes'))}if(key==='inventory'){document.querySelectorAll('.buy-ingredient-v096').forEach(btn=>btn.onclick=async()=>{await openPurchaseDialog();if($('purchaseIngredient')){$('purchaseIngredient').value=btn.dataset.id;updatePurchasePreview()}})}return result};


window.addEventListener('DOMContentLoaded',()=>setTimeout(()=>{$('cartPanel')?.classList.add('cart-v095');const note=document.querySelector('#cartPanel .text-note input');if(note)note.placeholder='Observación adicional (opcional)';ensureCashReceivedPanelV094();addRecipeButtonsToProductsV094()},120));


