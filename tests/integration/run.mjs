import EmbeddedPostgres from 'embedded-postgres';
import { chromium, request } from 'playwright';
import { Client } from 'pg';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'../..'), qa=path.join(root,'work/integration-qa',String(Date.now()));
fs.mkdirSync(qa,{recursive:true});
const java=process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME,'bin/java.exe') : 'java';
const secrets={pg:'Pg-QA-Local-Only-2026!',db:'App-QA-Local-Only-2026!',web:'Web-QA-Local-Only-2026!'};
if(fs.existsSync(path.join(qa,'pgdata','PG_VERSION'))) throw Error('Use uma pasta de teste nova.');
const log=fs.createWriteStream(path.join(qa,'runtime.log'));
const results=[];
function check(label, fn) { fn(); results.push(label); console.log('PASS',label); }
function run(cmd,args,options={}) { return spawn(cmd,args,{cwd:root,windowsHide:true,...options}); }
async function done(child) { child.stdout?.pipe(log,{end:false}); child.stderr?.pipe(log,{end:false}); await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(new Error('Process exit '+code)));}); }
const db=new EmbeddedPostgres({databaseDir:path.join(qa,'pgdata'),user:'postgres',password:secrets.pg,port:55449,persistent:true,autoRehydrateSymlinks:true,postgresFlags:['-h','127.0.0.1'],onLog:m=>log.write(String(m)),onError:m=>log.write(String(m))});
let backend,front,browser,client;
try {
  if(!fs.existsSync(path.join(qa,'pgdata','PG_VERSION'))) await db.initialise();
  await db.start();
  console.log('PostgreSQL started');
  client=new Client({host:'127.0.0.1',port:55449,user:'postgres',password:secrets.pg,database:'postgres'}); await client.connect();
  const exists=(await client.query("SELECT 1 FROM pg_database WHERE datname='agrosense_demo'")).rowCount;
  if(!exists) await done(run(java,['-cp','banco/lib/*','banco/PrepararBanco.java','55449',path.join(root,'banco')],{env:{...process.env,DEMO_POSTGRES_USER:'postgres',DEMO_POSTGRES_PASSWORD:secrets.pg,DEMO_APP_DB_PASSWORD:secrets.db,DEMO_WEB_PASSWORD:secrets.web,DEMO_TECNICO_PASSWORD:secrets.web+"T",DEMO_OPERADOR_PASSWORD:secrets.web+"O"}}));
  await client.end();
  client=new Client({host:'127.0.0.1',port:55449,user:'postgres',password:secrets.pg,database:'agrosense_demo'});await client.connect();
  backend=run(java,['-jar','backend/target/backend-0.0.1-SNAPSHOT.jar','--server.port=18099'],{env:{...process.env,AGROSENSE_DB_URL:'jdbc:postgresql://127.0.0.1:55449/agrosense_demo',AGROSENSE_DB_USER:'agrosense_demo_app',AGROSENSE_DB_PASSWORD:secrets.db,AGROSENSE_MQTT_ENABLED:'false',AGROSENSE_MODELO_PASTA:path.join(root,'backend/modelo')}});
  backend.stdout.pipe(log,{end:false});backend.stderr.pipe(log,{end:false});
  front=run(process.execPath,['frontend/server.cjs'],{env:{...process.env,AGROSENSE_FRONT_PORT:'15519',AGROSENSE_BACKEND_URL:'http://127.0.0.1:18099'}});front.stdout.pipe(log,{end:false});front.stderr.pipe(log,{end:false});
  for(let i=0;i<60;i++) { if(backend.exitCode!==null) throw Error('Backend exited: '+backend.exitCode);try {const r=await fetch('http://127.0.0.1:15519/api/auth/csrf',{signal:AbortSignal.timeout(1500)});if(r.ok) break;}catch{} await new Promise(r=>setTimeout(r,500));if(i===59) throw Error('Backend did not start'); }
  const baseURL='http://127.0.0.1:15519';
  const api=async()=>request.newContext({baseURL,extraHTTPHeaders:{Accept:'application/json',Origin:baseURL}});
  const mutate=async(c,url,data,method='post')=>{const token=await(await c.get('/api/auth/csrf')).json();return c[method](url,{data,headers:{[token.headerName]:token.token}});};
  const login=async(email)=>{const c=await api(),t=await(await c.get('/api/auth/csrf')).json();const r=await c.post('/login',{form:{email,password:secrets.web+(email.startsWith("tecnico@")?"T":email.startsWith("operador@")?"O":"")},headers:{[t.headerName]:t.token}});assert.equal(r.status(),200,'login '+email);return c;};
  let gestor;
  if(!process.argv.includes('--audit-only')) {
  const anon=await api(); check('Sem sessão: telemetria retorna 401',()=>{});assert.equal((await anon.get('/api/ordens-servico/1/telemetria')).status(),401);
  gestor=await login('gestor@agrosense.test');const tecnico=await login('tecnico@agrosense.test'), operador=await login('operador@agrosense.test');
  assert.equal((await mutate(gestor,'/api/gestao/usuarios',{nome:'Proibido',email:'proibido@qa.test',perfil:'ADMIN',senha:secrets.web})).status(),403);
  assert.equal((await mutate(tecnico,'/api/gestao/usuarios',{nome:'Proibido',email:'proibido@qa.test',perfil:'OPERADOR',senha:secrets.web})).status(),403);
  assert.equal((await mutate(gestor,'/api/gestao/usuarios',{nome:'Duplicado',email:' GESTOR@AGROSENSE.TEST ',perfil:'OPERADOR',senha:secrets.web})).status(),409);
  assert.equal((await gestor.post('/api/gestao/usuarios',{data:{}})).status(),403);
  check('Cadastro: perfis proibidos, duplicidade e CSRF rejeitados',()=>{});
  await client.query("INSERT INTO setor(nome) VALUES ('QA Work') ON CONFLICT DO NOTHING");
  const setor=(await client.query("SELECT id FROM setor WHERE nome='QA Work'")).rows[0].id;
  await client.query("INSERT INTO maquina(id,setor_id,nome,categoria) VALUES ('QA-01',$1,'Trator QA','trator'),('QA-EMPTY',$1,'Sem leitura','trator') ON CONFLICT DO NOTHING",[setor]);
  await client.query("INSERT INTO faixa_sensor_maquina VALUES ('QA-01','processo_c',50,80,40,90,'Configuração de teste por máquina'),('QA-01','rpm',1500,2200,1300,2400,'Configuração de teste por máquina') ON CONFLICT (maquina_id,sensor) DO UPDATE SET minimo=excluded.minimo,maximo=excluded.maximo,critico_min=excluded.critico_min,critico_max=excluded.critico_max");
  const reading=async(temp,rpm,ago=0)=>client.query("INSERT INTO leitura(machine_id,tipo,air_temperature,process_temperature,rotational_speed,torque,tool_wear,status_analise,recebida_em,medida_em) VALUES ('QA-01','M',298.15,$1,$2,40,10,'INDISPONIVEL',now(),now()-$3*interval '1 second') RETURNING id",[temp+273.15,rpm,ago]);
  await reading(70,1600);
  const createOS=async(machine)=>{const r=await mutate(operador,'/api/ordens-servico',{maquinaId:machine,sistema:'Motor',impacto:'Operação limitada',sintomas:'Verificar rotação',descricao:'Inspeção QA Work'});if(r.status()===409) return (await(await operador.get('/api/ordens-servico')).json()).itens.find(o=>o.maquinaId===machine);assert.equal(r.status(),201,await r.text());return r.json();};
  const order=await createOS('QA-01'),empty=await createOS('QA-EMPTY');
  assert.equal((await tecnico.get('/api/ordens-servico/'+order.id+'/telemetria')).status(),404);
  assert.equal((await gestor.get('/api/ordens-servico/999999/telemetria')).status(),404);
  check('Telemetria aplica a visibilidade da OS e rejeita OS inexistente',()=>{});
  const chromeRoot=path.join(process.env.LOCALAPPDATA,'ms-playwright');
  const chromeDir=fs.readdirSync(chromeRoot).find(n=>n.startsWith('chromium-'));
  browser=await chromium.launch({executablePath:path.join(chromeRoot,chromeDir,'chrome-win64/chrome.exe'),headless:true});
  const context=await browser.newContext({storageState:await operador.storageState(),viewport:{width:1440,height:1000}});
  const page=await context.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto(baseURL+'/index.html');await page.locator('[v-cloak]').waitFor({state:'detached'});
  await page.getByRole('link',{name:'Ordens de serviço',exact:true}).click();
  await page.locator('#detalhe-os-'+order.id).click();
  await page.locator('.order-telemetry > summary').click();
  const rotation=page.locator('.ot-entry').filter({has:page.getByRole('heading',{name:'Rotação',exact:true})});
  await rotation.waitFor();
  await page.getByText('Nenhuma leitura nova desde a abertura.',{exact:true}).waitFor();
  assert.equal(await rotation.locator('.ot-reading').count(),1);
  assert.equal(await page.getByRole('button',{name:'Autorizar atendimento'}).count(),0);
  const refresh=page.getByRole('button',{name:'Atualizar leituras',exact:true});
  await refresh.click();
  await page.getByText('Nenhuma leitura nova disponível.',{exact:true}).waitFor();
  await page.route('**/api/ordens-servico/*/telemetria',route=>route.abort());
  await refresh.click();
  await page.getByText('Não foi possível atualizar as leituras.',{exact:false}).waitFor();
  await page.unroute('**/api/ordens-servico/*/telemetria');
  await reading(70,1600);
  await refresh.click();
  await page.getByText('Novas leituras encontradas.',{exact:true}).waitFor();
  await rotation.getByText('0 rpm · 0%',{exact:true}).waitFor();
  check('Medição única, atualização sem dado novo, erro de rede e registros distintos iguais',()=>{});
  await client.query("UPDATE faixa_sensor_maquina SET maximo=85,critico_max=95 WHERE maquina_id='QA-01' AND sensor='processo_c'");
  await reading(100,1200);
  await reading(60,1700,3600);
  const snapshot=await(await operador.get('/api/ordens-servico/'+order.id+'/telemetria')).json();
  assert.equal(snapshot.ordem.dadosAbertura.faixas.find(f=>f.sensor==='processo_c').maximo,80);
  assert.equal(snapshot.maquina.faixas.find(f=>f.sensor==='processo_c').maximo,85);
  assert.equal(snapshot.leitura.processTemperature,373.15);
  check('Backend mantém faixas históricas e retorna limites atuais e leitura real',()=>{});
  await refresh.click();
  const entry=page.locator('.ot-entry').filter({has:page.getByRole('heading',{name:'Temperatura do processo',exact:true})});
  await entry.waitFor();
  assert.match(await entry.innerText(),/15 °C acima do máximo normal/);
  assert.match(await entry.innerText(),/Crítico/);
  await entry.locator('summary').click();
  assert.match(await entry.innerText(),/50 a 80 °C/);assert.match(await entry.innerText(),/50 a 85 °C/);
  await page.screenshot({path:path.join(qa,'desktop.png'),fullPage:true});
  check('Navegador compara leituras e limites históricos',()=>{});
  await client.query("UPDATE leitura SET medida_em=medida_em-interval '2 minutes',recebida_em=recebida_em-interval '2 minutes' WHERE machine_id='QA-01'");
  await page.getByRole('button',{name:'Atualizar leituras',exact:true}).click();
  await page.getByText('Leitura desatualizada.',{exact:false}).waitFor();
  check('Dado desatualizado sinalizado pelo servidor',()=>{});
  await page.getByRole('link',{name:'Ordens de serviço',exact:true}).click();
  await page.locator('#detalhe-os-'+empty.id).click();await page.locator('.order-telemetry > summary').click();
  await page.getByText('Ainda não há leituras nem limites cadastrados para esta máquina.').first().waitFor();

  await page.getByRole('link',{name:'Ordens de serviço',exact:true}).click();
  await page.waitForFunction(()=>window.scrollY===0);
  assert.equal(await page.locator('.order-telemetry').count(),0);
  check('Sem leitura/faixa e sidebar volta à fila e ao topo',()=>{});
  // Exercita proteção de rascunho na solicitação pelo operador.
  await page.getByRole('button',{name:'Nova solicitação',exact:true}).click();
  const description=page.locator('.order-form textarea').first();await description.fill('Rascunho não enviado');
  page.once('dialog',d=>d.dismiss());await page.getByRole('link',{name:'Ordens de serviço',exact:true}).click();
  assert.equal(await description.inputValue(),'Rascunho não enviado');
  page.once('dialog',d=>d.accept());await page.getByRole('link',{name:'Ordens de serviço',exact:true}).click();
  await page.locator('form.order-form').waitFor({state:'detached'});
  check('Cancelar descarte mantém o rascunho; confirmar retorna à fila',()=>{});
  await page.locator('#detalhe-os-'+order.id).click();await page.locator('.order-telemetry > summary').click();await page.locator('.order-telemetry .ot-reading').first().waitFor();
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
  await page.screenshot({path:path.join(qa,'mobile.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.locator('.ot-reading').first().evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.evaluate(()=>document.documentElement.dataset.theme='dark');await page.screenshot({path:path.join(qa,'dark.png'),fullPage:true});
  assert.deepEqual(errors,[]);
  check('390 px sem overflow, reduced motion e tema escuro; nenhum erro JS',()=>{});
  // Fluxo real de autorização, atendimento e parecer; usa as regras existentes.
  const me=await(await tecnico.get('/api/auth/me')).json();
  await client.query('INSERT INTO tecnico_setor(tecnico_id,setor_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[me.id,setor]);
  let live=await(await gestor.get('/api/ordens-servico/'+order.id)).json();
  const gcDecision=await browser.newContext({storageState:await gestor.storageState()});
  const decision=await gcDecision.newPage();
  decision.on('pageerror',e=>errors.push(e.message));
  await decision.goto(baseURL+'/index.html');
  await decision.getByRole('link',{name:'Ordens de serviço',exact:true}).click();
  await decision.locator('#detalhe-os-'+order.id).click();
  await decision.getByRole('button',{name:'Autorizar atendimento'}).click();
  assert.equal(await decision.locator('form:has(input[name=priority])').evaluate(el=>el.checkValidity()),false);
  await decision.getByText('Recusar solicitação',{exact:true}).click();
  await decision.getByRole('button',{name:'Confirmar recusa'}).click();
  assert.equal(await decision.getByLabel('Motivo da recusa').evaluate(el=>el.validity.valueMissing),true);
  const history=decision.locator('details').filter({has:decision.locator('summary').getByText('Histórico da OS',{exact:true})});
  assert.equal(await history.evaluate(el=>el.open),false);
  await decision.getByText('Histórico da OS',{exact:true}).click();
  await decision.getByText('Criação',{exact:true}).waitFor();
  for(const acao of ['autorizar','recusar']) {
    const invalid=await mutate(gestor,'/api/ordens-servico/'+order.id+'/status',{acao,versao:live.atualizadaEm},'patch');
    assert.equal(invalid.status(),400,await invalid.text());
  }
  assert.equal((await mutate(operador,'/api/ordens-servico/'+order.id+'/status',{acao:'autorizar',versao:live.atualizadaEm,prioridade:'ALTA'},'patch')).status(),403);
  const refusal=await mutate(gestor,'/api/ordens-servico/'+empty.id+'/status',{acao:'recusar',versao:empty.atualizadaEm,motivo:'Revisar dados da solicitação.'},'patch');
  assert.equal(refusal.status(),200,await refusal.text());
  const trail=await (await gestor.get('/api/ordens-servico/'+empty.id+'/historico')).json();
  assert.ok(trail.itens.some(e=>e.evento==='RECUSA' && e.dados.motivo==='Revisar dados da solicitação.' && e.usuarioNome==='Gestor' && e.ocorridoEm));
  check('Autorização sem prioridade e recusa sem motivo bloqueadas; histórico expande',()=>{});
  let changed=await mutate(gestor,'/api/ordens-servico/'+order.id+'/status',{acao:'autorizar',versao:live.atualizadaEm,prioridade:'ALTA'},'patch');
  assert.equal(changed.status(),200,await changed.text());live=await changed.json();
  for(const c of [gestor,tecnico,operador]) assert.equal((await c.get('/api/ordens-servico/'+order.id+'/telemetria')).status(),200);
  assert.equal((await mutate(operador,'/api/ordens-servico/'+order.id+'/status',{acao:'assumir',versao:live.atualizadaEm},'patch')).status(),403);
  changed=await mutate(tecnico,'/api/ordens-servico/'+order.id+'/status',{acao:'assumir',versao:live.atualizadaEm},'patch');assert.equal(changed.status(),200,await changed.text());live=await changed.json();
  const tc=await browser.newContext({storageState:await tecnico.storageState(),viewport:{width:1440,height:1000}}),tp=await tc.newPage();
  tp.on('pageerror',e=>errors.push(e.message));await tp.goto(baseURL+'/index.html');await tp.locator('[v-cloak]').waitFor({state:'detached'});
  await tp.getByRole('link',{name:'Ordens de serviço',exact:true}).click();await tp.locator('#detalhe-os-'+order.id).click();
  await tp.locator('textarea[name=diagnosis]').fill('Diagnóstico preservado');
  tp.once('dialog',d=>d.dismiss());await tp.getByRole('link',{name:'Ordens de serviço',exact:true}).click();
  assert.equal(await tp.locator('textarea[name=diagnosis]').inputValue(),'Diagnóstico preservado');
  for(const name of ['cause','resolution','repairs','validation']) await tp.locator(`textarea[name=${name}]`).fill('Registro de teste real '+name);
  await tp.getByRole('button',{name:'Solicitar encerramento',exact:true}).click();
  await tp.locator('textarea[name=diagnosis]').waitFor({state:'detached'});
  live=await(await gestor.get('/api/ordens-servico/'+order.id)).json();assert.equal(live.status,'AGUARDANDO_ENCERRAMENTO');
  changed=await mutate(gestor,'/api/ordens-servico/'+order.id+'/status',{acao:'concluir',versao:live.atualizadaEm},'patch');assert.equal(changed.status(),200,await changed.text());
  check('Três perfis consultam OS autorizada; operador não altera status; técnico atende e Gestor conclui',()=>{});
  check('Parecer não salvo sobrevive ao cancelamento de navegação e é enviado pela interface',()=>{});
  }
  if(!gestor) gestor=await login('gestor@agrosense.test');
  if(!browser) {
    const chromeRoot=path.join(process.env.LOCALAPPDATA,'ms-playwright');
    const chromeDir=fs.readdirSync(chromeRoot).find(n=>n.startsWith('chromium-'));
    browser=await chromium.launch({executablePath:path.join(chromeRoot,chromeDir,'chrome-win64/chrome.exe'),headless:true});
  }
  const errorsAudit=[];
  const gc=await browser.newContext({storageState:await gestor.storageState(),viewport:{width:1440,height:1000}}),gp=await gc.newPage();
  gp.on('pageerror',e=>errorsAudit.push(e.message));await gp.goto(baseURL+'/index.html');await gp.locator('[v-cloak]').waitFor({state:'detached'});
  await gp.getByRole('link',{name:'Dashboard',exact:true}).click();
  await gp.waitForFunction(()=>Number(document.querySelector('.kpi-fleet > b')?.textContent)>0);
  const overflow=[];
  for(const menu of ['Início','Dashboard','Máquinas','Cadastro','Relatórios','Configurações']) {
    await gp.getByRole('link',{name:menu,exact:true}).click();
    for(const width of [1440,390]) {
      await gp.setViewportSize({width,height:900});
      await gp.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const issues=await gp.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,elements:Array.from(document.querySelectorAll('.main-panel *')).filter(el=>el.getBoundingClientRect().right>innerWidth+1 && getComputedStyle(el).position!=='fixed').map(el=>({tag:el.tagName,cls:el.className,rect:[el.getBoundingClientRect().left,el.getBoundingClientRect().right],text:el.textContent.slice(0,80)})).slice(0,35)}));
      if(issues.width>width) { overflow.push({menu,...issues});await gp.screenshot({path:path.join(qa,'overflow-'+menu+'.png')}); }
    }
  }
  fs.writeFileSync(path.join(qa,'overflow.json'),JSON.stringify(overflow,null,2));assert.deepEqual(overflow,[]);
  await gp.setViewportSize({width:1440,height:1000});await gp.getByRole('link',{name:'Cadastro',exact:true}).click();await gp.getByRole('button',{name:'Usuários',exact:true}).click();
  await gp.getByRole('button',{name:'Adicionar usuário',exact:true}).click();
  await gp.locator('input[autocomplete=name]').waitFor();
  check('Cadastro acessível pelo Gestor e navegação em 1440/390 px',()=>{});
  assert.deepEqual(errorsAudit,[]);
  fs.writeFileSync(path.join(qa,process.argv.includes('--audit-only')?'audit-results.json':'results.json'),JSON.stringify({passed:results,errors:errorsAudit,postgres:await client.query('SELECT version()').then(r=>r.rows[0].version)},null,2));
} catch(error) {console.error(error);fs.writeFileSync(path.join(qa,'failure.txt'),String(error.stack));process.exitCode=1;}
finally {await browser?.close();front?.kill();backend?.kill();await client?.end().catch(()=>{});await db.stop().catch(()=>{});log.end();}
