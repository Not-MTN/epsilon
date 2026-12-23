import assert from 'node:assert/strict';import fs from 'node:fs';import ts from 'typescript';const loadTs=path=>{const source=fs.readFileSync(new URL(path,import.meta.url),'utf8');const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`)};const core=await loadTs('../src/lib/core.ts'),security=await loadTs('../src/lib/security.ts'),backup=await loadTs('../src/lib/backup.ts');
assert.equal(core.toPersianDigits('120'),'۱۲۰');assert.equal(core.normalizeNumerals('۱۲۳٤٥٦'),'123456');assert.equal(core.normalizePersianText('مي‌گويد  كتاب'),'می گوید کتاب');assert.equal(core.scoreNegativeMarking(7,3),6);assert.equal(core.scoreNegativeMarking(2,6),0);assert.equal(core.scoreNegativeMarking(0,3),-1);assert.equal(core.validateEmail('student@example.test'),true);assert.equal(core.validateEmail('not-an-email'),false);assert.equal(core.validateUsername('student_01'),true);assert.equal(core.validateUsername('ab'),false);assert.equal(core.validatePassword('12345678'),true);assert.equal(core.validatePassword('short'),false);assert.equal(core.normalizeVerificationCode('۴۸٢۹۱x'),'48291');const list=[{id:'m1',track:'math'},{id:'b1',track:'bio'}];assert.equal(core.resolveChapter('bad','math',list),'m1');assert.equal(core.resolveChapter('b1','math',list),'m1');assert.equal(core.resolveChapter('b1','bio',list),'b1');assert.equal(core.safeKatexOptions.trust,false);assert.equal(core.safeKatexOptions.maxExpand,100);
const h1=await security.hashPasswordPbkdf2('a-secure-password'),h2=await security.hashPasswordPbkdf2('a-secure-password');assert.equal(h1.iterations>=100000,true);assert.notEqual(h1.salt,h2.salt);assert.equal(await security.verifyPbkdf2('a-secure-password',h1.salt,h1.iterations,h1.hash),true);assert.equal(await security.verifyPbkdf2('wrong-password',h1.salt,h1.iterations,h1.hash),false);assert.equal(security.constantTimeEqual('same','same'),true);assert.equal(security.constantTimeEqual('same','else'),false);
const otp=security.generateOtp();assert.match(otp,/^\d{5}$/);assert.equal(security.generateSessionToken().length>=40,true);const record=security.createOtpRecord('a@b.test',1000,'12345');assert.equal(security.consumeOtp(record,'12345',1100).ok,true);assert.equal(security.consumeOtp(null,'12345',1100).ok,false);assert.equal(security.consumeOtp(record,'12345',301001).reason,'expired');let attempt=security.createOtpRecord('x@y.test',1000,'12345');for(let i=0;i<4;i++){const r=security.consumeOtp(attempt,'00000',1100+i);attempt=r.record}const locked=security.consumeOtp(attempt,'00000',1200);assert.equal(locked.reason,'locked');assert.equal(locked.record.lockUntil>1200,true);let state;for(let i=0;i<4;i++){const r=security.bumpAttempt(state,1000+i);state=r.state}assert.equal(security.bumpAttempt(state,1010).allowed,false);
const clean=backup.buildStudyBackup({profiles:[{name:'آوا',track:'math',grade:10,night:false,links:true,passwordHash:'secret',passwordSalt:'salt',verificationCode:'12345'}],reviews:[{cardId:'card',due:5,credentialId:'private'}]});const json=JSON.stringify(clean);for(const secret of ['passwordHash','passwordSalt','verificationCode','credentialId','secret','private'])assert.equal(json.includes(secret),false);const base={app:'epsilon-local',version:1,data:{profiles:[{name:'آوا',track:'math',grade:10,night:false,links:true}],reviews:[]}};assert.equal(backup.validateBackupText(JSON.stringify(base)).profiles.length,1);assert.throws(()=>backup.validateBackupText('{broken'));assert.throws(()=>backup.validateBackupText(JSON.stringify({ ...base,data:{profiles:[{'__proto__':{polluted:true}}]}})));assert.throws(()=>backup.validateBackupText('{"app":"epsilon-local","version":1,"data":{"profiles":[{"constructor":{}}]}}'));assert.throws(()=>backup.validateBackupText(' '.repeat(5*1024*1024+1)));assert.throws(()=>backup.validateBackupText(JSON.stringify({app:'epsilon-local',version:1,data:{users:[]}})));
const mathP=await loadTs('../src/lib/mathParser.ts'),labP=await loadTs('../src/lib/labPhysics.ts');
const evalAt=(src,x)=>{const r=mathP.parseMath(src);assert.equal(r.ok,true,`parse failed: ${src} → ${r.error}`);return mathP.evaluate(r.ast,x)};
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<=eps,`expected ${b}, got ${a}`);
// parser: precedence, unary minus, implicit multiplication, functions, Persian digits
near(evalAt('x^2-2x',3),3);near(evalAt('2x',4),8);near(evalAt('3(x-1)',2),3);near(evalAt('-x^2',2),-4);near(evalAt('(-2)^2',0),4);near(evalAt('2^3^2',0),512);
near(evalAt('sin(pi/2)',0),1);near(evalAt('2sin(x)',0),0);near(evalAt('abs(-3)',0),3);near(evalAt('exp(0)',0),1);near(evalAt('۲x−۱',3),5);near(evalAt('2(x+1)(x-1)',2),6);
assert.ok(Number.isNaN(evalAt('sqrt(x)',-1)));assert.ok(Number.isNaN(evalAt('ln(x)',0)));assert.ok(Number.isNaN(evalAt('1/x',0)));
for(const bad of ['','2*','(x','x)','foo(x)','eval(x)','constructor','x/','sin x','x $ 2','2..3']){assert.equal(mathP.parseMath(bad).ok,false,`should reject: ${bad}`)}
assert.equal(mathP.parseMath('x'.repeat(200)).ok,false);
assert.equal(mathP.parseMath('('.repeat(60)+'x'+')'.repeat(60)).ok,false);
const mathSrc=fs.readFileSync(new URL('../src/lib/mathParser.ts',import.meta.url),'utf8');
assert.equal(/\beval\s*\(|new\s+Function\s*\(|\bFunction\s*\(/.test(mathSrc),false,'mathParser must not use eval or Function');
const labSrc=fs.readFileSync(new URL('../src/components/labs/CalculusFunctionLab.tsx',import.meta.url),'utf8');
assert.equal(/\beval\s*\(|new\s+Function\s*\(/.test(labSrc),false,'calculus lab must not use eval or Function');
const ix=mathP.findIntersections(x=>x*x,x=>2*x+3,-5,5);assert.equal(ix.length,2);near(ix[0],-1,1e-5);near(ix[1],3,1e-5);
// titration: acidic, exact equivalence, basic
near(labP.titrationPH({acidM:0.1,acidMl:25,baseM:0.1,baseMl:0}).pH,1,1e-9);
const eq=labP.titrationPH({acidM:0.1,acidMl:25,baseM:0.1,baseMl:25});assert.equal(eq.pH,7);assert.equal(eq.zone,'equivalence');
const basic=labP.titrationPH({acidM:0.1,acidMl:25,baseM:0.1,baseMl:50});assert.equal(basic.zone,'basic');near(basic.pH,12.5229,1e-3);
assert.equal(labP.titrationPH({acidM:0.1,acidMl:25,baseM:0.1,baseMl:12.5}).zone,'acidic');
assert.match(labP.indicatorColor('phenolphthalein',7),/^#[0-9a-f]{6}$/);
// circuit: open switch I=0, closed series I=V/R
assert.equal(labP.solveCircuit({voltage:12,resistorOhm:0,lampOhm:6,switchClosed:false}).current,0);
near(labP.solveCircuit({voltage:12,resistorOhm:0,lampOhm:6,switchClosed:true}).current,2);
near(labP.solveCircuit({voltage:12,resistorOhm:6,lampOhm:6,switchClosed:true}).current,1);
near(labP.solveCircuit({voltage:14.4,resistorOhm:0,lampOhm:6,switchClosed:true}).current,2.4);
near(labP.solveCircuit({voltage:12,resistorOhm:0,lampOhm:6,switchClosed:true}).powerLamp,24);
// incline challenge
assert.equal(labP.challengeSuccess(labP.INCLINE_CHALLENGES[0],20,0.5),true);
assert.equal(labP.challengeSuccess(labP.INCLINE_CHALLENGES[0],20,0.0),false);
assert.equal(labP.inclineStop(30,0.2,6).staysPut,false);
// graph theory helpers
assert.equal(labP.isCycleGraph(4,[2,2,2,2],labP.isConnected(4,[[0,1],[1,2],[2,3],[3,0]])),true);
assert.equal(labP.isCycleGraph(4,[2,2,2,2],labP.isConnected(4,[[0,1],[0,1],[2,3],[2,3]])),false);
assert.equal(labP.oddVertexCount([1,2,3,2])%2,0);

const M=await loadTs('../src/lib/labModels.ts');
const close=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg||''} expected ${b}, got ${a}`);
// --- incline free mode: static hold, down-slope and up-slope acceleration signs
{const run=M.simulateIncline(20,0.5,0);assert.equal(run.holdable,true);assert.equal(run.stop,'held');assert.equal(run.tEnd<=0.011,true);close(run.samples[run.samples.length-1].x,0,1e-9);}
{const th=30,mu=0.2;const run=M.simulateIncline(th,mu,0,{tMax:0.5});assert.equal(run.holdable,false);const s=Math.sin(th*Math.PI/180),c=Math.cos(th*Math.PI/180);const aDown=-9.8*(s-mu*c);close(run.aDown,aDown,1e-9);const last=run.samples[run.samples.length-1];close(last.v,aDown*last.t,0.05,'down-slope v');assert.equal(last.x<0,true,'slides down (negative x)');}
{const th=30,mu=0.2;const run=M.simulateIncline(th,mu,5,{tMax:0.2});close(run.aUp,-9.8*(Math.sin(th*Math.PI/180)+mu*Math.cos(th*Math.PI/180)),1e-9);const s0=run.samples[1];close(s0.a,run.aUp,1e-9,'up-slope acceleration');}
{const run=M.simulateIncline(20,0.5,6,{tMax:8});assert.equal(run.stop,'held');assert.equal(run.samples[run.samples.length-1].x>0,true,'holds above launch point');}
{const run=M.simulateIncline(30,0.1,6,{tMax:20,limit:36});assert.equal(run.stop,'bottom','non-holdable block returns below launch point');}
// --- spring: period, energy conservation K+U=E for undamped motion
close(M.springPeriod(1,4),Math.PI,1e-9,'period');close(M.springPeriod(4,1),4*Math.PI,1e-9,'period2');
for(const t of [0,0.3,0.9,1.7,2.4]){const st=M.springState(0.1,0.5,20,t);close(st.K+st.U,st.E,1e-9,'energy');}
// --- ideal gas: PV = nRT, process constraints
{const s={n:1,T:300,V:24.9,P:M.gasPressureKPa(1,300,24.9)};close(s.P,100.2,0.5,'P');
 const iso=M.changeVolume(s,s.V/2,'isothermal');close(iso.P,2*s.P,1e-6,'isothermal P doubles');close(iso.T,300,1e-9);
 const isb=M.changeVolume(s,s.V/2,'isobaric');close(isb.P,s.P,1e-9);close(isb.T,150,1e-6,'isobaric T halves');
 const isc=M.changeTemp(s,600,'isochoric');close(isc.P,2*s.P,1e-6,'isochoric P doubles');close(isc.V,s.V,1e-9);
 close(M.changeVolume(s,12,'isochoric').V,s.V,1e-9,'isochoric locks V');
 for(const st of [iso,isb,isc]) close(st.P*st.V,st.n*8.314*st.T,1e-6,'PV=nRT');
 close(M.gasWork('isochoric',s,12),0,1e-9);
 assert.equal(M.gasWork('isothermal',s,s.V*2)>0,true);
 close(M.gasWork('isobaric',s,s.V*2),s.P*s.V,1e-6,'isobaric work');}
