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
console.log('همهٔ آزمون‌های امنیت و هسته با موفقیت گذشتند.');