// --- kinetics: Arrhenius increase with T; catalyst lowers barrier
{const k300=M.arrheniusRate(300,M.EA_BASE),k330=M.arrheniusRate(330,M.EA_BASE);assert.equal(k330>k300,true);close(k300,0.05,1e-12);
 assert.equal(M.arrheniusRate(300,M.EA_CATALYST)>M.arrheniusRate(300,M.EA_BASE),true,'catalyst raises k');
 close(M.halfLife(0.1),Math.LN2/0.1,1e-12);close(M.timeToProductFraction(0.1,0.5),M.halfLife(0.1),1e-9);
 assert.equal(M.timeToProductFraction(M.arrheniusRate(330,M.EA_CATALYST),0.5)<4,true,'guided mission reachable');}
// --- function transform: domain/range/invertibility
{const t={a:1,b:1,h:0,k:0};assert.equal(M.isOneToOne('sq',t),false);assert.equal(M.isOneToOne('cube',t),true);assert.equal(M.isOneToOne('sqrt',t),true);
 const sh={a:1,b:1,h:2,k:0};const dom=M.transformedDomain('sqrt',sh);close(dom[0],2,1e-9,'shifted domain');
 const rng=M.transformedRange('sq',{a:-2,b:1,h:0,k:1});assert.equal(rng[0],-Infinity);assert.equal(rng[1],1);
 close(M.inverseTransform('cube',{a:2,b:1,h:0,k:1},M.transformedValue('cube',{a:2,b:1,h:0,k:1},0.7)),0.7,1e-9,'inverse');}
// --- limits and continuity
{const hole=M.probeLimits('hole',1e-6);close(hole.left,4,1e-4,'hole left');close(hole.right,4,1e-4,'hole right');
 const jump=M.probeLimits('jump',1e-6);close(jump.left,2,1e-4);close(jump.right,4,1e-4);
 assert.equal(M.continuityChecklist('hole').continuous,false);assert.equal(M.continuityChecklist('hole').limitExists,true);
 assert.equal(M.continuityChecklist('jump').limitExists,false);assert.equal(M.continuityChecklist('asymptote').limitExists,false);
 assert.equal(M.continuityChecklist('smooth').continuous,true);}
// --- counting: P(n,r), C(n,r), pigeonhole
assert.equal(M.permutationCount(5,2),20);assert.equal(M.combinationCount(5,2),10);assert.equal(M.combinationCount(6,0),1);assert.equal(M.permutationCount(3,5),0);
assert.equal(M.pigeonholeGuarantee(10,3),4);assert.equal(M.pigeonholeGuarantee(13,3),5);assert.equal(M.pigeonholeGuarantee(13,12),2);
assert.equal(M.listPermutations(['A','B','C'],2,100).length,6);assert.equal(M.listCombinations(['A','B','C','D'],2,100).length,6);assert.equal(M.listPermutations(['A','B','C'],2,3).length,3);
// --- conics: focal sum = 2a, eccentricity e = c/a, parabola focus/directrix
{const p={a:5,b:3};const f=M.ellipseFoci(p);close(f.c,4,1e-12);close(f.e,0.8,1e-12,'e');for(const t of [0,0.7,1.9,4]){close(M.focalSum(p,M.ellipsePoint(p,t)),10,1e-9,'PF1+PF2=2a');}
 const circ={a:3,b:3};close(M.ellipseFoci(circ).e,0,1e-12,'circle e=0');
 for(const t of [-2,0.5,3]){const pt=M.parabolaPoint(1.5,t);const d=M.parabolaFocusDistance(1.5,pt);close(d.toFocus,d.toDirectrix,1e-9,'PF = d');}}
// --- Thales and similarity
assert.equal(M.thalesRatios(10,8,4,3.2).equal,true);assert.equal(M.thalesRatios(10,8,4,3).equal,false);close(M.similarityRatios(2,6,10).area,24,1e-12);
// --- neuron: all-or-none trigger, same peak for strong stimuli
assert.equal(M.spikeTriggered(-60),false);assert.equal(M.spikeTriggered(-55),true);assert.equal(M.spikeTriggered(-40),true);
close(M.apPeak(M.actionPotentialTrace(-40)),M.apPeak(M.actionPotentialTrace(-20)),1e-9,'all-or-none');
assert.equal(M.apPeak(M.actionPotentialTrace(-60))<0,true,'subthreshold does not spike');
// --- cell and enzyme
assert.equal(M.daughterChromosomeCount(4),4);
assert.equal(M.enzymeActivity(37,6.8,M.ENZYMES.amylase)>M.enzymeActivity(20,6.8,M.ENZYMES.amylase),true);
assert.equal(M.enzymeActivity(70,6.8,M.ENZYMES.amylase)<0.05,true,'denatured');
assert.equal(M.enzymeActivity(37,2,M.ENZYMES.pepsin)>M.enzymeActivity(37,6.8,M.ENZYMES.pepsin),true,'pepsin prefers acid');
console.log('همهٔ آزمون‌های امنیت و هسته با موفقیت گذشتند.');

/* ---------- Sprint 1: circuit series / parallel / internal resistance ---------- */
{
  const base = {emf: 12, r: 0, lampOhm: 6, extraOhm: null, topology: 'series', closed: true};
  const open = M.circuitSolve({...base, closed: false});
  assert.equal(open.I, 0);
  assert.equal(open.VT, 12);
  const ideal = M.circuitSolve({...base, extraOhm: 10});
  close(ideal.I, 12 / 16, 1e-9, 'series ideal I = V/R');
  close(ideal.VT, 12, 1e-9, 'ideal terminal voltage equals emf');
  const withR = M.circuitSolve({...base, r: 2, extraOhm: 10});
  close(withR.I, 12 / 18, 1e-9, 'I = ε/(R+r)');
  close(withR.VT, 12 - withR.I * 2, 1e-9, 'V_T = ε − I·r');
  close(withR.Pext + withR.Pint, 12 * withR.I, 1e-9, 'power balance ε·I = P_ext + P_int');
  const par = M.circuitSolve({...base, topology: 'parallel', extraOhm: 6, r: 0});
  close(par.Req, 3, 1e-9, 'parallel Req = R1R2/(R1+R2)');
  close(par.Ilamp + par.Iextra, par.I, 1e-9, 'Kirchhoff current law at the node');
  close(par.Ilamp, 2, 1e-9, 'each branch sees full voltage in parallel');
  assert.equal(par.overload, true, 'I = 4 A exceeds the 3 A fuse');
  const sh = M.circuitSolve({...base, emf: 5, r: 0, extraOhm: 0, topology: 'parallel'});
  assert.equal(sh.I, Infinity);
  assert.equal(sh.overload, true);
  assert.equal(M.FUSE_A, 3);
}
console.log('مدار: موازی، مقاومت داخلی و فیوز — ok');

/* ---------- Sprint 1: genetics and hyperbola ---------- */
{
  assert.equal(M.normGenotype('aA'), 'Aa');
  assert.equal(M.normGenotype('Aa'), 'Aa');
  const mono = M.monohybridRatio('Aa', 'Aa');
  assert.deepEqual(mono.counts, {AA: 1, Aa: 2, aa: 1});
  close(mono.dominantShare, 0.75, 1e-12, 'Aa × Aa dominant phenotype is 3/4');
  const di = M.dihybridPhenotypeCounts(['Aa', 'Bb'], ['Aa', 'Bb']);
  assert.deepEqual(di, {A_B_: 9, A_bb: 3, aaB_: 3, aabb: 1});
  const abo = M.aboOffspring('AO', 'BO');
  assert.deepEqual(abo, {A: 0.25, B: 0.25, AB: 0.25, O: 0.25});
  const abo2 = M.aboOffspring('AB', 'OO');
  assert.deepEqual(abo2, {A: 0.5, B: 0.5, AB: 0, O: 0});
  const sq = M.punnettSquare('Aa', 'Aa');
  assert.deepEqual(sq, [['AA', 'Aa'], ['Aa', 'aa']]);
}
{
  const p = {a: 3, b: 4};
  const f = M.hyperbolaFoci(p);
  close(f.c, 5, 1e-12, 'c = √(a²+b²)');
  close(f.e, 5 / 3, 1e-12, 'e = c/a');
  close(f.slope, 4 / 3, 1e-12, 'asymptote slope b/a');
  for (const t of [0.2, 0.7, 1.4]) {
    close(M.focalDifference(p, M.hyperbolaPoint(p, t)), 2 * p.a, 1e-9, 'focal difference = 2a');
  }
}
console.log('ژنتیک و هذلولی — ok');
// ── Sprint 3: server crypto, sessions, OTP, sync merge ──
const crypto3 = await loadTs('../src/lib/server/crypto.ts');
const syncM = await loadTs('../src/lib/sync.ts');
const rl = await loadTs('../src/lib/server/rateLimit.ts');
{
  const h = await crypto3.hashPassword('correct horse 9');
  const parts = h.split('$');
  assert.equal(parts[0], 'scrypt');
  assert.equal(Buffer.from(parts[4], 'base64url').length, 16, 'scrypt salt is 16 bytes');
  assert.equal(await crypto3.verifyPassword('correct horse 9', h), true);
  assert.equal(await crypto3.verifyPassword('correct horse 8', h), false);
  assert.equal(await crypto3.verifyPassword('x', 'bcrypt$junk'), false);
  assert.notEqual(h, await crypto3.hashPassword('correct horse 9'), 'fresh salt each hash');
}
{
  const secret = 'test-secret-that-is-long-enough-123456';
  const now = 1_000_000;
  const tok = crypto3.signToken({sub: 'u1', ver: 0, exp: now + 60}, secret);
  assert.equal(crypto3.verifyToken(tok, secret, now)?.sub, 'u1', 'valid token accepted');
  assert.equal(crypto3.verifyToken(tok, secret, now + 61), null, 'expired token rejected');
  assert.equal(crypto3.verifyToken(tok, 'other-secret-also-long-enough-xxxxxxxx', now), null, 'wrong secret rejected');
  const [b] = tok.split('.');
  const forged = b + '.' + crypto3.signToken({sub: 'admin', exp: now + 60}, 'a'.repeat(32)).split('.')[1];
  assert.equal(crypto3.verifyToken(forged, secret, now), null, 'tampered payload rejected');
  assert.equal(crypto3.verifyToken(undefined, secret, now), null);
}
{
  const secret = 'otp-secret-that-is-long-enough-123456';
  for (let i = 0; i < 200; i++) assert.match(crypto3.generateOtp(), /^\d{5}$/, 'OTP is 5 digits');
  const h = crypto3.hashOtp('01234', 'verify', 'A@Example.com', secret);
  assert.equal(crypto3.otpMatches('01234', 'verify', 'a@example.com', secret, h), true, 'case-insensitive email binding');
  assert.equal(crypto3.otpMatches('01234', 'reset', 'a@example.com', secret, h), false, 'purpose-bound');
  assert.equal(crypto3.otpMatches('01235', 'verify', 'a@example.com', secret, h), false);
  assert.notEqual(h, '01234', 'stored form is not the code');
  const t0 = 5_000;
  const exp = t0 + 10 * 60 * 1000;
  assert.equal(crypto3.isExpired(exp, exp - 1), false, 'OTP live just before 10 min');
  assert.equal(crypto3.isExpired(exp, exp), true, 'OTP expires at 10 min');
}
{
  const r = [1, 2, 3].map(() => rl.hit('k', 3, 1000, 0));
  assert.deepEqual(r.map(x => x.ok), [true, true, true]);
  assert.equal(rl.hit('k', 3, 1000, 10).ok, false, 'fourth hit inside window blocked');
  assert.equal(rl.hit('k', 3, 1000, 1001).ok, true, 'window slides');
}
{
  const a = syncM.parseSnapshot({lessonSteps: {s1: {done: true, at: 5}}, reviews: [{id: 'r1', cardId: 'c', reviewedAt: 10}]});
  const b = syncM.parseSnapshot({lessonSteps: {s1: {done: false, at: 99}, s2: {done: true, at: 7}}, reviews: [{id: 'r1', cardId: 'c', reviewedAt: 20, rating: 'good'}, {id: 'r2', cardId: 'd', reviewedAt: 3}]});
  const m = syncM.mergeSnapshots(a, b);
  assert.equal(m.lessonSteps.s1.done, true, 'a completed step is never un-done by stale copy');
  assert.equal(m.lessonSteps.s2.done, true, 'set-union keeps remote-only steps');
  assert.equal(m.reviews.length, 2, 'union by id');
  assert.equal(m.reviews.find(r => r.id === 'r1').rating, 'good', 'newer review wins per id');
  const lab = syncM.mergeLabCompletions([{expId: 'x', completedAt: 50, count: 2}], [{expId: 'x', completedAt: 40, count: 1}, {expId: 'y', completedAt: 1, count: 1}]);
  assert.deepEqual(lab, [{expId: 'x', completedAt: 40, count: 2}, {expId: 'y', completedAt: 1, count: 1}]);
  const p1 = {name: 'old', track: 'math', grade: 10, updatedAt: 1};
  const p2 = {name: 'new', track: 'math', grade: 11, updatedAt: 9};
  assert.equal(syncM.mergeSnapshots({...syncM.EMPTY_SNAPSHOT, profile: p1}, {...syncM.EMPTY_SNAPSHOT, profile: p2}).profile.name, 'new', 'profile LWW');
  assert.equal(syncM.parseSnapshot('nope'), null, 'non-object rejected');
  assert.equal(syncM.parseSnapshot({reviews: [{cardId: 'no-id'}]}).reviews.length, 0, 'records without id dropped');
}
console.log('سرور: scrypt، نشست، OTP، ادغام همگام‌سازی — ok');
// ── Sprint 2: /solver, /nahaei, /speed models ──
const grader = await loadTs('../src/lib/examGrader.ts');
const solverM = await loadTs('../src/lib/solverModel.ts');
const speedM = await loadTs('../src/lib/speedModel.ts');
const problemsM = await loadTs('../src/data/solverProblems.ts');
{
  const r1 = grader.RUBRICS.r1, r2 = grader.RUBRICS.r2;
  const full = grader.gradeRubric(r1, grader.modelAnswers(r1));
  close(full.earned, 1.5, 1e-9, 'نمونهٔ کامل: ۱٫۵ نمره');
  close(full.scaled20, 20, 1e-9, 'نمونهٔ کامل: معادل ۲۰');
  assert.equal(full.missed.length, 0, 'no deductions for the model answer');
  const flawed = grader.gradeRubric(r1, grader.answerWithOneFlaw(r1));
  close(flawed.earned, 1.25, 1e-9, 'یک نقص: −۰٫۲۵');
  assert.equal(flawed.missed.length, 1);
  assert.equal(flawed.missed[0].deduction, -0.25, 'deduction is −۰٫۲۵ for one missing keyword');
  assert.match(flawed.missed[0].trap, /تغییر انرژی جنبشی/, 'trap explains the missed keyword');
  const empty = grader.gradeRubric(r1, ['', '', '']);
  assert.equal(empty.earned, 0, 'blank answers score zero');
  assert.equal(empty.missed.length, 6, 'every criterion becomes a deduction');
  const bio = grader.gradeRubric(r2, ['نور و انرژی شیمیایی', 'کلروفیل جذب می‌کند', 'نور لازم است']);
  close(bio.earned, 1.5, 1e-9, 'Persian normalisation (ZWNJ + plain text) matches keywords');
  const half = grader.gradeRubric(r2, ['', 'کلروفیل', '']);
  close(half.earned, 0.25, 1e-9, 'one keyword scores one quarter mark');
  assert.ok(grader.topTraps(empty, 3).length === 3, 'top traps limited to three');
  assert.equal(grader.topTraps(full).length, 0, 'no traps when nothing is missed');
}
{
  const k = {x0: 0, v0: 4, a: 2};
  const at3 = solverM.kinematicsAt(k, 3);
  close(at3.x, 21, 1e-9, 'x(3) = 21 m');
  close(at3.v, 10, 1e-9, 'v(3) = 10 m/s');
  close(solverM.displacementArea(k, 3), 21, 1e-6, 'area under v–t equals Δx');
  close(solverM.displacementArea(k, 1.5), solverM.kinematicsAt(k, 1.5).dx, 1e-6, 'area matches Δx at any t');
  const brake = {x0: 0, v0: 20, a: -4};
  const stop = solverM.kinematicsAt(brake, 5);
  close(stop.v, 0, 1e-9, 'stops at t = 5 s');
  close(stop.dx, 50, 1e-9, 'braking distance 50 m');
  close(solverM.displacementArea(brake, 5), 50, 1e-6, 'braking area equals distance');
  assert.equal(solverM.stageToTime(0, 3), 0);
  assert.equal(solverM.stageToTime(3, 3), 3, 'final stage is end of motion');
  assert.equal(solverM.stageToTime(9, 3), 3, 'stage index clamped');
  const ok = solverM.evaluateAttempt(1, 1, 30, 45);
  assert.equal(ok.correct, true);
  assert.equal(ok.withinTarget, true);
  const late = solverM.evaluateAttempt(0, 1, 60, 45);
  assert.equal(late.correct, false);
  assert.equal(late.withinTarget, false, 'slower than the Konkur target');
  const row = solverM.attemptSessionRow(late, 'k1', 'ch', 'فیزیک', 123);
  assert.equal(row.outcome, 'نادرست');
  assert.equal(row.source, 'solver');
  assert.equal(row.timestamp, 123);
  assert.equal(row.totalSec, 60, 'session totals reflect solve time');
}
{
  const ps = problemsM.solverProblems;
  assert.ok(ps.length >= 8, 'bank has at least eight problems');
  assert.equal(new Set(ps.map(p => p.id)).size, ps.length, 'problem ids unique');
  const subjects = new Set(ps.map(p => p.subject));
  for (const s of ['فیزیک', 'ریاضی', 'گسسته', 'شیمی']) assert.ok(subjects.has(s), `subject ${s} present`);
  for (const p of ps) {
    assert.equal(p.options.length, 4, `${p.id}: four options`);
    assert.ok(p.answer >= 0 && p.answer < 4, `${p.id}: valid answer index`);
    assert.equal(p.traps.length, 4, `${p.id}: a trap explanation per option`);
    assert.equal(p.stages.length, 4, `${p.id}: four scrubber stages`);
    assert.ok(p.targetSec > 0);
    assert.ok(['آسان', 'متوسط', 'دشوار'].includes(p.difficulty));
  }
  const kin = ps.find(p => p.visual.kind === 'kinematics');
  assert.ok(kin && kin.visual.duration > 0, 'kinematics problem has a duration');
  const graph = ps.find(p => p.visual.kind === 'graph' && p.visual.unknownIndex !== undefined);
  assert.ok(graph, 'graph problem hides an unknown degree until calculation');
}
{
  const fa = s => String(s);
  assert.equal(speedM.formatFsrsInterval(10 * 1000, fa), 'کمتر از یک دقیقه');
  assert.equal(speedM.formatFsrsInterval(10 * 60 * 1000, fa), '10 دقیقه');
  assert.equal(speedM.formatFsrsInterval(3 * 3600 * 1000, fa), '3 ساعت');
  assert.equal(speedM.formatFsrsInterval(2 * 86400 * 1000, fa), '2 روز');
  assert.equal(speedM.formatFsrsInterval(14 * 86400 * 1000, fa), '2 هفته');
  assert.equal(speedM.formatFsrsInterval(60 * 86400 * 1000, fa), '2 ماه');
  assert.equal(speedM.ratingIndexForKey('1'), 0, 'key 1 → دوباره');
  assert.equal(speedM.ratingIndexForKey('4'), 3, 'key 4 → عالی');
  assert.equal(speedM.ratingIndexForKey(' '), null, 'space is not a rating');
  assert.equal(speedM.ratingIndexForKey('5'), null);
  assert.deepEqual([...speedM.RATING_LABELS], ['دوباره', 'سخت', 'خوب', 'عالی']);
}
console.log('حل مسئله، تصحیح امتحان نهایی و سرعت مرور — ok');
